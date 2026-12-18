import express from "express";

import {
  listUsers,
  listAllAssets,
  listLogs,
  systemStats
} from "../controllers/admin.controller.js";

import {
  getEvaluationPool,
  putJudgment,
  streamQueryAudio
} from "../controllers/evaluation.controller.js";

import {
  authenticate,
  authorizeRoles
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("ADMIN"));

router.get("/users", listUsers);
router.get("/assets", listAllAssets);
router.get("/logs", listLogs);
router.get("/stats", systemStats);

// Batch 4: relevance judging for the retrieval evaluation.
router.get("/evaluation/pool", getEvaluationPool);
router.put("/evaluation/judgments", putJudgment);
router.get("/evaluation/queries/:queryId/audio", streamQueryAudio);

export default router;
