import express from "express";

import {
  uploadAsset,
  listAssets,
  getAsset,
  removeAsset,
  searchAssetList,
  editAsset,
  downloadAsset,
  listDownloadedAssets,
  getSimilarAssets
} from "../controllers/asset.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { uploadAudio } from "../middleware/upload.middleware.js";

const router = express.Router();

router.post("/upload", authenticate, uploadAudio.single("audio"), uploadAsset);
router.get("/", authenticate, listAssets);
router.get("/search", authenticate, searchAssetList);
router.get(
  "/downloads/me",
  authenticate,
  listDownloadedAssets
);
router.get("/:id/download", authenticate, downloadAsset);
router.get("/:id/similar", authenticate, getSimilarAssets);
router.get("/:id", authenticate, getAsset);
router.patch("/:id", authenticate, editAsset);
router.delete("/:id", authenticate, removeAsset);

export default router;