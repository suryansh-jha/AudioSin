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
