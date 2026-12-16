// =====================================================
// Hybrid ranking R1-R4 (thesis Section 2.5)
// -----------------------------------------------------
//   R1  VGGish
//   R2  VGGish + contextual tags
//   R3  VGGish + contextual tags + tempo
//   R4  VGGish + contextual tags + tempo + musical key
//
// score = sum(w_i * s_i) / sum(w_i)
// over the signals that the mode enables AND that are available for
// both the query and the candidate. A missing signal is left out
// (its weight is redistributed); it is never scored as 0, so an
// untagged or rhythm-less sample is not penalised.
//
// R2 and R3 use the same base weights as R4, restricted to their
// signals, so each mode differs from the previous one by exactly one
// signal. The weights are design choices, not optimised values.
//
// Score normalisation: VGGish cosine values are compressed (typically
// 0.9-1.0), while tag, tempo and key scores span 0-1. Fused without
// normalisation, the acoustic term would be almost the same for every
// candidate, so its 50 % weight would have little effect in R2-R4.
// The acoustic scores are therefore min-max normalised per query over
// the candidate pool (best = 1, worst = 0) before fusion. R1 keeps
// exactly the cosine order. The raw cosine is reported separately.
//
// Note on missing signals: a candidate is scored only on the signals
// available for it. An unlabelled candidate is therefore judged on
// acoustic similarity alone and is neither penalised nor rewarded for
// missing tags/tempo/key. The effect of R2-R4 thus depends on how many
// assets are tagged and have reliable descriptors (report coverage).
// =====================================================

import { cosineSimilarity } from "./vectorSimilarity.js";
import { keyCompatibility } from "./musicKey.js";
import { httpError } from "./httpError.js";

export const BASE_WEIGHTS = Object.freeze({
    vggish: 0.5,
    context: 0.2,
    tempo: 0.15,
    key: 0.15
});

export const RANKING_MODES = Object.freeze({
    R1: ["vggish"],
    R2: ["vggish", "context"],
    R3: ["vggish", "context", "tempo"],
    R4: ["vggish", "context", "tempo", "key"]
});

// Relative BPM difference at which the tempo score reaches 0.
export const TEMPO_TOLERANCE = 0.1;

export function parseRankingMode(value, fallback = "R1") {
    if (value === undefined || value === null || value === "") {
        return fallback;
    }

    const mode = String(value).toUpperCase();

    if (!RANKING_MODES[mode]) {
        throw httpError(400, "mode must be one of R1, R2, R3, R4.");
    }

    return mode;
}

// Cosine similarity clamped to [0, 1].
export function acousticScore(vectorA, vectorB) {
    const cosine = cosineSimilarity(vectorA, vectorB);
    return Math.min(1, Math.max(0, Number.isFinite(cosine) ? cosine : 0));
}

// Jaccard overlap of two tag-key lists; null if either has no tags.
export function contextScore(tagsA, tagsB) {
    if (!tagsA?.length || !tagsB?.length) {
        return null;
    }

    const a = new Set(tagsA);
    const b = new Set(tagsB);
    let shared = 0;

    for (const key of a) {
        if (b.has(key)) shared += 1;
    }

    return shared / (a.size + b.size - shared);
}

// 1 for equal tempo, falling linearly to 0 at a 10 % difference.
// Half and double tempo count as equivalent (60 BPM ~ 120 BPM), because
// tempo estimators and musicians often disagree by a factor of two.
export function tempoScore(bpmA, bpmB) {
    if (!(bpmA > 0) || !(bpmB > 0)) {
        return null;
    }

    const difference = Math.min(
        ...[bpmB, bpmB * 2, bpmB / 2].map((value) => Math.abs(bpmA - value) / bpmA)
    );

    return Math.max(0, 1 - difference / TEMPO_TOLERANCE);
}

export function keyScore(keyA, keyB) {
    return keyCompatibility(keyA, keyB);
}

// Min-max normalisation to [0, 1]. Equal values all map to 1.
export function minMaxNormalize(values) {
    if (values.length === 0) {
        return [];
    }

    const min = Math.min(...values);
    const max = Math.max(...values);

    return values.map((value) => (max > min ? (value - min) / (max - min) : 1));
}

// query / candidate: { vector, tags: [keys], bpm, key: { tonic, mode } }
// acoustic: optional pre-computed (normalised) acoustic score.
export function scoreCandidate(query, candidate, mode = "R1", weights = BASE_WEIGHTS, acoustic) {
    const all = {
        vggish: acoustic ?? acousticScore(query.vector, candidate.vector),
        context: contextScore(query.tags, candidate.tags),
        tempo: tempoScore(query.bpm, candidate.bpm),
        key: keyScore(query.key, candidate.key)
    };

    const components = {};
    const weightsUsed = {};
    let weightSum = 0;
    let total = 0;

    for (const signal of RANKING_MODES[mode]) {
        components[signal] = all[signal];

        if (all[signal] !== null) {
            weightsUsed[signal] = weights[signal];
            weightSum += weights[signal];
            total += weights[signal] * all[signal];
        }
    }

    // Normalise the weights that were actually used.
    for (const signal of Object.keys(weightsUsed)) {
        weightsUsed[signal] = weightsUsed[signal] / weightSum;
    }

    return {
        score: weightSum > 0 ? total / weightSum : 0,
        components,
        weightsUsed
    };
}

// Ranks candidates (each { id, ...signals, payload }) for one query.
// Ties: higher raw acoustic score first, then id, so results are repeatable.
export function rankCandidates(query, candidates, { mode = "R1", topK = 10, weights } = {}) {
    const raw = candidates.map((candidate) => acousticScore(query.vector, candidate.vector));
    const normalised = minMaxNormalize(raw);

    return candidates
        .map((candidate, index) => ({
            id: candidate.id,
            payload: candidate.payload,
            rawAcoustic: raw[index],
            ...scoreCandidate(query, candidate, mode, weights, normalised[index])
        }))
        .sort((a, b) =>
            b.score - a.score ||
            b.rawAcoustic - a.rawAcoustic ||
            String(a.id).localeCompare(String(b.id))
        )
        .slice(0, topK);
}
