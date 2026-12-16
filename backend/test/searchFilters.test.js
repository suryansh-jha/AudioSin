import test from "node:test";
import assert from "node:assert/strict";
import { parseSearchFilters, buildAssetWhere } from "../src/utils/searchFilters.js";
import { toDescriptorRecord, serializeDescriptor, rankingDescriptor } from "../src/utils/descriptorData.js";

test("empty filters give an empty where", () => {
    assert.deepEqual(buildAssetWhere(parseSearchFilters({})), {});
});

test("BPM range and key only match AVAILABLE descriptors", () => {
    const where = buildAssetWhere(parseSearchFilters({ bpmMin: "118", bpmMax: "122", key: "A:minor" }));
    assert.deepEqual(where.AND[0], {
        descriptor: { is: { tempoStatus: "AVAILABLE", bpm: { gte: 118, lte: 122 } } }
    });
    assert.deepEqual(where.AND[1], {
        descriptor: { is: { keyStatus: "AVAILABLE", keyTonic: "A", keyMode: "minor" } }
    });
});

test("title, duration and tag filters are combined with AND", () => {
    const where = buildAssetWhere(parseSearchFilters({
        query: " kick ", minDuration: "1", tags: "SOUND_SOURCE:drums,MOOD:dark"
    }));
    assert.equal(where.AND.length, 4);
    assert.deepEqual(where.AND[0], { title: { contains: "kick", mode: "insensitive" } });
});

test("invalid filter values are rejected with 400", () => {
    for (const bad of [
        { bpmMin: "abc" }, { bpmMax: "0" }, { bpmMin: "500" }, { bpmMin: "130", bpmMax: "120" },
        { minDuration: "-1" }, { minDuration: "5", maxDuration: "2" }, { key: "H:minor" },
        { tags: "MOOD:spooky" }
    ]) {
        assert.throws(() => parseSearchFilters(bad), (e) => e.statusCode === 400, JSON.stringify(bad));
    }
});

test("descriptor record keeps valid worker output", () => {
    const record = toDescriptorRecord({
        backend: "essentia", ms: 120,
        tempo: { status: "AVAILABLE", bpm: 120.03, confidence: 3.9 },
        key: { status: "UNRELIABLE", tonic: "A", mode: "minor", strength: 0.4 }
    });
    assert.equal(record.tempoStatus, "AVAILABLE");
    assert.equal(record.bpm, 120.03);
    assert.equal(record.keyStatus, "UNRELIABLE");
    assert.equal(record.keyTonic, "A");
    assert.equal(record.analysisBackend, "essentia");
});

test("malformed worker output can never be stored as AVAILABLE", () => {
    const record = toDescriptorRecord({
        tempo: { status: "AVAILABLE", bpm: "fast" },
        key: { status: "AVAILABLE", tonic: "H", mode: "dorian" }
    });
    assert.equal(record.tempoStatus, "FAILED");
    assert.equal(record.bpm, null);
    assert.equal(record.keyStatus, "FAILED");
    assert.equal(record.keyTonic, null);

    assert.equal(toDescriptorRecord({ tempo: { status: "MADE_UP" } }).tempoStatus, "FAILED");
    assert.equal(toDescriptorRecord(null).keyStatus, "FAILED");
});

test("only AVAILABLE descriptors are used for ranking", () => {
    const row = { tempoStatus: "UNRELIABLE", bpm: 120, keyStatus: "AVAILABLE", keyTonic: "C", keyMode: "major" };
    assert.deepEqual(rankingDescriptor(row), { bpm: null, key: { tonic: "C", mode: "major" } });
    assert.deepEqual(rankingDescriptor(null), { bpm: null, key: null });
});

test("serialized descriptors hide error messages and add a key label", () => {
    const out = serializeDescriptor({
        tempoStatus: "FAILED", bpm: null, tempoConfidence: null,
        keyStatus: "AVAILABLE", keyTonic: "F#", keyMode: "minor", keyStrength: 0.9,
        analysisBackend: "numpy", errorMessage: "tempo: /secret/path", analyzedAt: null
    });
    assert.equal(out.key.label, "F# minor");
    assert.equal(JSON.stringify(out).includes("secret"), false);
});
