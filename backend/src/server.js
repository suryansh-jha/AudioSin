// Load environment variables before any other module reads them.
import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./routes/auth.routes.js";
import { authenticate, authorizeRoles } from "./middleware/auth.middleware.js";
import assetRoutes from "./routes/asset.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import metaRoutes from "./routes/meta.routes.js";
import { syncVocabulary } from "./services/tag.service.js";
import {
    warmupAnalysisWorker,
    shutdownAnalysisWorker
} from "./services/aiEmbedding.service.js";

const app = express();

app.disable("x-powered-by");

// Default Helmet policies. Audio is no longer served from a public
// static folder, so a cross-origin resource policy is not needed.
app.use(helmet());

// The frontend calls the API through the Vite proxy (same origin), so
// cross-origin requests are refused unless CORS_ORIGIN is configured,
// e.g. CORS_ORIGIN=http://localhost:5173
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
    : false;

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "100kb" }));

// NOTE: the former public route app.use("/uploads", express.static(...))
// was removed. Audio is only available through the authenticated
// GET /api/assets/:id/stream and GET /api/assets/:id/download routes.

app.use("/api/auth", authRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/meta", metaRoutes);

app.get("/health", (req, res) => {
    res.json({
        status: "ok",
        service: "AudioSin API"
    });
});

app.get("/api/protected", authenticate, (req, res) => {
    res.json({
        message: "Protected route accessed successfully.",
        user: req.user
    });
});

app.get("/api/admin-only", authenticate, authorizeRoles("ADMIN"), (req, res) => {
    res.json({
        message: "Admin route accessed successfully."
    });
});

// Unknown API routes return JSON instead of an HTML page.
app.use("/api", (req, res) => {
    res.status(404).json({ message: "Route not found." });
});

// Last-resort error handler: never expose stack traces to clients.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
    console.error("[AudioSin Error]", {
        name: error.name,
        message: error.message
    });

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Invalid JSON body." });
    }

    return res.status(500).json({ message: "Internal server error." });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    console.log(`AudioSin API running on port ${PORT}`);

    // Make sure the controlled tag vocabulary exists in the database.
    syncVocabulary()
        .then((count) => console.log(`[Vocabulary] ${count} controlled tags synchronised.`))
        .catch((error) => console.error("[Vocabulary] Sync failed:", error.message));

    // Load VGGish once in the background so the first upload is fast.
    warmupAnalysisWorker();
});

function shutdown() {
    shutdownAnalysisWorker();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
