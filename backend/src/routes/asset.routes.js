import express from "express";
import multer from "multer";

import {
    uploadAsset,
    listAssets,
    getAsset,
    removeAsset,
    searchAssetList,
    editAsset,
    downloadAsset,
    listDownloadedAssets,
    getSimilarAssets,
    getSimilarToRecording,
    streamAsset,
    editAssetTags
} from "../controllers/asset.controller.js";

import {
    authenticate
} from "../middleware/auth.middleware.js";

import {
    uploadAudio
} from "../middleware/upload.middleware.js";

import { uploadLimiter } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// Handle errors raised by Multer before the controller.
function handleUploadError(error, req, res, next) {
    if (!error) {
        return next();
    }

    console.error("[AudioSin Multer Error]", {
        name: error.name,
        code: error.code,
        message: error.message
    });

    if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
                message: "Audio file exceeds the upload size limit."
            });
        }

        return res.status(400).json({
            message: "Invalid audio upload request."
        });
    }

    if (
        error.message === "Unsupported audio file extension." ||
        error.message ===
            "File MIME type does not match its extension."
    ) {
        return res.status(400).json({
            message: error.message
        });
    }

    return res.status(500).json({
        message: "Audio upload could not be completed."
    });
}

// Upload route.
router.post(
    "/upload",
    authenticate,
    uploadLimiter,
    uploadAudio.single("audio"),
    handleUploadError,
    uploadAsset
);

// Batch 3: similarity search from an uploaded recording. The file is
// analysed and deleted again; it is never added to the library.
router.post(
    "/similar/upload",
    authenticate,
    uploadLimiter,
    uploadAudio.single("audio"),
    handleUploadError,
    getSimilarToRecording
);

// Existing asset routes.
router.get("/", authenticate, listAssets);

router.get(
    "/search",
    authenticate,
    searchAssetList
);

router.get(
    "/downloads/me",
    authenticate,
    listDownloadedAssets
);

router.get(
    "/:id/download",
    authenticate,
    downloadAsset
);

// P02-B: authenticated audio preview (replaces public /uploads).
router.get(
    "/:id/stream",
    authenticate,
    streamAsset
);

router.get(
    "/:id/similar",
    authenticate,
    getSimilarAssets
);

router.get(
    "/:id",
    authenticate,
    getAsset
);

// Batch 2: replace the contextual tags of an asset (owner or admin).
router.put(
    "/:id/tags",
    authenticate,
    editAssetTags
);

router.patch(
    "/:id",
    authenticate,
    editAsset
);

router.delete(
    "/:id",
    authenticate,
    removeAsset
);

export default router;
