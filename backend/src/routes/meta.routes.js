import express from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { getVocabulary } from "../services/tag.service.js";

const router = express.Router();

// Controlled contextual vocabulary used by the upload, edit and search forms.
router.get("/vocabulary", authenticate, (req, res) => {
    res.json(getVocabulary());
});

export default router;
