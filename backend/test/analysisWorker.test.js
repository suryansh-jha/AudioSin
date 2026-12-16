// Tests the persistent analysis worker with the NumPy mock embedding,
// so they run without PyTorch. Tempo/key analysis is real.
// Set AUDIOSIN_PYTHON if python3 is not the right interpreter.
process.env.AUDIOSIN_ANALYSIS_MOCK = "1";

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const {
    generateAudioEmbedding,
    analyzeAudio,
    extractDescriptors,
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

// 120 BPM click track: short 1 kHz bursts every 0.5 s.
function clicks(name, seconds) {
    const file = path.join(dir, name);
    execFileSync("ffmpeg", [
        "-hide_banner", "-v", "error", "-y",
        "-f", "lavfi", "-i",
        `aevalsrc=sin(2*PI*1000*t)*exp(-mod(t\\,0.5)*200):s=44100:d=${seconds}`,
        file
    ]);
    return file;
}

after(() => {
    shutdownAnalysisWorker();
    fs.rmSync(dir, { recursive: true, force: true });
});

test("worker starts once and reports its model and descriptor backend", async () => {
    const info = await warmupAnalysisWorker();
    assert.equal(info.model, "MOCK_EMBEDDING");
    assert.ok(["essentia", "numpy"].includes(info.descriptorBackend));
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

test("analyzeAudio returns embedding and tempo/key in one request", async () => {
    const result = await analyzeAudio(clicks("clicks120.wav", 8));
    assert.equal(result.embedding.vector.length, 128);
    assert.equal(result.descriptors.tempo.status, "AVAILABLE");
    assert.ok(Math.abs(result.descriptors.tempo.bpm - 120) < 2, `bpm=${result.descriptors.tempo.bpm}`);
    assert.ok(["AVAILABLE", "UNRELIABLE", "NOT_APPLICABLE"].includes(result.descriptors.key.status));
});

test("short one-shots get NOT_APPLICABLE tempo, not a made-up BPM", async () => {
    const descriptors = await extractDescriptors(tone("oneshot.wav", 440, 1));
    assert.equal(descriptors.tempo.status, "NOT_APPLICABLE");
    assert.equal(descriptors.tempo.bpm, null);
});

test("a non-audio file is rejected without stopping the worker", async () => {
    const fake = path.join(dir, "fake.wav");
    fs.writeFileSync(fake, "this is not audio");
    await assert.rejects(generateAudioEmbedding(fake), /Embedding failed/);

    const embedding = await generateAudioEmbedding(tone("after.wav", 440, 1));
    assert.equal(embedding.vector.length, 128);
});

test("a missing file is rejected with an operation-specific message", async () => {
    await assert.rejects(
        generateAudioEmbedding(path.join(dir, "missing.wav")),
        /Embedding failed: .*not found/
    );
    await assert.rejects(
        extractDescriptors(path.join(dir, "missing.wav")),
        /Audio analysis failed: .*not found/
    );
});

test("the worker restarts automatically after it stops", async () => {
    shutdownAnalysisWorker();
    const embedding = await generateAudioEmbedding(tone("restart.wav", 440, 1));
    assert.equal(embedding.vector.length, 128);
});
