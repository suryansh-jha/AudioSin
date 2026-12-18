// Shared helpers for the evaluation scripts. Rankings are produced with
// the same functions as the website (loadCandidates + rankCandidates).

import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import { execFileSync } from "node:child_process";

import prisma from "../../src/config/prisma.js";
import { EVAL_FILES, resolveEvalFile } from "../../src/config/evaluation.js";
import { ASSET_INCLUDE } from "../../src/services/asset.service.js";
import { loadCandidates, toRankable, analyzeQueryFile } from "../../src/services/similarity.service.js";
import { warmupAnalysisWorker, getAnalysisWorkerInfo } from "../../src/services/aiEmbedding.service.js";
import { rankCandidates, BASE_WEIGHTS } from "../../src/utils/hybridRanking.js";
import { parseCsvObjects } from "../../src/utils/csv.js";
import { hashFile } from "../../src/utils/fileHash.js";

export { prisma, EVAL_FILES };
export const MODES = ["R1", "R2", "R3", "R4"];

export function arg(name, fallback = undefined) {
    const index = process.argv.indexOf(`--${name}`);
    if (index === -1) return fallback;
    const value = process.argv[index + 1];
    return value === undefined || value.startsWith("--") ? true : value;
}

export function fail(message) {
    console.error(`\nERROR: ${message}`);
    process.exit(1);
}

export function readJson(file, what) {
    if (!fs.existsSync(file)) fail(`${what} not found: ${file}`);
    try {
        return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
        fail(`${what} is not valid JSON (${error.message}).`);
    }
}

export function writeFile(file, content) {
    fs.mkdirSync(EVAL_FILES.results, { recursive: true });
    fs.writeFileSync(file, content);
    console.log(`  wrote ${file}`);
}

// ---------------- Queries ----------------

// queries.json: [{ "id": "q01", "assetId": "<sampleId>" },
//                { "id": "q02", "file": "queries/loop.wav", "tags": ["SOUND_SOURCE:drums"] }]
export function loadQuerySpecs() {
    const specs = readJson(EVAL_FILES.queries, "Query file (evaluation/queries.json)");
    if (!Array.isArray(specs) || specs.length === 0) fail("queries.json must be a non-empty array.");

    const ids = new Set();
    for (const spec of specs) {
        if (!spec.id || typeof spec.id !== "string") fail("Every query needs a text id.");
        if (ids.has(spec.id)) fail(`Duplicate query id: ${spec.id}`);
        ids.add(spec.id);
        if (!spec.assetId === !spec.file) fail(`Query ${spec.id}: give exactly one of "assetId" or "file".`);
    }
    return specs;
}

// Resolves query specs into rankable queries.
//  asset query: the asset is excluded from its own candidate pool
//  file query:  analysed like an uploaded recording; if the file is
//               byte-identical to a library asset, that asset is excluded
export async function resolveQueries(specs) {
    const needsWorker = specs.some((s) => s.file);
    if (needsWorker) {
        const info = await warmupAnalysisWorker();
        if (!info) fail("Analysis worker could not start (needed for file queries).");
    }

    const resolved = [];
    for (const spec of specs) {
        if (spec.assetId) {
            const asset = await prisma.audioAsset.findUnique({
                where: { sampleId: spec.assetId }, include: ASSET_INCLUDE
            });
            if (!asset) fail(`Query ${spec.id}: asset ${spec.assetId} not found.`);
            if (!Array.isArray(asset.embedding?.vector)) fail(`Query ${spec.id}: asset has no embedding.`);
            resolved.push({
                id: spec.id, type: "asset", title: asset.title, excludeId: asset.sampleId,
                contentHash: asset.contentHash, query: toRankable(asset), spec
            });
        } else {
            const file = resolveEvalFile(spec.file);
            if (!file || !fs.existsSync(file)) fail(`Query ${spec.id}: file not found inside evaluation/: ${spec.file}`);
            const contentHash = await hashFile(file);
            const twin = await prisma.audioAsset.findFirst({ where: { contentHash }, select: { sampleId: true, title: true } });
            if (twin) console.warn(`  note: query ${spec.id} is identical to library asset "${twin.title}"; it is excluded.`);
            const { query } = await analyzeQueryFile(file, spec.tags || []);
            resolved.push({
                id: spec.id, type: "file", title: spec.file, excludeId: twin?.sampleId ?? null,
                contentHash, query, spec
            });
        }
    }
    return resolved;
}

// ---------------- Ranking ----------------

export async function loadAllCandidates() {
    return loadCandidates({});
}

export function rank(resolvedQuery, candidates, mode, { topK = 10, weights = BASE_WEIGHTS } = {}) {
    const pool = candidates.filter((c) => c.id !== resolvedQuery.excludeId);
    return rankCandidates(resolvedQuery.query, pool, { mode, topK, weights });
}

// Groups of byte-identical assets (should be removed before evaluating).
export function duplicateGroups(candidates) {
    const groups = new Map();
    for (const c of candidates) {
        const hash = c.payload.contentHash;
        if (!hash) continue;
        if (!groups.has(hash)) groups.set(hash, []);
        groups.get(hash).push(c.payload.title);
    }
    return [...groups.values()].filter((g) => g.length > 1);
}

// Share of candidates that can contribute each signal.
function countBy(values) {
    const counts = {};
    for (const value of values) counts[value ?? "unknown"] = (counts[value ?? "unknown"] || 0) + 1;
    return counts;
}

export function signalCoverage(candidates) {
    const n = candidates.length || 1;
    return {
        candidates: candidates.length,
        // Which model / backend produced the STORED data being evaluated.
        embeddingModels: countBy(candidates.map((c) => c.payload.embedding?.model)),
        descriptorBackends: countBy(candidates.map((c) => c.payload.descriptor?.analysisBackend)),
        tagged: candidates.filter((c) => c.tags.length > 0).length / n,
        reliableTempo: candidates.filter((c) => c.bpm !== null).length / n,
        reliableKey: candidates.filter((c) => c.key !== null).length / n
    };
}

// ---------------- Judgements ----------------

// relevance.csv: query_id, asset_id, title, relevance (0/1/2, blank = unjudged)
export function loadJudgments({ required = true } = {}) {
    if (!fs.existsSync(EVAL_FILES.relevance)) {
        if (required) fail("evaluation/relevance.csv not found. Run npm run eval:pool first.");
        return { byQuery: new Map(), rows: [] };
    }
    const rows = parseCsvObjects(fs.readFileSync(EVAL_FILES.relevance, "utf8"));
    const byQuery = new Map();
    for (const [index, row] of rows.entries()) {
        if (!row.query_id || !row.asset_id) fail(`relevance.csv line ${index + 2}: query_id and asset_id are required.`);
        if (row.relevance === "") continue;
        if (!["0", "1", "2"].includes(row.relevance)) fail(`relevance.csv line ${index + 2}: relevance must be 0, 1, 2 or blank.`);
        if (!byQuery.has(row.query_id)) byQuery.set(row.query_id, new Map());
        byQuery.get(row.query_id).set(row.asset_id, Number(row.relevance));
    }
    return { byQuery, rows };
}

// ---------------- Environment ----------------

export function environment() {
    let commit = null;
    try {
        commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch { /* not a git checkout */ }

    const worker = getAnalysisWorkerInfo();
    return {
        date: new Date().toISOString(),
        gitCommit: commit,
        node: process.version,
        platform: `${os.type()} ${os.release()} (${os.arch()})`,
        cpu: `${os.cpus()[0]?.model ?? "unknown"} x${os.cpus().length}`,
        memoryGb: Math.round(os.totalmem() / 1e9),
        embeddingModel: worker?.model ?? null,
        descriptorBackend: worker?.descriptorBackend ?? null
    };
}

export const pct = (v) => (v === null || v === undefined ? "n/a" : `${(v * 100).toFixed(1)} %`);
export const num = (v, d = 3) => (v === null || v === undefined ? "n/a" : Number(v).toFixed(d));
