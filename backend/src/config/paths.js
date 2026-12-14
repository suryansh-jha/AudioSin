import path from "node:path";

// Upload directory, resolved against the backend working directory.
// Existing database rows store paths such as "uploads/<uuid>.wav",
// which resolve against the same directory.
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");

// Returns the absolute path only if it lies inside the upload directory.
// Protects file streaming and deletion against path traversal.
export function resolveStoredFile(storedPath) {
    if (typeof storedPath !== "string" || storedPath.length === 0) {
        return null;
    }

    const absolute = path.resolve(storedPath);
    const relative = path.relative(UPLOAD_DIR, absolute);

    if (relative.startsWith("..") || path.isAbsolute(relative) || relative === "") {
        return null;
    }

    return absolute;
}

export const AUDIO_CONTENT_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".flac": "audio/flac"
};
