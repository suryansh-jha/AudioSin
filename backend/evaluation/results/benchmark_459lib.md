# Performance benchmark

Generated 2026-12-22T08:04:37.540Z, commit ec5f2b2.

## Environment

- CPU: AMD EPYC 7763 64-Core Processor x2; memory: 8 GB; Linux 6.8.0-1073-azure (x64); Node v22.16.0
- Embedding model: VGGISH_TORCHVGGISH; descriptor backend: essentia
- Library size: 459 assets with embeddings; repetitions: 5

Analysis worker start-up (model loading, once per server start): **3617 ms**

## Upload analysis time per file

6 file(s) from `benchmark_audio`, durations 0.6–20.0 s.

| Stage | Median | 95th pct | Min | Max |
|---|---|---|---|---|
| Content validation (FFmpeg decode) | 81 ms | 227 ms | 77 ms | 354 ms |
| Metadata (FFprobe) | 77 ms | 101 ms | 74 ms | 114 ms |
| Embedding + tempo/key (worker) | 396 ms | 1267 ms | 215 ms | 1369 ms |
| **Total** | 554 ms | 1498 ms | 368 ms | 1703 ms |

Hashing, file storage and the database transaction are not included; the backend logs the full time per upload (`[Upload] ... processed in N ms`).

## Retrieval latency per query

22 queries × 5 repetitions; includes loading candidates from the database and ranking (no HTTP).

| Mode | Median | 95th pct | Min | Max |
|---|---|---|---|---|
| R1 | 72 ms | 113 ms | 65 ms | 146 ms |
| R2 | 73 ms | 102 ms | 64 ms | 134 ms |
| R3 | 72 ms | 99 ms | 64 ms | 125 ms |
| R4 | 72 ms | 104 ms | 64 ms | 113 ms |

Ranking compares the query with every candidate (linear scan), so latency grows with library size.
