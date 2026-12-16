"""
Sanity tests for tempo and key estimation on synthetic signals with a known
answer. They check that the code works; they are NOT an accuracy evaluation
(real samples are much harder). Run from backend/:

    python3 -m unittest discover -s ai/tests -v

Essentia tests are skipped when Essentia is not installed.
"""

import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import descriptors as d  # noqa: E402


def click_track(bpm, seconds, sr):
    x = np.zeros(int(sr * seconds), dtype=np.float32)
    n = np.arange(int(0.03 * sr))
    burst = np.sin(2 * np.pi * 1000 * n / sr) * np.exp(-n / (0.005 * sr))
    t = 0.0
    while t < seconds - 0.05:
        i = int(t * sr)
        x[i:i + n.size] += burst[: x.size - i]
        t += 60.0 / bpm
    return x


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def chord(notes, seconds, sr):
    t = np.arange(int(sr * seconds)) / sr
    x = sum(np.sin(2 * np.pi * midi(m) * t) + 0.4 * np.sin(4 * np.pi * midi(m) * t) for m in notes)
    return (0.2 * x / len(notes)).astype(np.float32)


def progression(chords, sr):
    return np.concatenate([chord(c, 1.0, sr) for c in chords])


# I - IV - V - I in major, i - iv - V - i in minor (tonic as MIDI number)
def major_progression(tonic, sr):
    return progression([[tonic, tonic + 4, tonic + 7], [tonic + 5, tonic + 9, tonic + 12],
                        [tonic + 7, tonic + 11, tonic + 14], [tonic, tonic + 4, tonic + 7]], sr)


def minor_progression(tonic, sr):
    return progression([[tonic, tonic + 3, tonic + 7], [tonic + 5, tonic + 8, tonic + 12],
                        [tonic + 7, tonic + 11, tonic + 14], [tonic, tonic + 3, tonic + 7]], sr)


KEY_CASES = [  # (description, signal builder, expected tonic, expected mode)
    ("C major", lambda sr: major_progression(60, sr), "C", "major"),
    ("A minor", lambda sr: minor_progression(57, sr), "A", "minor"),
    ("F# minor", lambda sr: minor_progression(54, sr), "F#", "minor"),
    ("Bb major (A#)", lambda sr: major_progression(58, sr), "A#", "major"),
    ("E major", lambda sr: major_progression(52, sr), "E", "major"),
]


class AnalyzerContract:
    """Shared tests, run once per backend."""

    analyzer = None

    def sr(self):
        return self.analyzer.sample_rate

    def test_tempo_on_click_tracks(self):
        for bpm in (90, 120, 128, 140):
            result = d.analyze(click_track(bpm, 10, self.sr()), self.analyzer)
            self.assertEqual(result["tempo"]["status"], "AVAILABLE", bpm)
            self.assertAlmostEqual(result["tempo"]["bpm"], bpm, delta=2.0, msg=bpm)

    def test_key_on_progressions(self):
        for name, build, tonic, mode in KEY_CASES:
            result = d.analyze(build(self.sr()), self.analyzer)
            self.assertEqual((result["key"]["tonic"], result["key"]["mode"]), (tonic, mode), name)
            self.assertIn(result["key"]["status"], ("AVAILABLE", "UNRELIABLE"), name)

    def test_short_clip_tempo_not_applicable(self):
        result = d.analyze(click_track(120, 1.5, self.sr()), self.analyzer)
        self.assertEqual(result["tempo"]["status"], "NOT_APPLICABLE")
        self.assertIsNone(result["tempo"]["bpm"])

    def test_very_short_clip(self):
        result = d.analyze(chord([60, 64, 67], 0.2, self.sr()), self.analyzer)
        self.assertEqual(result["tempo"]["status"], "NOT_APPLICABLE")
        self.assertEqual(result["key"]["status"], "NOT_APPLICABLE")

    def test_silence_is_not_applicable(self):
        result = d.analyze(np.zeros(self.sr() * 5, dtype=np.float32), self.analyzer)
        self.assertEqual(result["tempo"]["status"], "NOT_APPLICABLE")
        self.assertEqual(result["key"]["status"], "NOT_APPLICABLE")
        self.assertIsNone(result["key"]["tonic"])

    def test_output_shape(self):
        result = d.analyze(click_track(120, 5, self.sr()), self.analyzer)
        self.assertEqual(result["backend"], self.analyzer.name)
        self.assertEqual(set(result["tempo"]), {"status", "bpm", "confidence"})
        self.assertEqual(set(result["key"]), {"status", "tonic", "mode", "strength"})
        self.assertIn(result["key"]["tonic"], d.PITCH_CLASSES + [None])


class NumpyBackendTests(AnalyzerContract, unittest.TestCase):
    analyzer = d.NumpyAnalyzer()


try:
    import essentia.standard  # noqa: F401
    HAS_ESSENTIA = True
except Exception:
    HAS_ESSENTIA = False


@unittest.skipUnless(HAS_ESSENTIA, "Essentia not installed")
class EssentiaBackendTests(AnalyzerContract, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.analyzer = d.EssentiaAnalyzer()


class HelperTests(unittest.TestCase):
    def test_flat_names_become_sharps(self):
        self.assertEqual(d.normalize_tonic("Bb"), "A#")
        self.assertEqual(d.normalize_tonic("Eb"), "D#")
        self.assertEqual(d.normalize_tonic("C"), "C")
        with self.assertRaises(ValueError):
            d.normalize_tonic("H")

    def test_analyzer_selection_respects_override(self):
        os.environ["AUDIOSIN_DISABLE_ESSENTIA"] = "1"
        try:
            self.assertEqual(d.create_analyzer().name, "numpy")
        finally:
            del os.environ["AUDIOSIN_DISABLE_ESSENTIA"]

    def test_failure_inside_backend_becomes_failed_status(self):
        class Broken:
            name = "numpy"
            sample_rate = 22050

            def tempo(self, samples):
                raise RuntimeError("boom")

            def key(self, samples):
                raise RuntimeError("boom")

        result = d.analyze(click_track(120, 5, 22050), Broken())
        self.assertEqual(result["tempo"]["status"], "FAILED")
        self.assertEqual(result["key"]["status"], "FAILED")


if __name__ == "__main__":
    unittest.main()
