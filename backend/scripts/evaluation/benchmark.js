// =====================================================
// npm run eval:benchmark [-- --audio-dir evaluation/benchmark_audio] [-- --repeat 5]
// -----------------------------------------------------
// Characterises performance (QR-02) on the current machine:
//  1. Analysis time per file, split into the upload stages:
//     content validation (FFmpeg decode), metadata (FFprobe),
//     embedding + tempo/key (persistent worker).
//     Uses every WAV/MP3/FLAC in --audio-dir (default:
//     evaluation/benchmark_audio). Files are not added to the library.
//  2. Retrieval latency per ranking mode (R1-R4) for the queries in
//     queries.json: loading candidates from the database + ranking,
//     repeated --repeat times.
//  3. Worker start-up time (model loading, once per server start).
// Reports median, 95th percentile, min and max with the hardware.
// Outputs: evaluation/results/benchmark.md / .json
// =====================================================

import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import {
    prisma, EVAL_FILES, MODES, arg, loadQuerySpecs, resolveQueries, rank, environment, writeFile, num, fail
} from "./lib.js";
import { resolveEvalFile } from "../../src/config/evaluation.js";
import { loadCandidates } from "../../src/services/similarity.service.js";
import { validateAudioContent } from "../../src/services/audioValidation.service.js";
import { extractAudioMetadata } from "../../src/services/audioMetadata.service.js";
import { analyzeAudio, warmupAnalysisWorker, shutdownAnalysisWorker } from "../../src/services/aiEmbedding.service.js";
import { median, percentile } from "../../src/utils/stats.js";

const repeat = Number(arg("repeat", 5));
if (!Number.isInteger(repeat) || repeat < 1 || repeat > 100) fail("--repeat must be between 1 and 100.");

const describe = (values) => ({
    n: values.length,
    median: median(values),
    p95: percentile(values, 0.95),
    min: values.length ? Math.min(...values) : null,
    max: values.length ? Math.max(...values) : null
});

async function time(fn) {
    const start = performance.now();
    await fn();
    return performance.now() - start;
}

try {
    const startup = await time(warmupAnalysisWorker);
    const env = environment();
    if (!env.embeddingModel) fail("Analysis worker could not start.");

    // ---- 1. Analysis ----
    const audioDirArg = arg("audio-dir", "benchmark_audio");
    const audioDir = path.isAbsolute(audioDirArg) ? audioDirArg : resolveEvalFile(audioDirArg) ?? path.resolve(audioDirArg);
    const files = fs.existsSync(audioDir)
        ? fs.readdirSync(audioDir).filter((f) => /\.(wav|mp3|flac)$/i.test(f)).map((f) => path.join(audioDir, f))
        : [];

    const stages = { validate: [], metadata: [], analysis: [], total: [] };
    const perFile = [];
    for (const file of files) {
        let duration = null;
        for (let i = 0; i < repeat; i += 1) {
            const v = await time(() => validateAudioContent(file));
            let meta;
            const m = await time(async () => { meta = await extractAudioMetadata(file); });
            const a = await time(() => analyzeAudio(file));
            duration = meta.duration;
            stages.validate.push(v); stages.metadata.push(m); stages.analysis.push(a); stages.total.push(v + m + a);
            if (i === repeat - 1) perFile.push({ file: path.basename(file), duration, total: v + m + a });
        }
    }

    // ---- 2. Retrieval ----
    const retrieval = {};
    let queryCount = 0;
    if (fs.existsSync(EVAL_FILES.queries)) {
        const queries = await resolveQueries(loadQuerySpecs());
        queryCount = queries.length;
        for (const mode of MODES) {
            const times = [];
            for (const q of queries) {
                for (let i = 0; i < repeat; i += 1) {
                    times.push(await time(async () => {
                        const candidates = await loadCandidates({}, q.excludeId);
                        rank({ ...q, excludeId: null }, candidates, mode, { topK: 10 });
                    }));
                }
            }
            retrieval[mode] = describe(times);
        }
    }
    const libraryCount = await prisma.audioAsset.count({ where: { embedding: { not: null } } });

    // ---- Report ----
    const ms = (v) => (v === null ? "n/a" : `${num(v, 0)} ms`);
    const L = ["# Performance benchmark", "", `Generated ${env.date}${env.gitCommit ? `, commit ${env.gitCommit}` : ""}.`, "",
        "## Environment", "",
        `- CPU: ${env.cpu}; memory: ${env.memoryGb} GB; ${env.platform}; Node ${env.node}`,
        `- Embedding model: ${env.embeddingModel}; descriptor backend: ${env.descriptorBackend}`,
        `- Library size: ${libraryCount} assets with embeddings; repetitions: ${repeat}`, "",
        `Analysis worker start-up (model loading, once per server start): **${ms(startup)}**`, ""];

    if (files.length) {
        L.push("## Upload analysis time per file", "", `${files.length} file(s) from \`${audioDirArg}\`, durations ${num(Math.min(...perFile.map((f) => f.duration)), 1)}–${num(Math.max(...perFile.map((f) => f.duration)), 1)} s.`, "",
            "| Stage | Median | 95th pct | Min | Max |", "|---|---|---|---|---|");
        for (const [name, label] of [["validate", "Content validation (FFmpeg decode)"], ["metadata", "Metadata (FFprobe)"], ["analysis", "Embedding + tempo/key (worker)"], ["total", "**Total**"]]) {
            const d = describe(stages[name]);
            L.push(`| ${label} | ${ms(d.median)} | ${ms(d.p95)} | ${ms(d.min)} | ${ms(d.max)} |`);
        }
        L.push("", "Hashing, file storage and the database transaction are not included; the backend logs the full time per upload (`[Upload] ... processed in N ms`).", "");
    } else {
        L.push(`No audio files found in \`${audioDirArg}\`; analysis timing skipped. Put a few representative WAV/MP3/FLAC files there.`, "");
    }

    if (queryCount) {
        L.push("## Retrieval latency per query", "", `${queryCount} queries × ${repeat} repetitions; includes loading candidates from the database and ranking (no HTTP).`, "",
            "| Mode | Median | 95th pct | Min | Max |", "|---|---|---|---|---|");
        for (const mode of MODES) {
            const d = retrieval[mode];
            L.push(`| ${mode} | ${ms(d.median)} | ${ms(d.p95)} | ${ms(d.min)} | ${ms(d.max)} |`);
        }
        L.push("", "Ranking compares the query with every candidate (linear scan), so latency grows with library size.");
    }

    writeFile(path.join(EVAL_FILES.results, "benchmark.md"), L.join("\n") + "\n");
    writeFile(path.join(EVAL_FILES.results, "benchmark.json"), JSON.stringify({
        environment: env, startupMs: startup, repeat, libraryCount,
        analysis: Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, describe(v)])), perFile, retrieval
    }, null, 2));
    console.log("\n" + L.join("\n"));
} finally {
    shutdownAnalysisWorker();
    await prisma.$disconnect();
}
