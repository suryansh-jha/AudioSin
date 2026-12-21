# AudioSin thesis data report

Generated: 2026-12-20 04:58 UTC

## 1. Git

```text
feature/p02-secure-uploads
```
```text
4135958 Evaluation: MusicRadar pack import, pack labels and query set
7cc840a Batch 4 evaluation tools, evidence collector, dependency fixes
9d64b87 Batch 3: tempo/key descriptors, BPM/key filters, hybrid ranking R1-R4
d497ac5 Before Batch 3
5ca9a79 Batch 1: persistent analysis worker, authenticated audio streaming, API hardening
2e74fec P02-A3: transaction, cleanup and Multer error handling
8507b69 P02-A1-A2: Validate audio uploads before processing
bff37da P01: Add configurable top-K similarity retrieval
```
Uncommitted changes:
```text
?? BATCH2_README.md
?? BATCH4_README.md
?? "backend/evaluation/benchmark_audio/M1-0009 Jungle_BeatA_158_01.wav"
?? "backend/evaluation/benchmark_audio/M1-0056 Jungle_BassD_166_Fmin.wav"
?? "backend/evaluation/benchmark_audio/M1-0113 Jungle_BassA[Multi]_A0.wav"
?? "backend/evaluation/benchmark_audio/M1-0114 Jungle_BassA[Multi]_A1.wav"
?? "backend/evaluation/benchmark_audio/M1-0204 Jungle_WaveStrings_C9.wav"
?? "backend/evaluation/benchmark_audio/P2-0030 Chord 6 Gremino Jungle Samplepack vol 2.wav"
?? backend/evaluation/library.csv
?? backend/evaluation/pool.json
?? backend/evaluation/relevance.csv
?? backend/evaluation/results/
?? evidence/EVIDENCE_REPORT.md
?? evidence/THESIS_DATA_REPORT.md
?? evidence/db_backup/
?? evidence/e2e.txt
?? evidence/environment.txt
?? evidence/environment_auto.txt
?? evidence/eval_context.txt
?? evidence/import_context.txt
?? evidence/import_log.txt
?? evidence/import_log_musicradar.txt
?? evidence/manual.txt
?? evidence/npm_audit_backend.json
?? evidence/npm_audit_frontend.json
?? evidence/pip_audit.txt
?? evidence/python.txt
?? evidence/unit.txt
?? scripts/thesis_report.sh
```

## 2. Environment

```text
v22.16.0
```
```text
10.9.2
```
```text
Python 3.14.10
Python 3.14.10
```
```text
essentia                2.1b6.dev1438
numpy                   2.4.6
torch                   2.12.1
torchaudio              2.11.0
torchvggish             0.2
```
```text
psql not found
ffmpeg version 5.1.9-0+deb12u1 Copyright (c) 2000-2026 the FFmpeg developers
```
```text
Linux 6.8.0-1073-azure
2
               total        used        free      shared  buff/cache   available
Mem:           7.8Gi       3.3Gi       198Mi        77Mi       4.6Gi       4.4Gi
Model name:                              AMD EPYC 7763 64-Core Processor
```

## 3. Database state

```text
{"assets":369,"assetsWithEmbedding":369,"embeddingModels":{"VGGISH_TORCHVGGISH":369},"taggedAssets":353,"contextTags":40,"descriptors":369,"tempoStatus":{"NOT_APPLICABLE":205,"AVAILABLE":70,"UNRELIABLE":94},"keyStatus":{"NOT_APPLICABLE":2,"AVAILABLE":326,"UNRELIABLE":41},"descriptorBackends":{"essentia":369},"duplicateGroups":2,"assetsWithoutHash":0,"usersByRole":{"ADMIN":2,"CONTRIBUTOR":2},"logsByAction":{"SEARCH":43,"DOWNLOAD":10,"UPDATE":18,"DELETE":106,"UPLOAD":475,"LOGIN":43},"ok":true}
```

## 4. Library composition (library.csv)

```text
columns: sample_id, title, original_filename, duration_s, has_embedding, tags, tempo_status, bpm, key_status, key, duplicate_group

assets: 369
  MusicRadar (M1-): 205
  Gremino (P1-/P2-): 142
  other/development: 22
assets in duplicate groups: 14

duration_s: n=369 min=0.17 median=2.92 max=20.05
tags: SOUND_SOURCE:drums FUNCTIONAL_ROLE:rhythm GENRE_STYLE:drum_and_bass=76, SOUND_SOURCE:bass FUNCTIONAL_ROLE:bassline GENRE_STYLE:drum_and_bass=74, SOUND_SOURCE:synth FUNCTIONAL_ROLE:hit GENRE_STYLE:drum_and_bass=63, SOUND_SOURCE:bass FUNCTIONAL_ROLE:bassline FUNCTIONAL_ROLE:hit GENRE_STYLE:drum_and_bass=62, FUNCTIONAL_ROLE:chords GENRE_STYLE:drum_and_bass=24, SOUND_SOURCE:fx GENRE_STYLE:drum_and_bass=20, SOUND_SOURCE:keys GENRE_STYLE:drum_and_bass=12, SOUND_SOURCE:keys FUNCTIONAL_ROLE:chords GENRE_STYLE:drum_and_bass=9
tempo_status: NOT_APPLICABLE=205, UNRELIABLE=94, AVAILABLE=70
    other/development: UNRELIABLE=10, AVAILABLE=9, NOT_APPLICABLE=3
    Gremino (P1-/P2-): NOT_APPLICABLE=62, UNRELIABLE=48, AVAILABLE=32
    MusicRadar (M1-): NOT_APPLICABLE=140, UNRELIABLE=36, AVAILABLE=29
bpm: n=164 min=70.30 median=121.20 max=184.60
key_status: AVAILABLE=326, UNRELIABLE=41, NOT_APPLICABLE=2
    other/development: AVAILABLE=21, UNRELIABLE=1
    Gremino (P1-/P2-): AVAILABLE=128, UNRELIABLE=12, NOT_APPLICABLE=2
    MusicRadar (M1-): AVAILABLE=177, UNRELIABLE=28
key: C:major=49, C:minor=48, F:minor=31, F:major=31, A:minor=25, E:minor=23, D:minor=20, G:major=15
```

## 5. Import, tagging and inventory

### evidence/import_summary_musicradar.txt

MusicRadar assets: 205
With embedding: 205
With tags: 205
Tempo status: { UNRELIABLE: 36, NOT_APPLICABLE: 140, AVAILABLE: 29 }
Key status: { AVAILABLE: 177, UNRELIABLE: 28 }

### backend/evaluation/library/inventory.md

# Library inventory

- Files found: 206
- ok: 205
- duplicate: 0
- unsupported: 1
- unreadable: 0
- Usable files without a proposed tag: 112
- Usable files with BPM in name: 0
- Usable files with key in name: 26
- Duration (s): min 0.53, median 2.86, max 7.21

## Extensions

- .wav: 205
- .pdf: 1

## Proposed tags (usable files)

- bass: 60
- synth: 33
- one-shot: 33
- pad: 4

## Folders (usable files)

| Pack | Folder | Files |
|---|---|---|
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/158bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/160bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/164bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/166bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/168bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/170bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/172bpm | 16 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/Bass Multisamples | 60 |
| musicradar-90s-jungle-samples | musicradar-90s-jungle-samples/Synth One Shots | 33 |

### backend/evaluation/library/tagging_summary.md

# Tagging summary

- Assets staged for import: 205
- Tags: folder-based suggestions accepted without individual review
- Assets with at least one SOUND_SOURCE tag: 205
- Assets with at least one FUNCTIONAL_ROLE tag: 205
- Assets with at least one GENRE_STYLE tag: 205
- Assets with at least one MOOD tag: 0

| Tag | Assets |
|---|---|
| GENRE_STYLE:drum_and_bass | 205 |
| SOUND_SOURCE:bass | 116 |
| FUNCTIONAL_ROLE:bassline | 116 |
| FUNCTIONAL_ROLE:hit | 93 |
| SOUND_SOURCE:drums | 56 |
| FUNCTIONAL_ROLE:rhythm | 56 |
| SOUND_SOURCE:synth | 33 |
| SOUND_SOURCE:strings | 4 |

### backend/evaluation/library_gremino/tagging_summary.md

# Tagging summary

- Assets staged for import: 142
- Tags: folder-based suggestions accepted without individual review
- Assets with at least one SOUND_SOURCE tag: 118
- Assets with at least one FUNCTIONAL_ROLE tag: 110
- Assets with at least one GENRE_STYLE tag: 142
- Assets with at least one MOOD tag: 0

| Tag | Assets |
|---|---|
| GENRE_STYLE:drum_and_bass | 142 |
| FUNCTIONAL_ROLE:hit | 39 |
| SOUND_SOURCE:synth | 37 |
| FUNCTIONAL_ROLE:chords | 33 |
| SOUND_SOURCE:keys | 23 |
| SOUND_SOURCE:bass | 20 |
| FUNCTIONAL_ROLE:bassline | 20 |
| SOUND_SOURCE:drums | 20 |
| FUNCTIONAL_ROLE:rhythm | 20 |
| SOUND_SOURCE:fx | 20 |
| SOUND_SOURCE:strings | 1 |
| SOUND_SOURCE:percussion | 1 |


## 6. Query set

### backend/evaluation/queries.json

[
  {
    "id": "q01",
    "assetId": "3822e7a8-b29a-498f-8c18-69ca0b5f8641",
    "note": "Drum loop - Jungle BeatA 158 01"
  },
  {
    "id": "q02",
    "assetId": "6e4a2107-f289-4830-a273-5cdfd740729d",
    "note": "Drum loop - Jungle BeatB 160 01"
  },
  {
    "id": "q03",
    "assetId": "6185f90d-d2f7-4701-90ee-a5fa1ec5aa42",
    "note": "Drum loop - Jungle BeatC 164 01"
  },
  {
    "id": "q04",
    "assetId": "cf6aed51-976b-4ccc-8b15-fbdca8562710",
    "note": "Drum loop - Jungle BeatD 166 01"
  },
  {
    "id": "q05",
    "assetId": "c6fd6817-25cd-4eb2-8353-67e6ae1b766d",
    "note": "Drum loop - Jungle BeatA 168 01"
  },
  {
    "id": "q06",
    "assetId": "85bc5d6d-c6d6-42d4-a671-52faf5c1946b",
    "note": "Drum loop - Jungle BeatB 170 01"
  },
  {
    "id": "q07",
    "assetId": "9b999cef-cf73-4b10-9b7f-013999726c4b",
    "note": "Drum loop - Jungle BeatC 172 01"
  },
  {
    "id": "q08",
    "assetId": "87922586-a93a-4272-8253-5afd515c3c01",
    "note": "Bass loop - Jungle BassA 158 Bmin"
  },
  {
    "id": "q09",
    "assetId": "23facf80-4e97-4101-9775-1022561f61d3",
    "note": "Bass loop - Jungle BassB 160 D"
  },
  {
    "id": "q10",
    "assetId": "d339d6c0-978c-4bca-8447-fbd200f1dab7",
    "note": "Bass loop - Jungle BassC 164 A"
  },
  {
    "id": "q11",
    "assetId": "6ae07469-6fb6-4053-b410-4aaa2fd2c520",
    "note": "Bass loop - Jungle BassD 166 Cmin"
  },
  {
    "id": "q12",
    "assetId": "205a7e09-1af1-4b67-b987-b3f4d4853de0",
    "note": "Bass loop - Jungle BassA 168 C"
  },
  {
    "id": "q13",
    "assetId": "3e3f82fe-4dfa-46f6-af31-14170396ee02",
    "note": "Bass loop - Jungle BassB 170 D"
  },
  {
    "id": "q14",
    "assetId": "07fd13eb-383f-447d-a4f8-8fb3a1daa5ba",
    "note": "Bass loop - Jungle BassC 172 C"
  },
  {
    "id": "q15",
    "assetId": "a31131a5-7c60-49da-a20c-03446fd94a74",
    "note": "Bass one-shot - Jungle BassA Multi A0"
  },
  {
    "id": "q16",
    "assetId": "7c9808a8-ce23-45f8-8f03-ffb4ddfb7023",
    "note": "Bass one-shot - Jungle BassB Multi B0"
  },
  {
    "id": "q17",
    "assetId": "e02a50c7-a6dc-47e5-9d3a-0802c08fcf45",
    "note": "Bass one-shot - Jungle BassC Multi C0"
  },
  {
    "id": "q18",
    "assetId": "32d36885-8a73-4e10-a9d6-bc6aae6cfabe",
    "note": "Bass one-shot - Jungle BassD Multi C2"
  },
  {
    "id": "q19",
    "assetId": "f07d77e4-cf32-4b56-afef-bbb704dd6ca2",
    "note": "Synth one-shot - Jungle EmmPad Amin9"
  },
  {
    "id": "q20",
    "assetId": "b51999b2-ef43-4a57-80b4-25305a079362",
    "note": "Synth one-shot - Jungle JayPad Emin7"
  },
  {
    "id": "q21",
    "assetId": "ab5ace13-c5c5-4dc2-bd75-aa15c69e61b3",
    "note": "Synth one-shot - Jungle OccentPad Gmin7"
  },
  {
    "id": "q22",
    "assetId": "8e541716-fef7-42ab-8551-60492d84301e",
    "note": "Synth one-shot - Jungle WaveStrings C9"
  }
]


## 7. Reference labels (descriptor_labels.csv)

```text
rows: 369
reference_bpm: {'blank (skipped)': 164, 'labelled': 112, 'none': 93}
reference_key: {'blank (skipped)': 257, 'labelled': 56, 'none': 56}
labelled keys: E:major=7, G:major=7, D:major=6, B:minor=5, D:minor=5, C:major=5, C:minor=5, A:minor=4, G:minor=3, F:minor=3, A:major=2, F:major=2, E:minor=1, B:major=1
labelled BPMs: 158=16, 160=16, 164=16, 166=16, 168=16, 170=16, 172=16
```

## 8. Judging pool and progress (relevance.csv)

```text
columns: query_id, asset_id, title, relevance, notes
pool items: 401
judged (relevance): 0 / 401
score distribution: {}
  q01: 0/12
  q02: 0/12
  q03: 0/10
  q04: 0/10
  q05: 0/13
  q06: 0/10
  q07: 0/11
  q08: 0/16
  q09: 0/24
  q10: 0/18
  q11: 0/22
  q12: 0/22
  q13: 0/20
  q14: 0/19
  q15: 0/16
  q16: 0/20
  q17: 0/21
  q18: 0/17
  q19: 0/29
  q20: 0/27
  q21: 0/31
  q22: 0/21
```
```text
dict 3
['depth', 'createdAt', 'queries']
```

## 9. Results

### backend/evaluation/results/benchmark.md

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

### backend/evaluation/results/descriptor_summary.md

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

_backend/evaluation/results/descriptor_per_item.csv has 370 lines - not included_

```text
============================================================
benchmark.json
keys: environment, startupMs, repeat, libraryCount, analysis, perFile, retrieval
environment: {"date": "2026-12-19T11:10:16.047Z", "gitCommit": "4135958", "node": "v22.16.0", "platform": "Linux 6.8.0-1073-azure (x64)", "cpu": "AMD EPYC 7763 64-Core Processor x2", "memoryGb": 8, "embeddingModel": "VGGISH_TORCHVGGISH", "descriptorBackend": "essentia"}
============================================================
descriptor_summary.json
keys: environment, backends, tempo, key, problems
environment: {"date": "2026-12-19T11:10:06.639Z", "gitCommit": "4135958", "node": "v22.16.0", "platform": "Linux 6.8.0-1073-azure (x64)", "cpu": "AMD EPYC 7763 64-Core Processor x2", "memoryGb": 8, "embeddingModel": null, "descriptorBackend": null}
```

## 10. Benchmark audio

```text
total 7244
drwxrwxrwx+ 2 node node    4096 Dec 19 11:10 .
drwxrwxrwx+ 7 node node    4096 Dec 19 11:11 ..
-rw-rw-r--  1 node node       0 Dec 14 09:10 .gitkeep
-rw-rw-rw-  1 node node  803894 Dec 19 11:10 M1-0009 Jungle_BeatA_158_01.wav
-rw-rw-rw-  1 node node  765152 Dec 19 11:10 M1-0056 Jungle_BassD_166_Fmin.wav
-rw-rw-rw-  1 node node  279230 Dec 19 11:10 M1-0113 Jungle_BassA[Multi]_A0.wav
-rw-rw-rw-  1 node node  159848 Dec 19 11:10 M1-0114 Jungle_BassA[Multi]_A1.wav
-rw-rw-rw-  1 node node 1848368 Dec 19 11:10 M1-0204 Jungle_WaveStrings_C9.wav
-rw-rw-rw-  1 node node 3536476 Dec 19 11:10 P2-0030 Chord 6 Gremino Jungle Samplepack vol 2.wav
```

## 11. Ranking configuration

```text
```

## 12. Evidence files

```text
total 176
drwxrwxrwx+ 3 node node  4096 Dec 20 04:58 .
drwxrwxrwx+ 9 node root  4096 Dec 19 10:18 ..
-rw-rw-rw-  1 node node  5085 Dec 18 09:44 e2e.txt
-rw-rw-rw-  1 node node   462 Dec 18 09:43 environment_auto.txt
-rw-rw-rw-  1 node node   435 Dec 18 06:58 environment.txt
-rw-rw-rw-  1 node node  7093 Dec 19 10:14 eval_context.txt
-rw-rw-rw-  1 node node  9929 Dec 18 09:44 EVIDENCE_REPORT.md
-rw-rw-rw-  1 node node 20346 Dec 19 09:55 import_context.txt
-rw-rw-rw-  1 node node 26167 Dec 19 10:57 import_log_musicradar.txt
-rw-rw-rw-  1 node node 15240 Dec 19 10:09 import_log.txt
-rw-rw-rw-  1 node node   174 Dec 19 10:58 import_summary_musicradar.txt
-rw-rw-rw-  1 node node   695 Dec 18 09:15 manual.txt
-rw-rw-rw-  1 node node  2929 Dec 18 09:44 npm_audit_backend.json
-rw-rw-rw-  1 node node   364 Dec 18 09:44 npm_audit_frontend.json
-rw-rw-rw-  1 node node   332 Dec 18 09:44 pip_audit.txt
-rw-rw-rw-  1 node node   278 Dec 18 09:44 python.txt
-rw-rw-rw-  1 node node 17270 Dec 20 04:58 THESIS_DATA_REPORT.md
-rw-rw-rw-  1 node node 16660 Dec 18 09:44 unit.txt
```

## 13. Tests and security checks (collect_evidence.sh)

```text
  SR-02.1   NOT RUN  backend not running
  SR-06.3   NOT RUN  backend not running
  SR-08.3   NOT RUN  backend not running
  SR-10.3   NOT RUN  backend not running
  SR-04.2   NOT RUN  backend not running
  SR-06.1   PASS     no raw SQL in backend/src
  SR-07.1   PASS     .env not tracked and listed in .gitignore
  SR-07.2   PASS     server.js loads dotenv/config first
  QR-04.1   PASS     utilities have no database access
  QR-04.3   PASS     test, test:python, test:e2e scripts exist
  QR-04.4   PASS     34 commits (increments listed in report)

== 6. Security scans
  AUDIT-backe WARN     npm audit backend: critical 0, high 4, moderate 0, low 0
  AUDIT-front PASS     npm audit frontend: critical 0, high 0, moderate 0, low 0
  PIP-AUDIT WARN     findings: 5 (see evidence/pip_audit.txt)
  GITLEAKS  NOT RUN  download gitleaks to /tmp/gitleaks (github.com/gitleaks/gitleaks/releases)
  ZAP       NOT RUN  needs Docker; see Step 6 in the guide

== 7. Evaluation files
  QUERIES   PASS     22 queries (22 library, 0 file)
  JUDGED    WARN     0/401 judged (0: 0, 1: 0, 2: 0)
  LABELS    INFO     205 BPM labels, 112 key labels, 149 none
  BENCH-AUDIO INFO     6 files in evaluation/benchmark_audio
  retrieval_summary NOT RUN  results/retrieval_summary.md not produced yet
  descriptor_summary PASS     results/descriptor_summary.md (2026-12-19 11:10)
  benchmark PASS     results/benchmark.md (2026-12-19 11:11)

== 8. Manual evidence, walkthrough and screenshots
  BR-08.2   PASS     manual: download logged (DOWNLOAD, 'Downloaded audio asset: BR check')
  BR-09.3   PASS     manual: after delete, tag and descriptor rows 0 0, stream HTTP 404
  SR-09.2   PASS     manual: registration limited to 10/h, then HTTP 429
  SR-03.2   PASS     manual: non-admin token on /api/admin/logs -> HTTP 403
  BR-01.1   PASS     manual: 3-character password rejected (HTTP 400)
  BR-03.3   PASS     manual: SKU format and default CC0 licence
  BR-04.1   PASS     manual: duration 3 s, 44100 Hz, 16 bit match FFprobe
  SCREENSHOTS INFO     0 image files in evidence/screenshots (15 needed)

Report written: /workspaces/AudioSin/evidence/EVIDENCE_REPORT.md
Size: 16K. Report written to evidence/.
```
### evidence/EVIDENCE_REPORT.md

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

