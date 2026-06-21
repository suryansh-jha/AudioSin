import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import path from "path";

import authRoutes from "./routes/auth.routes.js";
import { authenticate, authorizeRoles } from "./middleware/auth.middleware.js";

import assetRoutes from "./routes/asset.routes.js"; 

import adminRoutes from "./routes/admin.routes.js";



dotenv.config();

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin"
    }
  })
);
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.resolve("uploads")));
app.use("/api/auth", authRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/admin", adminRoutes);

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

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`AudioSin API running on port ${PORT}`);
});