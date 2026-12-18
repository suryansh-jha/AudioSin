// =====================================================
// npm run eval:retrieval [-- --sensitivity]
// -----------------------------------------------------
// Compares R1-R4 on the same queries, candidates and judgements.
//   Precision@5, Precision@10 (relevance >= 1 counts as relevant)
//   NDCG@10 (graded gain 2^rel - 1, IDCG from all judged items)
// Paired comparisons R2 vs R1, R3 vs R2, R4 vs R3, R4 vs R1:
//   mean difference, wins/ties/losses, paired randomisation test,
//   95 % bootstrap interval.
// Queries without any relevant judged item are excluded (NDCG is
// undefined for them) and listed in the report.
//
// Outputs in evaluation/results/:
//   retrieval_summary.md   tables for Chapter 4
//   retrieval_summary.json all numbers + environment
//   retrieval_per_query.csv
//   retrieval_sensitivity.csv (with --sensitivity)
// =====================================================

import path from "node:path";
import {
    prisma, EVAL_FILES, MODES, arg, loadQuerySpecs, resolveQueries, loadAllCandidates,
    rank, loadJudgments, signalCoverage, duplicateGroups, environment, writeFile, pct, num, fail
} from "./lib.js";
import { sensitivityWeights } from "./sensitivity.js";
import { evaluateRanking } from "../../src/utils/retrievalMetrics.js";
import { mean, pairedComparison } from "../../src/utils/stats.js";
import { toCsv } from "../../src/utils/csv.js";
import { BASE_WEIGHTS } from "../../src/utils/hybridRanking.js";
import { shutdownAnalysisWorker } from "../../src/services/aiEmbedding.service.js";

const METRICS = [["p5", "P@5"], ["p10", "P@10"], ["ndcg10", "NDCG@10"]];
const COMPARISONS = [["R1", "R2", "contextual tags"], ["R2", "R3", "tempo"], ["R3", "R4", "musical key"], ["R1", "R4", "full hybrid"]];

function evaluateSet(queries, candidates, judgments, mode, weights) {
    const perQuery = new Map();
    for (const q of queries) {
        const ranking = rank(q, candidates, mode, { topK: 10, weights }).map((r) => r.id);
        perQuery.set(q.id, evaluateRanking(ranking, judgments.get(q.id), 10));
    }
    return perQuery;
}

try {
    const specs = loadQuerySpecs();
    const { byQuery } = loadJudgments();
    const candidates = await loadAllCandidates();
    const queriesAll = await resolveQueries(specs);

    const excluded = [];
    const queries = queriesAll.filter((q) => {
        const judged = byQuery.get(q.id);
        if (!judged || judged.size === 0) { excluded.push([q.id, "no judgements"]); return false; }
        if (![...judged.values()].some((r) => r >= 1)) { excluded.push([q.id, "no relevant item judged"]); return false; }
        return true;
    });

    if (queries.length === 0) fail("No query has a relevant judged item yet. Judge the pool first.");

    // --- Core comparison ---
    const results = Object.fromEntries(MODES.map((mode) => [mode, evaluateSet(queries, candidates, byQuery, mode)]));

    const summary = Object.fromEntries(MODES.map((mode) => {
        const values = [...results[mode].values()];
        return [mode, {
            p5: mean(values.map((v) => v.p5)),
            p10: mean(values.map((v) => v.p10)),
            ndcg10: mean(values.map((v) => v.ndcg10)),
            unjudgedRate: mean(values.map((v) => v.unjudgedInTop10 / 10))
        }];
    }));

    const comparisons = COMPARISONS.flatMap(([a, b, signal]) => METRICS.map(([metric, label]) => ({
        a, b, signal, metric: label,
        ...pairedComparison(
            queries.map((q) => results[a].get(q.id)[metric]),
            queries.map((q) => results[b].get(q.id)[metric])
        )
    })));

    // --- Per-query CSV ---
    const perQueryRows = queries.map((q) => {
        const row = { query_id: q.id, query: q.title, relevant_judged: [...byQuery.get(q.id).values()].filter((r) => r >= 1).length };
        for (const mode of MODES) {
            const r = results[mode].get(q.id);
            row[`${mode}_P5`] = r.p5.toFixed(3);
            row[`${mode}_P10`] = r.p10.toFixed(3);
            row[`${mode}_NDCG10`] = r.ndcg10.toFixed(3);
            row[`${mode}_unjudged`] = r.unjudgedInTop10;
        }
        return row;
    });

    // --- Sensitivity (R4 weights) ---
    let sensitivity = null;
    if (arg("sensitivity")) {
        sensitivity = sensitivityWeights().map(({ name, weights }) => {
            const values = [...evaluateSet(queries, candidates, byQuery, "R4", weights).values()];
            return {
                setting: name,
                vggish: weights.vggish.toFixed(2),
                context: weights.context.toFixed(3),
                tempo: weights.tempo.toFixed(3),
                key: weights.key.toFixed(3),
                P5: mean(values.map((v) => v.p5)).toFixed(3),
                P10: mean(values.map((v) => v.p10)).toFixed(3),
                NDCG10: mean(values.map((v) => v.ndcg10)).toFixed(3),
                unjudged_in_top10: pct(mean(values.map((v) => v.unjudgedInTop10 / 10)))
            };
        });
    }

    const coverage = signalCoverage(candidates);
    const env = environment();
    const duplicates = duplicateGroups(candidates);
    const queryCoverage = {
        tagged: queries.filter((q) => q.query.tags.length > 0).length,
        reliableTempo: queries.filter((q) => q.query.bpm !== null).length,
        reliableKey: queries.filter((q) => q.query.key !== null).length
    };

    // --- Markdown report ---
    const lines = [];
    lines.push("# Retrieval evaluation: R1-R4", "");
    lines.push(`Generated ${env.date}${env.gitCommit ? `, commit ${env.gitCommit}` : ""}.`, "");
    lines.push("## Setup", "");
    lines.push(`- Queries evaluated: **${queries.length}** of ${queriesAll.length}` +
        (excluded.length ? ` (excluded: ${excluded.map(([id, why]) => `${id}: ${why}`).join("; ")})` : ""));
    lines.push(`- Candidate pool: **${coverage.candidates}** assets with an embedding (query asset excluded per query)`);
    lines.push(`- Candidates with tags / reliable tempo / reliable key: ${pct(coverage.tagged)} / ${pct(coverage.reliableTempo)} / ${pct(coverage.reliableKey)}`);
    lines.push(`- Queries with tags / reliable tempo / reliable key: ${queryCoverage.tagged} / ${queryCoverage.reliableTempo} / ${queryCoverage.reliableKey} of ${queries.length}`);
    lines.push(`- Relevance judgements: ${[...byQuery.values()].reduce((s, m) => s + m.size, 0)} (scale 0/1/2; P@k counts >= 1)`);
    lines.push(`- Base weights (R4): acoustic ${BASE_WEIGHTS.vggish}, tags ${BASE_WEIGHTS.context}, tempo ${BASE_WEIGHTS.tempo}, key ${BASE_WEIGHTS.key}`);
    const fmt = (counts) => Object.entries(counts).map(([k, v]) => `${k} (${v})`).join(", ");
    lines.push(`- Stored embeddings: ${fmt(coverage.embeddingModels)}; stored tempo/key backend: ${fmt(coverage.descriptorBackends)}`);
    if (Object.keys(coverage.embeddingModels).some((m) => m !== "VGGISH_TORCHVGGISH")) {
        lines.push("- **Warning:** not all embeddings come from VGGish. Do not report these numbers as thesis results.");
    }
    if (Object.keys(coverage.descriptorBackends).length > 1) {
        lines.push("- **Warning:** descriptors come from more than one backend. Re-run `npm run analysis:backfill -- --all`.");
    }
    if (duplicates.length) lines.push(`- **Warning:** ${duplicates.length} groups of identical files in the candidate pool.`);
    lines.push("");

    lines.push("## Mean scores", "", "| Mode | Signals | P@5 | P@10 | NDCG@10 | Unjudged in top 10 |", "|---|---|---|---|---|---|");
    const signalNames = { R1: "acoustic", R2: "+ tags", R3: "+ tempo", R4: "+ key" };
    for (const mode of MODES) {
        const s = summary[mode];
        lines.push(`| ${mode} | ${signalNames[mode]} | ${num(s.p5)} | ${num(s.p10)} | ${num(s.ndcg10)} | ${pct(s.unjudgedRate)} |`);
    }
    lines.push("");

    lines.push("## Paired comparisons", "",
        "Difference = second minus first. p: two-sided paired randomisation test. CI: 95 % bootstrap interval of the mean difference.", "",
        "| Comparison | Added signal | Metric | Mean diff | 95 % CI | Wins / ties / losses | p |", "|---|---|---|---|---|---|---|");
    for (const c of comparisons) {
        lines.push(`| ${c.a} → ${c.b} | ${c.signal} | ${c.metric} | ${c.meanDiff >= 0 ? "+" : ""}${num(c.meanDiff)} | [${num(c.ci95[0])}, ${num(c.ci95[1])}] | ${c.wins} / ${c.ties} / ${c.losses} | ${num(c.pValue)} |`);
    }
    lines.push("");

    if (sensitivity) {
        lines.push("## Weight sensitivity (R4)", "",
            "Acoustic weight varied; the rest shared by tags, tempo and key in the ratio 0.20 : 0.15 : 0.15. Unjudged results count as not relevant; run `npm run eval:pool -- --sensitivity` first to judge them.", "",
            "| Acoustic | Tags | Tempo | Key | P@5 | P@10 | NDCG@10 | Unjudged |", "|---|---|---|---|---|---|---|---|");
        for (const s of sensitivity) lines.push(`| ${s.vggish} | ${s.context} | ${s.tempo} | ${s.key} | ${s.P5} | ${s.P10} | ${s.NDCG10} | ${s.unjudged_in_top10} |`);
        lines.push("");
    }

    lines.push("## Interpretation notes", "",
        "- Report results for this dataset and these judgements only; they do not generalise to other libraries.",
        "- With few queries, p-values are unstable. Prefer effect sizes (mean difference, CI) and wins/ties/losses.",
        "- R2-R4 can only change the order where queries and candidates have tags and reliable descriptors (see coverage).",
        "- Unjudged results in the top 10 count as not relevant; a high unjudged share means the pool should be re-built and judged.");

    const dir = EVAL_FILES.results;
    writeFile(path.join(dir, "retrieval_summary.md"), lines.join("\n") + "\n");
    writeFile(path.join(dir, "retrieval_per_query.csv"), toCsv(perQueryRows, Object.keys(perQueryRows[0])));
    writeFile(path.join(dir, "retrieval_summary.json"), JSON.stringify({
        environment: env, queries: queries.length, excluded, coverage, queryCoverage,
        baseWeights: BASE_WEIGHTS, summary, comparisons, sensitivity
    }, null, 2));
    if (sensitivity) writeFile(path.join(dir, "retrieval_sensitivity.csv"), toCsv(sensitivity, Object.keys(sensitivity[0])));

    console.log("\n" + lines.slice(lines.indexOf("## Mean scores"), lines.indexOf("## Paired comparisons")).join("\n"));
} finally {
    shutdownAnalysisWorker();
    await prisma.$disconnect();
}
