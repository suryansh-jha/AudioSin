import test from "node:test";
import assert from "node:assert/strict";

import { parseTopK } from "../src/utils/topK.js";

test("uses five results by default", () => {
    assert.equal(parseTopK(undefined), 5);
});

test("accepts ten results", () => {
    assert.equal(parseTopK("10"), 10);
});

test("accepts the maximum of 100", () => {
    assert.equal(parseTopK("100"), 100);
});

test("rejects zero", () => {
    assert.throws(() => parseTopK("0"));
});

test("rejects negative values", () => {
    assert.throws(() => parseTopK("-5"));
});

test("rejects non-numeric values", () => {
    assert.throws(() => parseTopK("abc"));
});

test("rejects excessive values", () => {
    assert.throws(() => parseTopK("1000"));
});

test("rejects fractional values", () => {
    assert.throws(() => parseTopK("2.5"));
});
