// =====================================================
// AudioSin API end-to-end test
//   Batch 1: upload security, authenticated streaming,
//            persistent analysis worker
//   Batch 2: controlled tags, tag filters, duplicate detection
//   Batch 3: tempo/key descriptors, BPM/key filters,
//            hybrid ranking R1-R4, uploaded-query similarity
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

// Click track: a short 1 kHz burst on every beat.
function clickTrack(name, bpm, seconds) {
    const period = (60 / bpm).toFixed(6);
    return makeAudio(name, [
        "-f", "lavfi", "-i",
        `aevalsrc=sin(2*PI*1000*t)*exp(-mod(t\\,${period})*200):s=44100:d=${seconds}`
    ]);
}

// i-iv-V-i progression in A minor, one second per chord.
function aMinorProgression(name) {
    const chord = (a, b, c) => `(sin(2*PI*${a}*t)+sin(2*PI*${b}*t)+sin(2*PI*${c}*t))/4`;
    const am = chord(220, 261.63, 329.63);
    const dm = chord(293.66, 349.23, 440);
    const e = chord(329.63, 415.3, 493.88);
    const expr = `if(lt(t\\,1)\\,${am}\\,if(lt(t\\,2)\\,${dm}\\,if(lt(t\\,3)\\,${e}\\,${am})))`;
    return makeAudio(name, ["-f", "lavfi", "-i", `aevalsrc=${expr}:s=44100:d=4`]);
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

function audioPart(form, file, mime) {
    form.append("audio", new Blob([fs.readFileSync(file)], { type: mime }), path.basename(file));
}

function uploadForm(file, title, mime, tags) {
    const form = new FormData();
    if (title !== undefined) form.append("title", title);
    if (tags !== undefined) form.append("tags", JSON.stringify(tags));
    if (file) audioPart(form, file, mime);
    return form;
}

function rateLimitHint(response) {
    if (response.status === 429) {
        throw new Error(
            "Upload rate limit reached (30 uploads per 10 minutes per user), " +
            "probably because the test ran a moment ago. Restart the backend " +
            "(limits are kept in memory) or wait 10 minutes, then run it again."
        );
    }
}

async function upload(token, file, title, mime, tags) {
    const started = Date.now();
    const response = await request("POST", "/api/assets/upload", {
        token,
        form: uploadForm(file, title, mime, tags)
    });
    response.ms = Date.now() - started;
    rateLimitHint(response);
    if (response.status === 201) created.push({ token, id: response.data.asset.sampleId });
    return response;
}

async function similarToRecording(token, file, mime, fields = {}) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        form.append(name, typeof value === "string" ? value : JSON.stringify(value));
    }
    if (file) audioPart(form, file, mime);
    const response = await request("POST", "/api/assets/similar/upload", { token, form });
    rateLimitHint(response);
    return response;
}

const titles = (response) => (response.data.assets || []).map((a) => a.title).sort();
const sum = (values) => values.reduce((a, b) => a + b, 0);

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

    const search = (query) => request("GET", `/api/assets/search?${query}`, { token: tokenB });
    const tagSearch = (tags) => search(`query=E2E%20tagged&tags=${encodeURIComponent(tags)}`);

    const orResult = await tagSearch("SOUND_SOURCE:drums,SOUND_SOURCE:percussion");
    check(
        "filter: drums OR percussion returns all three",
        titles(orResult).length === 3,
        titles(orResult).join(" | ")
    );

    const andResult = await tagSearch("SOUND_SOURCE:drums,MOOD:calm");
    check(
        "filter: drums AND calm returns only the matching asset",
        titles(andResult).join() === "E2E tagged drums calm",
        titles(andResult).join(" | ")
    );

    const mixed = await tagSearch("SOUND_SOURCE:drums,SOUND_SOURCE:percussion,MOOD:dark");
    check(
        "filter: (drums OR percussion) AND dark",
        titles(mixed).join() === "E2E tagged drums dark",
        titles(mixed).join(" | ")
    );

    const badFilter = await tagSearch("MOOD:spooky");
    check("search with an unknown tag returns 400", badFilter.status === 400);

    const badDuration = await search("minDuration=abc");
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

    section("Tempo and key descriptors (Batch 3)");

    const loop = await upload(
        tokenB, clickTrack("loop120.wav", 120, 8), "E2E click loop 120", "audio/wav",
        ["SOUND_SOURCE:drums", "FUNCTIONAL_ROLE:rhythm"]
    );
    const loopDescriptor = loop.data.asset?.descriptor;
    check(
        "120 BPM loop: tempo AVAILABLE and within 2 BPM",
        loop.status === 201 && loopDescriptor?.tempo.status === "AVAILABLE" &&
            Math.abs(loopDescriptor.tempo.bpm - 120) < 2,
        `${loopDescriptor?.tempo.status} ${loopDescriptor?.tempo.bpm} (${loopDescriptor?.backend})`
    );
    check(
        "descriptor response hides internal error details",
        loopDescriptor && !("errorMessage" in loopDescriptor)
    );

    const loop90 = await upload(
        tokenB, clickTrack("loop90.wav", 90, 8), "E2E click loop 90", "audio/wav",
        ["SOUND_SOURCE:percussion"]
    );
    check(
        "90 BPM loop: tempo within 2 BPM",
        loop90.status === 201 && Math.abs((loop90.data.asset?.descriptor?.tempo.bpm ?? 0) - 90) < 2,
        String(loop90.data.asset?.descriptor?.tempo.bpm)
    );

    const keys = await upload(
        tokenB, aMinorProgression("aminor.wav"), "E2E chords A minor", "audio/wav",
        ["SOUND_SOURCE:keys", "FUNCTIONAL_ROLE:chords"]
    );
    const keyDescriptor = keys.data.asset?.descriptor?.key;
    check(
        "chord progression: key estimated as A minor",
        keys.status === 201 && keyDescriptor?.label === "A minor",
        `${keyDescriptor?.status} ${keyDescriptor?.label} (strength ${keyDescriptor?.strength})`
    );

    const oneShot = shortClip.data.asset?.descriptor;
    check(
        "0.3 s one-shot: tempo and key NOT_APPLICABLE (no invented values)",
        oneShot?.tempo.status === "NOT_APPLICABLE" && oneShot?.tempo.bpm === null &&
            oneShot?.key.status === "NOT_APPLICABLE",
        `${oneShot?.tempo.status}/${oneShot?.key.status}`
    );

    const bpmHit = await search("query=E2E%20click&bpmMin=115&bpmMax=125");
    check(
        "BPM filter 115-125 finds only the 120 BPM loop",
        titles(bpmHit).join() === "E2E click loop 120",
        titles(bpmHit).join(" | ")
    );

    const bpmMiss = await search("query=E2E&bpmMin=130&bpmMax=140");
    check("BPM filter 130-140 finds nothing", bpmHit.status === 200 && titles(bpmMiss).length === 0);

    if (keyDescriptor?.status === "AVAILABLE") {
        const keyHit = await search(`query=E2E&key=${encodeURIComponent("A:minor")}`);
        check(
            "key filter A minor finds the chord progression",
            titles(keyHit).includes("E2E chords A minor"),
            titles(keyHit).join(" | ")
        );
    } else {
        check("key filter excludes UNRELIABLE estimates", (await search("query=E2E%20chords&key=A:minor")).data.assets.length === 0);
    }

    const badKey = await search("key=H:minor");
    check("invalid key filter returns 400", badKey.status === 400);

    const badBpm = await search("bpmMin=130&bpmMax=120");
    check("inverted BPM range returns 400", badBpm.status === 400);

    section("Hybrid ranking R1-R4 (Batch 3)");

    const loopId = loop.data.asset?.sampleId;
    const modes = {};
    for (const mode of ["R1", "R2", "R3", "R4"]) {
        modes[mode] = await request("GET", `/api/assets/${loopId}/similar?topK=10&mode=${mode}`, { token: tokenA });
    }

    check("all four modes return 200", Object.values(modes).every((r) => r.status === 200));
    check(
        "all modes rank the same candidate pool",
        new Set(Object.values(modes).map((r) => r.data.candidateCount)).size === 1,
        `candidates=${modes.R1.data.candidateCount}`
    );
    check(
        "R1 results are ordered by raw acoustic (cosine) similarity",
        modes.R1.data.results.every((r, i, all) => i === 0 || all[i - 1].acousticScore >= r.acousticScore)
    );
    check(
        "R1 score is the per-query normalised acoustic score (best = 1)",
        Math.abs(modes.R1.data.results[0].score - 1) < 1e-12 &&
            modes.R1.data.results.every((r) => Math.abs(r.score - r.components.vggish) < 1e-12)
    );
    check(
        "similarityScore keeps the raw cosine (backward compatible)",
        modes.R1.data.results.every((r) => r.similarityScore === r.acousticScore && r.acousticScore <= 1)
    );
    check(
        "each mode reports exactly its signals",
        modes.R1.data.signals.join() === "vggish" &&
            modes.R4.data.signals.join() === "vggish,context,tempo,key" &&
            Object.keys(modes.R3.data.results[0].components).join() === "vggish,context,tempo"
    );
    check(
        "weights actually used always sum to 1",
        Object.values(modes).every((r) =>
            r.data.results.every((x) => Math.abs(sum(Object.values(x.weightsUsed)) - 1) < 1e-9))
    );

    const r4LoopMatch = modes.R4.data.results.find((r) => r.asset.title === "E2E click loop 90");
    check(
        "R4 uses tempo when both loops have a reliable BPM",
        r4LoopMatch && r4LoopMatch.components.tempo !== null && r4LoopMatch.weightsUsed.tempo > 0,
        r4LoopMatch ? `tempo=${r4LoopMatch.components.tempo}` : "not in top 10"
    );
    const r4Untagged = modes.R4.data.results.find((r) => r.asset.tags.length === 0);
    check(
        "missing signals are left out, not scored as 0",
        r4Untagged && r4Untagged.components.context === null && !("context" in r4Untagged.weightsUsed)
    );

    const sourceInfo = modes.R4.data.source;
    check(
        "response includes the query's tags and descriptors",
        sourceInfo.tags.length === 2 && sourceInfo.descriptor.tempo.status === "AVAILABLE"
    );

    const filtered = await request(
        "GET", `/api/assets/${loopId}/similar?topK=10&mode=R4&tags=SOUND_SOURCE:drums`, { token: tokenA }
    );
    check(
        "filters are applied before ranking",
        filtered.status === 200 && filtered.data.results.length > 0 &&
            filtered.data.results.every((r) => r.asset.tags.some((t) => t.key === "SOUND_SOURCE:drums")),
        `${filtered.data.candidateCount} candidates`
    );

    const badMode = await request("GET", `/api/assets/${loopId}/similar?mode=R9`, { token: tokenA });
    check("invalid mode returns 400", badMode.status === 400);

    const defaultMode = await request("GET", `/api/assets/${loopId}/similar`, { token: tokenA });
    check(
        "without mode the API keeps the old behaviour (R1, top 10)",
        defaultMode.data.mode === "R1" && defaultMode.data.topK === 10
    );

    section("Similarity from an uploaded recording (Batch 3)");

    const assetsBefore = (await request("GET", "/api/assets/search?query=", { token: tokenA })).data.assets.length;
    const filesBefore = countUploads();

    const byRecording = await similarToRecording(
        tokenA, clickTrack("query118.wav", 118, 8), "audio/wav",
        { mode: "R4", topK: "5", tags: ["SOUND_SOURCE:drums"] }
    );
    check(
        "uploaded query returns ranked results",
        byRecording.status === 200 && byRecording.data.results.length > 0 && byRecording.data.mode === "R4",
        `HTTP ${byRecording.status}`
    );
    check(
        "query recording is analysed (tempo ~118 BPM)",
        Math.abs((byRecording.data.query?.descriptor?.tempo.bpm ?? 0) - 118) < 2,
        String(byRecording.data.query?.descriptor?.tempo.bpm)
    );
    check(
        "the closest loop by tempo ranks first in R4",
        byRecording.data.results?.[0]?.asset.title === "E2E click loop 120",
        byRecording.data.results?.map((r) => r.asset.title).slice(0, 3).join(" | ")
    );

    const assetsAfter = (await request("GET", "/api/assets/search?query=", { token: tokenA })).data.assets.length;
    check("query recording is not added to the library", assetsAfter === assetsBefore);
    if (filesBefore !== null) {
        check("query recording file is deleted afterwards", countUploads() === filesBefore, `${filesBefore} -> ${countUploads()}`);
    }

    const fakeQuery = path.join(tmp, "fakequery.wav");
    fs.writeFileSync(fakeQuery, "not audio at all");
    const badQuery = await similarToRecording(tokenA, fakeQuery, "audio/wav", { mode: "R1" });
    check("non-audio query file is rejected with 400", badQuery.status === 400, `HTTP ${badQuery.status}`);
    if (filesBefore !== null) {
        check("rejected query file is deleted too", countUploads() === filesBefore);
    }

    const noQueryFile = await similarToRecording(tokenA, null, null, { mode: "R1" });
    check("query without a file returns 400", noQueryFile.status === 400);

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
