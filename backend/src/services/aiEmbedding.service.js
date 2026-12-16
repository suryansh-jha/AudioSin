// =====================================================
// AudioSin analysis worker manager
// -----------------------------------------------------
// Starts ai/analysis_worker.py once and keeps it running.
// The VGGish model (and the tempo/key analyser) is loaded
// a single time instead of once per upload. Requests are
// processed one at a time because analysis is CPU-bound.
// =====================================================

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const BACKEND_ROOT = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    ".."
);

const WORKER_SCRIPT = path.join(BACKEND_ROOT, "ai", "analysis_worker.py");

const STARTUP_TIMEOUT_MS = Number(
    process.env.AUDIOSIN_ANALYSIS_STARTUP_TIMEOUT_MS || 180000
);

const REQUEST_TIMEOUT_MS = Number(
    process.env.AUDIOSIN_ANALYSIS_TIMEOUT_MS || 120000
);

let worker = null;
let queue = Promise.resolve();

// Python resolution order:
// 1. AUDIOSIN_PYTHON (explicit override)
// 2. the project virtual environment in backend/ai/venv
// 3. python3 on the PATH
// PYTHON_PATH is deliberately ignored: GitHub Codespaces sets it to a
// directory, which caused the earlier "spawn ... EACCES" error.
export function resolvePythonExecutable() {
    if (process.env.AUDIOSIN_PYTHON) {
        return process.env.AUDIOSIN_PYTHON;
    }

    const venvPython = path.join(
        BACKEND_ROOT,
        "ai",
        "venv",
        process.platform === "win32" ? "Scripts/python.exe" : "bin/python"
    );

    return fs.existsSync(venvPython) ? venvPython : "python3";
}

function startWorker() {
    const pythonPath = resolvePythonExecutable();

    const child = spawn(pythonPath, [WORKER_SCRIPT], {
        cwd: BACKEND_ROOT,
        env: { ...process.env, PYTHONUNBUFFERED: "1" },
        stdio: ["pipe", "pipe", "pipe"]
    });

    const state = {
        child,
        pending: new Map(),
        info: null,
        ready: null
    };

    state.ready = new Promise((resolve, reject) => {
        const startupTimer = setTimeout(() => {
            reject(new Error("Analysis worker did not start in time."));
            child.kill("SIGKILL");
        }, STARTUP_TIMEOUT_MS);

        const lines = readline.createInterface({ input: child.stdout });

        lines.on("line", (line) => {
            let message;

            try {
                message = JSON.parse(line);
            } catch {
                console.warn("[Analysis] Ignored non-protocol output.");
                return;
            }

            if (message.type === "ready") {
                clearTimeout(startupTimer);
                state.info = {
                    model: message.model,
                    descriptorBackend: message.descriptorBackend,
                    loadMs: message.loadMs,
                    python: pythonPath
                };
                console.log(
                    `[Analysis] Worker ready in ${message.loadMs} ms ` +
                    `(model=${message.model}, descriptors=${message.descriptorBackend})`
                );
                resolve(state.info);
                return;
            }

            if (message.type === "fatal") {
                clearTimeout(startupTimer);
                reject(new Error(message.error));
                return;
            }

            const entry = state.pending.get(message.id);

            if (entry) {
                state.pending.delete(message.id);
                entry.resolve(message);
            }
        });

        child.on("error", (error) => {
            clearTimeout(startupTimer);

            if (worker === state) {
                worker = null;
            }

            reject(new Error(`Failed to start Python (${pythonPath}): ${error.message}`));
        });

        child.on("exit", (code, signal) => {
            clearTimeout(startupTimer);

            if (worker === state) {
                worker = null;
            }

            for (const entry of state.pending.values()) {
                entry.reject(new Error("Analysis worker stopped unexpectedly."));
            }

            state.pending.clear();
            reject(new Error(`Analysis worker exited (code=${code}, signal=${signal}).`));
        });
    });

    // Avoid an unhandled rejection if nobody is waiting yet.
    state.ready.catch(() => {});

    child.stderr.on("data", (data) => {
        const text = data.toString().trim();
        if (text) {
            console.log(text.slice(0, 1000));
        }
    });

    return state;
}

function getWorker() {
    if (!worker || worker.child.exitCode !== null || worker.child.killed) {
        worker = startWorker();
    }

    return worker;
}

async function sendRequest(payload) {
    const state = getWorker();
    await state.ready;

    const id = crypto.randomUUID();

    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            state.pending.delete(id);
            // A stuck worker is replaced on the next request.
            state.child.kill("SIGKILL");
            reject(new Error("Audio analysis timed out."));
        }, REQUEST_TIMEOUT_MS);

        state.pending.set(id, {
            resolve: (message) => {
                clearTimeout(timer);
                resolve(message);
            },
            reject: (error) => {
                clearTimeout(timer);
                reject(error);
            }
        });

        state.child.stdin.write(JSON.stringify({ ...payload, id }) + "\n");
    });
}

// Requests run strictly one after another.
function enqueue(payload) {
    const result = queue.then(() => sendRequest(payload));
    queue = result.catch(() => {});
    return result;
}

async function call(op, filePath) {
    const response = await enqueue({ op, path: path.resolve(filePath) });

    if (!response.ok) {
        const what = op === "embed" ? "Embedding" : "Audio analysis";
        throw new Error(`${what} failed: ${response.error}`);
    }

    return response;
}

// VGGish embedding only (Batch 1 behaviour).
export async function generateAudioEmbedding(filePath) {
    return (await call("embed", filePath)).embedding;
}

// Tempo and key only (used by the backfill script).
export async function extractDescriptors(filePath) {
    return (await call("descriptors", filePath)).descriptors;
}

// Embedding and descriptors in one worker request (used on upload).
// Throws only if the embedding fails; descriptor problems are returned
// as FAILED / NOT_APPLICABLE statuses.
export async function analyzeAudio(filePath) {
    const response = await call("analyze", filePath);
    return {
        embedding: response.embedding,
        descriptors: response.descriptors,
        ms: response.ms
    };
}

// Called at server start so the first upload does not wait for model loading.
export async function warmupAnalysisWorker() {
    try {
        return await getWorker().ready;
    } catch (error) {
        console.error("[Analysis] Worker warm-up failed:", error.message);
        return null;
    }
}

export function getAnalysisWorkerInfo() {
    return worker?.info ?? null;
}

export function shutdownAnalysisWorker() {
    if (worker) {
        worker.child.stdin.end();
        worker.child.kill("SIGTERM");
        worker = null;
    }
}
