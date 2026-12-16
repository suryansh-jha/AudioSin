import fs from "node:fs/promises";
import path from "node:path";

import {
    createAudioAsset,
    getUserAssets,
    getAssetById,
    deleteAsset,
    searchAssets,
    updateAsset,
    getDownloadableAsset,
    getMyDownloadedAssets,
    findSimilarAssets,
    setAssetTags
} from "../services/asset.service.js";

import prisma from "../config/prisma.js";
import { serializeAsset } from "../utils/serializeAsset.js";
import { resolveStoredFile, AUDIO_CONTENT_TYPES } from "../config/paths.js";

// Maps known service errors to HTTP status codes.
// Unexpected errors become 500 with a generic message.
function statusFor(error, fallback = 400) {
    if (error.statusCode) return error.statusCode;
    if (error.status) return error.status;
    if (/not found/i.test(error.message)) return 404;
    if (/access denied/i.test(error.message)) return 403;
    return fallback;
}

function sendError(res, error, fallback = 400) {
    const status = statusFor(error, fallback);

    if (status >= 500) {
        console.error("[AudioSin Error]", { name: error.name, message: error.message });
        return res.status(status).json({ message: "Request could not be completed." });
    }

    return res.status(status).json({ message: error.message });
}

async function cleanupFailedUpload(file) {
    if (!file?.path) {
        return;
    }

    try {
        // Do not remove files referenced by committed assets.
        const existingAsset = await prisma.audioAsset.findFirst({
            where: { filePath: file.path },
            select: { sampleId: true }
        });

        if (existingAsset) {
            console.warn("[Upload Cleanup] File belongs to an existing asset.");
            return;
        }

        try {
            await fs.unlink(file.path);
            console.log("[Upload Cleanup] Unreferenced file removed.");
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }
        }
    } catch (error) {
        console.error("[Upload Cleanup Error]", {
            name: error.name,
            code: error.code,
            message: error.message
        });
    }
}

export async function uploadAsset(req, res) {
    const startedAt = Date.now();

    try {
        const asset = await createAudioAsset({
            file: req.file,
            title: req.body?.title,
            tags: req.body?.tags,
            userId: req.user.id
        });

        console.log(
            `[Upload] ${asset.sampleId} processed in ${Date.now() - startedAt} ms`
        );

        return res.status(201).json({
            message: "Audio asset uploaded successfully.",
            asset: serializeAsset(asset)
        });
    } catch (error) {
        console.error("[AudioSin Upload Error]", {
            name: error.name,
            code: error.code,
            message: error.message
        });

        await cleanupFailedUpload(req.file);

        // 400: invalid request, 409: duplicate file. Anything else is an
        // internal problem and gets a generic message.
        const statusCode = [400, 409].includes(error.statusCode)
            ? error.statusCode
            : 500;

        if (statusCode === 500) {
            return res.status(500).json({
                message: "Audio upload could not be completed."
            });
        }

        return res.status(statusCode).json({
            message: error.message,
            ...(error.existingAssetId
                ? { existingAssetId: error.existingAssetId }
                : {})
        });
    }
}

export async function listAssets(req, res) {
    try {
        const assets = await getUserAssets(req.user.id);
        return res.status(200).json({ assets: assets.map(serializeAsset) });
    } catch (error) {
        return sendError(res, error, 500);
    }
}

export async function getAsset(req, res) {
    try {
        const asset = await getAssetById(req.params.id, req.user);
        return res.status(200).json({ asset: serializeAsset(asset) });
    } catch (error) {
        return sendError(res, error, 404);
    }
}

export async function removeAsset(req, res) {
    try {
        const asset = await deleteAsset(req.params.id, req.user);
        return res.status(200).json({
            message: "Audio asset deleted successfully.",
            asset: serializeAsset(asset)
        });
    } catch (error) {
        return sendError(res, error);
    }
}

export async function editAsset(req, res) {
    try {
        const asset = await updateAsset(req.params.id, req.user, req.body ?? {});
        return res.status(200).json({
            message: "Audio asset updated successfully.",
            asset: serializeAsset(asset)
        });
    } catch (error) {
        return sendError(res, error);
    }
}

export async function editAssetTags(req, res) {
    try {
        const asset = await setAssetTags(req.params.id, req.user, req.body?.tags);
        return res.status(200).json({
            message: "Tags updated successfully.",
            asset: serializeAsset(asset)
        });
    } catch (error) {
        return sendError(res, error);
    }
}

export async function searchAssetList(req, res) {
    try {
        const assets = await searchAssets(req.user, req.query);
        return res.status(200).json({ assets: assets.map(serializeAsset) });
    } catch (error) {
        return sendError(res, error);
    }
}

// P02-B: authenticated audio streaming.
// Replaces the former public /uploads static route. Any signed-in user
// may preview library audio, but only through this checked route.
export async function streamAsset(req, res) {
    try {
        const asset = await getDownloadableAsset(req.params.id);
        const absolutePath = resolveStoredFile(asset.filePath);

        if (!absolutePath) {
            console.error("[Stream] Stored path outside upload directory:", asset.sampleId);
            return res.status(404).json({ message: "Audio file not available." });
        }

        await fs.access(absolutePath);

        const extension = path.extname(absolutePath).toLowerCase();

        return res.sendFile(absolutePath, {
            headers: {
                "Content-Type": AUDIO_CONTENT_TYPES[extension] || "application/octet-stream",
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
                "Content-Disposition": "inline"
            }
        });
    } catch (error) {
        if (error.code === "ENOENT") {
            return res.status(404).json({ message: "Audio file not available." });
        }
        return sendError(res, error, 404);
    }
}

export async function downloadAsset(req, res) {
    try {
        const asset = await getDownloadableAsset(req.params.id);
        const absolutePath = resolveStoredFile(asset.filePath);

        if (!absolutePath) {
            return res.status(404).json({ message: "Audio file not available." });
        }

        // Check the file exists before recording the download.
        await fs.access(absolutePath);

        await prisma.interactionLog.create({
            data: {
                userId: req.user.id,
                actionType: "DOWNLOAD",
                activityContext: `Downloaded audio asset: ${asset.title}`
            }
        });

        await prisma.downloadHistory.upsert({
            where: {
                userId_assetId: {
                    userId: req.user.id,
                    assetId: asset.sampleId
                }
            },
            update: { createdAt: new Date() },
            create: {
                userId: req.user.id,
                assetId: asset.sampleId
            }
        });

        return res.download(absolutePath, asset.originalFilename);
    } catch (error) {
        if (error.code === "ENOENT") {
            return res.status(404).json({ message: "Audio file not available." });
        }
        return sendError(res, error, 404);
    }
}

export async function listDownloadedAssets(req, res) {
    try {
        const downloads = await getMyDownloadedAssets(req.user.id);

        const serializedDownloads = downloads.map((download) => ({
            ...download,
            asset: serializeAsset(download.asset)
        }));

        return res.status(200).json({ downloads: serializedDownloads });
    } catch (error) {
        return sendError(res, error, 500);
    }
}

export async function getSimilarAssets(req, res) {
    try {
        const results = await findSimilarAssets(req.params.id, req.query.topK ?? 5);

        const serializedResults = results.map((result) => ({
            similarityScore: result.similarityScore,
            asset: serializeAsset(result.asset)
        }));

        return res.status(200).json({
            sourceAssetId: req.params.id,
            results: serializedResults
        });
    } catch (error) {
        return sendError(res, error);
    }
}
