"""tools/demo.py: the committed demo timeline is what the script makes, and its audio is 24 s long."""
import os, subprocess, sys, unittest, wave

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


class Demo(unittest.TestCase):
    def test_timeline_matches(self):
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "demo.py"), "--check"])
        self.assertEqual(r.returncode, 0, "videos/demo/timeline.json differs from what tools/demo.py makes")

    def test_audio(self):
        sys.path.insert(0, os.path.join(ROOT, "tools")); import demo
        self.assertAlmostEqual(demo.DUR, 24.0)
        line_ends = [e for _, e, _ in demo.LINES]
        self.assertTrue(all(e <= demo.DUR for e in line_ends))
        self.assertTrue(abs(demo.sample(0.0)) < 1e-9)            # fades in from silence
        self.assertTrue(abs(demo.sample(demo.BEAT * 4 + 0.01)) > 0.05)   # a kick sounds just after a beat


if __name__ == "__main__":
    unittest.main()
