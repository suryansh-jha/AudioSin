# Descriptor comparison with external analysers

Generated 2026-12-21T11:45:27.365Z. Items matched: 90 of 90.

Tunebat and bpmfinder.net gave identical tempo and key for 90 of 90 files analysed by both, so they are treated as one external reference (Tunebat, which covers all 90).

## Tempo

Reference: BPM in the file name. Strict = within 4 %; octave-tolerant also accepts ½×, 2×, ⅓× and 3×.

| Group | n | AudioSin strict | AudioSin octave-tolerant | Tunebat strict | Tunebat octave-tolerant | AudioSin = Tunebat (strict) |
|---|---|---|---|---|---|---|
| All | 90 | 37/90 (41.1 %) | 58/90 (64.4 %) | 50/90 (55.6 %) | 55/90 (61.1 %) | 42/90 (46.7 %) |
| Bass 124 BPM | 16 | 15/16 (93.8 %) | 16/16 (100.0 %) | 16/16 (100.0 %) | 16/16 (100.0 %) | 15/16 (93.8 %) |
| GH 120 BPM (mixed loops) | 20 | 13/20 (65.0 %) | 13/20 (65.0 %) | 18/20 (90.0 %) | 18/20 (90.0 %) | 13/20 (65.0 %) |
| BLBC 95 BPM (guitar/keys) | 19 | 9/19 (47.4 %) | 10/19 (52.6 %) | 5/19 (26.3 %) | 5/19 (26.3 %) | 6/19 (31.6 %) |
| BLBC 75 BPM (guitar/keys) | 35 | 0/35 (0.0 %) | 19/35 (54.3 %) | 11/35 (31.4 %) | 16/35 (45.7 %) | 8/35 (22.9 %) |

Marked reliable by AudioSin: 66/90 (73.3 %); strict accuracy among them: 25/66 (37.9 %); among unreliable: 12/24 (50.0 %).

## Key

| Comparison | Result |
|---|---|
| Tonic matches file-name key (AudioSin) | 35/68 (51.5 %) |
| Tonic matches file-name key (Tunebat) | 36/68 (52.9 %) |
| Exact key agreement AudioSin vs Tunebat | 62/90 (68.9 %) |
| MIREX weighted score AudioSin vs Tunebat | 0.738 (n=90) |
| Consensus subset (file-name tonic = Tunebat tonic) | 36 items |
| Exact key on consensus subset (AudioSin) | 28/36 (77.8 %) |
| MIREX weighted score on consensus subset | 0.828 (n=36) |
| Exact vs Tunebat, AudioSin key marked reliable | 60/87 (69.0 %) |
| Exact vs Tunebat, AudioSin key marked unreliable | 2/3 (66.7 %) |

## Notes

- File-name BPM is treated as the tempo reference. File-name keys give only a tonic (no mode), so key accuracy is reported against the consensus subset and as agreement with Tunebat.
- Agreement with an external analyser is not accuracy: both are automatic estimates.
- MIREX weights: exact 1.0, perfect fifth 0.5, relative major/minor 0.3, parallel major/minor 0.2.
