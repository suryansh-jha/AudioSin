// =====================================================
// npm run eval:descriptors
// -----------------------------------------------------
// Compares stored tempo/key estimates with reference labels in
// evaluation/descriptor_labels.csv:
//   sample_id, title, reference_bpm, reference_key, ..., notes
//   reference_bpm : number, "none" (no steady beat) or blank (skip)
//   reference_key : "A:minor" / "C# major", "none" (not tonal) or blank
//
// Tempo: Accuracy 1 (+-4 %) and Accuracy 2 (also 2x, 1/2, 3x, 1/3x).
// Key:   exact accuracy and MIREX weighted score.
// Reported for (a) reliable estimates only (status AVAILABLE),
// (b) all estimates regardless of status, (c) end-to-end, where
// missing/unreliable counts as a miss. "none" labels show how often
// a reliable value is invented for non-rhythmic / non-tonal audio.
// A threshold table shows coverage vs accuracy for other thresholds.
//
// Outputs: evaluation/results/descriptor_summary.md / .json,
//          descriptor_per_item.csv
// =====================================================

import fs from "node:fs";
import path from "node:path";
import { prisma, EVAL_FILES, environment, writeFile, pct, num, fail } from "./lib.js";
import { parseCsvObjects, toCsv } from "../../src/utils/csv.js";
import { parseKey, formatKey } from "../../src/utils/musicKey.js";
import { tempoAccuracy1, tempoAccuracy2, keyRelation, MIREX_KEY_SCORES } from "../../src/utils/descriptorMetrics.js";
import { mean, median } from "../../src/utils/stats.js";

if (!fs.existsSync(EVAL_FILES.labels)) {
    fail("evaluation/descriptor_labels.csv not found. Create it with npm run eval:library -- --labels-template");
}

const share = (items, test) => (items.length ? items.filter(test).length / items.length : null);

// For a range of thresholds: how many labelled estimates stay "reliable"
// (coverage), how accurate they are, and how many items labelled "none"
// (no beat / not tonal) would still wrongly be reliable.
function thresholdTable(items, score, correct, noneItems = []) {
    const values = [...new Set([...items, ...noneItems].map(score).filter((v) => v !== null && v !== undefined)
        .map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
    if (values.length === 0) return [];
    const steps = Math.min(10, values.length);
    const thresholds = [...new Set(Array.from({ length: steps }, (_, i) =>
        values[Math.round((i / Math.max(steps - 1, 1)) * (values.length - 1))]))];
    return thresholds.map((t) => {
        const kept = items.filter((i) => score(i) !== null && score(i) >= t);
        const falseKept = noneItems.filter((i) => score(i) !== null && score(i) >= t);
        return {
            threshold: t,
            coverage: items.length ? kept.length / items.length : null,
            accuracy: share(kept, correct),
            kept: kept.length,
            noneStillReliable: noneItems.length ? falseKept.length / noneItems.length : null
        };
    });
}

try {
    const labels = parseCsvObjects(fs.readFileSync(EVAL_FILES.labels, "utf8"));
    const ids = labels.map((l) => l.sample_id).filter(Boolean);
    const assets = await prisma.audioAsset.findMany({
        where: { sampleId: { in: ids } },
        select: { sampleId: true, title: true, duration: true, descriptor: true }
    });
    const byId = new Map(assets.map((a) => [a.sampleId, a]));

    const tempoItems = [];
    const tempoNone = [];
    const keyItems = [];
    const keyNone = [];
    const perItem = [];
    const problems = [];

    for (const [index, label] of labels.entries()) {
        const line = index + 2;
        const asset = byId.get(label.sample_id);
        if (!label.sample_id) continue;
        if (!asset) { problems.push(`line ${line}: unknown sample_id ${label.sample_id}`); continue; }
        const d = asset.descriptor;
        if (!d) { problems.push(`line ${line}: "${asset.title}" has no descriptors (run npm run analysis:backfill)`); continue; }

        const row = { sample_id: asset.sampleId, title: asset.title, duration_s: asset.duration.toFixed(2),
            tempo_status: d.tempoStatus, bpm: d.bpm ?? "", tempo_confidence: d.tempoConfidence ?? "",
            key_status: d.keyStatus, key: d.keyTonic ? formatKey(d.keyTonic, d.keyMode) : "", key_strength: d.keyStrength ?? "",
            backend: d.analysisBackend ?? "" };

        const refBpm = label.reference_bpm.toLowerCase();
        if (refBpm === "none") {
            tempoNone.push({ status: d.tempoStatus, confidence: d.tempoConfidence });
            row.reference_bpm = "none";
            row.tempo_result = d.tempoStatus === "AVAILABLE" ? "FALSE RELIABLE BPM" : "ok (no BPM claimed)";
        } else if (refBpm !== "") {
            const reference = Number(refBpm);
            if (!(reference > 0)) { problems.push(`line ${line}: reference_bpm "${label.reference_bpm}" is not a number`); }
            else {
                const item = { reference, bpm: d.bpm, status: d.tempoStatus, confidence: d.tempoConfidence };
                item.acc1 = d.bpm !== null && tempoAccuracy1(d.bpm, reference);
                item.acc2 = d.bpm !== null && tempoAccuracy2(d.bpm, reference);
                tempoItems.push(item);
                row.reference_bpm = reference;
                row.tempo_result = d.bpm === null ? "no estimate" : item.acc1 ? "correct" : item.acc2 ? "octave error" : "wrong";
            }
        }

        const refKeyText = label.reference_key.trim();
        if (refKeyText.toLowerCase() === "none") {
            keyNone.push({ status: d.keyStatus, strength: d.keyStrength });
            row.reference_key = "none";
            row.key_result = d.keyStatus === "AVAILABLE" ? "FALSE RELIABLE KEY" : "ok (no key claimed)";
        } else if (refKeyText !== "") {
            let reference;
            try { reference = parseKey(refKeyText.replace("?", "")); } catch { problems.push(`line ${line}: reference_key "${refKeyText}" not understood (use e.g. A:minor)`); }
            if (reference) {
                const estimate = d.keyTonic && d.keyMode ? { tonic: d.keyTonic, mode: d.keyMode } : null;
                const relation = estimate ? keyRelation(estimate, reference) : null;
                keyItems.push({ status: d.keyStatus, strength: d.keyStrength, relation, score: relation ? MIREX_KEY_SCORES[relation] : 0 });
                row.reference_key = formatKey(reference.tonic, reference.mode);
                row.key_result = relation ?? "no estimate";
            }
        }
        perItem.push(row);
    }

    if (problems.length) {
        console.warn(`\n${problems.length} label problem(s):`);
        problems.forEach((p) => console.warn(`  ${p}`));
    }
    if (tempoItems.length + keyItems.length + tempoNone.length + keyNone.length === 0) {
        fail("No usable labels. Fill reference_bpm and/or reference_key in descriptor_labels.csv.");
    }

    // ---- Tempo ----
    const tAvail = tempoItems.filter((i) => i.status === "AVAILABLE");
    const tEst = tempoItems.filter((i) => i.bpm !== null);
    const tempo = {
        labelled: tempoItems.length,
        statusCounts: Object.fromEntries(["AVAILABLE", "UNRELIABLE", "NOT_APPLICABLE", "FAILED"].map((s) => [s, tempoItems.filter((i) => i.status === s).length])),
        reliable: { n: tAvail.length, acc1: share(tAvail, (i) => i.acc1), acc2: share(tAvail, (i) => i.acc2),
            medianAbsError: median(tAvail.map((i) => Math.abs(i.bpm - i.reference))) },
        allEstimates: { n: tEst.length, acc1: share(tEst, (i) => i.acc1), acc2: share(tEst, (i) => i.acc2) },
        endToEnd: { acc1: share(tempoItems, (i) => i.status === "AVAILABLE" && i.acc1), acc2: share(tempoItems, (i) => i.status === "AVAILABLE" && i.acc2) },
        noneLabels: { n: tempoNone.length, falseReliable: share(tempoNone, (i) => i.status === "AVAILABLE") },
        thresholds: thresholdTable(tEst, (i) => i.confidence, (i) => i.acc1, tempoNone)
    };

    // ---- Key ----
    const kAvail = keyItems.filter((i) => i.status === "AVAILABLE");
    const kEst = keyItems.filter((i) => i.relation !== null);
    const relations = (items) => Object.fromEntries(Object.keys(MIREX_KEY_SCORES).map((r) => [r, items.filter((i) => i.relation === r).length]));
    const key = {
        labelled: keyItems.length,
        statusCounts: Object.fromEntries(["AVAILABLE", "UNRELIABLE", "NOT_APPLICABLE", "FAILED"].map((s) => [s, keyItems.filter((i) => i.status === s).length])),
        reliable: { n: kAvail.length, exact: share(kAvail, (i) => i.relation === "same"), mirex: mean(kAvail.map((i) => i.score)), relations: relations(kAvail) },
        allEstimates: { n: kEst.length, exact: share(kEst, (i) => i.relation === "same"), mirex: mean(kEst.map((i) => i.score)), relations: relations(kEst) },
        endToEnd: { exact: share(keyItems, (i) => i.status === "AVAILABLE" && i.relation === "same") },
        noneLabels: { n: keyNone.length, falseReliable: share(keyNone, (i) => i.status === "AVAILABLE") },
        thresholds: thresholdTable(kEst, (i) => i.strength, (i) => i.relation === "same", keyNone)
    };

    const backends = [...new Set(perItem.map((r) => r.backend).filter(Boolean))];
    const env = environment();

    // ---- Report ----
    const L = [];
    L.push("# Tempo and key evaluation", "", `Generated ${env.date}${env.gitCommit ? `, commit ${env.gitCommit}` : ""}. Descriptor backend(s): **${backends.join(", ") || "unknown"}**.`, "");
    L.push("## Tempo", "", `Labelled samples with a reference BPM: **${tempo.labelled}**. Status: ` +
        Object.entries(tempo.statusCounts).map(([s, n]) => `${s} ${n}`).join(", ") + ".", "");
    L.push("| Subset | n | Accuracy 1 (±4 %) | Accuracy 2 (incl. ×2, ×½, ×3, ×⅓) |", "|---|---|---|---|");
    L.push(`| Reliable estimates (AVAILABLE) | ${tempo.reliable.n} | ${pct(tempo.reliable.acc1)} | ${pct(tempo.reliable.acc2)} |`);
    L.push(`| All estimates (any status) | ${tempo.allEstimates.n} | ${pct(tempo.allEstimates.acc1)} | ${pct(tempo.allEstimates.acc2)} |`);
    L.push(`| End-to-end (missing = wrong) | ${tempo.labelled} | ${pct(tempo.endToEnd.acc1)} | ${pct(tempo.endToEnd.acc2)} |`, "");
    if (tempo.reliable.medianAbsError !== null) L.push(`Median absolute error of reliable estimates: ${num(tempo.reliable.medianAbsError, 2)} BPM.`, "");
    if (tempo.noneLabels.n) L.push(`Samples labelled as having no steady beat: ${tempo.noneLabels.n}; given a reliable BPM anyway: ${pct(tempo.noneLabels.falseReliable)}.`, "");

    L.push("## Musical key", "", `Labelled samples with a reference key: **${key.labelled}**. Status: ` +
        Object.entries(key.statusCounts).map(([s, n]) => `${s} ${n}`).join(", ") + ".", "");
    L.push("| Subset | n | Exact | MIREX score | same / fifth / relative / parallel / other |", "|---|---|---|---|---|");
    for (const [name, s] of [["Reliable estimates (AVAILABLE)", key.reliable], ["All estimates (any status)", key.allEstimates]]) {
        L.push(`| ${name} | ${s.n} | ${pct(s.exact)} | ${num(s.mirex)} | ${Object.values(s.relations).join(" / ")} |`);
    }
    L.push(`| End-to-end (missing = wrong) | ${key.labelled} | ${pct(key.endToEnd.exact)} | | |`, "");
    if (key.noneLabels.n) L.push(`Samples labelled as not tonal: ${key.noneLabels.n}; given a reliable key anyway: ${pct(key.noneLabels.falseReliable)}.`, "");

    for (const [title, rows, what, none] of [
        ["Tempo confidence threshold", tempo.thresholds, "Accuracy 1", "No-beat items still reliable"],
        ["Key strength threshold", key.thresholds, "exact key", "Non-tonal items still reliable"]
    ]) {
        if (!rows.length) continue;
        L.push(`## ${title}`, "",
            "Coverage = share of labelled estimates at or above the threshold (they would be AVAILABLE). " +
            "The last column shows how many items labelled \"none\" would still get a reliable value. " +
            "A good threshold keeps coverage and accuracy high while this share is low.", "",
            `| Threshold | Coverage | ${what} of kept | ${none} |`, "|---|---|---|---|");
        rows.forEach((r) => L.push(`| ${num(r.threshold)} | ${pct(r.coverage)} (${r.kept}) | ${pct(r.accuracy)} | ${pct(r.noneStillReliable)} |`));
        L.push("");
    }
    L.push("Current defaults: Essentia tempo confidence ≥ 1.5, key strength ≥ 0.5; NumPy autocorrelation ≥ 0.3, profile correlation ≥ 0.6.");

    const dir = EVAL_FILES.results;
    writeFile(path.join(dir, "descriptor_summary.md"), L.join("\n") + "\n");
    writeFile(path.join(dir, "descriptor_summary.json"), JSON.stringify({ environment: env, backends, tempo, key, problems }, null, 2));
    if (perItem.length) {
        const columns = [...new Set(perItem.flatMap((r) => Object.keys(r)))];
        writeFile(path.join(dir, "descriptor_per_item.csv"), toCsv(perItem, columns));
    }
    console.log("\n" + L.slice(0, L.indexOf("## Musical key") + 8).join("\n"));
} finally {
    await prisma.$disconnect();
}
