// Relevance judging for the evaluation (admin only).
// Reads evaluation/pool.json (built by npm run eval:pool) and stores each
// judgement in evaluation/relevance.csv, which the evaluation scripts read.

import fs from "node:fs/promises";
import path from "node:path";

import { EVAL_FILES, resolveEvalFile } from "../config/evaluation.js";
import { parseCsvObjects, toCsv } from "../utils/csv.js";
import { httpError } from "../utils/httpError.js";
import { AUDIO_CONTENT_TYPES } from "../config/paths.js";

const COLUMNS = ["query_id", "asset_id", "title", "relevance", "notes"];

async function readText(file, missingMessage) {
    try {
        return await fs.readFile(file, "utf8");
    } catch (error) {
        if (error.code === "ENOENT") throw httpError(404, missingMessage);
        throw error;
    }
}

async function readPool() {
    const text = await readText(EVAL_FILES.pool, "No evaluation pool yet. Run: cd backend && npm run eval:pool");
    return JSON.parse(text);
}

async function readRows() {
    const text = await readText(EVAL_FILES.relevance, "evaluation/relevance.csv not found. Run npm run eval:pool.");
    return parseCsvObjects(text);
}

// Pool with the CURRENT judgements from relevance.csv (the CSV may also be
// edited by hand), shuffled order kept from pool.json.
export async function getPool() {
    const [pool, rows] = await Promise.all([readPool(), readRows()]);
    const relevance = new Map(rows.map((r) => [`${r.query_id}|${r.asset_id}`, r.relevance]));

    const queries = pool.queries.map((q) => ({
        ...q,
        items: q.items.map((item) => {
            const value = relevance.get(`${q.id}|${item.assetId}`);
            return { ...item, relevance: value === "" || value === undefined ? null : Number(value) };
        })
    }));

    const items = queries.flatMap((q) => q.items);
    return {
        depth: pool.depth,
        createdAt: pool.createdAt,
        total: items.length,
        judged: items.filter((i) => i.relevance !== null).length,
        queries
    };
}

// Writes are queued so fast clicks never overwrite each other.
let writeQueue = Promise.resolve();

export function saveJudgment(queryId, assetId, relevance) {
    if (![0, 1, 2, null].includes(relevance)) {
        return Promise.reject(httpError(400, "relevance must be 0, 1, 2 or null."));
    }

    const task = writeQueue.then(async () => {
        const rows = await readRows();
        const row = rows.find((r) => r.query_id === queryId && r.asset_id === assetId);
        if (!row) throw httpError(404, "This query/result pair is not in relevance.csv.");

        row.relevance = relevance === null ? "" : String(relevance);

        // Write to a temporary file first, then replace (no half-written CSV).
        const temporary = `${EVAL_FILES.relevance}.tmp`;
        await fs.writeFile(temporary, toCsv(rows, COLUMNS));
        await fs.rename(temporary, EVAL_FILES.relevance);

        return { queryId, assetId, relevance };
    });

    writeQueue = task.catch(() => {});
    return task;
}

// Audio of a file-based query (asset queries use the normal stream route).
export async function getQueryAudioPath(queryId) {
    const pool = await readPool();
    const query = pool.queries.find((q) => q.id === queryId);
    if (!query || query.type !== "file") throw httpError(404, "No query recording with this id.");

    const file = resolveEvalFile(query.file);
    if (!file) throw httpError(404, "Query recording not found.");
    await fs.access(file).catch(() => { throw httpError(404, "Query recording not found."); });

    return { file, contentType: AUDIO_CONTENT_TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" };
}
