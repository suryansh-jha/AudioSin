# AudioSin Batch 1: upload security, authenticated audio, faster uploads

This batch finishes package **P02** (upload and file-access security) and
fixes the slow uploads. It does **not** change the database, so no
migration is needed and no new npm packages are installed.

## What changed and why

| # | Change | Why | Requirement |
|---|---|---|---|
| 1 | **Persistent analysis worker** (`backend/ai/analysis_worker.py`, `aiEmbedding.service.js`) | The old code started Python and rebuilt VGGish for **every** upload. The worker loads the model once at server start and keeps it in memory. | QR-02 |
| 2 | All formats decoded by FFmpeg to 16 kHz mono before VGGish | MP3/FLAC no longer depend on the WAV reader. Clips shorter than 1 s are padded so one-shots still get an embedding. | FR, QR-06 |
| 3 | Python chosen via `AUDIOSIN_PYTHON` → `backend/ai/venv` → `python3` | `PYTHON_PATH` is ignored because Codespaces sets it to a directory (the earlier `EACCES` error). | — |
| 4 | **Removed public `/uploads` folder**; new `GET /api/assets/:id/stream` (login required) | Before, anyone with a file URL could download audio without signing in. | SR-03, SR-10 |
| 5 | Path-traversal guard for stream, download and delete | Files outside the upload folder can never be served or deleted. | SR-05 |
| 6 | API responses no longer contain `filePath`, raw embedding vectors or password hashes | **Bug found:** "My downloads" returned the uploader's full user record, **including the Argon2 password hash**. | SR-06 |
| 7 | Rate limiting: login (20 / 15 min per IP+email), register (10 / h), upload (30 / 10 min per user) | Protects against password guessing and upload flooding. Configurable via `.env`. | SR-09 |
| 8 | Clear HTTP status codes (403 not owner, 404 not found), generic 500 message, JSON 404 for unknown API routes | No internal error details reach the browser. | SR-08 |
| 9 | `dotenv` loaded first, CORS limited to same origin, default Helmet policy | Settings such as `UPLOAD_DIR` are now read correctly; unknown websites cannot call the API. | SR-07 |
| 10 | Frontend: audio loaded through the authenticated stream; upload button disabled with progress (`UPLOADING 45%` → `ANALYSING AUDIO...`) | Double-clicking used to create duplicate uploads. | QR-03 |
| 11 | Frontend: expired/invalid token sends the user back to login | Pages no longer fail silently after the 1-hour token expires. | QR-03 |

Kept from your earlier work: P01 top-K, extension+MIME check, UUID file
names, FFmpeg decode validation, failed-upload cleanup and the database
transaction (P02-A1 to A3).

## How to apply (Codespace)

1. **Save your current work first** (this commits your P02-A3 changes):
   ```bash
   cd /workspaces/AudioSin
   git add backend/src
   git commit -m "P02-A3: transaction, cleanup and Multer error handling"
   ```
2. Drag `AudioSin_Batch1.zip` into the **root** of the `AudioSin` folder
   in the VS Code Explorer, then:
   ```bash
   cd /workspaces/AudioSin
   unzip -o AudioSin_Batch1.zip
   rm AudioSin_Batch1.zip
   git status
   ```
   You should see exactly the 21 files listed at the bottom of this page,
   plus this README.
3. Run the unit tests (no database needed):
   ```bash
   cd backend
   npm test
   ```
   Expected: `tests 25`, `pass 25`, `fail 0`.
4. Restart the backend (stop the old one with Ctrl+C first):
   ```bash
   npm run dev
   ```
   Wait for this line (the first start can take ~10–30 s while VGGish loads):
   ```
   [Analysis] Worker ready in ... ms (model=VGGISH_TORCHVGGISH)
   ```
5. In a **second terminal**, with the backend running:
   ```bash
   cd /workspaces/AudioSin/backend
   npm run test:e2e
   ```
   Expected: `35/35 checks passed.` The test uploads short tones with two
   test accounts (`e2e-a@audiosin.test`, `e2e-b@audiosin.test`) and
   deletes its own assets afterwards.
6. Restart the frontend (`cd frontend && npm run dev -- --host 0.0.0.0`),
   upload your `test_audio.wav` and play it in the library.
7. Commit:
   ```bash
   cd /workspaces/AudioSin
   git add -A backend frontend BATCH1_README.md
   git commit -m "Batch 1: persistent analysis worker, authenticated audio streaming, API hardening"
   ```

**If something goes wrong:** `git restore . && git clean -fd backend/test-e2e backend/src/config backend/src/utils backend/ai/analysis_worker.py`
returns you to the commit from step 1.

## Verification in the development sandbox (13 Dec 2026)

Real: Node 24, PostgreSQL 17, FFmpeg, Express, Prisma 6.19.3, Argon2,
React/Vite frontend in headless Chromium. VGGish: see note below.

| Test | Result |
|---|---|
| Unit tests (`npm test`): P01 top-K, serializer, path guard, rate limiter, worker | 25 / 25 |
| API end-to-end (`npm run test:e2e`) | 35 / 35 |
| Browser test (login, upload, playback, library, similarity, download, expired session) | 17 / 17 |
| Frontend production build | successful |
| Frontend lint | 4 errors, **all pre-existing** (Admin, Assets, Dashboard, Search; lines not changed) |

**VGGish note:** the API and browser tests above used a NumPy stand-in
embedding (`AUDIOSIN_ANALYSIS_MOCK=1`) so they run without PyTorch. The
real PyTorch path was checked separately (next section). Your Codespace run
of steps 3–5 with real VGGish is the authoritative result for the thesis.

### Real PyTorch / torchvggish check

PyTorch 2.15 and torchvggish 0.2 (the package your `vggish_extract.py`
imports) were installed in the sandbox. GitHub blocked the download of the
pretrained weights, so the **real VGGish architecture with fixed random
weights** was used. This checks that the code path and the audio input are
correct; it does not say anything about embedding quality.

| Check | Result |
|---|---|
| Old script vs new worker, same 24-bit 44.1 kHz WAV | cosine **1.00000** |
| Old script vs new worker, same 48 kHz WAV | cosine **1.00000** |
| MP3 / FLAC vs WAV of the same audio (new worker) | 0.99999 / 1.00000 |
| 0.3 s one-shot, **original script** | **crashes** (no 0.96 s VGGish segment) |
| 0.3 s one-shot, new worker | valid 128-dim embedding (padded to 1 s) |
| Worker started through Node.js with real PyTorch | ready; PyTorch loaded once (3.3 s) |
| Embedding time per file, original script (new Python process each time) | 5.4 – 6.3 s |
| Embedding time per file, persistent worker | 0.05 – 0.22 s |

Because the old and new pipelines give identical embeddings, **existing
assets do not need to be re-analysed**. In your Codespace the original
script also loads the weights from disk on every upload, so the real
saving there is likely larger. Measure it yourself for the thesis: the
backend now logs `[Upload] <id> processed in N ms` for every upload.

## Files in this batch

New: `backend/ai/analysis_worker.py`, `backend/src/config/paths.js`,
`backend/src/middleware/rateLimit.middleware.js`,
`backend/src/utils/serializeAsset.js`, `backend/test/analysisWorker.test.js`,
`backend/test/securityHelpers.test.js`, `backend/test-e2e/api.e2e.mjs`.

Modified: `backend/package.json` (test scripts only),
`backend/src/server.js`, `backend/src/controllers/asset.controller.js`,
`backend/src/controllers/admin.controller.js`,
`backend/src/routes/asset.routes.js`, `backend/src/routes/auth.routes.js`,
`backend/src/services/aiEmbedding.service.js`,
`backend/src/services/asset.service.js`, `frontend/src/api/api.js`,
`frontend/src/components/WaveformPlayer.jsx`, `frontend/src/pages/Upload.jsx`,
`frontend/src/pages/Assets.jsx`, `frontend/src/pages/Search.jsx`,
`frontend/vite.config.js`.

`backend/ai/vggish_extract.py` is kept for reference but no longer used.

## Optional `.env` settings

```
AUDIOSIN_PYTHON=/workspaces/AudioSin/backend/ai/venv/bin/python   # only if auto-detection fails
AUDIOSIN_ANALYSIS_TIMEOUT_MS=120000
LOGIN_RATE_MAX=20
UPLOAD_RATE_MAX=30
CORS_ORIGIN=                      # leave empty when using the Vite proxy
```
