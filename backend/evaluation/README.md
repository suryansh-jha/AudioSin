# AudioSin evaluation (thesis Chapter 4)

This folder holds the inputs and outputs of the evaluation. All scripts run
from `backend/` and rank with **the same code as the website**
(`loadCandidates` + `rankCandidates`), so the numbers describe the real
system.

| Step | Command | Output |
|---|---|---|
| 1. Export the library | `npm run eval:library -- --labels-template` | `library.csv`, `descriptor_labels.csv` (template with filename hints) |
| 2. Write the query list | edit `queries.json` (see `queries.example.json`) | |
| 3. Build the judgement pool | `npm run eval:pool` | `relevance.csv`, `pool.json` |
| 4. Judge relevance | website → Admin → **Relevance judging** (or edit `relevance.csv`) | `relevance.csv` |
| 5. Retrieval results | `npm run eval:retrieval -- --sensitivity` | `results/retrieval_summary.md` (+ `.json`, `.csv`) |
| 6. Tempo/key labels | fill `reference_bpm` / `reference_key` in `descriptor_labels.csv` | |
| 7. Tempo/key accuracy | `npm run eval:descriptors` | `results/descriptor_summary.md` (+ `.json`, `.csv`) |
| 8. Performance | `npm run eval:benchmark` | `results/benchmark.md` (+ `.json`) |

`results/*.md` contain tables that can be copied into the thesis. Keep the
`.json` files as evidence (they record date, commit, hardware and models).

## Before you start

1. **Real VGGish**: the backend must log `model=VGGISH_TORCHVGGISH`. Note
   whether descriptors use `essentia` or `numpy`.
2. **Remove duplicates**: `npm run assets:hashes`, then delete extra copies.
   Identical files make retrieval look better than it is.
3. **Descriptors for old assets**: `npm run analysis:backfill`.
4. **Tag the library** you evaluate. R2 needs tags on queries and candidates;
   untagged items are ranked on sound only.

## Recommended dataset (realistic for a bachelor thesis)

- **Library:** 100–200 samples from 2–4 free/CC packs or your own
  recordings, mixed: drum loops, bass, keys/pads, melodic loops, one-shots,
  a few FX. Note the source and licence of each pack.
- **Queries:** 20–30, spread over the sample types (e.g. 6 drum loops,
  6 melodic/harmonic loops, 4 bass, 4 one-shots, 4 FX/textures). With
  fewer than ~15 queries the paired tests have little power.
- **Fix everything before judging:** library, queries, weights and code
  version (git commit). Do not change them after judging, or re-judge.

## Relevance scale (write it in the thesis)

| Score | Meaning |
|---|---|
| 2 | Highly relevant: a good alternative for the same musical purpose (similar sound, role and character; would work in the same place in a track) |
| 1 | Partly relevant: shares useful qualities (e.g. same source or role) but differs clearly |
| 0 | Not relevant: would not be used as an alternative |

Judge by listening, with the query in mind, not by title. The judging page
hides titles and shuffles results from all four modes (blind pooling).
Ideally a second person judges a subset (e.g. 5 queries) so agreement can be
reported; if not, state single-assessor judgement as a limitation.

## Metrics

- **Precision@5 / @10**: share of the top 5 / 10 results rated ≥ 1.
- **NDCG@10**: graded, rank-sensitive; gain 2^rel − 1, discount log2(rank+1),
  ideal ranking from all judged items of the query (Järvelin & Kekäläinen, 2002).
- **Paired comparisons** R1→R2 (tags), R2→R3 (tempo), R3→R4 (key), R1→R4:
  mean difference, 95 % bootstrap interval, wins/ties/losses and a two-sided
  paired randomisation test. Report effect sizes first; p-values are
  unstable with few queries.
- **Weight sensitivity**: R4 with acoustic weight 0.3–0.8. Run
  `npm run eval:pool -- --sensitivity` first so those rankings are judged too.
- **Tempo**: Accuracy 1 (±4 %), Accuracy 2 (also ×2, ×½, ×3, ×⅓)
  (Gouyon et al., 2006).
- **Key**: exact accuracy and MIREX weighted score (same 1.0, fifth above 0.5,
  relative 0.3, parallel 0.2) as implemented in mir_eval (Raffel et al., 2014).

## Reference labels for tempo and key

`descriptor_labels.csv` columns: `reference_bpm` (number, `none` for no
steady beat, blank to skip) and `reference_key` (`A:minor`, `C# major`,
`none` for non-tonal, blank to skip). The `filename_*_hint` columns come from
pack filenames and are **only hints**: check by ear (a metronome / tuner app
helps) before copying them. Label at least 30–50 samples, including some
`none` cases (one-shots, drums, FX); they show how often the system invents
a reliable value.

## Benchmark audio

Put 5–10 representative files (short one-shot to longest loop) in
`benchmark_audio/`. They are analysed but not added to the library.

## References

- Gouyon, F., Klapuri, A., Dixon, S., Alonso, M., Tzanetakis, G., Uhle, C., & Cano, P. (2006). An experimental comparison of audio tempo induction algorithms. *IEEE Transactions on Audio, Speech, and Language Processing, 14*(5), 1832–1844.
- Järvelin, K., & Kekäläinen, J. (2002). Cumulated gain-based evaluation of IR techniques. *ACM Transactions on Information Systems, 20*(4), 422–446.
- Raffel, C., McFee, B., Humphrey, E. J., Salamon, J., Nieto, O., Liang, D., & Ellis, D. P. W. (2014). mir_eval: A transparent implementation of common MIR metrics. *Proc. ISMIR*, 367–372.
- Voorhees, E. M., & Harman, D. K. (Eds.). (2005). *TREC: Experiment and evaluation in information retrieval*. MIT Press. (pooling)
