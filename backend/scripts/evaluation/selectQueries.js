// =====================================================
// node scripts/evaluation/selectQueries.js [--per "Bass:4,GH:6,BLBC95:4,BLBC75:6"] [--seed 2026]
// -----------------------------------------------------
// Experiment 2 (mixed library): draws query assets at random,
// with a fixed seed, from the 90 evaluation samples listed in
// evaluation/external_reference.csv, stratified by sample group.
// Writes evaluation/queries.json (ids m01, m02, ...).
// The candidate pool is the whole library, as in experiment 1.
// =====================================================

import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { seededRandom } from "../../src/utils/stats.js";

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i < 0 ? d : argv[i + 1]; };

const seed = Number(arg("seed", 2026));
const per = Object.fromEntries(
    String(arg("per", "Bass:4,GH:6,BLBC95:4,BLBC75:6")).split(",").map((s) => {
        const [g, n] = s.split(":"); return [g.trim(), Number(n)];
    })
);

const EVAL_DIR = path.resolve("evaluation");
const refFile = path.join(EVAL_DIR, "external_reference.csv");
const outFile = path.join(EVAL_DIR, "queries.json");

const group = (f) =>
    f.startsWith("Bass_") ? "Bass" :
    f.startsWith("Loop_") ? "GH" :
    /_95[-_]/.test(f) ? "BLBC95" : "BLBC75";

const files = fs.readFileSync(refFile, "utf8").trim().split(/\r?\n/).slice(1)
    .map((line) => line.match(/^"?([^",]+\.wav)"?/i)?.[1]).filter(Boolean);

const prisma = new PrismaClient();
try {
    const assets = await prisma.audioAsset.findMany({
        where: { originalFilename: { in: files } },
        select: { sampleId: true, originalFilename: true, title: true }
    });
    if (assets.length !== files.length) {
        console.warn(`Warning: ${assets.length} assets found for ${files.length} reference files.`);
    }

    const byGroup = {};
    for (const a of assets.sort((x, y) => x.originalFilename.localeCompare(y.originalFilename))) {
        (byGroup[group(a.originalFilename)] ||= []).push(a);
    }

    const random = seededRandom(seed);
    const picked = [];
    for (const [g, n] of Object.entries(per)) {
        const pool = [...(byGroup[g] || [])];
        for (let i = pool.length - 1; i > 0; i -= 1) {
            const j = Math.floor(random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        if (pool.length < n) console.warn(`Group ${g}: only ${pool.length} available.`);
        picked.push(...pool.slice(0, n).map((a) => ({ ...a, g })));
    }

    const queries = picked.map((a, i) => ({
        id: `m${String(i + 1).padStart(2, "0")}`,
        assetId: a.sampleId,
        note: `${a.g} - ${a.originalFilename}`
    }));

    fs.writeFileSync(outFile, JSON.stringify(queries, null, 2) + "\n");
    console.log(`Seed ${seed}. Wrote ${queries.length} queries to ${outFile}:`);
    for (const q of queries) console.log(`  ${q.id}  ${q.note}`);
} finally {
    await prisma.$disconnect();
}
