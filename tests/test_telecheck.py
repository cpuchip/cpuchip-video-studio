"""tools/telecheck.py: a subject kept off the frame is reported; the same shot with it in view is not."""
import json, os, subprocess, sys, tempfile, unittest

TELE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "telecheck.py")


def run(x, y):
    d = tempfile.mkdtemp(); path = os.path.join(d, "tele.jsonl")
    data = {"shots": [{"scene": "test", "t0": 0.0, "t1": 10.0}], "timeline": [], "beats": {"duration": 10.0}}
    with open(path, "w") as fh:
        for i in range(240):
            t = i / 24
            lamp = {"kind": "lamp", "name": "Algol", "op": 1.0, "sc": 1.0, "vis": True, "front": True, "x": x, "y": y}
            fh.write(json.dumps({"t": t, "shots": [{"k": 0, "w": 1.0, "black": 0.0, "lights": [lamp]}], "els": [], "lines": []}) + "\n")
    with open(path + ".data.json", "w") as fh: json.dump(data, fh)
    return subprocess.run([sys.executable, TELE, path], capture_output=True, text=True)


class Telecheck(unittest.TestCase):
    def test_subject_off_frame(self):
        r = run(1500.0, 360.0)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("subject", r.stdout + r.stderr)

    def test_subject_in_view(self):
        r = run(640.0, 360.0)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == "__main__":
    unittest.main()
