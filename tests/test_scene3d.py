"""tools/scene3d.py: the shot list resolves references to the words into seconds."""
import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools"))
import scene3d
from common import Video

TL = [
    {"type": "section", "title": "OPEN", "start": 0.0, "end": 10.0},
    {"type": "line", "speaker": "SOLO", "text": "The star winks once.", "start": 1.0, "end": 3.0,
     "words": [{"w": "The", "start": 1.0, "end": 1.2}, {"w": "star", "start": 1.2, "end": 1.6},
               {"w": "winks", "start": 1.6, "end": 2.2}, {"w": "once.", "start": 2.2, "end": 3.0}]},
    {"type": "section", "title": "AGAIN", "start": 10.0, "end": 20.0},
    {"type": "line", "speaker": "SOLO", "text": "The star winks again, winks!", "start": 11.0, "end": 14.0,
     "words": [{"w": "The", "start": 11.0, "end": 11.2}, {"w": "star", "start": 11.2, "end": 11.5},
               {"w": "winks", "start": 11.5, "end": 12.0}, {"w": "again,", "start": 12.0, "end": 12.6},
               {"w": "winks!", "start": 13.0, "end": 14.0}]},
]


class Ref(unittest.TestCase):
    def test_kinds(self):
        r = scene3d.ref
        self.assertEqual(r(TL, 4.5), 4.5)
        self.assertEqual(r(TL, "section:AGAIN"), 10.0)
        self.assertEqual(r(TL, "line:star winks"), 1.0)
        self.assertEqual(r(TL, "line#2:star winks"), 11.0)
        self.assertEqual(r(TL, "line#-1:the star"), 11.0)
        self.assertEqual(r(TL, "lineend:winks once"), 3.0)
        self.assertEqual(r(TL, "word:winks again|again"), 12.0)
        self.assertEqual(r(TL, "word:winks again|winks#2"), 13.0)
        self.assertAlmostEqual(r(TL, "line:winks again@-0.5"), 10.5)

    def test_cannot_place(self):
        with self.assertRaises(SystemExit): scene3d.ref(TL, "line:no such words")
        with self.assertRaises(SystemExit): scene3d.ref(TL, "word:winks once|again")


class Shots(unittest.TestCase):
    def test_shot_list(self):
        d = tempfile.mkdtemp()
        with open(os.path.join(d, "shots3d.yaml"), "w") as fh:
            fh.write('shots:\n'
                     '  - {from: "section:AGAIN", scene: b, shift: -0.7, ring_at: "word:winks again|winks@-0.1"}\n'
                     '  - {from: 0, scene: a, winks: ["word:winks once|winks"]}\n'
                     '  - {from: "end:-5", scene: credits}\n')
        sh = scene3d.shots(Video(d), TL, 30.0)
        self.assertEqual([s["scene"] for s in sh], ["a", "b", "credits"])      # sorted by start
        self.assertEqual([(s["t0"], s["t1"]) for s in sh], [(0.0, 9.3), (9.3, 25.0), (25.0, 30.0)])
        self.assertEqual(sh[0]["winks_t"], [1.6])
        self.assertEqual(sh[1]["ring_at_t"], 11.4)


if __name__ == "__main__":
    unittest.main()
