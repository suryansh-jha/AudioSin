import { spawn } from "child_process";
import path from "path";

export async function generateAudioEmbedding(filePath) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.resolve("ai", "vggish_extract.py");
    const pythonPath = path.resolve("ai", "venv", "Scripts", "python.exe");

    const process = spawn(pythonPath, [scriptPath, filePath], {
      cwd: path.resolve(".")
    });

    let output = "";
    let errorOutput = "";

    process.stdout.on("data", (data) => {
      output += data.toString();
    });

    process.stderr.on("data", (data) => {
      errorOutput += data.toString();
    });

    process.on("close", (code) => {
      if (code !== 0) {
        return reject(
          new Error(`VGGish extraction failed: ${errorOutput || output}`)
        );
      }

      try {
        const embedding = JSON.parse(output);

        if (embedding.error) {
          return reject(new Error(embedding.error));
        }

        return resolve({
          ...embedding,
          generatedAt: new Date().toISOString()
        });
      } catch (error) {
        return reject(new Error("Failed to parse VGGish embedding output."));
      }
    });
  });
}