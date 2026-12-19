// node scripts/evaluation/fillPackLabels.mjs
// Fills reference_bpm / reference_key in evaluation/descriptor_labels.csv
// from the MusicRadar pack's own labels (folder/filename). Other assets
// stay blank and are skipped by eval:descriptors.
import "dotenv/config";
import fs from "node:fs";
import prisma from "../../src/config/prisma.js";
import { parseCsvObjects } from "../../src/utils/csv.js";

const FILE = "evaluation/descriptor_labels.csv";
const BASS = /_Bass[A-Z]_(\d{2,3})_([A-G][#b]?)(min)?\.wav$/i;
const BEAT = /_Beat[A-Z]_(\d{2,3})_/i;
const quote = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const rows = parseCsvObjects(fs.readFileSync(FILE, "utf8"));
const cols = Object.keys(rows[0]);
for (const c of ["reference_bpm", "reference_key", "notes"]) {
    if (!cols.includes(c)) cols.push(c);
}
const counts = { bassLoops: 0, drumLoops: 0, oneShots: 0, otherPacksSkipped: 0 };

try {
    const assets = await prisma.audioAsset.findMany({ select: { sampleId: true, originalFilename: true } });
    const nameById = new Map(assets.map((a) => [a.sampleId, a.originalFilename]));

    for (const row of rows) {
        const name = nameById.get(row.sample_id) || "";
        if (!name.startsWith("M1-")) {
            counts.otherPacksSkipped += 1;
            continue;
        }
        let m = name.match(BASS);
        if (m) {
            const tonic = m[2].charAt(0).toUpperCase() + m[2].slice(1);
            row.reference_bpm = m[1];
            row.reference_key = `${tonic}:${m[3] ? "minor" : "major"}`;
            row.notes = "pack label (folder and filename); no min suffix read as major";
            counts.bassLoops += 1;
            continue;
        }
        m = name.match(BEAT);
        if (m) {
            row.reference_bpm = m[1];
            row.reference_key = "none";
            row.notes = "pack label (folder and filename); drums only so no key";
            counts.drumLoops += 1;
            continue;
        }
        row.reference_bpm = "none";
        row.reference_key = "";
        row.notes = "one-shot: no steady beat";
        counts.oneShots += 1;
    }

    const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => quote(r[c])).join(","))];
    fs.writeFileSync(FILE, lines.join("\n") + "\n");
    console.log(counts);
} finally {
    await prisma.$disconnect();
}