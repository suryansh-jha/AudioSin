import crypto from "crypto";

export async function generateAudioEmbedding(filePath, metadata) {
  const seed = `${filePath}-${metadata.duration}-${metadata.sampleRate}-${metadata.bitDepth}`;
  const hash = crypto.createHash("sha256").update(seed).digest("hex");

  const embedding = Array.from({ length: 16 }, (_, index) => {
    const chunk = hash.slice(index * 2, index * 2 + 2);
    return Number.parseInt(chunk, 16) / 255;
  });

  return {
    model: "AUDIOSIN_PLACEHOLDER_EMBEDDING_V1",
    dimensions: embedding.length,
    vector: embedding,
    generatedAt: new Date().toISOString()
  };
}