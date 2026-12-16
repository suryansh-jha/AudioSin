# AudioSin Batch 3: tempo, musical key, hybrid ranking R1–R4

Batch 3 completes the retrieval part of the thesis extension (packages
**P05**, **P06** and most of **P07**). It also fixes the Batch 2 search
button and gives tags the new cyber-style look.

**This ZIP contains every changed file from Batches 1, 2 and 3.** You can
unzip it over Batch 2 (or over your original code). No new database
migration is needed if Batch 2 is already applied.

## Fixes to Batch 2

| Problem | Cause | Fix |
|---|---|---|
| SEARCH button "did nothing" | The tag panel was inserted above the button inside the form, so the button moved to the bottom of the panel, and a search that returned the same assets gave no feedback | Button is back in the first row; shows `SEARCHING...`; every search prints a summary (`4 results · title "kick" · 118-122 BPM`); errors are shown; **Reset filters** button; tag chips and the key menu apply immediately; Enter also searches |
| AI similarity source list could become empty | It used the filtered catalogue | It now has its own list and filter box |
| Tags looked plain | | Chakra Petch typeface (loaded the same way as Inter / JetBrains Mono), angled corners, one accent colour per category |

## What Batch 3 adds

| # | Feature | Requirement |
|---|---|---|
| 1 | **Automatic tempo and key estimation** on every upload, in the same worker request as VGGish (`backend/ai/descriptors.py`). Essentia (`RhythmExtractor2013` multifeature, `KeyExtractor`) when installed, otherwise a NumPy reference implementation | FR-03, FR-04 |
| 2 | **Reliability status** per descriptor: `AVAILABLE`, `UNRELIABLE` (below threshold), `NOT_APPLICABLE` (< 3 s for tempo, < 0.5 s for key, silence), `FAILED`. A tempo/key failure never blocks an upload | FR-05 |
| 3 | **BPM range and exact-key filters** in catalogue search; they only match `AVAILABLE` values | FR-06 |
| 4 | **Hybrid ranking R1–R4** with per-signal score breakdown | FR-07, FR-08 |
| 5 | **Similarity from an uploaded recording** (`POST /api/assets/similar/upload`): analysed, ranked, then deleted, never added to the library | BR-06 |
| 6 | Ranking mode selector, top-5/10/20, query descriptors, n/a for missing signals | FR-08, QR-03 |
| 7 | `npm run analysis:backfill` adds tempo/key to existing assets (embeddings are not changed) | FR-05 |
| 8 | Admin panel: descriptor backend, reliable tempo/key counts, tagged assets | QR-02 |
| 9 | Similarity searches are logged as `SEARCH` (the enum existed but was unused) | SR-10 |

### How the ranking works

`score = Σ wᵢ·sᵢ / Σ wᵢ` over the signals enabled by the mode **and**
available for both the query and the candidate.

| Mode | Signals | Effective weights |
|---|---|---|
| R1 | VGGish | 1.00 |
| R2 | + tags | 0.71 / 0.29 |
| R3 | + tempo | 0.59 / 0.24 / 0.18 |
| R4 | + key | 0.50 / 0.20 / 0.15 / 0.15 |

- **Acoustic (s_vggish):** cosine similarity, then **min-max normalised per
  query** over the candidate pool (closest = 1, furthest = 0). Real VGGish
  cosines are compressed (≈0.90–1.00); without normalisation the acoustic
  term would be nearly identical for every candidate, and its 50 % weight
  would have little effect. R1 order is exactly the cosine order. The raw
  cosine is still returned as `acousticScore` / `similarityScore`.
- **Tags (s_context):** Jaccard overlap of the two tag sets.
- **Tempo (s_tempo):** 1 at equal BPM, falling linearly to 0 at a 10 %
  difference; half and double tempo count as equal.
- **Key (s_key):** same 1.0 · relative 0.8 · circle-of-fifths neighbour
  0.6 · parallel 0.4 · other 0.
- **Missing signals** are left out and the weights renormalised. A
  candidate is judged only on the evidence available for it.
- Filters (tags, BPM, key) are applied **before** ranking, so all modes rank
  the same candidates.

A real example from the browser test (query: a 121 BPM loop tagged
*drums*, mode R4): the 124 BPM loop tagged *drums, calm* scored 0.862 and
the 120 BPM loop tagged *drums, rhythm, dark* scored 0.854. The better tag
overlap (0.50 vs 0.33) outweighed the better tempo match (0.75 vs 0.92).
Without query tags, the 120 BPM loop ranked first (0.984 vs 0.953). This is
a useful illustration for Chapter 3.

## How to apply (Codespace)

1. **Commit your current state** (safe point):
   ```bash
   cd /workspaces/AudioSin
   git add -A backend frontend
   git commit -m "Before Batch 3"
   ```
2. **Stop the backend and frontend**, drag `AudioSin_Batch3.zip` into the
   root of the `AudioSin` folder, then:
   ```bash
   cd /workspaces/AudioSin
   unzip -o AudioSin_Batch3.zip
   rm AudioSin_Batch3.zip
   git status
   ```
3. **Try to install Essentia** into the project environment (optional):
   ```bash
   cd backend
   ai/venv/bin/pip install essentia
   ```
   If pip reports *"Could not find a version that satisfies the
   requirement"*, your Python version has no Essentia package. That is fine:
   AudioSin then uses the NumPy implementation automatically.
4. **Database and Prisma client** (no change if Batch 2 is applied; run
   anyway, it is harmless):
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
5. **Tests that need no running server:**
   ```bash
   npm test                 # expect: pass 76, fail 0
   npm run test:python      # expect: Ran 15 tests ... OK (Essentia tests skipped if not installed)
   ```
6. **Start the backend:** `npm run dev`. Wait for:
   ```
   [Vocabulary] 40 controlled tags synchronised.
   [Analysis] Worker ready in ... ms (model=VGGISH_TORCHVGGISH, descriptors=essentia)
   ```
   **Write down whether it says `descriptors=essentia` or `descriptors=numpy`.**
   The thesis must report which one produced the results.
7. **End-to-end test** (second terminal):
   ```bash
   cd /workspaces/AudioSin/backend
   npm run test:e2e         # expect: 88/88 checks passed.
   ```
   If it stops with "Upload rate limit reached", restart the backend and
   run it again.
8. **Add tempo and key to your existing assets:**
   ```bash
   npm run analysis:backfill
   ```
   It lists every asset with its tempo/key status and prints a summary.
   Files missing on disk are reported and skipped.
9. Restart the frontend (`cd ../frontend && npm run dev -- --host 0.0.0.0`)
   and check:
   - Search: type a title and click **SEARCH**. The line on the right shows
     the result count and the filters used.
   - Search: BPM range, key menu, **Filter by tags**, **Reset filters**.
   - AI Similarity: pick a source, switch **R1 → R4**, compare the score
     breakdowns; try **Upload a recording**.
10. Commit:
    ```bash
    cd /workspaces/AudioSin
    git add -A backend frontend BATCH3_README.md
    git commit -m "Batch 3: tempo/key descriptors, BPM/key filters, hybrid ranking R1-R4"
    ```

**Rollback:** `git reset --hard HEAD && git clean -fd backend frontend`
returns to step 1. Descriptor rows created by the backfill stay in the
database but are ignored by older code.

## Verification in the development sandbox (14 Dec 2026)

Real: Node 24, PostgreSQL 17, Prisma 6.19.3 client, FFmpeg, Express,
Argon2, **Essentia 2.1b6** and the NumPy backend, React/Vite in headless
Chromium. The **embedding** was the NumPy stand-in
(`AUDIOSIN_ANALYSIS_MOCK=1`); tempo/key were real. Batch 1 showed the
VGGish code path itself is unchanged.

| Test | Result |
|---|---|
| Unit tests (`npm test`): ranking, key table (all 24×24 pairs symmetric), filters, descriptor mapping, worker, security, tags | 76 / 76 |
| Python descriptor tests, both backends | 15 / 15 |
| API end-to-end with Essentia | 88 / 88 |
| API end-to-end with NumPy | 88 / 88 |
| Browser test (upload, chips, duplicate, library, search button, BPM/key/tag filters, R1/R4, uploaded query, admin, session expiry) | 40 / 40 |
| Backfill on a database with old assets incl. a missing file | analysed 3, skipped 1, re-run safe |
| Frontend build | successful |
| Frontend lint | 3 errors, all pre-existing (Admin, Assets, Dashboard); was 4: the Search page error is gone |

Synthetic sanity checks (known answers): click tracks at 90/120/128/140 BPM
within ±2 BPM on both backends; I–IV–V–I and i–iv–V–i progressions in C
major, A minor, F♯ minor, A♯ major and E major identified exactly on both
backends. **These are not the accuracy evaluation**: real samples are
much harder, so Chapter 4 needs a labelled set of real samples.

## Limitations to state in the thesis

- **Key on non-tonal sounds:** a pitched transient can still get a
  reliable key. A 1 kHz click track (close to B) received "B major", and
  a pure A bass tone "A minor". The status threshold reduces this but does
  not remove it.
- **Thresholds are provisional:** Essentia tempo confidence ≥ 1.5, key
  strength ≥ 0.5; NumPy autocorrelation ≥ 0.3, profile correlation ≥ 0.6.
  They can be changed through `.env` (`AUDIOSIN_ESSENTIA_TEMPO_MIN_CONF`
  etc.) and should be checked on your labelled set.
- **Tempo octave errors** (60 vs 120 BPM) are treated as equal in ranking,
  but the BPM filter uses the stored value only.
- **Missing signals:** an untagged or rhythm-less sample is scored only on
  acoustic similarity, so R2–R4 change the order only where tags and
  descriptors exist. Report tag and descriptor coverage with the results.
- **Weights (0.50/0.20/0.15/0.15) and the key table are design choices**,
  not optimised values.
- The NumPy backend is a simplified reference implementation; if Essentia
  is available, prefer it and state which was used.

## Files in this ZIP

Batch 3 new: `backend/ai/descriptors.py`, `backend/ai/tests/test_descriptors.py`,
`backend/src/services/similarity.service.js`, `backend/src/utils/descriptorData.js`,
`backend/src/utils/hybridRanking.js`, `backend/src/utils/musicKey.js`,
`backend/src/utils/searchFilters.js`, `backend/scripts/backfillDescriptors.js`,
`backend/test/hybridRanking.test.js`, `backend/test/musicKey.test.js`,
`backend/test/searchFilters.test.js`, `frontend/src/components/AssetDescriptors.jsx`.

Batch 3 changed: `backend/ai/analysis_worker.py`, `backend/package.json`,
`backend/src/controllers/asset.controller.js`, `backend/src/routes/asset.routes.js`,
`backend/src/services/aiEmbedding.service.js`, `backend/src/services/asset.service.js`,
`backend/src/services/admin.service.js`, `backend/src/utils/serializeAsset.js`,
`backend/test/analysisWorker.test.js`, `backend/test-e2e/api.e2e.mjs`,
`frontend/src/index.css`, `frontend/src/components/TagSelector.jsx`,
`frontend/src/components/TagList.jsx`, `frontend/src/pages/Search.jsx` (rewritten),
`frontend/src/pages/Upload.jsx`, `frontend/src/pages/Assets.jsx`,
`frontend/src/pages/Admin.jsx`.

Unchanged Batch 1/2 files are included so the ZIP is complete.
`asset.service.js` no longer contains `findSimilarAssets`; it moved to
`similarity.service.js`.
