# Retrieval evaluation: R1-R4

Generated 2026-12-21T13:33:38.682Z, commit 4135958.

## Setup

- Queries evaluated: **20** of 20
- Candidate pool: **459** assets with an embedding (query asset excluded per query)
- Candidates with tags / reliable tempo / reliable key: 96.5 % / 29.6 % / 90.0 %
- Queries with tags / reliable tempo / reliable key: 20 / 12 / 18 of 20
- Relevance judgements: 374 (scale 0/1/2; P@k counts >= 1)
- Base weights (R4): acoustic 0.5, tags 0.2, tempo 0.15, key 0.15
- Stored embeddings: VGGISH_TORCHVGGISH (459); stored tempo/key backend: essentia (459)
- **Warning:** 2 groups of identical files in the candidate pool.

## Mean scores

| Mode | Signals | P@5 | P@10 | NDCG@10 | Unjudged in top 10 |
|---|---|---|---|---|---|
| R1 | acoustic | 0.720 | 0.700 | 0.663 | 6.0 % |
| R2 | + tags | 0.850 | 0.790 | 0.814 | 9.0 % |
| R3 | + tempo | 0.840 | 0.800 | 0.842 | 7.0 % |
| R4 | + key | 0.830 | 0.740 | 0.764 | 7.5 % |

## Paired comparisons

Difference = second minus first. p: two-sided paired randomisation test. CI: 95 % bootstrap interval of the mean difference.

| Comparison | Added signal | Metric | Mean diff | 95 % CI | Wins / ties / losses | p |
|---|---|---|---|---|---|---|
| R1 → R2 | contextual tags | P@5 | +0.130 | [0.020, 0.250] | 6 / 12 / 2 | 0.068 |
| R1 → R2 | contextual tags | P@10 | +0.090 | [0.025, 0.170] | 7 / 11 / 2 | 0.046 |
| R1 → R2 | contextual tags | NDCG@10 | +0.150 | [0.054, 0.258] | 9 / 8 / 3 | 0.011 |
| R2 → R3 | tempo | P@5 | -0.010 | [-0.090, 0.060] | 2 / 16 / 2 | 1.000 |
| R2 → R3 | tempo | P@10 | +0.010 | [-0.025, 0.050] | 2 / 17 / 1 | 0.749 |
| R2 → R3 | tempo | NDCG@10 | +0.028 | [-0.015, 0.079] | 6 / 9 / 5 | 0.304 |
| R3 → R4 | musical key | P@5 | -0.010 | [-0.040, 0.020] | 1 / 17 / 2 | 1.000 |
| R3 → R4 | musical key | P@10 | -0.060 | [-0.130, 0.010] | 3 / 9 / 8 | 0.141 |
| R3 → R4 | musical key | NDCG@10 | -0.078 | [-0.127, -0.032] | 3 / 4 / 13 | 0.006 |
| R1 → R4 | full hybrid | P@5 | +0.110 | [0.020, 0.210] | 6 / 13 / 1 | 0.060 |
| R1 → R4 | full hybrid | P@10 | +0.040 | [-0.050, 0.130] | 8 / 7 / 5 | 0.484 |
| R1 → R4 | full hybrid | NDCG@10 | +0.100 | [-0.006, 0.225] | 11 / 1 / 8 | 0.121 |

## Weight sensitivity (R4)

Acoustic weight varied; the rest shared by tags, tempo and key in the ratio 0.20 : 0.15 : 0.15. Unjudged results count as not relevant; run `npm run eval:pool -- --sensitivity` first to judge them.

| Acoustic | Tags | Tempo | Key | P@5 | P@10 | NDCG@10 | Unjudged |
|---|---|---|---|---|---|---|---|
| 0.30 | 0.280 | 0.210 | 0.210 | 0.820 | 0.730 | 0.718 | 9.0 % |
| 0.40 | 0.240 | 0.180 | 0.180 | 0.830 | 0.740 | 0.749 | 9.0 % |
| 0.50 | 0.200 | 0.150 | 0.150 | 0.830 | 0.740 | 0.764 | 7.5 % |
| 0.60 | 0.160 | 0.120 | 0.120 | 0.830 | 0.760 | 0.779 | 7.5 % |
| 0.70 | 0.120 | 0.090 | 0.090 | 0.830 | 0.745 | 0.771 | 6.5 % |
| 0.80 | 0.080 | 0.060 | 0.060 | 0.820 | 0.760 | 0.771 | 7.0 % |

## Interpretation notes

- Report results for this dataset and these judgements only; they do not generalise to other libraries.
- With few queries, p-values are unstable. Prefer effect sizes (mean difference, CI) and wins/ties/losses.
- R2-R4 can only change the order where queries and candidates have tags and reliable descriptors (see coverage).
- Unjudged results in the top 10 count as not relevant; a high unjudged share means the pool should be re-built and judged.
