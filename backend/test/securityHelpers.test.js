import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import { serializeAsset } from "../src/utils/serializeAsset.js";
import { resolveStoredFile, UPLOAD_DIR } from "../src/config/paths.js";
import { createRateLimiter } from "../src/middleware/rateLimit.middleware.js";

const sampleAsset = {
    sampleId: "a1",
    title: "Kick",
    filePath: "uploads/secret-name.wav",
    fileSizeInBytes: 1234n,
    embedding: { model: "VGGISH_TORCHVGGISH", dimensions: 3, vector: [1, 2, 3] },
    user: { id: "u1", email: "a@b.c", userRole: "PRODUCER", passwordHash: "$argon2id$..." }
};

test("serializer removes the storage path", () => {
    assert.equal("filePath" in serializeAsset(sampleAsset), false);
});

test("serializer removes the raw embedding vector but keeps metadata", () => {
    const result = serializeAsset(sampleAsset);
    assert.deepEqual(result.embedding, { model: "VGGISH_TORCHVGGISH", dimensions: 3 });
});

test("serializer never returns a password hash", () => {
    const json = JSON.stringify(serializeAsset(sampleAsset));
    assert.equal(json.includes("passwordHash"), false);
    assert.equal(json.includes("argon2"), false);
});

test("serializer converts BigInt size to string", () => {
    assert.equal(serializeAsset(sampleAsset).fileSizeInBytes, "1234");
});

test("serializer marks assets without an embedding", () => {
    assert.equal(serializeAsset({ ...sampleAsset, embedding: null }).embedding, null);
});

test("stored files inside the upload directory are accepted", () => {
    assert.equal(
        resolveStoredFile("uploads/abc.wav"),
        path.join(UPLOAD_DIR, "abc.wav")
    );
});

test("path traversal outside the upload directory is rejected", () => {
    assert.equal(resolveStoredFile("uploads/../.env"), null);
    assert.equal(resolveStoredFile("../etc/passwd"), null);
    assert.equal(resolveStoredFile("/etc/passwd"), null);
    assert.equal(resolveStoredFile(""), null);
    assert.equal(resolveStoredFile(null), null);
    assert.equal(resolveStoredFile("uploads"), null);
});

function fakeResponse() {
    return {
        statusCode: 200,
        headers: {},
        set(name, value) { this.headers[name] = value; return this; },
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; }
    };
}

test("rate limiter allows requests up to the limit, then returns 429", () => {
    const limiter = createRateLimiter({
        windowMs: 60000,
        max: 3,
        keyGenerator: () => "same",
        message: "slow down"
    });

    let passed = 0;
    for (let i = 0; i < 3; i += 1) {
        limiter({}, fakeResponse(), () => { passed += 1; });
    }
    assert.equal(passed, 3);

    const blocked = fakeResponse();
    limiter({}, blocked, () => { passed += 1; });
    assert.equal(passed, 3);
    assert.equal(blocked.statusCode, 429);
    assert.ok(Number(blocked.headers["Retry-After"]) > 0);
});

test("rate limiter keys are independent", () => {
    const limiter = createRateLimiter({
        windowMs: 60000,
        max: 1,
        keyGenerator: (req) => req.key,
        message: "slow down"
    });

    let passed = 0;
    limiter({ key: "a" }, fakeResponse(), () => { passed += 1; });
    limiter({ key: "b" }, fakeResponse(), () => { passed += 1; });
    assert.equal(passed, 2);
});
