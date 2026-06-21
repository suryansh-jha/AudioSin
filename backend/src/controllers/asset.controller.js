import {
    createAudioAsset,
    getUserAssets,
    getAssetById,
    deleteAsset,
    searchAssets,
    updateAsset
} from "../services/asset.service.js";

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