import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

// Upload configuration
const uploadDir = process.env.UPLOAD_DIR || "uploads";

const maxFileSizeMb = Number(
    process.env.MAX_FILE_SIZE_MB || 50
);

const maxFileSizeBytes =
    maxFileSizeMb * 1024 * 1024;

// Supported formats and their expected MIME types
const allowedFormats = {
    ".wav": [
        "audio/wav",
        "audio/x-wav",
        "audio/wave",
        "audio/vnd.wave"
    ],

    ".mp3": [
        "audio/mpeg",
        "audio/mp3"
    ],

    ".flac": [
        "audio/flac",
        "audio/x-flac"
    ]
};

// Ensure the upload directory exists
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, {
        recursive: true
    });
}

// Configure file storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const extension = path
            .extname(file.originalname)
            .toLowerCase();

        // Generate a unique filename independent
        // of the user-supplied filename.
        const uniqueName =
            `${crypto.randomUUID()}${extension}`;

        cb(null, uniqueName);
    }
});

// Validate declared file type
function fileFilter(req, file, cb) {
    const extension = path
        .extname(file.originalname)
        .toLowerCase();

    const expectedMimeTypes = allowedFormats[extension];

    // Reject unsupported extensions
    if (!expectedMimeTypes) {
        return cb(
            new Error("Unsupported audio file extension."),
            false
        );
    }

    // Require MIME type to match the extension
    if (!expectedMimeTypes.includes(file.mimetype)) {
        return cb(
            new Error(
                "File MIME type does not match its extension."
            ),
            false
        );
    }

    cb(null, true);
}

// Export upload middleware
export const uploadAudio = multer({
    storage,
    fileFilter,

    limits: {
        fileSize: maxFileSizeBytes,
        files: 1
    }
});
