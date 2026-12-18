// Extracts BPM and key hints from sample-pack filenames such as
//   "PSJ2_Synth_Loop_128_Am.wav", "Kick 120bpm F# minor.wav".
// These are HINTS for the reference-label file: pack metadata can be
// wrong, so every hint must be checked by listening before it is used
// as a reference value.

const SEPARATORS = /[\s_\-.()[\]]+/;

export function bpmHint(filename) {
    const name = String(filename);
    const explicit = /(\d{2,3}(?:\.\d+)?)\s*bpm/i.exec(name) || /bpm\s*(\d{2,3}(?:\.\d+)?)/i.exec(name);
    if (explicit) {
        const bpm = Number(explicit[1]);
        return bpm >= 40 && bpm <= 250 ? bpm : null;
    }
    // A bare number token between separators, in a plausible tempo range.
    const tokens = name.replace(/\.[a-z0-9]+$/i, "").split(SEPARATORS);
    const numbers = tokens.filter((t) => /^\d{2,3}$/.test(t)).map(Number).filter((n) => n >= 60 && n <= 200);
    return numbers.length === 1 ? numbers[0] : null;
}

const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };

// Returns e.g. "A:minor". A bare tonic ("C") is returned as major with
// "?" because packs usually, but not always, mean major.
export function keyHint(filename) {
    const tokens = String(filename).replace(/\.[a-z0-9]+$/i, "").split(SEPARATORS);

    for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i];
        const next = (tokens[i + 1] || "").toLowerCase();
        const match = /^([A-G])([#b]?)(m|min|minor|maj|major)?$/.exec(token);
        if (!match) continue;

        let tonic = match[1] + match[2];
        tonic = FLAT_TO_SHARP[tonic] || tonic;
        let suffix = match[3];
        if (!suffix && ["min", "minor", "maj", "major"].includes(next)) suffix = next;

        if (suffix) {
            return `${tonic}:${suffix.startsWith("maj") ? "major" : "minor"}`;
        }
        // Single capital letters are only accepted when they look like a key
        // (avoid words like "A" in titles): require a neighbouring token.
        if (token.length <= 2 && i > 0) return `${tonic}:major?`;
    }
    return null;
}
