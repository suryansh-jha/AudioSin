import { spawn } from "node:child_process";

const MAX_DECODE_TIME_MS = 30000;

export function validateAudioContent(filePath) {
    return new Promise((resolve, reject) => {
        const ffmpeg = spawn(
            "ffmpeg",
            [
                "-hide_banner",
                "-nostdin",
                "-v", "error",
                "-i", filePath,
                "-map", "0:a:0",
                "-f", "null",
                "-"
            ],
            {
                stdio: ["ignore", "ignore", "pipe"]
            }
        );

        let stderr = "";
        let settled = false;

        const timeout = setTimeout(() => {
            ffmpeg.kill("SIGKILL");

            finish(
                new Error("Audio validation timed out.")
            );
        }, MAX_DECODE_TIME_MS);

        function finish(error) {
            if (settled) return;

            settled = true;
            clearTimeout(timeout);

            if (error) {
                reject(error);
            } else {
                resolve(true);
            }
        }

        ffmpeg.stderr.on("data", (data) => {
            // Limit captured diagnostic output.
            if (stderr.length < 4096) {
                stderr += data.toString();
            }
        });

        ffmpeg.on("error", () => {
            finish(
                new Error("Audio validation could not start.")
            );
        });

        ffmpeg.on("close", (code) => {
            if (code === 0) {
                finish();
            } else {
                finish(
                    new Error(
                        "Uploaded file is not valid decodable audio."
                    )
                );
            }
        });
    });
}