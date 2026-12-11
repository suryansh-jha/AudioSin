import {
    createAudioAsset,
    getUserAssets,
    getAssetById,
    deleteAsset,
    searchAssets,
    updateAsset,
    getDownloadableAsset,
    getMyDownloadedAssets,
    findSimilarAssets
} from "../services/asset.service.js";

import prisma from "../config/prisma.js";

function serializeAsset(asset) {
    return {
        ...asset,
        fileSizeInBytes: asset.fileSizeInBytes?.toString()
    };
}

export async function uploadAsset(req, res) {
    try {
        const asset = await createAudioAsset({
            file: req.file,
            title: req.body?.title,
            userId: req.user.id
        });

        return res.status(201).json({
            message: "Audio asset uploaded successfully.",
            asset: serializeAsset(asset)
        });

    } catch (error) {
        // Temporary P02 debugging
        console.error("[P02 Upload Debug]", {
            message: error.message,
            code: error.code,
            name: error.name
        });

        return res.status(400).json({
            message: error.message
        });
    }
}

export async function listAssets(req, res) {
    try {
        const assets = await getUserAssets(req.user.id);

        return res.status(200).json({
            assets: assets.map(serializeAsset)
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
}

export async function getAsset(req, res) {
    try {
        const asset = await getAssetById(req.params.id, req.user);

        return res.status(200).json({
            asset: serializeAsset(asset)
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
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
        return res.status(400).json({
            message: error.message
        });
    }
}

export async function editAsset(req, res) {
    try {
        const asset = await updateAsset(req.params.id, req.user, req.body);

        return res.status(200).json({
            message: "Audio asset updated successfully.",
            asset: serializeAsset(asset)
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
}

export async function searchAssetList(req, res) {
    try {
        const assets = await searchAssets(req.user, req.query);

        return res.status(200).json({
            assets: assets.map(serializeAsset)
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
}

export async function downloadAsset(req, res) {
    try {
        const asset = await getDownloadableAsset(req.params.id);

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
            update: {
                createdAt: new Date()
            },
            create: {
                userId: req.user.id,
                assetId: asset.sampleId
            }
        });

        return res.download(asset.filePath, asset.originalFilename);
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
}

export async function listDownloadedAssets(req, res) {
    try {
        const downloads = await getMyDownloadedAssets(req.user.id);

        const serializedDownloads = downloads.map((download) => ({
            ...download,
            asset: serializeAsset(download.asset)
        }));

        return res.status(200).json({
            downloads: serializedDownloads
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
}

export async function getSimilarAssets(req, res) {
    try {
        const results = await findSimilarAssets(
            req.params.id,
            req.query.topK ?? 5
        );

        const serializedResults = results.map((result) => ({
            similarityScore: result.similarityScore,
            asset: serializeAsset(result.asset)
        }));

        return res.status(200).json({
            sourceAssetId: req.params.id,
            results: serializedResults
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
}