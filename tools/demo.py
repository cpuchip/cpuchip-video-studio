"""The demo video's sound and words, made in code so the quick start needs no song: a 24-second track at 120 beats a
minute (a soft kick on every beat, a chord that changes each bar) and four caption lines.

usage: demo.py                 writes videos/demo/build/audio.wav and videos/demo/timeline.json
       demo.py --check         exit 1 unless the committed timeline.json is what this script makes

Standard library only. videos/demo/beats.json is measured from the audio by tools/beats.py (in the tools image:
tools/setup.sh), so the demo also exercises the beat finder."""
import json, math, os, struct, sys, wave
sys.path.insert(0, os.path.dirname(__file__))
from common import REPO, jdump

SR, BPM, BARS = 44100, 120.0, 12
BEAT = 60.0 / BPM
DUR = BARS * 4 * BEAT   # 24 s
CHORDS = [(220.0, 277.18, 329.63), (196.0, 246.94, 293.66), (174.61, 220.0, 261.63), (196.0, 246.94, 329.63)]
LINES = [  # (start, end, text): the captions, timed to bars
    (2.0, 6.0, "A planet, a moon, and a ring on every beat."),
    (8.0, 12.0, "Every frame is a pure function of time."),
    (14.0, 18.0, "Rendered on the CPU, no graphics card needed."),
    (19.5, 23.0, "Now make your own."),
]
DEMO = os.path.join(REPO, "videos", "demo")


def sample(t):
    """The track at time t: a kick (a falling sine with a fast decay) on each beat, plus the bar's chord, softly."""
    k = t % BEAT
    kick = math.sin(2 * math.pi * (50 + 90 * math.exp(-k * 30)) * k) * math.exp(-k * 9) * 0.8
    bar = int(t / (4 * BEAT)) % len(CHORDS)
    pad = sum(math.sin(2 * math.pi * f * t) for f in CHORDS[bar]) / len(CHORDS[bar]) * 0.12
    fade = min(1.0, t / 0.5, (DUR - t) / 1.0)
    return (kick + pad) * max(0.0, fade)


def timeline():
    out = [{"type": "section", "title": "DEMO", "start": 0.0, "end": DUR}]
    for s, e, text in LINES:
        words = text.split(); step = (e - s) / len(words)
        out.append({"type": "line", "speaker": "SOLO", "text": text, "start": s, "end": e,
                    "words": [{"w": w, "start": round(s + i * step, 3), "end": round(s + (i + 1) * step, 3)} for i, w in enumerate(words)]})
    return out


def main():
    if "--check" in sys.argv:
        have = json.load(open(os.path.join(DEMO, "timeline.json")))
        sys.exit(0 if have == timeline() else 1)
    os.makedirs(os.path.join(DEMO, "build"), exist_ok=True)
    path = os.path.join(DEMO, "build", "audio.wav")
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1.0, min(1.0, sample(i / SR))) * 32000)) for i in range(int(DUR * SR))))
    jdump(timeline(), os.path.join(DEMO, "timeline.json"))
    print(f"wrote {os.path.relpath(path, REPO)} ({DUR:.0f} s, {BPM:.0f} bpm) and videos/demo/timeline.json", file=sys.stderr)


if __name__ == "__main__":
    main()
