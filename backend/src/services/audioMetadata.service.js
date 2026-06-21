import ffmpeg from "fluent-ffmpeg";

function safeNumber(value, fallback = 0) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

export function extractAudioMetadata(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (error, metadata) => {
      if (error) {
        return reject(new Error("Failed to extract audio metadata."));
      }

      const audioStream = metadata.streams.find(
        (stream) => stream.codec_type === "audio"
      );

      if (!audioStream) {
        return reject(new Error("No audio stream found in uploaded file."));
      }

      const duration = safeNumber(metadata.format.duration);
      const sampleRate = safeNumber(audioStream.sample_rate);

      const bitDepth =
        safeNumber(audioStream.bits_per_sample) ||
        safeNumber(audioStream.bits_per_raw_sample) ||
        0;

      resolve({
        duration,
        sampleRate,
        bitDepth
      });
    });
  });
}