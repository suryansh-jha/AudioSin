"""
AudioSin persistent analysis worker.

Why this exists
---------------
The original vggish_extract.py was started as a new Python process for every
upload. Each start imported PyTorch and rebuilt the VGGish model before
analysing a few seconds of audio, which made uploads slow. This worker loads
the model ONCE and then processes requests for as long as the backend runs.

Protocol (JSON lines)
---------------------
stdin  -> {"id": "...", "op": "embed", "path": "/abs/path/file.wav"}
stdin  -> {"id": "...", "op": "ping"}
stdout <- {"type": "ready", "model": "...", "loadMs": 1234}
stdout <- {"id": "...", "ok": true, "embedding": {...}, "ms": 321}
stdout <- {"id": "...", "ok": false, "error": "..."}

Only protocol messages are written to stdout. Diagnostics go to stderr.

Audio decoding
--------------
Every format (WAV, MP3, FLAC) is decoded by FFmpeg to 16 kHz mono float32,
which is the input rate VGGish expects. Clips shorter than one VGGish example
(0.96 s) are zero-padded so short one-shots still receive an embedding.

Testing without PyTorch
-----------------------
AUDIOSIN_ANALYSIS_MOCK=1 replaces VGGish with a deterministic spectral
embedding computed with NumPy. It is ONLY for automated tests in
environments where PyTorch is unavailable and must never be used for the
thesis evaluation.
"""

import json
import os
import subprocess
import sys
import time

import numpy as np

SAMPLE_RATE = 16000
MIN_SAMPLES = SAMPLE_RATE  # 1.0 s, safely above one 0.96 s VGGish example
MAX_DECODE_SECONDS = 600


def log(message):
    sys.stderr.write(f"[analysis_worker] {message}\n")
    sys.stderr.flush()


def send(payload):
    sys.stdout.write(json.dumps(payload) + "\n")
    sys.stdout.flush()


def decode_audio(path):
    """Decode any supported file to 16 kHz mono float32 samples in [-1, 1]."""
    command = [
        "ffmpeg", "-hide_banner", "-nostdin", "-v", "error",
        "-i", path,
        "-t", str(MAX_DECODE_SECONDS),
        "-ac", "1", "-ar", str(SAMPLE_RATE),
        "-f", "f32le", "-",
    ]
    result = subprocess.run(command, capture_output=True, timeout=120)
    if result.returncode != 0:
        detail = result.stderr.decode("utf-8", "replace").strip()[:300]
        raise RuntimeError(f"FFmpeg could not decode the audio. {detail}")

    samples = np.frombuffer(result.stdout, dtype=np.float32).copy()
    if samples.size == 0:
        raise RuntimeError("The audio file contains no samples.")
    return samples


def pad_short_clip(samples):
    if samples.size < MIN_SAMPLES:
        samples = np.pad(samples, (0, MIN_SAMPLES - samples.size))
    return samples


class VGGishEmbedder:
    """Wraps the same torchvggish calls used by the original script."""

    name = "VGGISH_TORCHVGGISH"

    def __init__(self):
        import torch
        from torchvggish import vggish, vggish_input

        self.torch = torch
        self.vggish_input = vggish_input
        self.model = vggish()
        self.model.eval()

    def embed(self, samples):
        examples = self.vggish_input.waveform_to_examples(samples, SAMPLE_RATE)
        with self.torch.no_grad():
            embeddings = self.model.forward(examples)

        # Same aggregation as the original script: mean over 0.96 s segments.
        if isinstance(embeddings, self.torch.Tensor):
            if embeddings.dim() == 2:
                vector = embeddings.mean(dim=0)
            else:
                vector = embeddings.flatten()
            return [float(value) for value in vector.tolist()]
        return [float(value) for value in np.asarray(embeddings).ravel()]


class MockEmbedder:
    """Deterministic NumPy stand-in for VGGish (tests only)."""

    name = "MOCK_EMBEDDING"

    def embed(self, samples):
        frame = 1024
        hop = 512
        if samples.size < frame:
            samples = np.pad(samples, (0, frame - samples.size))
        count = 1 + (samples.size - frame) // hop
        window = np.hanning(frame).astype(np.float32)
        frames = np.stack([
            samples[i * hop: i * hop + frame] * window for i in range(count)
        ])
        spectrum = np.abs(np.fft.rfft(frames, axis=1)).mean(axis=0)
        bands = np.array_split(np.log1p(spectrum), 128)
        vector = np.array([band.mean() for band in bands], dtype=np.float64)
        norm = np.linalg.norm(vector)
        if norm > 0:
            vector = vector / norm
        return [float(value) for value in vector]


def create_embedder():
    if os.environ.get("AUDIOSIN_ANALYSIS_MOCK") == "1":
        log("MOCK embedding enabled. Do not use these results for evaluation.")
        return MockEmbedder()
    return VGGishEmbedder()


def handle(request, embedder):
    operation = request.get("op")

    if operation == "ping":
        return {"ok": True, "model": embedder.name}

    if operation == "embed":
        path = request.get("path")
        if not path or not os.path.isfile(path):
            raise RuntimeError("Audio file was not found.")

        started = time.perf_counter()
        samples = pad_short_clip(decode_audio(path))
        vector = embedder.embed(samples)

        if not vector or not all(np.isfinite(vector)):
            raise RuntimeError("Embedding contains invalid values.")

        return {
            "ok": True,
            "embedding": {
                "model": embedder.name,
                "type": "semantic_audio_embedding",
                "dimensions": len(vector),
                "vector": vector,
            },
            "ms": round((time.perf_counter() - started) * 1000),
        }

    raise RuntimeError(f"Unknown operation: {operation}")


def main():
    started = time.perf_counter()
    try:
        embedder = create_embedder()
    except Exception as error:  # model could not be loaded
        send({"type": "fatal", "error": f"Model failed to load: {error}"})
        sys.exit(1)

    load_ms = round((time.perf_counter() - started) * 1000)
    log(f"{embedder.name} loaded in {load_ms} ms")
    send({"type": "ready", "model": embedder.name, "loadMs": load_ms})

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        request_id = None
        try:
            request = json.loads(line)
            request_id = request.get("id")
            response = handle(request, embedder)
        except Exception as error:
            response = {"ok": False, "error": str(error)[:500]}

        response["id"] = request_id
        send(response)


if __name__ == "__main__":
    main()
