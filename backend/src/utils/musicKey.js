// Musical key helpers (thesis Section 2.5).
// Keys are written with sharps: C, C#, D, D#, E, F, F#, G, G#, A, A#, B.

import { httpError } from "./httpError.js";

export const PITCH_CLASSES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };

// Compatibility scores used in hybrid ranking. These are transparent
// design choices (not learned values) and are evaluated in R4.
export const KEY_SCORES = {
    same: 1.0,          // same tonic and mode               C major - C major
    relative: 0.8,      // relative major/minor               C major - A minor
    adjacent: 0.6,      // neighbour on the circle of fifths  C major - G major / F major
    parallel: 0.4,      // same tonic, other mode             C major - C minor
    other: 0.0
};

export function formatKey(tonic, mode) {
    return `${tonic} ${mode}`;
}

// Accepts "A:minor", "A minor", "a minor", "Bb:major" -> { tonic, mode }.
export function parseKey(text) {
    const match = /^\s*([A-Ga-g])([#b]?)\s*[: ]\s*(major|minor)\s*$/i.exec(String(text ?? ""));

    if (!match) {
        throw httpError(400, "Key must look like \"A:minor\" or \"C# major\".");
    }

    let tonic = match[1].toUpperCase() + match[2];
    tonic = FLAT_TO_SHARP[tonic] || tonic;

    if (!PITCH_CLASSES.includes(tonic)) {
        throw httpError(400, `Unknown key tonic: ${tonic}`);
    }

    return { tonic, mode: match[3].toLowerCase() };
}

// Graded key compatibility in [0, 1]; null if either key is unknown.
export function keyCompatibility(a, b) {
    if (!a || !b) {
        return null;
    }

    const ta = PITCH_CLASSES.indexOf(a.tonic);
    const tb = PITCH_CLASSES.indexOf(b.tonic);

    if (ta < 0 || tb < 0) {
        return null;
    }

    const interval = (tb - ta + 12) % 12;

    if (a.mode === b.mode) {
        if (interval === 0) return KEY_SCORES.same;
        if (interval === 5 || interval === 7) return KEY_SCORES.adjacent;
        return KEY_SCORES.other;
    }

    if (interval === 0) return KEY_SCORES.parallel;

    // Relative keys: a minor tonic is 9 semitones above its relative major.
    const major = a.mode === "major" ? ta : tb;
    const minor = a.mode === "major" ? tb : ta;
    if ((major + 9) % 12 === minor) return KEY_SCORES.relative;

    return KEY_SCORES.other;
}
