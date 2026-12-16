// =====================================================
// Adds tempo and musical-key descriptors to assets uploaded
// before Batch 3 (or re-analyses all assets with --all).
//
//   npm run analysis:backfill            assets without descriptors
//   npm run analysis:backfill -- --all   re-analyse every asset
//
// Uses the same persistent analysis worker as the upload route,
// so the results are identical to analysing a new upload.
// Embeddings are not changed.
// =====================================================

import "dotenv/config";
import prisma from "../src/config/prisma.js";
import { resolveStoredFile } from "../src/config/paths.js";
import {
    extractDescriptors,
    warmupAnalysisWorker,
    shutdownAnalysisWorker
} from "../src/services/aiEmbedding.service.js";
import { toDescriptorRecord } from "../src/utils/descriptorData.js";

const all = process.argv.includes("--all");

function tally(map, key) {
    map[key] = (map[key] || 0) + 1;
}

try {
    const info = await warmupAnalysisWorker();
    if (!info) {
        throw new Error("Analysis worker could not start.");
    }
    console.log(`Descriptor backend: ${info.descriptorBackend}`);

    const assets = await prisma.audioAsset.findMany({
        where: all ? {} : { descriptor: null },
        select: { sampleId: true, title: true, filePath: true },
        orderBy: { createdAt: "asc" }
    });

    console.log(`Assets to analyse: ${assets.length}${all ? " (all)" : ""}\n`);

    const tempo = {};
    const key = {};
    const missing = [];
    const started = Date.now();

    for (const [index, asset] of assets.entries()) {
        const file = resolveStoredFile(asset.filePath);

        let record;
        try {
            if (!file) throw new Error("stored path outside upload directory");
            record = toDescriptorRecord(await extractDescriptors(file));
        } catch (error) {
            missing.push(`${asset.sampleId}  "${asset.title}"  (${error.message})`);
            continue;
        }

        await prisma.audioDescriptor.upsert({
            where: { assetId: asset.sampleId },
            create: { assetId: asset.sampleId, ...record },
            update: record
        });

        tally(tempo, record.tempoStatus);
        tally(key, record.keyStatus);

        const bpm = record.bpm ? `${record.bpm.toFixed(1)} BPM` : "-";
        const keyLabel = record.keyTonic ? `${record.keyTonic} ${record.keyMode}` : "-";
        console.log(
            `[${index + 1}/${assets.length}] ${asset.title.slice(0, 40).padEnd(40)} ` +
            `tempo ${record.tempoStatus.padEnd(14)} ${bpm.padEnd(10)} ` +
            `key ${record.keyStatus.padEnd(14)} ${keyLabel}`
        );
    }

    console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    console.log("Tempo status:", tempo);
    console.log("Key status:  ", key);

    if (missing.length > 0) {
        console.log(`\nSkipped (file missing or unreadable): ${missing.length}`);
        missing.forEach((line) => console.log(`  ${line}`));
    }
} finally {
    shutdownAnalysisWorker();
    await prisma.$disconnect();
}
