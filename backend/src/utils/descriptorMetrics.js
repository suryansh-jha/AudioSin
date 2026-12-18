// =====================================================
// Tempo and key accuracy (thesis Section 4.3)
// -----------------------------------------------------
// Tempo (Gouyon et al., 2006):
//   Accuracy 1: estimate within +-4 % of the reference BPM
//   Accuracy 2: as Accuracy 1, also accepting 2x, 1/2x, 3x, 1/3x
//               ("octave" errors)
// Key (MIREX weighted score, as implemented in mir_eval,
// Raffel et al., 2014):
//   same key 1.0 | estimate a perfect fifth above (same mode) 0.5 |
//   relative major/minor 0.3 | parallel major/minor 0.2 | other 0
// =====================================================

import { PITCH_CLASSES } from "./musicKey.js";

export const TEMPO_TOLERANCE = 0.04;
const OCTAVE_FACTORS = [1, 2, 0.5, 3, 1 / 3];

export function tempoAccuracy1(estimate, reference, tolerance = TEMPO_TOLERANCE) {
    return Math.abs(estimate - reference) <= tolerance * reference;
}

export function tempoAccuracy2(estimate, reference, tolerance = TEMPO_TOLERANCE) {
    return OCTAVE_FACTORS.some((factor) => tempoAccuracy1(estimate, reference * factor, tolerance));
}

// Relationship of an estimated key to the reference key.
export function keyRelation(estimate, reference) {
    const e = PITCH_CLASSES.indexOf(estimate.tonic);
    const r = PITCH_CLASSES.indexOf(reference.tonic);

    if (e < 0 || r < 0) throw new Error("Unknown tonic.");

    if (estimate.mode === reference.mode) {
        if (e === r) return "same";
        if ((e - r + 12) % 12 === 7) return "fifth";
        return "other";
    }

    if (e === r) return "parallel";
    if (reference.mode === "major" && e === (r + 9) % 12) return "relative";
    if (reference.mode === "minor" && e === (r + 3) % 12) return "relative";
    return "other";
}

export const MIREX_KEY_SCORES = { same: 1, fifth: 0.5, relative: 0.3, parallel: 0.2, other: 0 };

export function mirexKeyScore(estimate, reference) {
    return MIREX_KEY_SCORES[keyRelation(estimate, reference)];
}
