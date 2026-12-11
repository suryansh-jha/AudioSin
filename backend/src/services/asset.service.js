import path from "path";
import crypto from "crypto";
import prisma from "../config/prisma.js";
import fs from "fs/promises";

import { extractAudioMetadata } from "./audioMetadata.service.js";
import { generateAudioEmbedding } from "./aiEmbedding.service.js";
import { cosineSimilarity } from "../utils/vectorSimilarity.js";
import { parseTopK } from "../utils/topK.js";
import { validateAudioContent } from "./audioValidation.service.js";


function generateSku(sampleId) {
    const year = new Date().getFullYear();
    const shortId = sampleId.slice(0, 8).toUpperCase();

    return `AS-AUD-${year}-${shortId}`;
}


export async function createAudioAsset({ file, title, userId }) {
    if (!file) {
        throw new Error("Audio file is required.");
    }

    if (!title || title.trim().length < 2) {
        throw new Error("Asset title is required.");
    }

    const tempId = crypto.randomUUID();
    const stringSku = generateSku(tempId);

    await validateAudioContent(file.path);

    const metadata = await extractAudioMetadata(file.path);
    const embedding = await generateAudioEmbedding(file.path);

    const asset = await prisma.audioAsset.create({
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

    await prisma.interactionLog.create({
        data: {
            userId,
            actionType: "UPLOAD",
            activityContext: `Uploaded audio asset: ${asset.title}`
        }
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
        await fs.unlink(asset.filePath);
    } catch (error) {
        console.warn(
            `File deletion skipped or failed: ${asset.filePath}`
        );
    }

    await prisma.interactionLog.create({
        data: {
            userId: user.id,
            actionType: "DELETE",
            activityContext: `Deleted audio asset: ${asset.title}`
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
                    user: true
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

    // Validate the requested number of results.
    // Default remains 5 for backward compatibility.
    const limit = parseTopK(topK);

    // Retrieve the source audio asset.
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

    // Retrieve candidate assets with stored embeddings.
    // The source asset is excluded.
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

    // Calculate cosine similarity for each candidate.
    const results = otherAssets
        .filter((asset) => asset.embedding?.vector)
        .map((asset) => ({
            asset,
            similarityScore: cosineSimilarity(
                sourceAsset.embedding.vector,
                asset.embedding.vector
            )
        }))

        // Highest similarity first.
        .sort(
            (a, b) =>
                b.similarityScore - a.similarityScore
        )

        // P01: Use the validated configurable limit.
        .slice(0, limit);

    return results;
}