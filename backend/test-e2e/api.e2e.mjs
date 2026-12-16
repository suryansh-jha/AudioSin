// =====================================================
// AudioSin API end-to-end test
//   Batch 1: upload security, authenticated streaming,
//            persistent analysis worker
//   Batch 2: controlled tags, tag filters, duplicate detection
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
// The test uses two test accounts (e2e-a / e2e-b @audiosin.test),
// removes their old test assets first, and deletes every asset it
// uploads at the end.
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

function section(title) {
    console.log(`\n--- ${title} ---`);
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

// Removes assets left behind by an earlier, interrupted test run.
async function removeOldTestAssets(token) {
    const mine = await request("GET", "/api/assets", { token });
    for (const asset of mine.data.assets || []) {
        await request("DELETE", `/api/assets/${asset.sampleId}`, { token });
    }
}

function uploadForm(file, title, mime, tags) {
    const form = new FormData();
    if (title !== undefined) form.append("title", title);
    if (tags !== undefined) form.append("tags", JSON.stringify(tags));
    if (file) {
        form.append(
            "audio",
            new Blob([fs.readFileSync(file)], { type: mime }),
            path.basename(file)
        );
    }
    return form;
}

async function upload(token, file, title, mime, tags) {
    const started = Date.now();
    const response = await request("POST", "/api/assets/upload", {
        token,
        form: uploadForm(file, title, mime, tags)
    });
    response.ms = Date.now() - started;

    if (response.status === 429) {
        throw new Error(
            "Upload rate limit reached (30 uploads per 10 minutes per user), " +
            "probably because the test ran a moment ago. Restart the backend " +
            "(limits are kept in memory) or wait 10 minutes, then run it again."
        );
    }

    if (response.status === 201) created.push({ token, id: response.data.asset.sampleId });
    return response;
}

const titles = (response) => (response.data.assets || []).map((a) => a.title).sort();

async function main() {
    section("Server and public file exposure");

    const health = await request("GET", "/health");
    check("backend health endpoint responds", health.status === 200);

    const publicFolder = await request("GET", "/uploads/anything.wav");
    check("public /uploads route is gone", publicFolder.status === 404, `HTTP ${publicFolder.status}`);

    const tokenA = await account("e2e-a@audiosin.test");
    const tokenB = await account("e2e-b@audiosin.test");
    check("test accounts can log in", Boolean(tokenA && tokenB));

    await removeOldTestAssets(tokenA);
    await removeOldTestAssets(tokenB);

    section("Valid uploads (Batch 1)");

    const wav = tone("valid.wav", 440, 3);
    const first = await upload(tokenA, wav, "E2E WAV tone", "audio/wav");
    check("valid WAV upload returns 201", first.status === 201, `${first.ms} ms`);

    const asset = first.data.asset || {};
    check("response does not expose the storage path", !("filePath" in asset));
    check(
        "response does not expose the raw embedding vector",
        asset.embedding && !("vector" in asset.embedding) && asset.embedding.dimensions === 128
    );
    check("response does not expose the content hash", !("contentHash" in asset));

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

    section("Rejected uploads (Batch 1 + 2)");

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

    const duplicate = await upload(tokenB, wav, "E2E duplicate copy", "audio/wav");
    check(
        "identical file uploaded again is rejected with 409",
        duplicate.status === 409 && duplicate.data.existingAssetId === asset.sampleId,
        `HTTP ${duplicate.status}`
    );

    const unknownTag = await upload(tokenA, tone("tagbad.wav", 777, 1), "E2E bad tag", "audio/wav", ["MOOD:spooky"]);
    check("upload with an unknown tag is rejected with 400", unknownTag.status === 400);

    const freeText = await upload(tokenA, tone("tagfree.wav", 778, 1), "E2E free text tag", "audio/wav", ["my own tag"]);
    check("free-text tags are rejected with 400", freeText.status === 400);

    const tooMany = await upload(
        tokenA, tone("tagmany.wav", 779, 1), "E2E too many tags", "audio/wav",
        ["MOOD:dark", "MOOD:calm", "MOOD:warm", "MOOD:tense"]
    );
    check("4 tags in one category are rejected with 400", tooMany.status === 400);

    const after = countUploads();
    if (before !== null) {
        check("rejected uploads leave no files behind", after === before, `${before} -> ${after}`);
    }

    section("Controlled vocabulary and tags (Batch 2)");

    const vocabNoAuth = await request("GET", "/api/meta/vocabulary");
    check("vocabulary requires login", vocabNoAuth.status === 401);

    const vocab = await request("GET", "/api/meta/vocabulary", { token: tokenA });
    check(
        "vocabulary has 4 categories and a limit of 3",
        vocab.status === 200 &&
            vocab.data.categories.map((c) => c.category).join() ===
                "SOUND_SOURCE,FUNCTIONAL_ROLE,GENRE_STYLE,MOOD" &&
            vocab.data.maxPerCategory === 3
    );

    const kick = await upload(
        tokenA, tone("kick.wav", 60, 2), "E2E tagged drums dark", "audio/wav",
        ["SOUND_SOURCE:drums", "FUNCTIONAL_ROLE:rhythm", "MOOD:dark"]
    );
    check(
        "upload stores the selected tags",
        kick.status === 201 && kick.data.asset.tags.map((t) => t.key).join() ===
            "SOUND_SOURCE:drums,FUNCTIONAL_ROLE:rhythm,MOOD:dark",
        (kick.data.asset?.tags || []).map((t) => t.label).join(", ")
    );

    const perc = await upload(
        tokenA, tone("perc.wav", 90, 2), "E2E tagged percussion calm", "audio/wav",
        ["SOUND_SOURCE:percussion", "MOOD:calm"]
    );
    const drumsCalm = await upload(
        tokenA, tone("drumscalm.wav", 120, 2), "E2E tagged drums calm", "audio/wav",
        ["SOUND_SOURCE:drums", "MOOD:calm", "MOOD:warm", "MOOD:dreamy"]
    );
    check("3 tags in one category are accepted", perc.status === 201 && drumsCalm.status === 201);

    const search = (tags) => request(
        "GET",
        `/api/assets/search?query=E2E%20tagged&tags=${encodeURIComponent(tags)}`,
        { token: tokenB }
    );

    const orResult = await search("SOUND_SOURCE:drums,SOUND_SOURCE:percussion");
    check(
        "filter: drums OR percussion returns all three",
        titles(orResult).length === 3,
        titles(orResult).join(" | ")
    );

    const andResult = await search("SOUND_SOURCE:drums,MOOD:calm");
    check(
        "filter: drums AND calm returns only the matching asset",
        titles(andResult).join() === "E2E tagged drums calm",
        titles(andResult).join(" | ")
    );

    const mixed = await search("SOUND_SOURCE:drums,SOUND_SOURCE:percussion,MOOD:dark");
    check(
        "filter: (drums OR percussion) AND dark",
        titles(mixed).join() === "E2E tagged drums dark",
        titles(mixed).join(" | ")
    );

    const badFilter = await search("MOOD:spooky");
    check("search with an unknown tag returns 400", badFilter.status === 400);

    const badDuration = await request("GET", "/api/assets/search?minDuration=abc", { token: tokenB });
    check("search with an invalid duration returns 400", badDuration.status === 400);

    const kickId = kick.data.asset?.sampleId;

    const retag = await request("PUT", `/api/assets/${kickId}/tags`, {
        token: tokenA,
        json: { tags: ["SOUND_SOURCE:drums", "MOOD:energetic"] }
    });
    check(
        "owner can replace tags",
        retag.status === 200 && retag.data.asset.tags.map((t) => t.key).join() ===
            "SOUND_SOURCE:drums,MOOD:energetic"
    );

    const foreignRetag = await request("PUT", `/api/assets/${kickId}/tags`, {
        token: tokenB,
        json: { tags: ["MOOD:calm"] }
    });
    check("another user cannot change tags (403)", foreignRetag.status === 403, `HTTP ${foreignRetag.status}`);

    const invalidRetag = await request("PUT", `/api/assets/${kickId}/tags`, {
        token: tokenA,
        json: { tags: ["MOOD:dark", "MOOD:calm", "MOOD:warm", "MOOD:tense"] }
    });
    check("tag edit with 4 values in a category returns 400", invalidRetag.status === 400);

    const cleared = await request("PUT", `/api/assets/${kickId}/tags`, {
        token: tokenA,
        json: { tags: [] }
    });
    check("tags can be cleared", cleared.status === 200 && cleared.data.asset.tags.length === 0);

    const library = await request("GET", "/api/assets", { token: tokenA });
    check(
        "library list includes tags",
        library.status === 200 && library.data.assets.every((a) => Array.isArray(a.tags))
    );

    section("Authenticated streaming and download (Batch 1)");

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

    section("Similarity (P01 regression)");

    const similar = await request("GET", `/api/assets/${id}/similar?topK=2`, { token: tokenA });
    check("similarity search respects topK=2", similar.status === 200 && similar.data.results.length === 2);
    check(
        "similarity results do not expose vectors or paths",
        !JSON.stringify(similar.data).includes('"vector"') && !JSON.stringify(similar.data).includes("filePath")
    );
    check(
        "similarity results include tags",
        similar.data.results.every((r) => Array.isArray(r.asset.tags))
    );

    const badTopK = await request("GET", `/api/assets/${id}/similar?topK=0`, { token: tokenA });
    check("invalid topK returns 400", badTopK.status === 400);

    section("Ownership");

    const foreignDelete = await request("DELETE", `/api/assets/${id}`, { token: tokenB });
    check("another user cannot delete the asset (403)", foreignDelete.status === 403, `HTTP ${foreignDelete.status}`);

    const foreignEdit = await request("PATCH", `/api/assets/${id}`, { token: tokenB, json: { title: "Hacked" } });
    check("another user cannot edit the asset (403)", foreignEdit.status === 403, `HTTP ${foreignEdit.status}`);

    const ownEdit = await request("PATCH", `/api/assets/${id}`, { token: tokenA, json: { title: "E2E WAV tone renamed" } });
    check("owner can edit the title", ownEdit.status === 200 && ownEdit.data.asset.title === "E2E WAV tone renamed");

    section("Login rate limiting");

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

    section("Cleanup");

    let removed = 0;
    for (const item of created) {
        const response = await request("DELETE", `/api/assets/${item.id}`, { token: item.token });
        if (response.status === 200) removed += 1;
    }
    check("test assets deleted", removed === created.length, `${removed}/${created.length}`);

    const afterDelete = await request("GET", `/api/assets/${id}/stream`, { token: tokenA });
    check("deleted asset can no longer be streamed", afterDelete.status === 404);

    const reupload = await upload(tokenA, wav, "E2E re-upload after delete", "audio/wav");
    check("a deleted file can be uploaded again (no stale duplicate)", reupload.status === 201);
    if (reupload.status === 201) {
        await request("DELETE", `/api/assets/${reupload.data.asset.sampleId}`, { token: tokenA });
    }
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
