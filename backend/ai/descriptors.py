"""
AudioSin musical descriptors: tempo (BPM) and musical key.

Two backends with the same output format:

  essentia  Preferred (thesis Section 1.4). RhythmExtractor2013
            (method="multifeature") for tempo and confidence;
            KeyExtractor for tonic, scale and strength.
  numpy     Reference implementation used when Essentia is not
            installed (or AUDIOSIN_DISABLE_ESSENTIA=1):
              tempo: spectral-flux onset envelope -> autocorrelation
                     weighted by a log-normal tempo prior (centre
                     120 BPM) -> parabolic peak interpolation
              key:   chroma (60-2000 Hz) correlated with the
                     Krumhansl-Kessler major/minor profiles (24 keys)

Every result carries a status:
  AVAILABLE       estimate is reliable enough to filter and rank on
  UNRELIABLE      estimate stored, but below the reliability threshold
  NOT_APPLICABLE  recording too short, silent or without rhythm/pitch
  FAILED          analysis raised an error

Thresholds are provisional and configurable through environment
variables; they should be checked against a labelled validation set.
A failure here never prevents an upload; it only marks the descriptor.
"""

import os
import time

import numpy as np

PITCH_CLASSES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
FLAT_TO_SHARP = {"Db": "C#", "Eb": "D#", "Gb": "F#", "Ab": "G#", "Bb": "A#",
                 "Cb": "B", "Fb": "E", "E#": "F", "B#": "C"}

MIN_TEMPO_SECONDS = float(os.environ.get("AUDIOSIN_MIN_TEMPO_SECONDS", "3.0"))
MIN_KEY_SECONDS = float(os.environ.get("AUDIOSIN_MIN_KEY_SECONDS", "0.5"))
SILENCE_RMS = 1e-4

THRESHOLDS = {
    "essentia": {
        "tempo": float(os.environ.get("AUDIOSIN_ESSENTIA_TEMPO_MIN_CONF", "1.5")),
        "key": float(os.environ.get("AUDIOSIN_ESSENTIA_KEY_MIN_STRENGTH", "0.5")),
    },
    "numpy": {
        "tempo": float(os.environ.get("AUDIOSIN_NUMPY_TEMPO_MIN_CONF", "0.3")),
        "key": float(os.environ.get("AUDIOSIN_NUMPY_KEY_MIN_STRENGTH", "0.6")),
    },
}

# Krumhansl & Kessler (1982) key profiles, starting at the tonic.
KK_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KK_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])


def normalize_tonic(name):
    name = str(name).strip()
    name = FLAT_TO_SHARP.get(name, name)
    if name not in PITCH_CLASSES:
        raise ValueError(f"Unknown tonic: {name}")
    return name


def _status(value, threshold):
    return "AVAILABLE" if value >= threshold else "UNRELIABLE"


def _result(status, **values):
    return {"status": status, **values}


# ---------------------------------------------------------------------------
# NumPy reference implementation
# ---------------------------------------------------------------------------

def _stft_magnitude(samples, frame, hop):
    if samples.size < frame:
        samples = np.pad(samples, (0, frame - samples.size))
    count = 1 + (samples.size - frame) // hop
    window = np.hanning(frame).astype(np.float32)
    index = np.arange(frame)[None, :] + hop * np.arange(count)[:, None]
    return np.abs(np.fft.rfft(samples[index] * window, axis=1))


def numpy_tempo(samples, sr):
    frame, hop = 2048, 512
    fps = sr / hop
    magnitude = np.log1p(100.0 * _stft_magnitude(samples, frame, hop))

    flux = np.maximum(0.0, np.diff(magnitude, axis=0)).sum(axis=1)
    if flux.size < 8 or not np.any(flux > 0):
        return None

    # Remove the slowly varying part so only onsets remain.
    width = max(1, int(round(0.5 * fps)))
    local_mean = np.convolve(flux, np.ones(width) / width, mode="same")
    envelope = np.maximum(0.0, flux - local_mean)
    envelope -= envelope.mean()
    if not np.any(envelope):
        return None

    n = envelope.size
    spectrum = np.fft.rfft(envelope, 2 * n)
    acf = np.fft.irfft(spectrum * np.conj(spectrum))[:n]
    if acf[0] <= 0:
        return None
    acf = acf / acf[0]

    min_lag = max(1, int(np.floor(60.0 * fps / 200.0)))
    max_lag = min(n - 2, int(np.ceil(60.0 * fps / 50.0)))
    if max_lag <= min_lag + 1:
        return None

    lags = np.arange(min_lag, max_lag + 1)
    bpms = 60.0 * fps / lags
    prior = np.exp(-0.5 * np.log2(bpms / 120.0) ** 2)
    weighted = np.maximum(acf[lags], 0) * prior
    best = int(np.argmax(weighted))
    lag = float(lags[best])

    # Parabolic interpolation around the peak for sub-frame precision.
    if 0 < best < len(lags) - 1:
        a, b, c = acf[lags[best] - 1], acf[lags[best]], acf[lags[best] + 1]
        denom = a - 2 * b + c
        if denom != 0:
            lag += 0.5 * (a - c) / denom

    return {"bpm": 60.0 * fps / lag, "confidence": float(max(acf[lags[best]], 0.0))}


def numpy_key(samples, sr):
    frame, hop = 4096, 2048
    magnitude = _stft_magnitude(samples, frame, hop)
    freqs = np.fft.rfftfreq(frame, 1.0 / sr)
    band = (freqs >= 60) & (freqs <= 2000)
    if not np.any(band):
        return None

    midi = 69 + 12 * np.log2(freqs[band] / 440.0)
    pitch_class = np.mod(np.round(midi).astype(int), 12)
    energy = (magnitude[:, band] ** 2).sum(axis=0)

    chroma = np.bincount(pitch_class, weights=energy, minlength=12)
    if chroma.sum() <= 0:
        return None
    chroma = chroma / chroma.sum()

    best = None
    for tonic in range(12):
        for mode, profile in (("major", KK_MAJOR), ("minor", KK_MINOR)):
            score = float(np.corrcoef(chroma, np.roll(profile, tonic))[0, 1])
            if best is None or score > best[0]:
                best = (score, tonic, mode)

    score, tonic, mode = best
    return {"tonic": PITCH_CLASSES[tonic], "mode": mode, "strength": score}


# ---------------------------------------------------------------------------
# Essentia backend
# ---------------------------------------------------------------------------

class EssentiaAnalyzer:
    name = "essentia"
    sample_rate = 44100

    def __init__(self):
        import essentia.standard as es  # noqa: F401  (import check)
        self.es = es

    def tempo(self, samples):
        bpm, _beats, confidence, _estimates, _intervals = self.es.RhythmExtractor2013(
            method="multifeature")(samples.astype(np.float32))
        if not np.isfinite(bpm) or bpm <= 0:
            return None
        return {"bpm": float(bpm), "confidence": float(confidence)}

    def key(self, samples):
        tonic, scale, strength = self.es.KeyExtractor()(samples.astype(np.float32))
        if strength <= 0:
            return None
        return {"tonic": normalize_tonic(tonic), "mode": str(scale), "strength": float(strength)}


class NumpyAnalyzer:
    name = "numpy"
    sample_rate = 22050

    def tempo(self, samples):
        return numpy_tempo(samples, self.sample_rate)

    def key(self, samples):
        return numpy_key(samples, self.sample_rate)


def create_analyzer():
    if os.environ.get("AUDIOSIN_DISABLE_ESSENTIA") != "1":
        try:
            return EssentiaAnalyzer()
        except Exception:
            pass
    return NumpyAnalyzer()


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------

def analyze(samples, analyzer):
    """Return tempo and key results for mono float32 samples at
    analyzer.sample_rate. Never raises."""
    started = time.perf_counter()
    sr = analyzer.sample_rate
    thresholds = THRESHOLDS[analyzer.name]
    duration = samples.size / sr
    rms = float(np.sqrt(np.mean(samples.astype(np.float64) ** 2))) if samples.size else 0.0
    silent = rms < SILENCE_RMS

    # --- tempo ---
    if silent or duration < MIN_TEMPO_SECONDS:
        tempo = _result("NOT_APPLICABLE", bpm=None, confidence=None)
    else:
        try:
            estimate = analyzer.tempo(samples)
            if estimate is None:
                tempo = _result("NOT_APPLICABLE", bpm=None, confidence=None)
            else:
                tempo = _result(
                    _status(estimate["confidence"], thresholds["tempo"]),
                    bpm=round(estimate["bpm"], 2),
                    confidence=round(estimate["confidence"], 4),
                )
        except Exception as error:
            tempo = _result("FAILED", bpm=None, confidence=None, error=str(error)[:200])

    # --- key ---
    if silent or duration < MIN_KEY_SECONDS:
        key = _result("NOT_APPLICABLE", tonic=None, mode=None, strength=None)
    else:
        try:
            estimate = analyzer.key(samples)
            if estimate is None:
                key = _result("NOT_APPLICABLE", tonic=None, mode=None, strength=None)
            else:
                key = _result(
                    _status(estimate["strength"], thresholds["key"]),
                    tonic=estimate["tonic"],
                    mode=estimate["mode"],
                    strength=round(estimate["strength"], 4),
                )
        except Exception as error:
            key = _result("FAILED", tonic=None, mode=None, strength=None, error=str(error)[:200])

    return {
        "backend": analyzer.name,
        "durationSeconds": round(duration, 3),
        "tempo": tempo,
        "key": key,
        "ms": round((time.perf_counter() - started) * 1000),
    }
