import crypto from "node:crypto";
import fs from "node:fs";

// SHA-256 of a file, read as a stream so large uploads are not
// loaded into memory at once.
export function hashFile(filePath) {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash("sha256");
        fs.createReadStream(filePath)
            .on("data", (chunk) => hash.update(chunk))
            .on("error", reject)
            .on("end", () => resolve(hash.digest("hex")));
    });
}
