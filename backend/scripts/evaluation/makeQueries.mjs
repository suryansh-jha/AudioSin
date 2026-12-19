// node scripts/evaluation/makeQueries.mjs  -> evaluation/queries.json
// Stratified query set from the MusicRadar pack (import IDs "M1-").
import "dotenv/config";
import fs from "node:fs";
import prisma from "../../src/config/prisma.js";
import { parseCsvObjects } from "../../src/utils/csv.js";

const manifest = parseCsvObjects(fs.readFileSync("evaluation/library/manifest.csv", "utf8"));
const pathById = new Map(manifest.map((r) => [r.id, r.rel_path]));

function groupOf(relPath) {
    if (/_Beat[A-Z]_\d/i.test(relPath)) return "Drum loop";
    if (/_Bass[A-Z]_\d/i.test(relPath)) return "Bass loop";
    if (/bass multisamples/i.test(relPath)) return "Bass one-shot";
    if (/synth one shots/i.test(relPath)) return "Synth one-shot";
    return null;
}

const PLAN = [["Drum loop", 7], ["Bass loop", 7], ["Bass one-shot", 4], ["Synth one-shot", 4]];

try {
    const assets = await prisma.audioAsset.findMany({
        where: { originalFilename: { startsWith: "M1-" } },
        select: { sampleId: true, title: true, originalFilename: true },
        orderBy: { originalFilename: "asc" }
    });

    const groups = {};
    for (const a of assets) {
        const id = a.originalFilename.split(" ")[0];
        const g = groupOf(pathById.get(id) || "");
        if (g) (groups[g] ||= []).push(a);
    }

    const out = [];
    for (const [group, n] of PLAN) {
        const list = groups[group] || [];
        const step = Math.floor(list.length / n);
        if (step < 1) throw new Error(`Not enough items in ${group}: ${list.length}`);
        for (let i = 0; i < n; i += 1) {
            const a = list[i * step + ((i * 2) % step)];
            out.push({ id: `q${String(out.length + 1).padStart(2, "0")}`, assetId: a.sampleId, note: `${group} - ${a.title}` });
        }
    }

    fs.writeFileSync("evaluation/queries.json", JSON.stringify(out, null, 2) + "\n");
    for (const q of out) console.log(q.id, q.note);
    console.log(`Wrote evaluation/queries.json with ${out.length} queries`);
} finally {
    await prisma.$disconnect();
}