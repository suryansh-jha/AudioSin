import test from "node:test";
import assert from "node:assert/strict";

import {
    parseTagInput,
    validateTagKeys,
    buildTagFilterClauses,
    formatAssetTags
} from "../src/utils/tags.js";
import {
    VOCABULARY,
    VOCABULARY_ENTRIES,
    TAG_CATEGORIES,
    MAX_TAGS_PER_CATEGORY
} from "../src/config/vocabulary.js";
import { serializeAsset } from "../src/utils/serializeAsset.js";

test("vocabulary has the four agreed categories", () => {
    assert.deepEqual(
        TAG_CATEGORIES.map((c) => c.category),
        ["SOUND_SOURCE", "FUNCTIONAL_ROLE", "GENRE_STYLE", "MOOD"]
    );
    assert.equal(MAX_TAGS_PER_CATEGORY, 3);
});

test("vocabulary values are unique and safe to use as keys", () => {
    const keys = VOCABULARY_ENTRIES.map((e) => e.key);
    assert.equal(new Set(keys).size, keys.length);
    for (const entry of VOCABULARY_ENTRIES) {
        assert.match(entry.value, /^[a-z_]+$/);
        assert.ok(entry.label.length > 0);
    }
    for (const category of Object.keys(VOCABULARY)) {
        assert.ok(VOCABULARY[category].length >= 5, category);
    }
});

test("parseTagInput accepts empty values", () => {
    assert.deepEqual(parseTagInput(undefined), []);
    assert.deepEqual(parseTagInput(""), []);
    assert.deepEqual(parseTagInput(null), []);
    assert.deepEqual(parseTagInput("[]"), []);
});

test("parseTagInput accepts JSON (form field), arrays and comma lists (query)", () => {
    const expected = ["SOUND_SOURCE:drums", "MOOD:dark"];
    assert.deepEqual(parseTagInput('["SOUND_SOURCE:drums","MOOD:dark"]'), expected);
    assert.deepEqual(parseTagInput(expected), expected);
    assert.deepEqual(parseTagInput("SOUND_SOURCE:drums, MOOD:dark"), expected);
});

test("parseTagInput rejects malformed input with 400", () => {
    for (const bad of ["[not json", '["a",', [1, 2], [{}], '[{"a":1}]']) {
        assert.throws(() => parseTagInput(bad), (e) => e.statusCode === 400);
    }
    // Other text is split into keys and then rejected by validation.
    assert.throws(
        () => validateTagKeys(parseTagInput('{"a":1}')),
        (e) => e.statusCode === 400
    );
    const tooMany = Array.from({ length: 51 }, () => "MOOD:dark");
    assert.throws(() => parseTagInput(tooMany), (e) => e.statusCode === 400);
});

test("validateTagKeys accepts known tags and removes duplicates", () => {
    assert.deepEqual(
        validateTagKeys(["MOOD:dark", "MOOD:dark", "SOUND_SOURCE:bass"]),
        ["MOOD:dark", "SOUND_SOURCE:bass"]
    );
});

test("validateTagKeys rejects unknown categories and values (no free text)", () => {
    for (const bad of ["MOOD:spooky", "COLOUR:red", "dark", "MOOD:"]) {
        assert.throws(() => validateTagKeys([bad]), (e) => e.statusCode === 400, bad);
    }
});

test("validateTagKeys allows 3 tags per category but not 4", () => {
    const three = ["MOOD:dark", "MOOD:calm", "MOOD:warm"];
    assert.equal(validateTagKeys(three).length, 3);
    assert.throws(
        () => validateTagKeys([...three, "MOOD:tense"]),
        (e) => e.statusCode === 400 && /At most 3/.test(e.message)
    );
});

test("the 3-tag limit is per category", () => {
    const keys = [
        "SOUND_SOURCE:drums", "SOUND_SOURCE:percussion", "SOUND_SOURCE:fx",
        "MOOD:dark", "MOOD:calm", "MOOD:warm",
        "GENRE_STYLE:house", "FUNCTIONAL_ROLE:rhythm"
    ];
    assert.equal(validateTagKeys(keys).length, 8);
});

test("search filters may use more than 3 values per category", () => {
    const keys = ["MOOD:dark", "MOOD:calm", "MOOD:warm", "MOOD:tense"];
    assert.equal(validateTagKeys(keys, { limitPerCategory: false }).length, 4);
});

test("filter clauses: OR within a category, AND between categories", () => {
    const clauses = buildTagFilterClauses([
        "SOUND_SOURCE:drums", "SOUND_SOURCE:percussion", "MOOD:dark"
    ]);
    assert.equal(clauses.length, 2);
    assert.deepEqual(clauses[0], {
        tags: { some: { tag: { category: "SOUND_SOURCE", value: { in: ["drums", "percussion"] } } } }
    });
    assert.deepEqual(clauses[1], {
        tags: { some: { tag: { category: "MOOD", value: { in: ["dark"] } } } }
    });
    assert.deepEqual(buildTagFilterClauses([]), []);
});

test("asset tags are returned as a flat list in category order", () => {
    const tags = formatAssetTags([
        { tag: { category: "MOOD", value: "dark", label: "Dark" } },
        { tag: { category: "SOUND_SOURCE", value: "drums", label: "Drums" } }
    ]);
    assert.deepEqual(tags.map((t) => t.key), ["SOUND_SOURCE:drums", "MOOD:dark"]);
});

test("serializer returns tags and hides the content hash", () => {
    const result = serializeAsset({
        sampleId: "a",
        fileSizeInBytes: 1n,
        contentHash: "abc123",
        tags: [{ tag: { category: "MOOD", value: "dark", label: "Dark" } }]
    });
    assert.equal("contentHash" in result, false);
    assert.deepEqual(result.tags, [
        { key: "MOOD:dark", category: "MOOD", value: "dark", label: "Dark" }
    ]);
});
