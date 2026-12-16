import crypto from "crypto";
import prisma from "../config/prisma.js";
import fs from "fs/promises";
import { extractAudioMetadata } from "./audioMetadata.service.js";
import { generateAudioEmbedding } from "./aiEmbedding.service.js";
import { cosineSimilarity } from "../utils/vectorSimilarity.js";
import { parseTopK } from "../utils/topK.js";
import { validateAudioContent } from "./audioValidation.service.js";
import { resolveStoredFile } from "../config/paths.js";
import { findTagIds } from "./tag.service.js";
import { hashFile } from "../utils/fileHash.js";
import { httpError } from "../utils/httpError.js";
import {
    parseTagInput,
    validateTagKeys,
    buildTagFilterClauses
} from "../utils/tags.js";

// Relations returned with every asset. The user select never includes
// the password hash.
export const ASSET_INCLUDE = {
    user: {
        select: {
            id: true,
            email: true,
            userRole: true
        }
    },
    tags: {
        include: {
            tag: true
        }
    }
};

function generateSku(sampleId) {
    const year = new Date().getFullYear();
    const shortId = sampleId.slice(0, 8).toUpperCase();
    return `AS-AUD-${year}-${shortId}`;
}

async function findDuplicate(contentHash, client = prisma) {
    return client.audioAsset.findFirst({
        where: { contentHash },
        select: { sampleId: true, title: true }
    });
}

function duplicateError(existing) {
    return httpError(
        409,
        `This audio file has already been uploaded as "${existing.title}".`,
        { existingAssetId: existing.sampleId }
    );
}

export async function createAudioAsset({ file, title, userId, tags }) {
    if (!file) {
        throw httpError(400, "Audio file is required.");
    }

    if (typeof title !== "string" || title.trim().length < 2) {
        throw httpError(400, "Asset title is required.");
    }

    // Tags are checked before any expensive processing.
    const tagKeys = validateTagKeys(parseTagInput(tags));

    // Exact duplicates (byte-identical files) are rejected before analysis.
    const contentHash = await hashFile(file.path);
    const duplicate = await findDuplicate(contentHash);

    if (duplicate) {
        throw duplicateError(duplicate);
    }

    const tempId = crypto.randomUUID();
    const stringSku = generateSku(tempId);

    // Validate actual audio content before processing.
    await validateAudioContent(file.path);

    // Extract technical metadata.
    const metadata = await extractAudioMetadata(file.path);

    // Generate VGGish embedding.
    const embedding = await generateAudioEmbedding(file.path);

    // Asset, tags and activity log are written together or not at all.
    const asset = await prisma.$transaction(async (tx) => {
        // Second check closes most of the gap between two identical
        // uploads that started at the same time.
        const lateDuplicate = await findDuplicate(contentHash, tx);
        if (lateDuplicate) {
            throw duplicateError(lateDuplicate);
        }

        const tagIds = await findTagIds(tagKeys, tx);

        await tx.audioAsset.create({
            data: {
                sampleId: tempId,
                stringSku,
                title: title.trim(),
                originalFilename: file.originalname,
                filePath: file.path,
                fileSizeInBytes: BigInt(file.size),
                duration: metadata.duration,
                sampleRate: metadata.sampleRate,
                bitDepth: metadata.bitDepth,
                embedding,
                contentHash,
                uploadedBy: userId,
                tags: {
                    create: tagIds.map((tagId) => ({ tagId }))
                }
            }
        });

        await tx.interactionLog.create({
            data: {
                userId,
                actionType: "UPLOAD",
                activityContext: `Uploaded audio asset: ${title.trim()}` +
                    (tagKeys.length ? ` (${tagKeys.length} tags)` : "")
            }
        });

        return tx.audioAsset.findUnique({
            where: { sampleId: tempId },
            include: ASSET_INCLUDE
        });
    });

    return asset;
}

export async function getUserAssets(userId) {
    return prisma.audioAsset.findMany({
        where: {
            uploadedBy: userId
        },
        include: ASSET_INCLUDE,
        orderBy: {
            createdAt: "desc"
        }
    });
}

export async function getAssetById(assetId, user) {
    const asset = await prisma.audioAsset.findUnique({
        where: {
            sampleId: assetId
        },
        include: ASSET_INCLUDE
    });

    if (!asset) {
        throw new Error("Asset not found.");
    }

    if (
        user.userRole !== "ADMIN" &&
        asset.uploadedBy !== user.id
    ) {
        throw new Error("Access denied.");
    }

    return asset;
}

export async function deleteAsset(assetId, user) {
    const asset = await getAssetById(assetId, user);

    // Tag links are removed automatically (ON DELETE CASCADE).
    await prisma.audioAsset.delete({
        where: {
            sampleId: asset.sampleId
        }
    });

    try {
        // Only delete files that are inside the upload directory.
        const storedFile = resolveStoredFile(asset.filePath);
        if (!storedFile) {
            throw new Error("Stored path outside upload directory.");
        }
        await fs.unlink(storedFile);
    } catch (error) {
        console.warn(
            `File deletion skipped or failed: ${asset.filePath}`
        );
    }

    await prisma.interactionLog.create({
        data: {
            userId: user.id,
            actionType: "DELETE",
            activityContext:
                `Deleted audio asset: ${asset.title}`
        }
    });

    return asset;
}

function parseDuration(value, name) {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number < 0) {
        throw httpError(400, `${name} must be a non-negative number.`);
    }

    return number;
}

export async function searchAssets(user, filters) {
    const { query } = filters;
    const minDuration = parseDuration(filters.minDuration, "minDuration");
    const maxDuration = parseDuration(filters.maxDuration, "maxDuration");

    // Tag filter: OR within a category, AND between categories.
    const tagKeys = validateTagKeys(parseTagInput(filters.tags), {
        limitPerCategory: false
    });

    const where = {
        AND: []
    };

    if (query) {
        where.AND.push({
            title: {
                contains: String(query),
                mode: "insensitive"
            }
        });
    }

    if (minDuration !== undefined || maxDuration !== undefined) {
        where.AND.push({
            duration: {
                ...(minDuration !== undefined ? { gte: minDuration } : {}),
                ...(maxDuration !== undefined ? { lte: maxDuration } : {})
            }
        });
    }

    where.AND.push(...buildTagFilterClauses(tagKeys));

    if (where.AND.length === 0) {
        delete where.AND;
    }

    return prisma.audioAsset.findMany({
        where,
        include: ASSET_INCLUDE,
        orderBy: {
            createdAt: "desc"
        }
    });
}

export async function updateAsset(assetId, user, updateData) {
    const asset = await getAssetById(assetId, user);

    const allowedUpdates = {};

    if (
        typeof updateData.title === "string" &&
        updateData.title.trim().length >= 2
    ) {
        allowedUpdates.title = updateData.title.trim();
    }

    if (
        typeof updateData.licenseType === "string" &&
        updateData.licenseType.trim().length >= 2
    ) {
        allowedUpdates.licenseType =
            updateData.licenseType.trim();
    }

    if (Object.keys(allowedUpdates).length === 0) {
        throw httpError(400, "No valid fields provided for update.");
    }

    const updatedAsset = await prisma.audioAsset.update({
        where: {
            sampleId: asset.sampleId
        },
        data: allowedUpdates,
        include: ASSET_INCLUDE
    });

    await prisma.interactionLog.create({
        data: {
            userId: user.id,
            actionType: "UPDATE",
            activityContext:
                `Updated audio asset: ${updatedAsset.title}`
        }
    });

    return updatedAsset;
}

// Replaces all contextual tags of an asset (owner or administrator only).
export async function setAssetTags(assetId, user, rawTags) {
    const asset = await getAssetById(assetId, user);
    const tagKeys = validateTagKeys(parseTagInput(rawTags));

    return prisma.$transaction(async (tx) => {
        const tagIds = await findTagIds(tagKeys, tx);

        await tx.assetTag.deleteMany({ where: { assetId: asset.sampleId } });

        if (tagIds.length > 0) {
            await tx.assetTag.createMany({
                data: tagIds.map((tagId) => ({ assetId: asset.sampleId, tagId }))
            });
        }

        await tx.interactionLog.create({
            data: {
                userId: user.id,
                actionType: "UPDATE",
                activityContext:
                    `Updated tags of audio asset: ${asset.title} (${tagKeys.length} tags)`
            }
        });

        return tx.audioAsset.findUnique({
            where: { sampleId: asset.sampleId },
            include: ASSET_INCLUDE
        });
    });
}

export async function getDownloadableAsset(assetId) {
    const asset = await prisma.audioAsset.findUnique({
        where: {
            sampleId: assetId
        }
    });

    if (!asset) {
        throw new Error("Asset not found.");
    }

    return asset;
}

export async function getMyDownloadedAssets(userId) {
    const downloads = await prisma.downloadHistory.findMany({
        where: {
            userId
        },
        include: {
            // ASSET_INCLUDE selects only safe user fields (no password hash).
            asset: {
                include: ASSET_INCLUDE
            }
        },
        orderBy: {
            createdAt: "desc"
        }
    });

    return downloads;
}

// =====================================================
// P01: Configurable Top-K Similarity Search
// =====================================================

export async function findSimilarAssets(assetId, topK = 5) {
    const limit = parseTopK(topK);

    const sourceAsset = await prisma.audioAsset.findUnique({
        where: {
            sampleId: assetId
        }
    });

    if (!sourceAsset) {
        throw new Error("Source asset not found.");
    }

    if (!sourceAsset.embedding?.vector) {
        throw httpError(400, "Source asset has no AI embedding.");
    }

    const otherAssets = await prisma.audioAsset.findMany({
        where: {
            sampleId: {
                not: assetId
            },
            embedding: {
                not: null
            }
        },
        include: ASSET_INCLUDE
    });

    const results = otherAssets
        .filter((asset) => asset.embedding?.vector)
        .map((asset) => ({
            asset,
            similarityScore: cosineSimilarity(
                sourceAsset.embedding.vector,
                asset.embedding.vector
            )
        }))
        .sort(
            (a, b) =>
                b.similarityScore - a.similarityScore
        )
        .slice(0, limit);

    return results;
}
