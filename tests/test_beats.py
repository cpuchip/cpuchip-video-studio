"""tools/beats.py: the tempo and the kicks of a click track whose beat is known."""
import json, math, os, struct, subprocess, sys, tempfile, unittest, wave

HERE = os.path.dirname(os.path.abspath(__file__))
BEATS = os.path.join(HERE, "..", "tools", "beats.py")


def click_track(path, bpm, seconds=20.0, sr=22050):
    beat = 60.0 / bpm
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        frames = bytearray()
        for i in range(int(seconds * sr)):
            t = i / sr; k = t % beat
            v = math.sin(2 * math.pi * (50 + 90 * math.exp(-k * 30)) * k) * math.exp(-k * 9) * 0.8
            frames += struct.pack("<h", int(v * 32000))
        w.writeframes(bytes(frames))


class Beats(unittest.TestCase):
    def test_tempo_and_kicks(self):
        for bpm in (96.0, 128.0):
            d = tempfile.mkdtemp(); wav, out = os.path.join(d, "a.wav"), os.path.join(d, "b.json")
            click_track(wav, bpm)
            subprocess.run([sys.executable, BEATS, wav, out], check=True, capture_output=True)
            b = json.load(open(out))
            self.assertAlmostEqual(b["tempo"], bpm, delta=1.0, msg=f"tempo at {bpm}")
            gaps = [y - x for x, y in zip(b["kicks"], b["kicks"][1:])]
            self.assertGreater(len(b["kicks"]), 20 * bpm / 60 - 3)
            self.assertTrue(all(abs(g - 60 / bpm) < 0.03 for g in gaps), f"kick gaps at {bpm}: {gaps[:8]}")
            self.assertEqual(len(b["frames"]["rms"]), int(b["duration"] * b["fps"]))


if __name__ == "__main__":
    unittest.main()
