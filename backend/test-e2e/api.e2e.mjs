// =====================================================
// AudioSin API end-to-end test (Batch 1: upload security,
// authenticated streaming, persistent analysis worker).
//
// Run against a RUNNING backend:
//   cd backend
//   npm run test:e2e
//
// Optional environment variables:
//   E2E_BASE_URL    default http://localhost:5000
//   E2E_UPLOAD_DIR  backend upload folder, default ./uploads
//                   (used to check that failed uploads leave no files)
//
// The test creates two test accounts (e2e-a / e2e-b @audiosin.test)
// and deletes every asset it uploads at the end.
// =====================================================

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.E2E_BASE_URL || "http://localhost:5000";
const UPLOAD_DIR = path.resolve(process.env.E2E_UPLOAD_DIR || "uploads");
const PASSWORD = "E2eTestPass123!";

const results = [];
const created = [];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "audiosin-e2e-"));

function check(name, condition, detail = "") {
    results.push({ name, ok: Boolean(condition) });
    console.log(`${condition ? "PASS" : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
}

function makeAudio(name, args) {
    const file = path.join(tmp, name);
    execFileSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...args, file]);
    return file;
}

function tone(name, frequency, seconds) {
    return makeAudio(name, ["-f", "lavfi", "-i", `sine=frequency=${frequency}:duration=${seconds}`]);
}

function countUploads() {
    return fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR).length : null;
}

async function request(method, url, { token, json, form } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    let body;
    if (json) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(json);
    } else if (form) {
        body = form;
    }

    const response = await fetch(`${BASE}${url}`, { method, headers, body });
    const type = response.headers.get("content-type") || "";
    const data = type.includes("application/json")
        ? await response.json()
        : Buffer.from(await response.arrayBuffer());

    return { status: response.status, data, headers: response.headers };
}

async function account(email) {
    let login = await request("POST", "/api/auth/login", { json: { email, password: PASSWORD } });

    if (login.status !== 200) {
        await request("POST", "/api/auth/register", { json: { email, password: PASSWORD } });
        login = await request("POST", "/api/auth/login", { json: { email, password: PASSWORD } });
    }

    if (login.status !== 200) {
        throw new Error(`Could not log in test account ${email}: ${JSON.stringify(login.data)}`);
    }

    return login.data.token;
}

function uploadForm(file, title, mime) {
    const form = new FormData();
    if (title !== undefined) form.append("title", title);
    if (file) {
        form.append(
            "audio",
            new Blob([fs.readFileSync(file)], { type: mime }),
            path.basename(file)
        );
    }
    return form;
}

async function upload(token, file, title, mime) {
    const started = Date.now();
    const response = await request("POST", "/api/assets/upload", {
        token,
        form: uploadForm(file, title, mime)
    });
    response.ms = Date.now() - started;
    if (response.status === 201) created.push({ token, id: response.data.asset.sampleId });
    return response;
}

async function main() {
    // --- Server and public file exposure -------------------------------
    const health = await request("GET", "/health");
    check("backend health endpoint responds", health.status === 200);

    const publicFolder = await request("GET", "/uploads/anything.wav");
    check("public /uploads route is gone", publicFolder.status === 404, `HTTP ${publicFolder.status}`);

    const tokenA = await account("e2e-a@audiosin.test");
    const tokenB = await account("e2e-b@audiosin.test");
    check("test accounts can log in", Boolean(tokenA && tokenB));

    // --- Valid uploads ---------------------------------------------------
    const wav = tone("valid.wav", 440, 3);
    const first = await upload(tokenA, wav, "E2E WAV tone", "audio/wav");
    check("valid WAV upload returns 201", first.status === 201, `${first.ms} ms`);

    const asset = first.data.asset || {};
    check("response does not expose the storage path", !("filePath" in asset));
    check(
        "response does not expose the raw embedding vector",
        asset.embedding && !("vector" in asset.embedding) && asset.embedding.dimensions === 128
    );

    const second = await upload(tokenA, tone("valid2.wav", 660, 3), "E2E WAV tone 2", "audio/wav");
    check(
        "second upload is fast (model already loaded)",
        second.status === 201 && second.ms < 15000,
        `${second.ms} ms`
    );

    const mp3 = await upload(tokenA, tone("valid.mp3", 550, 3), "E2E MP3 tone", "audio/mpeg");
    check("valid MP3 upload returns 201", mp3.status === 201, `${mp3.ms} ms`);

    const flac = await upload(tokenA, tone("valid.flac", 330, 3), "E2E FLAC tone", "audio/flac");
    check("valid FLAC upload returns 201", flac.status === 201, `${flac.ms} ms`);

    const shortClip = await upload(tokenA, tone("short.wav", 880, 0.3), "E2E short one-shot", "audio/wav");
    check("0.3 s one-shot is accepted (padded for VGGish)", shortClip.status === 201);

    const parallel = await Promise.all([
        upload(tokenA, tone("p1.wav", 200, 2), "E2E parallel 1", "audio/wav"),
        upload(tokenA, tone("p2.wav", 300, 2), "E2E parallel 2", "audio/wav"),
        upload(tokenA, tone("p3.wav", 400, 2), "E2E parallel 3", "audio/wav")
    ]);
    check("three simultaneous uploads all succeed", parallel.every((r) => r.status === 201));

    // --- Rejected uploads ------------------------------------------------
    const before = countUploads();

    const fake = path.join(tmp, "fake.wav");
    fs.writeFileSync(fake, "This is not audio");
    const fakeResult = await upload(tokenA, fake, "E2E fake audio", "audio/wav");
    check("fake WAV is rejected", fakeResult.status === 500 || fakeResult.status === 400, `HTTP ${fakeResult.status}`);

    const text = path.join(tmp, "notes.txt");
    fs.writeFileSync(text, "plain text");
    const extension = await upload(tokenA, text, "E2E text", "text/plain");
    check("unsupported extension is rejected with 400", extension.status === 400);

    const mime = await upload(tokenA, wav, "E2E MIME mismatch", "text/plain");
    check("MIME/extension mismatch is rejected with 400", mime.status === 400);

    const badTitle = await upload(tokenA, wav, "X", "audio/wav");
    check("one-character title is rejected with 400", badTitle.status === 400);

    const noFile = await upload(tokenA, null, "E2E no file", "audio/wav");
    check("upload without a file is rejected with 400", noFile.status === 400);

    const noAuth = await request("POST", "/api/assets/upload", { form: uploadForm(wav, "x", "audio/wav") });
    check("upload without a token is rejected with 401", noAuth.status === 401);

    const after = countUploads();
    if (before !== null) {
        check("rejected uploads leave no files behind", after === before, `${before} -> ${after}`);
    }

    // --- Authenticated streaming and download ----------------------------
    const id = asset.sampleId;

    const streamNoAuth = await request("GET", `/api/assets/${id}/stream`);
    check("stream without a token is rejected with 401", streamNoAuth.status === 401);

    const stream = await request("GET", `/api/assets/${id}/stream`, { token: tokenB });
    check(
        "signed-in user can stream library audio",
        stream.status === 200 && stream.headers.get("content-type") === "audio/wav",
        stream.headers.get("content-type") || ""
    );
    check(
        "streamed bytes match the uploaded file",
        Buffer.isBuffer(stream.data) && stream.data.equals(fs.readFileSync(wav))
    );
    check("stream is not cached", (stream.headers.get("cache-control") || "").includes("no-store"));

    const missing = await request("GET", "/api/assets/00000000-0000-0000-0000-000000000000/stream", { token: tokenA });
    check("streaming an unknown asset returns 404", missing.status === 404);

    const download = await request("GET", `/api/assets/${id}/download`, { token: tokenB });
    check("download works", download.status === 200 && Buffer.isBuffer(download.data));

    const history = await request("GET", "/api/assets/downloads/me", { token: tokenB });
    const historyJson = JSON.stringify(history.data);
    check("download history loads", history.status === 200 && history.data.downloads.length > 0);
    check(
        "download history never contains password hashes",
        !historyJson.includes("passwordHash") && !historyJson.includes("argon2")
    );

    // --- Similarity (P01 regression) --------------------------------------
    const similar = await request("GET", `/api/assets/${id}/similar?topK=2`, { token: tokenA });
    check("similarity search respects topK=2", similar.status === 200 && similar.data.results.length === 2);
    check(
        "similarity results do not expose vectors or paths",
        !JSON.stringify(similar.data).includes('"vector"') && !JSON.stringify(similar.data).includes("filePath")
    );

    const badTopK = await request("GET", `/api/assets/${id}/similar?topK=0`, { token: tokenA });
    check("invalid topK returns 400", badTopK.status === 400);

    // --- Ownership ---------------------------------------------------------
    const foreignDelete = await request("DELETE", `/api/assets/${id}`, { token: tokenB });
    check("another user cannot delete the asset (403)", foreignDelete.status === 403, `HTTP ${foreignDelete.status}`);

    const foreignEdit = await request("PATCH", `/api/assets/${id}`, { token: tokenB, json: { title: "Hacked" } });
    check("another user cannot edit the asset (403)", foreignEdit.status === 403, `HTTP ${foreignEdit.status}`);

    // --- Login rate limiting ----------------------------------------------
    const victim = `ratelimit-${Date.now()}@audiosin.test`;
    let lastStatus = 0;
    for (let attempt = 0; attempt < 25 && lastStatus !== 429; attempt += 1) {
        const attemptResult = await request("POST", "/api/auth/login", {
            json: { email: victim, password: "wrong-password" }
        });
        lastStatus = attemptResult.status;
    }
    check("repeated failed logins are rate limited (429)", lastStatus === 429);

    const stillWorks = await request("POST", "/api/auth/login", {
        json: { email: "e2e-a@audiosin.test", password: PASSWORD }
    });
    check("other accounts can still log in", stillWorks.status === 200);

    // --- Cleanup ------------------------------------------------------------
    let removed = 0;
    for (const item of created) {
        const response = await request("DELETE", `/api/assets/${item.id}`, { token: item.token });
        if (response.status === 200) removed += 1;
    }
    check("test assets deleted", removed === created.length, `${removed}/${created.length}`);

    const afterDelete = await request("GET", `/api/assets/${id}/stream`, { token: tokenA });
    check("deleted asset can no longer be streamed", afterDelete.status === 404);
}

main()
    .catch((error) => {
        console.error("E2E test aborted:", error.message);
        results.push({ name: "aborted", ok: false });
    })
    .finally(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
        const passed = results.filter((r) => r.ok).length;
        console.log(`\n${passed}/${results.length} checks passed.`);
        process.exitCode = passed === results.length ? 0 : 1;
    });
