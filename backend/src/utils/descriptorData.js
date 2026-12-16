// Converts worker output into database rows and API responses.
// Values from the Python worker are checked again here so that a
// malformed result can never be stored as AVAILABLE.

import { PITCH_CLASSES, formatKey } from "./musicKey.js";

export const DESCRIPTOR_STATUSES = [
    "PENDING", "PROCESSING", "AVAILABLE", "UNRELIABLE", "NOT_APPLICABLE", "FAILED"
];

const MODES = ["major", "minor"];

function finite(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function status(value) {
    return DESCRIPTOR_STATUSES.includes(value) ? value : "FAILED";
}

// Worker result -> AudioDescriptor fields (without assetId).
export function toDescriptorRecord(result) {
    if (!result || typeof result !== "object") {
        return {
            tempoStatus: "FAILED",
            keyStatus: "FAILED",
            errorMessage: "No descriptor result returned.",
            analyzedAt: new Date()
        };
    }

    const tempo = result.tempo || {};
    const key = result.key || {};

    let bpm = finite(tempo.bpm);
    let tempoStatus = status(tempo.status);
    if ((tempoStatus === "AVAILABLE" || tempoStatus === "UNRELIABLE") && !(bpm > 0 && bpm < 1000)) {
        tempoStatus = "FAILED";
        bpm = null;
    }

    let keyTonic = PITCH_CLASSES.includes(key.tonic) ? key.tonic : null;
    let keyMode = MODES.includes(key.mode) ? key.mode : null;
    let keyStatus = status(key.status);
    if ((keyStatus === "AVAILABLE" || keyStatus === "UNRELIABLE") && !(keyTonic && keyMode)) {
        keyStatus = "FAILED";
        keyTonic = null;
        keyMode = null;
    }

    const errors = [tempo.error && `tempo: ${tempo.error}`, key.error && `key: ${key.error}`]
        .filter(Boolean)
        .join("; ");

    return {
        bpm,
        tempoConfidence: finite(tempo.confidence),
        tempoStatus,
        keyTonic,
        keyMode,
        keyStrength: finite(key.strength),
        keyStatus,
        analysisBackend: typeof result.backend === "string" ? result.backend.slice(0, 40) : null,
        analysisMs: Number.isInteger(result.ms) ? result.ms : null,
        errorMessage: errors ? errors.slice(0, 500) : null,
        analyzedAt: new Date()
    };
}

// AudioDescriptor row -> API shape. Error details stay on the server.
export function serializeDescriptor(row) {
    if (!row) {
        return null;
    }

    return {
        tempo: {
            status: row.tempoStatus,
            bpm: row.bpm,
            confidence: row.tempoConfidence
        },
        key: {
            status: row.keyStatus,
            tonic: row.keyTonic,
            mode: row.keyMode,
            label: row.keyTonic && row.keyMode ? formatKey(row.keyTonic, row.keyMode) : null,
            strength: row.keyStrength
        },
        backend: row.analysisBackend,
        analyzedAt: row.analyzedAt
    };
}

// Values usable for ranking: only AVAILABLE estimates count.
export function rankingDescriptor(row) {
    return {
        bpm: row?.tempoStatus === "AVAILABLE" ? row.bpm : null,
        key: row?.keyStatus === "AVAILABLE" && row.keyTonic && row.keyMode
            ? { tonic: row.keyTonic, mode: row.keyMode }
            : null
    };
}
