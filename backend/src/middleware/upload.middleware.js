import multer from "multer";
import path from "path";
import fs from "fs";

const uploadDir = process.env.UPLOAD_DIR || "uploads";
const maxFileSizeMb = Number(process.env.MAX_FILE_SIZE_MB || 50);
const maxFileSizeBytes = maxFileSizeMb * 1024 * 1024;

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const allowedMimeTypes = [
  "audio/wav",
  "audio/mpeg",
  "audio/flac",
  "audio/ogg",
  "audio/x-wav"
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const safeOriginalName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const uniqueName = `${Date.now()}-${safeOriginalName}`;
    cb(null, uniqueName);
  }
});

function fileFilter(req, file, cb) {
  const allowedExtensions = [".wav", ".mp3", ".flac", ".ogg", ".mpeg"];
  const fileExtension = path.extname(file.originalname).toLowerCase();

  const mimeAllowed = allowedMimeTypes.includes(file.mimetype);
  const extensionAllowed = allowedExtensions.includes(fileExtension);

  if (!mimeAllowed && !extensionAllowed) {
    return cb(new Error("Unsupported audio file type."), false);
  }

  cb(null, true);
}

export const uploadAudio = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeBytes
  }
});