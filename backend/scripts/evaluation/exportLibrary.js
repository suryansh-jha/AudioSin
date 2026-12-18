// =====================================================
// npm run eval:library [-- --labels-template]
// -----------------------------------------------------
// Writes evaluation/library.csv: every asset with its id, title,
// tags, stored tempo/key and duplicate group. Use it to choose
// queries (copy sample ids into queries.json).
//
// --labels-template creates or extends evaluation/descriptor_labels.csv
// with BPM/key HINTS taken from the original filenames. Existing rows and
// labels are never changed; assets added later are appended. Check each
// hint by ear, then fill reference_bpm / reference_key.
// =====================================================

import fs from "node:fs";
import { prisma, EVAL_FILES, arg } from "./lib.js";
import { ASSET_INCLUDE } from "../../src/services/asset.service.js";
import { formatAssetTags } from "../../src/utils/tags.js";
import { toCsv, parseCsvObjects } from "../../src/utils/csv.js";
import { bpmHint, keyHint } from "../../src/utils/filenameHints.js";

try {
    const assets = await prisma.audioAsset.findMany({ include: ASSET_INCLUDE, orderBy: { createdAt: "asc" } });

    const groups = new Map();
    assets.forEach((a) => a.contentHash && groups.set(a.contentHash, [...(groups.get(a.contentHash) || []), a.sampleId]));
    const groupNumber = new Map([...groups.values()].filter((g) => g.length > 1).map((g, i) => [g.join(), i + 1]));

    const rows = assets.map((a) => {
        const d = a.descriptor;
        const group = a.contentHash ? groups.get(a.contentHash) : null;
        return {
            sample_id: a.sampleId,
            title: a.title,
            original_filename: a.originalFilename,
            duration_s: a.duration.toFixed(2),
            has_embedding: Array.isArray(a.embedding?.vector) ? "yes" : "no",
            tags: formatAssetTags(a.tags).map((t) => t.key).join(" "),
            tempo_status: d?.tempoStatus ?? "NOT_ANALYSED",
            bpm: d?.bpm?.toFixed(1) ?? "",
            key_status: d?.keyStatus ?? "NOT_ANALYSED",
            key: d?.keyTonic ? `${d.keyTonic}:${d.keyMode}` : "",
            duplicate_group: group && group.length > 1 ? groupNumber.get(group.join()) : ""
        };
    });

    fs.mkdirSync(EVAL_FILES.results, { recursive: true });
    fs.writeFileSync(EVAL_FILES.library, toCsv(rows, Object.keys(rows[0] || { sample_id: "" })));
    console.log(`Library: ${rows.length} assets -> ${EVAL_FILES.library}`);

    const duplicates = rows.filter((r) => r.duplicate_group !== "").length;
    if (duplicates) console.warn(`WARNING: ${duplicates} assets are exact duplicates (see duplicate_group). Remove extra copies before evaluating.`);

    if (arg("labels-template")) {
        const columns = ["sample_id", "title", "reference_bpm", "reference_key", "filename_bpm_hint", "filename_key_hint", "notes"];
        const existing = fs.existsSync(EVAL_FILES.labels)
            ? parseCsvObjects(fs.readFileSync(EVAL_FILES.labels, "utf8"))
            : [];
        const known = new Set(existing.map((row) => row.sample_id));

        // Existing rows (and your labels) are kept; only new assets are added.
        const added = assets
            .filter((a) => !known.has(a.sampleId))
            .map((a) => ({
                sample_id: a.sampleId,
                title: a.title,
                reference_bpm: "",
                reference_key: "",
                filename_bpm_hint: bpmHint(a.originalFilename) ?? "",
                filename_key_hint: keyHint(a.originalFilename) ?? "",
                notes: ""
            }));

        fs.writeFileSync(EVAL_FILES.labels, toCsv([...existing, ...added], columns));
        const hinted = added.filter((l) => l.filename_bpm_hint !== "" || l.filename_key_hint !== "").length;
        console.log(`Labels: ${existing.length} existing rows kept, ${added.length} added (${hinted} with filename hints) -> ${EVAL_FILES.labels}`);
    }
} finally {
    await prisma.$disconnect();
}
