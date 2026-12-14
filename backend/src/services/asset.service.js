import path from "path";
import crypto from "crypto";
import prisma from "../config/prisma.js";
import fs from "fs/promises";
import { extractAudioMetadata } from "./audioMetadata.service.js";
import { generateAudioEmbedding } from "./aiEmbedding.service.js";
import { cosineSimilarity } from "../utils/vectorSimilarity.js";
import { parseTopK } from "../utils/topK.js";
import { validateAudioContent } from "./audioValidation.service.js";
import { resolveStoredFile } from "../config/paths.js";

function generateSku(sampleId) {
    const year = new Date().getFullYear();
    const shortId = sampleId.slice(0, 8).toUpperCase();
    return `AS-AUD-${year}-${shortId}`;
}

export async function createAudioAsset({ file, title, userId }) {
    if (!file) {
        const error = new Error("Audio file is required.");
        error.statusCode = 400;
        throw error;
    }

    if (typeof title !== "string" || title.trim().length < 2) {
        const error = new Error("Asset title is required.");
        error.statusCode = 400;
        throw error;
    }

    const tempId = crypto.randomUUID();
    const stringSku = generateSku(tempId);

    // Validate actual audio content before processing.
    await validateAudioContent(file.path);

    // Extract technical metadata.
    const metadata = await extractAudioMetadata(file.path);

    // Generate VGGish embedding.
    const embedding = await generateAudioEmbedding(file.path);

    // Keep asset creation and activity logging atomic.
    const asset = await prisma.$transaction(async (tx) => {
        const createdAsset = await tx.audioAsset.create({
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
                uploadedBy: userId
            }
        });

        await tx.interactionLog.create({
            data: {
                userId,
                actionType: "UPLOAD",
                activityContext:
                    `Uploaded audio asset: ${createdAsset.title}`
            }
        });

        return createdAsset;
    });

    return asset;
}

export async function getUserAssets(userId) {
    return prisma.audioAsset.findMany({
        where: {
            uploadedBy: userId
        },
        orderBy: {
            createdAt: "desc"
        }
    });
}

export async function getAssetById(assetId, user) {
    const asset = await prisma.audioAsset.findUnique({
        where: {
            sampleId: assetId
        }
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

export async function searchAssets(user, filters) {
    const { query, minDuration, maxDuration } = filters;

    const where = {
        AND: []
    };

    if (query) {
        where.AND.push({
            title: {
                contains: query,
                mode: "insensitive"
            }
        });
    }

    if (minDuration || maxDuration) {
        where.AND.push({
            duration: {
                ...(minDuration
                    ? { gte: Number(minDuration) }
                    : {}),
                ...(maxDuration
                    ? { lte: Number(maxDuration) }
                    : {})
            }
        });
    }

    if (where.AND.length === 0) {
        delete where.AND;
    }

    return prisma.audioAsset.findMany({
        where,
        include: {
            user: {
                select: {
                    id: true,
                    email: true,
                    userRole: true
                }
            }
        },
        orderBy: {
            createdAt: "desc"
        }
    });
}

export async function updateAsset(assetId, user, updateData) {
    const asset = await getAssetById(assetId, user);

    const allowedUpdates = {};

    if (
        updateData.title &&
        updateData.title.trim().length >= 2
    ) {
        allowedUpdates.title = updateData.title.trim();
    }

    if (
        updateData.licenseType &&
        updateData.licenseType.trim().length >= 2
    ) {
        allowedUpdates.licenseType =
            updateData.licenseType.trim();
    }

    if (Object.keys(allowedUpdates).length === 0) {
        throw new Error(
            "No valid fields provided for update."
        );
    }

    const updatedAsset = await prisma.audioAsset.update({
        where: {
            sampleId: asset.sampleId
        },
        data: allowedUpdates
    });

    await prisma.interactionLog.create({
        data: {
            userId: user.id,
            actionType: "UPLOAD",
            activityContext:
                `Updated audio asset: ${updatedAsset.title}`
        }
    });

    return updatedAsset;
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
            asset: {
                include: {
                    // Never select the full user row: it contains the
                    // password hash.
                    user: {
                        select: {
                            id: true,
                            email: true,
                            userRole: true
                        }
                    }
                }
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
        throw new Error(
            "Source asset has no AI embedding."
        );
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
        include: {
            user: {
                select: {
                    id: true,
                    email: true,
                    userRole: true
                }
            }
        }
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
