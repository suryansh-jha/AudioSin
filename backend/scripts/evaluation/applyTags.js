// =====================================================
// node scripts/evaluation/applyTags.js --csv <file> [--apply]
// -----------------------------------------------------
// Applies reviewed contextual tags to already-imported assets.
// CSV columns: filename,tags[,notes]
//   tags = tag keys separated by spaces or "|", e.g.
//   "SOUND_SOURCE:bass FUNCTIONAL_ROLE:bassline MOOD:dark"
// Tags are validated with the same rules as the upload form
// (vocabulary only, at most 3 per category). For every listed
// file the asset's tags are REPLACED by the tags in the CSV.
// Files not listed are not touched. Without --apply nothing
// is written (dry run).
// =====================================================

import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { validateTagKeys } from "../../src/utils/tags.js";

const argv = process.argv.slice(2);
const arg = (name) => {
    const i = argv.indexOf(`--${name}`);
    if (i < 0) return undefined;
    const v = argv[i + 1];
    return v === undefined || v.startsWith("--") ? true : v;
};

const file = arg("csv");
const apply = arg("apply") === true;

if (typeof file !== "string" || !fs.existsSync(file)) {
    console.error("--csv <file> is required and must exist.");
    process.exit(1);
}

function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
            else if (ch === '"') quoted = false;
            else cell += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ",") { row.push(cell); cell = ""; }
        else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i += 1;
            row.push(cell); cell = "";
            if (row.some((c) => c.trim() !== "")) rows.push(row);
            row = [];
        } else cell += ch;
    }
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    const [header, ...body] = rows;
    const cols = header.map((h) => h.trim().replace(/^\uFEFF/, ""));
    return body.map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? "").trim()])));
}

const prisma = new PrismaClient();

try {
    const rows = parseCsv(fs.readFileSync(file, "utf8"));
    const tagRows = await prisma.contextTag.findMany();
    const tagId = new Map(tagRows.map((t) => [`${t.category}:${t.value}`, t.id]));

    const plan = [];
    const problems = [];

    for (const row of rows) {
        const keys = row.tags.split(/[\s|]+/).filter(Boolean);
        let valid;
        try {
            valid = validateTagKeys(keys);
        } catch (error) {
            problems.push(`${row.filename}: ${error.message}`);
            continue;
        }
        const missing = valid.filter((k) => !tagId.has(k));
        if (missing.length) {
            problems.push(`${row.filename}: tag not in database (restart backend to sync vocabulary): ${missing.join(", ")}`);
            continue;
        }
        const assets = await prisma.audioAsset.findMany({
            where: { originalFilename: row.filename },
            select: { sampleId: true }
        });
        if (assets.length !== 1) {
            problems.push(`${row.filename}: ${assets.length} matching assets (expected exactly 1)`);
            continue;
        }
        plan.push({ filename: row.filename, assetId: assets[0].sampleId, keys: valid });
    }

    for (const p of plan) console.log(`${apply ? "APPLY" : "dry-run"}  ${p.filename}  ->  ${p.keys.join(" ")}`);
    console.log(`\n${plan.length} asset(s) ready, ${problems.length} problem(s).`);
    for (const p of problems) console.log(`  PROBLEM ${p}`);

    if (problems.length) {
        console.log("\nNothing written. Fix the problems above and run again.");
        process.exitCode = 1;
    } else if (!apply) {
        console.log("\nDry run only. Re-run with --apply to write the tags.");
    } else {
        await prisma.$transaction(plan.flatMap((p) => [
            prisma.assetTag.deleteMany({ where: { assetId: p.assetId } }),
            prisma.assetTag.createMany({ data: p.keys.map((k) => ({ assetId: p.assetId, tagId: tagId.get(k) })) })
        ]));
        console.log(`\nTags written for ${plan.length} asset(s).`);
    }
} finally {
    await prisma.$disconnect();
}
