// =====================================================
// npm run assets:import -- --dir <folder> --user <email> [--csv <file>] [--dry-run]
// -----------------------------------------------------
// Bulk-imports WAV/MP3/FLAC files (e.g. the evaluation library) through
// the SAME pipeline as the upload page: content validation, duplicate
// check, metadata, VGGish embedding, tempo/key and tags. It bypasses
// only HTTP and the upload rate limit (30 uploads / 10 min per user).
//
// --csv  optional file with columns: filename,title,tags
//        tags = tag keys separated by spaces or "|", e.g.
//        "SOUND_SOURCE:drums FUNCTIONAL_ROLE:rhythm MOOD:dark"
//        Files not listed get the filename as title and no tags.
// The source files are copied; the originals are not changed.
// =====================================================

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import prisma from "../src/config/prisma.js";
import { UPLOAD_DIR } from "../src/config/paths.js";
import { createAudioAsset } from "../src/services/asset.service.js";
import { warmupAnalysisWorker, shutdownAnalysisWorker } from "../src/services/aiEmbedding.service.js";
import { parseCsvObjects } from "../src/utils/csv.js";

const ALLOWED = new Set([".wav", ".mp3", ".flac"]);
const MAX_BYTES = Number(process.env.MAX_FILE_SIZE_MB || 50) * 1024 * 1024;

function arg(name) {
    const i = process.argv.indexOf(`--${name}`);
    if (i === -1) return undefined;
    const v = process.argv[i + 1];
    return v === undefined || v.startsWith("--") ? true : v;
}

function fail(message) {
    console.error(`ERROR: ${message}`);
    process.exit(1);
}

const dir = arg("dir");
const email = arg("user");
const csvFile = arg("csv");
const dryRun = Boolean(arg("dry-run"));

if (typeof dir !== "string" || !fs.existsSync(dir)) fail("--dir <folder> is required and must exist.");
if (typeof email !== "string") fail("--user <email> of an existing account is required.");

const meta = new Map();
if (typeof csvFile === "string") {
    if (!fs.existsSync(csvFile)) fail(`CSV not found: ${csvFile}`);
    for (const row of parseCsvObjects(fs.readFileSync(csvFile, "utf8"))) {
        if (row.filename) meta.set(row.filename, row);
    }
}

try {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user) fail(`No account with email ${email}.`);

    const files = fs.readdirSync(dir)
        .filter((f) => ALLOWED.has(path.extname(f).toLowerCase()))
        .sort();
    console.log(`${files.length} audio file(s) in ${dir}${dryRun ? " (dry run)" : ""}`);

    if (!dryRun && files.length) {
        const info = await warmupAnalysisWorker();
        if (!info) fail("Analysis worker could not start.");
        console.log(`Analysis: model=${info.model}, descriptors=${info.descriptorBackend}\n`);
    }

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const counts = { imported: 0, duplicate: 0, failed: 0 };

    for (const [index, name] of files.entries()) {
        const source = path.join(dir, name);
        const row = meta.get(name) || {};
        const title = (row.title || path.parse(name).name.replace(/[_-]+/g, " ")).trim().slice(0, 200);
        const tags = (row.tags || "").split(/[\s|]+/).filter(Boolean);
        const label = `[${index + 1}/${files.length}] ${name}`;

        const size = fs.statSync(source).size;
        if (size > MAX_BYTES) { console.log(`${label}  SKIPPED (larger than upload limit)`); counts.failed += 1; continue; }
        if (dryRun) { console.log(`${label}  -> "${title}" ${tags.length} tag(s)`); continue; }

        // Same storage naming as the upload middleware.
        const stored = path.join(path.relative(process.cwd(), UPLOAD_DIR) || ".", `${crypto.randomUUID()}${path.extname(name).toLowerCase()}`);
        fs.copyFileSync(source, stored);

        try {
            const asset = await createAudioAsset({
                file: { path: stored, originalname: name, size },
                title,
                tags,
                userId: user.id
            });
            const d = asset.descriptor;
            console.log(`${label}  OK  tempo=${d?.tempoStatus}${d?.bpm ? ` ${d.bpm.toFixed(1)}` : ""}  key=${d?.keyStatus}${d?.keyTonic ? ` ${d.keyTonic} ${d.keyMode}` : ""}  tags=${tags.length}`);
            counts.imported += 1;
        } catch (error) {
            fs.rmSync(stored, { force: true });
            if (error.statusCode === 409) { console.log(`${label}  DUPLICATE (${error.message})`); counts.duplicate += 1; }
            else { console.log(`${label}  FAILED (${error.message})`); counts.failed += 1; }
        }
    }

    console.log(`\nImported ${counts.imported}, duplicates skipped ${counts.duplicate}, failed ${counts.failed}.`);
} finally {
    shutdownAnalysisWorker();
    await prisma.$disconnect();
}
