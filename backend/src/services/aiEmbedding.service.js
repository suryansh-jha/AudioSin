import { spawn } from "child_process";
import path from "path";

export async function generateAudioEmbedding(filePath) {
    return new Promise((resolve, reject) => {
        const scriptPath = path.resolve("ai", "vggish_extract.py");

        const pythonPath = process.env.PYTHON_PATH ||
            path.resolve(
                "ai",
                "venv",
                process.platform === "win32"
                    ? "Scripts/python.exe"
                    : "bin/python"
            );

        const pythonProcess = spawn(
            pythonPath,
            [scriptPath, filePath],
            { cwd: path.resolve(".") }
        );

        let stdout = "";
        let stderr = "";

        pythonProcess.stdout.on("data", (data) => {
            stdout += data.toString();
        });

        pythonProcess.stderr.on("data", (data) => {
            stderr += data.toString();
        });

        pythonProcess.on("error", (error) => {
            reject(new Error(`Failed to start Python: ${error.message}`));
        });

        pythonProcess.on("close", (code) => {
            if (code !== 0) {
                reject(new Error(`VGGish failed: ${stderr}`));
                return;
            }

            try {
                resolve(JSON.parse(stdout));
            } catch (error) {
                reject(new Error(`Invalid VGGish output: ${error.message}`));
            }
        });
    });
}