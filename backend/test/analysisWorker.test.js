// Tests the persistent analysis worker with the NumPy mock embedding,
// so they run without PyTorch. Set AUDIOSIN_PYTHON if python3 is not
// the right interpreter.
process.env.AUDIOSIN_ANALYSIS_MOCK = "1";

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const {
    generateAudioEmbedding,
    warmupAnalysisWorker,
    shutdownAnalysisWorker,
    getAnalysisWorkerInfo
} = await import("../src/services/aiEmbedding.service.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audiosin-worker-"));

function tone(name, frequency, seconds, extra = []) {
    const file = path.join(dir, name);
    execFileSync("ffmpeg", [
        "-hide_banner", "-v", "error", "-y",
        "-f", "lavfi", "-i", `sine=frequency=${frequency}:duration=${seconds}`,
        ...extra, file
    ]);
    return file;
}

after(() => {
    shutdownAnalysisWorker();
    fs.rmSync(dir, { recursive: true, force: true });
});

test("worker starts once and reports its model", async () => {
    const info = await warmupAnalysisWorker();
    assert.equal(info.model, "MOCK_EMBEDDING");
    assert.deepEqual(getAnalysisWorkerInfo(), info);
});

test("WAV, MP3 and FLAC all produce 128-dimensional embeddings", async () => {
    for (const name of ["a.wav", "a.mp3", "a.flac"]) {
        const embedding = await generateAudioEmbedding(tone(name, 440, 2));
        assert.equal(embedding.dimensions, 128, name);
        assert.equal(embedding.vector.length, 128, name);
        assert.ok(embedding.vector.every(Number.isFinite), name);
    }
});

test("very short clips are padded and still embedded", async () => {
    const embedding = await generateAudioEmbedding(tone("short.wav", 880, 0.2));
    assert.equal(embedding.vector.length, 128);
});

test("the same file gives the same embedding", async () => {
    const file = tone("repeat.wav", 330, 1.5);
    const first = await generateAudioEmbedding(file);
    const second = await generateAudioEmbedding(file);
    assert.deepEqual(first.vector, second.vector);
});

test("concurrent requests are queued and all succeed", async () => {
    const files = [220, 330, 440, 550, 660].map((f) => tone(`c${f}.wav`, f, 1));
    const results = await Promise.all(files.map((f) => generateAudioEmbedding(f)));
    assert.equal(results.length, 5);
    results.forEach((r) => assert.equal(r.vector.length, 128));
});

test("a non-audio file is rejected without stopping the worker", async () => {
    const fake = path.join(dir, "fake.wav");
    fs.writeFileSync(fake, "this is not audio");
    await assert.rejects(generateAudioEmbedding(fake), /Embedding failed/);

    const embedding = await generateAudioEmbedding(tone("after.wav", 440, 1));
    assert.equal(embedding.vector.length, 128);
});

test("a missing file is rejected", async () => {
    await assert.rejects(
        generateAudioEmbedding(path.join(dir, "missing.wav")),
        /not found/
    );
});

test("the worker restarts automatically after it stops", async () => {
    shutdownAnalysisWorker();
    const embedding = await generateAudioEmbedding(tone("restart.wav", 440, 1));
    assert.equal(embedding.vector.length, 128);
});
