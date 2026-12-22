# Retrieval evaluation: R1-R4

Generated 2026-12-20T06:48:14.872Z, commit 4135958.

## Setup

- Queries evaluated: **22** of 22
- Candidate pool: **369** assets with an embedding (query asset excluded per query)
- Candidates with tags / reliable tempo / reliable key: 95.7 % / 19.0 % / 88.3 %
- Queries with tags / reliable tempo / reliable key: 22 / 4 / 19 of 22
- Relevance judgements: 401 (scale 0/1/2; P@k counts >= 1)
- Base weights (R4): acoustic 0.5, tags 0.2, tempo 0.15, key 0.15
- Stored embeddings: VGGISH_TORCHVGGISH (369); stored tempo/key backend: essentia (369)
- **Warning:** 2 groups of identical files in the candidate pool.

## Mean scores

| Mode | Signals | P@5 | P@10 | NDCG@10 | Unjudged in top 10 |
|---|---|---|---|---|---|
| R1 | acoustic | 1.000 | 1.000 | 0.998 | 0.0 % |
| R2 | + tags | 1.000 | 1.000 | 1.000 | 0.0 % |
| R3 | + tempo | 1.000 | 1.000 | 1.000 | 0.0 % |
| R4 | + key | 1.000 | 1.000 | 0.989 | 0.0 % |

## Paired comparisons

Difference = second minus first. p: two-sided paired randomisation test. CI: 95 % bootstrap interval of the mean difference.

| Comparison | Added signal | Metric | Mean diff | 95 % CI | Wins / ties / losses | p |
|---|---|---|---|---|---|---|
| R1 → R2 | contextual tags | P@5 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R1 → R2 | contextual tags | P@10 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R1 → R2 | contextual tags | NDCG@10 | +0.002 | [0.000, 0.006] | 1 / 21 / 0 | 1.000 |
| R2 → R3 | tempo | P@5 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R2 → R3 | tempo | P@10 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R2 → R3 | tempo | NDCG@10 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R3 → R4 | musical key | P@5 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R3 → R4 | musical key | P@10 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R3 → R4 | musical key | NDCG@10 | -0.011 | [-0.020, -0.002] | 0 / 17 / 5 | 0.059 |
| R1 → R4 | full hybrid | P@5 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R1 → R4 | full hybrid | P@10 | +0.000 | [0.000, 0.000] | 0 / 22 / 0 | 1.000 |
| R1 → R4 | full hybrid | NDCG@10 | -0.009 | [-0.017, -0.002] | 0 / 17 / 5 | 0.059 |

## Weight sensitivity (R4)

Acoustic weight varied; the rest shared by tags, tempo and key in the ratio 0.20 : 0.15 : 0.15. Unjudged results count as not relevant; run `npm run eval:pool -- --sensitivity` first to judge them.

| Acoustic | Tags | Tempo | Key | P@5 | P@10 | NDCG@10 | Unjudged |
|---|---|---|---|---|---|---|---|
| 0.30 | 0.280 | 0.210 | 0.210 | 1.000 | 0.991 | 0.981 | 0.0 % |
| 0.40 | 0.240 | 0.180 | 0.180 | 1.000 | 1.000 | 0.991 | 0.0 % |
| 0.50 | 0.200 | 0.150 | 0.150 | 1.000 | 1.000 | 0.989 | 0.0 % |
| 0.60 | 0.160 | 0.120 | 0.120 | 1.000 | 1.000 | 0.993 | 0.0 % |
| 0.70 | 0.120 | 0.090 | 0.090 | 1.000 | 1.000 | 0.995 | 0.0 % |
| 0.80 | 0.080 | 0.060 | 0.060 | 1.000 | 1.000 | 0.995 | 0.0 % |

## Interpretation notes

- Report results for this dataset and these judgements only; they do not generalise to other libraries.
- With few queries, p-values are unstable. Prefer effect sizes (mean difference, CI) and wins/ties/losses.
- R2-R4 can only change the order where queries and candidates have tags and reliable descriptors (see coverage).
- Unjudged results in the top 10 count as not relevant; a high unjudged share means the pool should be re-built and judged.
