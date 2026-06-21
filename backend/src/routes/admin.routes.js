import express from "express";

import {
  listUsers,
  listAllAssets,
  listLogs,
  systemStats
} from "../controllers/admin.controller.js";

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

export default router;