import test from "node:test";
import assert from "node:assert/strict";

import { parseCsv, parseCsvObjects, toCsv } from "../src/utils/csv.js";
import { precisionAtK, dcgAtK, ndcgAtK, evaluateRanking, gain } from "../src/utils/retrievalMetrics.js";
import { mean, median, percentile, pairedComparison, seededRandom } from "../src/utils/stats.js";
import {
    tempoAccuracy1, tempoAccuracy2, keyRelation, mirexKeyScore
} from "../src/utils/descriptorMetrics.js";

const close = (a, b, msg = "") => assert.ok(Math.abs(a - b) < 1e-6, `${msg} ${a} != ${b}`);
const k = (tonic, mode) => ({ tonic, mode });

// ---------------- CSV ----------------

test("CSV: quotes, commas, line breaks, CRLF and BOM", () => {
    const text = '\uFEFFa,b,c\r\n1,"x, y","line1\nline2"\r\n2,"say ""hi""",\n\n';
    assert.deepEqual(parseCsv(text), [["a", "b", "c"], ["1", "x, y", "line1\nline2"], ["2", 'say "hi"', ""]]);
});

test("CSV: objects and round trip", () => {
    const rows = [{ id: "1", title: 'Kick, "hard"' }, { id: "2", title: "Snare" }];
    const text = toCsv(rows, ["id", "title"]);
    assert.deepEqual(parseCsvObjects(text), rows);
    assert.throws(() => parseCsv('a,"open'), /unterminated/);
});

// ---------------- Retrieval metrics ----------------

test("gain is 2^rel - 1", () => {
    assert.deepEqual([0, 1, 2].map(gain), [0, 1, 3]);
});

test("Precision@k counts relevance >= 1 and divides by k", () => {
    assert.equal(precisionAtK([2, 0, 1, 0, 0], 5), 0.4);
    assert.equal(precisionAtK([2, 1], 5), 0.4, "fewer results than k");
    assert.equal(precisionAtK([0, 0, 0], 5), 0);
});

test("DCG and NDCG match a hand calculation", () => {
    // DCG = 3/log2(2) + 0 + 1/log2(4) = 3.5
    close(dcgAtK([2, 0, 1], 10), 3.5);
    // IDCG from judged [2,1,1,0] = 3 + 1/log2(3) + 1/log2(4) = 4.130930
    close(ndcgAtK([2, 0, 1], [2, 1, 1, 0], 10), 3.5 / (3 + 1 / Math.log2(3) + 0.5));
});

test("NDCG is 1 for the ideal order and null without relevant items", () => {
    close(ndcgAtK([2, 1, 0], [0, 1, 2], 10), 1);
    assert.equal(ndcgAtK([0, 0], [0, 0], 10), null);
});

test("relevant items that no system retrieved lower NDCG (IDCG uses all judgements)", () => {
    const found = ndcgAtK([2, 0], [2, 0], 10);
    const missed = ndcgAtK([2, 0], [2, 2, 0], 10);
    assert.ok(missed < found);
});

test("evaluateRanking treats unjudged results as 0 and counts them", () => {
    const judgments = new Map([["a", 2], ["b", 0], ["c", 1]]);
    const result = evaluateRanking(["a", "x", "c", "y"], judgments, 10);
    assert.deepEqual(result.relevances, [2, 0, 1, 0]);
    assert.equal(result.unjudgedInTop10, 2);
    assert.equal(result.p5, 0.4);
    close(result.ndcg10, 3.5 / (3 + 1 / Math.log2(3)));
});

// ---------------- Statistics ----------------

test("mean, median and percentile", () => {
    assert.equal(mean([1, 2, 3, 4]), 2.5);
    assert.equal(median([5, 1, 3]), 3);
    assert.equal(percentile([0, 10], 0.25), 2.5);
    assert.equal(mean([]), null);
});

test("seeded random numbers are reproducible", () => {
    const a = seededRandom(7); const b = seededRandom(7);
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test("paired comparison: wins/ties/losses and exact sign-flip p-value", () => {
    const result = pairedComparison([0.5, 0.5, 0.5, 0.5], [0.6, 0.7, 0.5, 0.4]);
    assert.equal(result.wins, 2); assert.equal(result.ties, 1); assert.equal(result.losses, 1);
    close(result.meanDiff, 0.05);
    // diffs 0.1, 0.2, 0, -0.1 (sum 0.2). Flipping signs of 0.1, 0.2, -0.1
    // gives sums 0.4, 0.2, 0, -0.2, 0.2, 0, -0.2, -0.4: |sum| >= 0.2 in
    // 6 of 8 patterns (the zero difference doubles both counts).
    close(result.pValue, 0.75);
});

test("paired comparison: a consistent improvement is significant", () => {
    const a = Array.from({ length: 12 }, () => 0.5);
    const b = a.map((v, i) => v + 0.05 + (i % 3) * 0.01);
    const result = pairedComparison(a, b);
    assert.ok(result.pValue < 0.001, `p=${result.pValue}`);
    assert.ok(result.ci95[0] > 0);
});

test("paired comparison: identical systems give p = 1", () => {
    assert.equal(pairedComparison([0.3, 0.6], [0.3, 0.6]).pValue, 1);
});

test("paired comparison uses Monte Carlo above 16 queries and stays reproducible", () => {
    const a = Array.from({ length: 30 }, (_, i) => (i % 7) / 10);
    const b = a.map((v, i) => v + (i % 2 ? 0.05 : -0.02));
    assert.deepEqual(pairedComparison(a, b), pairedComparison(a, b));
});

// ---------------- Descriptor metrics ----------------

test("tempo Accuracy 1 uses a 4 % tolerance", () => {
    assert.equal(tempoAccuracy1(124.8, 120), true);
    assert.equal(tempoAccuracy1(125, 120), false);
});

test("tempo Accuracy 2 accepts half, double and triple tempo", () => {
    assert.equal(tempoAccuracy2(60, 120), true);
    assert.equal(tempoAccuracy2(240, 120), true);
    assert.equal(tempoAccuracy2(40, 120), true);
    assert.equal(tempoAccuracy2(90, 120), false);
});

test("key relations follow the MIREX / mir_eval definitions", () => {
    assert.equal(keyRelation(k("C", "major"), k("C", "major")), "same");
    assert.equal(keyRelation(k("G", "major"), k("C", "major")), "fifth");
    assert.equal(keyRelation(k("F", "major"), k("C", "major")), "other", "fifth below is not credited");
    assert.equal(keyRelation(k("A", "minor"), k("C", "major")), "relative");
    assert.equal(keyRelation(k("C", "major"), k("A", "minor")), "relative");
    assert.equal(keyRelation(k("C", "minor"), k("C", "major")), "parallel");
    assert.equal(keyRelation(k("F#", "major"), k("C", "major")), "other");
});

test("MIREX weighted key score", () => {
    assert.equal(mirexKeyScore(k("C", "major"), k("C", "major")), 1);
    assert.equal(mirexKeyScore(k("E", "minor"), k("A", "minor")), 0.5);
    assert.equal(mirexKeyScore(k("D#", "major"), k("C", "minor")), 0.3);
    assert.equal(mirexKeyScore(k("A", "major"), k("A", "minor")), 0.2);
});

// ---------------- Filename hints ----------------

import { bpmHint, keyHint } from "../src/utils/filenameHints.js";

test("BPM hints from typical pack filenames", () => {
    assert.equal(bpmHint("Loop_128_Am_dark.wav"), 128);
    assert.equal(bpmHint("Kick 120bpm F# minor.wav"), 120);
    assert.equal(bpmHint("drum loop 95 bpm.mp3"), 95);
    assert.equal(bpmHint("Track01.wav"), null);
    assert.equal(bpmHint("Loop_90_120.wav"), null, "two candidates: ambiguous");
});

test("key hints: explicit mode, flats to sharps, bare tonic marked uncertain", () => {
    assert.equal(keyHint("Loop_128_Am_dark.wav"), "A:minor");
    assert.equal(keyHint("Kick 120bpm F# minor.wav"), "F#:minor");
    assert.equal(keyHint("Bass_Eb_maj_90.flac"), "D#:major");
    assert.equal(keyHint("Pad 2 Bbm.wav"), "A#:minor");
    assert.equal(keyHint("Synth_One-Shot_C_Spider.wav"), "C:major?");
    assert.equal(keyHint("A_Beautiful_Day.wav"), null);
});
