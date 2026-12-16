// =====================================================
// Similarity search with hybrid ranking R1-R4
// -----------------------------------------------------
// Query = an existing asset, or an uploaded recording that is
// analysed but NOT stored.
// Candidates = all other assets with an embedding that match the
// optional filters. Filters are applied before ranking, so every
// mode (R1-R4) ranks exactly the same candidate pool.
// =====================================================

import fs from "node:fs/promises";

import prisma from "../config/prisma.js";
import { ASSET_INCLUDE } from "./asset.service.js";
import { analyzeAudio } from "./aiEmbedding.service.js";
import { validateAudioContent } from "./audioValidation.service.js";
import { parseTopK } from "../utils/topK.js";
import { httpError } from "../utils/httpError.js";
import { parseRankingMode, rankCandidates, BASE_WEIGHTS, RANKING_MODES } from "../utils/hybridRanking.js";
import { parseSearchFilters, buildAssetWhere } from "../utils/searchFilters.js";
import { parseTagInput, validateTagKeys, formatAssetTags } from "../utils/tags.js";
import { rankingDescriptor, toDescriptorRecord, serializeDescriptor } from "../utils/descriptorData.js";

function toRankable(asset) {
    const descriptor = rankingDescriptor(asset.descriptor);

    return {
        id: asset.sampleId,
        vector: asset.embedding?.vector,
        tags: formatAssetTags(asset.tags).map((tag) => tag.key),
        bpm: descriptor.bpm,
        key: descriptor.key,
        payload: asset
    };
}

function parseOptions(options) {
    return {
        topK: parseTopK(options.topK ?? 10),
        mode: parseRankingMode(options.mode, "R1"),
        filters: parseSearchFilters(options.filters || {})
    };
}

async function rankAgainstLibrary(query, { topK, mode, filters }, excludeId) {
    const where = buildAssetWhere(filters);

    const assets = await prisma.audioAsset.findMany({
        where: {
            ...where,
            ...(excludeId ? { sampleId: { not: excludeId } } : {}),
            embedding: { not: null }
        },
        include: ASSET_INCLUDE
    });

    const candidates = assets
        .filter((asset) => Array.isArray(asset.embedding?.vector))
        .map(toRankable);

    const results = rankCandidates(query, candidates, { mode, topK });

    return {
        mode,
        topK,
        signals: RANKING_MODES[mode],
        baseWeights: BASE_WEIGHTS,
        candidateCount: candidates.length,
        results
    };
}

async function logSearch(userId, text) {
    try {
        await prisma.interactionLog.create({
            data: { userId, actionType: "SEARCH", activityContext: text.slice(0, 300) }
        });
    } catch (error) {
        console.warn("[Search log] skipped:", error.message);
    }
}

// Query by an existing library asset.
export async function findSimilarAssets(assetId, options = {}, user = null) {
    const parsed = parseOptions(options);

    const source = await prisma.audioAsset.findUnique({
        where: { sampleId: assetId },
        include: ASSET_INCLUDE
    });

    if (!source) {
        throw httpError(404, "Source asset not found.");
    }

    if (!Array.isArray(source.embedding?.vector)) {
        throw httpError(400, "Source asset has no AI embedding.");
    }

    const ranking = await rankAgainstLibrary(toRankable(source), parsed, source.sampleId);

    if (user) {
        await logSearch(user.id, `Similarity search (${parsed.mode}, top ${parsed.topK}) from "${source.title}"`);
    }

    return { source, ...ranking };
}

// Query by an uploaded recording. The file is validated, analysed and
// always deleted afterwards; it is never added to the library.
export async function findSimilarToRecording(file, options = {}, user = null) {
    if (!file) {
        throw httpError(400, "Audio file is required.");
    }

    try {
        const parsed = parseOptions(options);
        const queryTags = validateTagKeys(parseTagInput(options.tags));

        try {
            await validateAudioContent(file.path);
        } catch {
            throw httpError(400, "The query file is not valid, decodable audio.");
        }

        const { embedding, descriptors } = await analyzeAudio(file.path);

        const descriptorRecord = toDescriptorRecord(descriptors);
        const usable = rankingDescriptor(descriptorRecord);

        const query = {
            id: "query",
            vector: embedding.vector,
            tags: queryTags,
            bpm: usable.bpm,
            key: usable.key
        };

        const ranking = await rankAgainstLibrary(query, parsed, null);

        if (user) {
            await logSearch(user.id, `Similarity search (${parsed.mode}, top ${parsed.topK}) from an uploaded recording`);
        }

        return {
            query: {
                filename: file.originalname,
                tags: queryTags,
                descriptor: serializeDescriptor(descriptorRecord)
            },
            ...ranking
        };
    } finally {
        await fs.unlink(file.path).catch(() => {});
    }
}
