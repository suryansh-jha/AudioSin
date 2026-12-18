// =====================================================
// npm run eval:pool [-- --depth 10] [-- --sensitivity]
// -----------------------------------------------------
// Pooling (as in TREC): for every query, the top-`depth` results of
// R1, R2, R3 and R4 are merged into one set of candidates to judge.
// The set is shuffled (fixed seed) and does NOT show which mode found
// an item, so judgements are blind to the ranking method.
//
// Writes / updates:
//   evaluation/relevance.csv  query_id, asset_id, title, relevance, notes
//   evaluation/pool.json      the same pool for the judging page
//                             (Admin -> Relevance judging)
// Existing judgements are kept. Re-run after adding queries.
// --sensitivity also pools the weight-sensitivity rankings so that
// they can be evaluated without unjudged results.
// =====================================================

import fs from "node:fs";
import {
    prisma, EVAL_FILES, MODES, arg, loadQuerySpecs, resolveQueries,
    loadAllCandidates, rank, loadJudgments, duplicateGroups, fail
} from "./lib.js";
import { sensitivityWeights } from "./sensitivity.js";
import { toCsv, parseCsvObjects } from "../../src/utils/csv.js";
import { seededRandom } from "../../src/utils/stats.js";
import { shutdownAnalysisWorker } from "../../src/services/aiEmbedding.service.js";

const depth = Number(arg("depth", 10));
if (!Number.isInteger(depth) || depth < 1 || depth > 50) fail("--depth must be between 1 and 50.");

function shuffle(items, seed) {
    const random = seededRandom(seed);
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function seedFor(text) {
    let hash = 2166136261;
    for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return hash >>> 0;
}

try {
    const specs = loadQuerySpecs();
    const candidates = await loadAllCandidates();
    if (candidates.length < depth) console.warn(`WARNING: only ${candidates.length} candidates; results will be shorter than ${depth}.`);

    const duplicates = duplicateGroups(candidates);
    if (duplicates.length) {
        console.warn(`WARNING: ${duplicates.length} groups of identical files in the library, e.g. ${duplicates[0].join(" | ")}.`);
        console.warn("         Duplicates inflate Precision@K. Run npm run assets:hashes and delete extra copies first.");
    }

    const queries = await resolveQueries(specs);
    const weightSets = [{ name: "base", weights: undefined }, ...(arg("sensitivity") ? sensitivityWeights() : [])];

    // Existing rows (judged or not) are kept as they are.
    const existingRows = fs.existsSync(EVAL_FILES.relevance)
        ? parseCsvObjects(fs.readFileSync(EVAL_FILES.relevance, "utf8"))
        : [];
    const existing = new Set(existingRows.map((r) => `${r.query_id}|${r.asset_id}`));
    const { byQuery } = loadJudgments({ required: false });

    const rows = [...existingRows];
    const poolJson = [];
    let added = 0;

    for (const q of queries) {
        const found = new Map();
        for (const { weights } of weightSets) {
            for (const mode of MODES) {
                if (weights && mode !== "R4") continue;
                for (const result of rank(q, candidates, mode, { topK: depth, weights })) {
                    found.set(result.id, result.payload.title);
                }
            }
        }

        const items = shuffle([...found.entries()], seedFor(q.id));
        for (const [assetId, title] of items) {
            if (!existing.has(`${q.id}|${assetId}`)) {
                rows.push({ query_id: q.id, asset_id: assetId, title, relevance: "", notes: "" });
                existing.add(`${q.id}|${assetId}`);
                added += 1;
            }
        }

        // The judging page lists every judgeable item of this query.
        const allForQuery = rows.filter((r) => r.query_id === q.id);
        poolJson.push({
            id: q.id,
            type: q.type,
            title: q.title,
            assetId: q.type === "asset" ? q.excludeId : null,
            file: q.type === "file" ? q.spec.file : null,
            note: q.spec.note || "",
            items: allForQuery.map((r) => ({
                assetId: r.asset_id,
                title: r.title,
                relevance: byQuery.get(q.id)?.get(r.asset_id) ?? null
            }))
        });

        console.log(`  ${q.id.padEnd(8)} ${String(found.size).padStart(3)} pooled results  (${q.title})`);
    }

    fs.mkdirSync(EVAL_FILES.results, { recursive: true });
    fs.writeFileSync(EVAL_FILES.relevance, toCsv(rows, ["query_id", "asset_id", "title", "relevance", "notes"]));
    fs.writeFileSync(EVAL_FILES.pool, JSON.stringify({ depth, createdAt: new Date().toISOString(), queries: poolJson }, null, 2));

    const judged = rows.filter((r) => r.relevance !== "").length;
    console.log(`\nPool: ${rows.length} query-result pairs (${added} new, ${judged} already judged).`);
    console.log(`Written: ${EVAL_FILES.relevance}`);
    console.log(`         ${EVAL_FILES.pool}`);
    console.log("Next: judge the pairs in the website (Admin -> Relevance judging) or fill the relevance column (0/1/2).");
} finally {
    shutdownAnalysisWorker();
    await prisma.$disconnect();
}
