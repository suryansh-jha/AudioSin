import test from "node:test";
import assert from "node:assert/strict";
import { parseKey, keyCompatibility, formatKey, KEY_SCORES } from "../src/utils/musicKey.js";

const k = (tonic, mode) => ({ tonic, mode });

test("parseKey accepts common spellings and converts flats to sharps", () => {
    assert.deepEqual(parseKey("A:minor"), k("A", "minor"));
    assert.deepEqual(parseKey("c# major"), k("C#", "major"));
    assert.deepEqual(parseKey("Bb:major"), k("A#", "major"));
    assert.deepEqual(parseKey(" E  Minor "), k("E", "minor"));
});

test("parseKey rejects invalid keys with 400", () => {
    for (const bad of ["H:minor", "A:dorian", "A", "", "minor", "A#b:major"]) {
        assert.throws(() => parseKey(bad), (e) => e.statusCode === 400, bad);
    }
});

test("same key scores 1.0", () => {
    assert.equal(keyCompatibility(k("C", "major"), k("C", "major")), KEY_SCORES.same);
    assert.equal(keyCompatibility(k("F#", "minor"), k("F#", "minor")), 1);
});

test("relative major/minor scores 0.8 in both directions", () => {
    assert.equal(keyCompatibility(k("C", "major"), k("A", "minor")), 0.8);
    assert.equal(keyCompatibility(k("A", "minor"), k("C", "major")), 0.8);
    assert.equal(keyCompatibility(k("D#", "major"), k("C", "minor")), 0.8);
    assert.equal(keyCompatibility(k("A", "major"), k("F#", "minor")), 0.8);
});

test("circle-of-fifths neighbours (same mode) score 0.6", () => {
    assert.equal(keyCompatibility(k("C", "major"), k("G", "major")), 0.6);
    assert.equal(keyCompatibility(k("C", "major"), k("F", "major")), 0.6);
    assert.equal(keyCompatibility(k("A", "minor"), k("E", "minor")), 0.6);
    assert.equal(keyCompatibility(k("B", "major"), k("F#", "major")), 0.6);
});

test("parallel major/minor scores 0.4", () => {
    assert.equal(keyCompatibility(k("C", "major"), k("C", "minor")), 0.4);
});

test("unrelated keys score 0", () => {
    assert.equal(keyCompatibility(k("C", "major"), k("F#", "major")), 0);
    assert.equal(keyCompatibility(k("C", "major"), k("D", "major")), 0);
    assert.equal(keyCompatibility(k("C", "major"), k("E", "minor")), 0);
});

test("missing keys give null (signal unavailable, not 0)", () => {
    assert.equal(keyCompatibility(null, k("C", "major")), null);
    assert.equal(keyCompatibility(k("C", "major"), undefined), null);
});

test("the score is symmetric for all 24 x 24 key pairs", () => {
    const tonics = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const keys = tonics.flatMap((t) => [k(t, "major"), k(t, "minor")]);
    for (const a of keys) {
        for (const b of keys) {
            assert.equal(keyCompatibility(a, b), keyCompatibility(b, a), `${a.tonic}${a.mode}/${b.tonic}${b.mode}`);
        }
    }
});

test("formatKey", () => {
    assert.equal(formatKey("A#", "major"), "A# major");
});
