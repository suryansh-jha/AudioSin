import test from "node:test";
import assert from "node:assert/strict";
import {
    BASE_WEIGHTS,
    RANKING_MODES,
    parseRankingMode,
    minMaxNormalize,
    acousticScore,
    contextScore,
    tempoScore,
    scoreCandidate,
    rankCandidates
} from "../src/utils/hybridRanking.js";

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ""} ${a} != ${b}`);

test("R4 base weights are 0.50 / 0.20 / 0.15 / 0.15 and sum to 1", () => {
    assert.deepEqual({ ...BASE_WEIGHTS }, { vggish: 0.5, context: 0.2, tempo: 0.15, key: 0.15 });
    close(Object.values(BASE_WEIGHTS).reduce((a, b) => a + b, 0), 1);
});

test("each mode adds exactly one signal to the previous mode", () => {
    assert.deepEqual(RANKING_MODES.R1, ["vggish"]);
    assert.deepEqual(RANKING_MODES.R2, [...RANKING_MODES.R1, "context"]);
    assert.deepEqual(RANKING_MODES.R3, [...RANKING_MODES.R2, "tempo"]);
    assert.deepEqual(RANKING_MODES.R4, [...RANKING_MODES.R3, "key"]);
});

test("parseRankingMode", () => {
    assert.equal(parseRankingMode(undefined), "R1");
    assert.equal(parseRankingMode("r4"), "R4");
    assert.throws(() => parseRankingMode("R5"), (e) => e.statusCode === 400);
});

test("acoustic score is cosine clamped to [0, 1]", () => {
    close(acousticScore([1, 0], [1, 0]), 1);
    close(acousticScore([1, 0], [0, 1]), 0);
    close(acousticScore([1, 0], [-1, 0]), 0);
    close(acousticScore([1, 2], [1, 2, 3]), 0);
});

test("context score is the Jaccard overlap, null without tags", () => {
    close(contextScore(["a", "b"], ["b", "c"]), 1 / 3);
    close(contextScore(["a"], ["a"]), 1);
    close(contextScore(["a"], ["b"]), 0);
    assert.equal(contextScore([], ["a"]), null);
    assert.equal(contextScore(["a"], undefined), null);
});

test("tempo score: equal = 1, 5 % off = 0.5, >= 10 % off = 0", () => {
    close(tempoScore(120, 120), 1);
    close(tempoScore(120, 126), 0.5);
    close(tempoScore(120, 132), 0);
    close(tempoScore(120, 150), 0);
});

test("tempo score treats half and double tempo as equivalent", () => {
    close(tempoScore(120, 60), 1);
    close(tempoScore(60, 120), 1);
    close(tempoScore(140, 70), 1);
});

test("tempo score is null when a tempo is missing", () => {
    assert.equal(tempoScore(null, 120), null);
    assert.equal(tempoScore(120, 0), null);
});

const query = { vector: [1, 0], tags: ["MOOD:dark"], bpm: 120, key: { tonic: "C", mode: "major" } };

test("R1 equals the acoustic score", () => {
    const result = scoreCandidate(query, { vector: [1, 1], tags: ["MOOD:dark"], bpm: 120, key: query.key }, "R1");
    close(result.score, Math.SQRT1_2);
    assert.deepEqual(Object.keys(result.components), ["vggish"]);
});

test("R4 combines all four signals with the base weights", () => {
    const candidate = { vector: [1, 0], tags: ["MOOD:dark", "MOOD:calm"], bpm: 126, key: { tonic: "A", mode: "minor" } };
    const result = scoreCandidate(query, candidate, "R4");
    // 0.5*1 + 0.2*0.5 + 0.15*0.5 + 0.15*0.8
    close(result.score, 0.5 + 0.1 + 0.075 + 0.12);
    close(Object.values(result.weightsUsed).reduce((a, b) => a + b, 0), 1);
});

test("missing signals are left out and the remaining weights renormalised", () => {
    const candidate = { vector: [1, 0], tags: [], bpm: null, key: null };
    const result = scoreCandidate(query, candidate, "R4");
    close(result.score, 1, "only acoustic available");
    assert.equal(result.components.context, null);
    assert.equal(result.components.tempo, null);
    assert.equal(result.components.key, null);
    assert.deepEqual(result.weightsUsed, { vggish: 1 });
});

test("a missing signal is not a penalty: untagged beats mismatching tags", () => {
    const untagged = scoreCandidate(query, { vector: [1, 0], tags: [] }, "R2").score;
    const mismatch = scoreCandidate(query, { vector: [1, 0], tags: ["MOOD:calm"] }, "R2").score;
    assert.ok(untagged > mismatch);
});

test("R2 uses vggish:context = 0.5:0.2 (renormalised)", () => {
    const candidate = { vector: [1, 0], tags: ["MOOD:calm"] };
    const result = scoreCandidate(query, candidate, "R2");
    close(result.weightsUsed.vggish, 0.5 / 0.7);
    close(result.score, 0.5 / 0.7);
});

test("ranking sorts by score and breaks ties by acoustic score then id", () => {
    const candidates = [
        { id: "b", vector: [1, 0], tags: [] },
        { id: "a", vector: [1, 0], tags: [] },
        { id: "c", vector: [0, 1], tags: ["MOOD:dark"] },
        { id: "d", vector: [1, 0.2], tags: ["MOOD:dark"] }
    ];
    const r1 = rankCandidates(query, candidates, { mode: "R1", topK: 10 }).map((r) => r.id);
    assert.deepEqual(r1, ["a", "b", "d", "c"]);
    const r2 = rankCandidates(query, candidates, { mode: "R2", topK: 2 }).map((r) => r.id);
    assert.deepEqual(r2, ["a", "b"]);
    assert.equal(rankCandidates(query, candidates, { mode: "R2", topK: 10 })[2].id, "d");
});

test("ranking is deterministic", () => {
    const candidates = Array.from({ length: 30 }, (_, i) => ({ id: `id${i}`, vector: [1, (i % 5) / 10], tags: [] }));
    const first = rankCandidates(query, candidates, { mode: "R4", topK: 30 }).map((r) => r.id);
    const second = rankCandidates(query, [...candidates].reverse(), { mode: "R4", topK: 30 }).map((r) => r.id);
    assert.deepEqual(first, second);
});

test("min-max normalisation maps best to 1 and worst to 0", () => {
    assert.deepEqual(minMaxNormalize([0.9, 0.95, 1.0]).map((v) => Math.round(v * 100) / 100), [0, 0.5, 1]);
    assert.deepEqual(minMaxNormalize([0.7, 0.7]), [1, 1]);
    assert.deepEqual(minMaxNormalize([]), []);
});

test("R1 order is exactly the cosine order (normalisation is monotonic)", () => {
    const candidates = [0.91, 0.99, 0.95, 0.93].map((y, i) => ({
        id: `c${i}`, vector: [1, Math.sqrt(1 / (y * y) - 1)], tags: []
    }));
    const ranked = rankCandidates(query, candidates, { mode: "R1", topK: 4 });
    const byCosine = [...ranked].sort((a, b) => b.rawAcoustic - a.rawAcoustic).map((r) => r.id);
    assert.deepEqual(ranked.map((r) => r.id), byCosine);
    close(ranked[0].score, 1, "best acoustic match is normalised to 1");
    close(ranked[3].score, 0, "worst acoustic match is normalised to 0");
});

test("normalisation makes the 50 % acoustic weight effective with compressed VGGish scores", () => {
    // Real VGGish cosines are compressed (here 0.93 vs 0.99). Both
    // candidates have tags, tempo and key; B matches the tags better.
    const cos = (c) => [1, Math.sqrt(1 / (c * c) - 1)];
    const sameMusic = { bpm: 120, key: { tonic: "C", mode: "major" } };
    const queryTags = { ...query, tags: ["MOOD:dark", "MOOD:calm"] };
    const candidates = [
        { id: "A-acoustically-close", vector: cos(0.99), tags: ["MOOD:dark", "MOOD:warm"], ...sameMusic },
        { id: "B-acoustically-far", vector: cos(0.93), tags: ["MOOD:dark", "MOOD:calm"], ...sameMusic }
    ];

    // Without normalisation the acoustic difference (0.06 x 0.5) barely
    // counts against the tag difference (0.67 x 0.2) ...
    const raw = candidates.map((c) => scoreCandidate(queryTags, c, "R4").score);
    assert.ok(raw[1] > raw[0], `raw: ${raw}`);

    // ... with normalisation the acoustic signal carries its intended weight.
    const ranked = rankCandidates(queryTags, candidates, { mode: "R4", topK: 2 }).map((r) => r.id);
    assert.deepEqual(ranked, ["A-acoustically-close", "B-acoustically-far"]);
});
