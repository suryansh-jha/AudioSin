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
