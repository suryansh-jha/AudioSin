# AudioSin evidence report

This report contains counts and summaries only; secrets are redacted.

## Summary

| Check | Status | Detail |
|---|---|---|
| ENV-MOCK | PASS | Mock embedding not enabled |
| ENV-VGG | PASS | torch + torchvggish installed |
| BACKEND | NOT RUN | Backend not running: HTTP-based checks and e2e skipped (start: cd backend && npm run dev) |
| DB | PASS | 369 assets, 353 tagged, 40 vocabulary tags |
| EMB-REAL | PASS | All embeddings are VGGISH_TORCHVGGISH |
| DUPLICATES | WARN | 2 duplicate groups (npm run assets:hashes) |
| DESC-BACKEND | PASS | Descriptor backend: essentia |
| FR-01.1 | PASS | 40 vocabulary tags in database |
| UNIT | PASS | 96 passed, 0 failed |
| PYTHON | PASS | Ran 15 tests, OK  |
| E2E | NOT RUN | Backend not running |
| SR-10.1 | NOT RUN | backend not running |
| SR-02.1 | NOT RUN | backend not running |
| SR-06.3 | NOT RUN | backend not running |
| SR-08.3 | NOT RUN | backend not running |
| SR-10.3 | NOT RUN | backend not running |
| SR-04.2 | NOT RUN | backend not running |
| SR-06.1 | PASS | no raw SQL in backend/src |
| SR-07.1 | PASS | .env not tracked and listed in .gitignore |
| SR-07.2 | PASS | server.js loads dotenv/config first |
| QR-04.1 | PASS | utilities have no database access |
| QR-04.3 | PASS | test, test:python, test:e2e scripts exist |
| QR-04.4 | PASS | 34 commits (increments listed in report) |
| AUDIT-backe | WARN | npm audit backend: critical 0, high 4, moderate 0, low 0 |
| AUDIT-front | PASS | npm audit frontend: critical 0, high 0, moderate 0, low 0 |
| PIP-AUDIT | WARN | findings: 5 (see evidence/pip_audit.txt) |
| GITLEAKS | NOT RUN | download gitleaks to /tmp/gitleaks (github.com/gitleaks/gitleaks/releases) |
| ZAP | NOT RUN | needs Docker; see Step 6 in the guide |
| QUERIES | PASS | 22 queries (22 library, 0 file) |
| JUDGED | WARN | 0/401 judged (0: 0, 1: 0, 2: 0) |
| LABELS | INFO | 205 BPM labels, 112 key labels, 149 none |
| BENCH-AUDIO | INFO | 6 files in evaluation/benchmark_audio |
| retrieval_summary | NOT RUN | results/retrieval_summary.md not produced yet |
| descriptor_summary | PASS | results/descriptor_summary.md (2026-12-19 11:10) |
| benchmark | PASS | results/benchmark.md (2026-12-19 11:11) |
| BR-08.2 | PASS | manual: download logged (DOWNLOAD, 'Downloaded audio asset: BR check') |
| BR-09.3 | PASS | manual: after delete, tag and descriptor rows 0 0, stream HTTP 404 |
| SR-09.2 | PASS | manual: registration limited to 10/h, then HTTP 429 |
| SR-03.2 | PASS | manual: non-admin token on /api/admin/logs -> HTTP 403 |
| BR-01.1 | PASS | manual: 3-character password rejected (HTTP 400) |
| BR-03.3 | PASS | manual: SKU format and default CC0 licence |
| BR-04.1 | PASS | manual: duration 3 s, 44100 Hz, 16 bit match FFprobe |
| SCREENSHOTS | INFO | 0 image files in evidence/screenshots (15 needed) |

Totals: PASS 25, FAIL 0, WARN 4, NOT RUN 11, INFO 3

## Still to do

- **BACKEND** (NOT RUN): Backend not running: HTTP-based checks and e2e skipped (start: cd backend && npm run dev)
- **DUPLICATES** (WARN): 2 duplicate groups (npm run assets:hashes)
- **E2E** (NOT RUN): Backend not running
- **SR-10.1** (NOT RUN): backend not running
- **SR-02.1** (NOT RUN): backend not running
- **SR-06.3** (NOT RUN): backend not running
- **SR-08.3** (NOT RUN): backend not running
- **SR-10.3** (NOT RUN): backend not running
- **SR-04.2** (NOT RUN): backend not running
- **AUDIT-backe** (WARN): npm audit backend: critical 0, high 4, moderate 0, low 0
- **PIP-AUDIT** (WARN): findings: 5 (see evidence/pip_audit.txt)
- **GITLEAKS** (NOT RUN): download gitleaks to /tmp/gitleaks (github.com/gitleaks/gitleaks/releases)
- **ZAP** (NOT RUN): needs Docker; see Step 6 in the guide
- **JUDGED** (WARN): 0/401 judged (0: 0, 1: 0, 2: 0)
- **retrieval_summary** (NOT RUN): results/retrieval_summary.md not produced yet
- Browser walkthrough (Step 5): write one line per check into evidence/walkthrough.txt, e.g. `FR-01.4 PASS: 4th mood chip disabled`, then re-run this script.
- Usability notes: evidence/usability.txt (one block per participant).

Options: tests=1 scans=1

## 1. Environment
```
commit: 4135958 (feature/p02-secure-uploads)
uncommitted files: 33
os: Linux 6.8.0-1073-azure x86_64
cpu: AMD EPYC 7763 64-Core Processor x2
memory: 7.8Gi
node: v22.16.0  npm: 10.9.2
python (analysis): Python 3.14.10
ffmpeg: ffmpeg version 5.1.9-0+deb12u1
torch/torchvggish: installed, torch 2.12.1+cu130
essentia: installed 2.1-beta6-dev
AUDIOSIN_ANALYSIS_MOCK in shell: not set
AUDIOSIN_ANALYSIS_MOCK in backend/.env: not set
AUDIOSIN_DISABLE_ESSENTIA: not set
```
Your environment.txt:
```
commit: 9d64b87
Linux 6.8.0-1073-azure x86_64
2
               total        used        free      shared  buff/cache   available
Mem:           7.8Gi       2.9Gi       214Mi        75Mi       5.0Gi       4.8Gi
v22.16.0
10.9.2
Python 3.14.10
ffmpeg version 5.1.9-0+deb12u1 Copyright (c) 2000-2026 the FFmpeg developers
PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1) on x86_64-pc-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
```

## 2. Backend

Health (http://localhost:5000/health): HTTP 000000

## 3. Database state (counts only)
```json
{"assets":369,"assetsWithEmbedding":369,"embeddingModels":{"VGGISH_TORCHVGGISH":369},"taggedAssets":353,"contextTags":40,"descriptors":369,"tempoStatus":{"NOT_APPLICABLE":205,"AVAILABLE":70,"UNRELIABLE":94},"keyStatus":{"NOT_APPLICABLE":2,"AVAILABLE":326,"UNRELIABLE":41},"descriptorBackends":{"essentia":369},"duplicateGroups":2,"assetsWithoutHash":0,"usersByRole":{"ADMIN":2,"CONTRIBUTOR":2},"logsByAction":{"SEARCH":43,"DOWNLOAD":10,"UPDATE":18,"DELETE":106,"UPLOAD":475,"LOGIN":43},"ok":true}}
```

## 4. Automated test suites

**unit** – summary and failures:
```
# [analysis_worker] MOCK embedding enabled. Do not use these results for evaluation.
# [analysis_worker] MOCK_EMBEDDING loaded in 1210 ms; descriptors: essentia
# [Analysis] Worker ready in 1210 ms (model=MOCK_EMBEDDING, descriptors=essentia)
# [analysis_worker] MOCK embedding enabled. Do not use these results for evaluation.
# [analysis_worker] MOCK_EMBEDDING loaded in 1052 ms; descriptors: essentia
# [Analysis] Worker ready in 1052 ms (model=MOCK_EMBEDDING, descriptors=essentia)
# tests 96
# pass 96
# fail 0
```

**python** – summary and failures:
```
Ran 15 tests in 2.670s
OK
```

**e2e** – summary and failures:
```
88/88 checks passed.
```

## 5. HTTP and code checks

Git history (QR-04.4):
```
4135958 Evaluation: MusicRadar pack import, pack labels and query set
7cc840a Batch 4 evaluation tools, evidence collector, dependency fixes
9d64b87 Batch 3: tempo/key descriptors, BPM/key filters, hybrid ranking R1-R4
d497ac5 Before Batch 3
5ca9a79 Batch 1: persistent analysis worker, authenticated audio streaming, API hardening
2e74fec P02-A3: transaction, cleanup and Multer error handling
8507b69 P02-A1-A2: Validate audio uploads before processing
bff37da P01: Add configurable top-K similarity retrieval
08c6d61 Prepare AudioSin for portable Codespaces development
b63e17f Add AudioSin Codespaces development environment
2018830 Add root gitignore and exclude local dependencies
2c8d222 Complete AudioSin AI discovery platform
92e13ec Integrate VGGish embedding extraction
8f550fe Add AI embedding pipeline foundation
dfa560e Add downloaded assets workspace
58995c4 Add download history workspace
75957fc Redesign login and register experience
ed693e6 Redesign admin control center
7f90227 Add custom waveform audio player
70956e6 Redesign upload page with DAW-inspired layout
```

## 6. Security scans

pip-audit:
```
Found 4 known vulnerabilities in 2 packages
Name       Version ID                  Fix Versions
---------- ------- ------------------- ------------
setuptools 81.0.0  PYSEC-2026-3447     83.0.0
setuptools 81.0.0  PYSEC-2026-3447     83.0.0
setuptools 81.0.0  GHSA-xmj3-9gf7-h52w 84.1.0
torch      2.12.1  PYSEC-2025-194      2.13.0
```

npm_audit_backend.json summary:
```
{"info":0,"low":0,"moderate":0,"high":4,"critical":0,"total":4}
high      @prisma/config  deepmerge-ts; effect
high      deepmerge-ts  DeepmergeTS has stack exhaustion when merging recursive object graphs
high      effect  Effect: ReDoS in Schema.TemplateLiteral compiled regex
high      prisma  @prisma/config
```

npm_audit_frontend.json summary:
```
{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}
```

## 7. Evaluation files

### descriptor_summary.md

# Tempo and key evaluation

Generated 2026-12-19T11:10:06.639Z, commit 4135958. Descriptor backend(s): **essentia**.

## Tempo

Labelled samples with a reference BPM: **112**. Status: AVAILABLE 0, UNRELIABLE 32, NOT_APPLICABLE 80, FAILED 0.

| Subset | n | Accuracy 1 (±4 %) | Accuracy 2 (incl. ×2, ×½, ×3, ×⅓) |
|---|---|---|---|
| Reliable estimates (AVAILABLE) | 0 | n/a | n/a |
| All estimates (any status) | 32 | 53.1 % | 53.1 % |
| End-to-end (missing = wrong) | 112 | 0.0 % | 0.0 % |

Samples labelled as having no steady beat: 93; given a reliable BPM anyway: 31.2 %.

## Musical key

Labelled samples with a reference key: **56**. Status: AVAILABLE 54, UNRELIABLE 2, NOT_APPLICABLE 0, FAILED 0.

| Subset | n | Exact | MIREX score | same / fifth / relative / parallel / other |
|---|---|---|---|---|
| Reliable estimates (AVAILABLE) | 54 | 24.1 % | 0.352 | 13 / 2 / 4 / 19 / 16 |
| All estimates (any status) | 56 | 23.2 % | 0.345 | 13 / 2 / 5 / 19 / 17 |
| End-to-end (missing = wrong) | 56 | 23.2 % | | |

Samples labelled as not tonal: 56; given a reliable key anyway: 58.9 %.

## Tempo confidence threshold

Coverage = share of labelled estimates at or above the threshold (they would be AVAILABLE). The last column shows how many items labelled "none" would still get a reliable value. A good threshold keeps coverage and accuracy high while this share is low.

| Threshold | Coverage | Accuracy 1 of kept | No-beat items still reliable |
|---|---|---|---|
| 0.000 | 100.0 % (32) | 53.1 % | 35.5 % |
| 2.830 | 0.0 % (0) | n/a | 29.0 % |
| 2.891 | 0.0 % (0) | n/a | 24.7 % |
| 2.921 | 0.0 % (0) | n/a | 22.6 % |
| 3.048 | 0.0 % (0) | n/a | 19.4 % |
| 3.175 | 0.0 % (0) | n/a | 14.0 % |
| 3.269 | 0.0 % (0) | n/a | 10.8 % |
| 3.474 | 0.0 % (0) | n/a | 7.5 % |
| 3.632 | 0.0 % (0) | n/a | 4.3 % |
| 3.866 | 0.0 % (0) | n/a | 1.1 % |

## Key strength threshold

Coverage = share of labelled estimates at or above the threshold (they would be AVAILABLE). The last column shows how many items labelled "none" would still get a reliable value. A good threshold keeps coverage and accuracy high while this share is low.

| Threshold | Coverage | exact key of kept | Non-tonal items still reliable |
|---|---|---|---|
| 0.229 | 100.0 % (56) | 23.2 % | 100.0 % |
| 0.410 | 98.2 % (55) | 23.6 % | 78.6 % |
| 0.497 | 96.4 % (54) | 24.1 % | 60.7 % |
| 0.565 | 94.6 % (53) | 22.6 % | 41.1 % |
| 0.653 | 87.5 % (49) | 24.5 % | 26.8 % |
| 0.725 | 78.6 % (44) | 27.3 % | 14.3 % |
| 0.774 | 62.5 % (35) | 34.3 % | 8.9 % |
| 0.813 | 44.6 % (25) | 32.0 % | 5.4 % |
| 0.844 | 21.4 % (12) | 41.7 % | 3.6 % |
| 0.924 | 0.0 % (0) | n/a | 0.0 % |

Current defaults: Essentia tempo confidence ≥ 1.5, key strength ≥ 0.5; NumPy autocorrelation ≥ 0.3, profile correlation ≥ 0.6.

### benchmark.md

# Performance benchmark

Generated 2026-12-19T11:10:16.047Z, commit 4135958.

## Environment

- CPU: AMD EPYC 7763 64-Core Processor x2; memory: 8 GB; Linux 6.8.0-1073-azure (x64); Node v22.16.0
- Embedding model: VGGISH_TORCHVGGISH; descriptor backend: essentia
- Library size: 369 assets with embeddings; repetitions: 5

Analysis worker start-up (model loading, once per server start): **8434 ms**

## Upload analysis time per file

6 file(s) from `benchmark_audio`, durations 0.6–20.0 s.

| Stage | Median | 95th pct | Min | Max |
|---|---|---|---|---|
| Content validation (FFmpeg decode) | 86 ms | 122 ms | 78 ms | 1398 ms |
| Metadata (FFprobe) | 83 ms | 110 ms | 75 ms | 118 ms |
| Embedding + tempo/key (worker) | 396 ms | 1338 ms | 227 ms | 1463 ms |
| **Total** | 575 ms | 1592 ms | 384 ms | 2582 ms |

Hashing, file storage and the database transaction are not included; the backend logs the full time per upload (`[Upload] ... processed in N ms`).

## Retrieval latency per query

22 queries × 5 repetitions; includes loading candidates from the database and ranking (no HTTP).

| Mode | Median | 95th pct | Min | Max |
|---|---|---|---|---|
| R1 | 61 ms | 89 ms | 52 ms | 139 ms |
| R2 | 63 ms | 94 ms | 52 ms | 109 ms |
| R3 | 62 ms | 87 ms | 51 ms | 174 ms |
| R4 | 63 ms | 93 ms | 53 ms | 102 ms |

Ranking compares the query with every candidate (linear scan), so latency grows with library size.

## 8. Manual evidence

### manual.txt
```
{
  "actionType": "DOWNLOAD",
  "activityContext": "Downloaded audio asset: BR check"
}
tags, descriptor rows: 0 0
stream after delete: HTTP 404

BR-08.2 PASS: download logged (DOWNLOAD, 'Downloaded audio asset: BR check')
BR-09.3 PASS: after delete, tag and descriptor rows 0 0, stream HTTP 404
SR-09.2 PASS: registration limited to 10/h, then HTTP 429
SR-03.2 PASS: non-admin token on /api/admin/logs -> HTTP 403
BR-01.1 PASS: 3-character password rejected (HTTP 400)
{"stringSku":"AS-AUD-2026-3E46C94F","licenseType":"CC0 1.0 Universal","duration":3,"sampleRate":44100,"bitDepth":16}
BR-03.3 PASS: SKU format and default CC0 licence
BR-04.1 PASS: duration 3 s, 44100 Hz, 16 bit match FFprobe
```
