"""Render a video's 3D scenes (engine/) in headless Chromium inside the Playwright image, on the CPU.

usage: scene3d.py stills <video> [--times T [T ...]]       one PNG per time -> videos/<video>/build/stills/, plus contact.png
       scene3d.py video <video> --out <mp4> [--workers 4] [--from S --to S] [--mem 3g] [--cpus N] [--scale 1]
       scene3d.py tele <video> [--from S --to S] [--out build/tele.jsonl]   what each frame draws (no WebGL, about 2 ms a
                  frame), then tools/telecheck.py on it
       scene3d.py data <video>                              only resolve the shot list into build/scene3d.json

Reads videos/<video>/timeline.json, beats.json and shots3d.yaml, a list of shots:
  {from: <seconds | "section:<title>" | "line:<words>" | "line#N:<words>" | "lineend:<words>" | "word:<line>|<word>" |
   "end:-<seconds>">, scene: <a module in engine/scenes/>, ...its parameters}
Any reference may end "@<seconds>" to shift it. A shot lasts until the next one starts.
Each worker is a container (--network none, a memory cap) piping raw frames to an ffmpeg on the host."""
import argparse, json, math, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from common import OWNER, REPO, Video, jdump, jload, yload, say

# the Playwright image, pinned by digest: v1.56.0-noble
IMAGE = "mcr.microsoft.com/playwright@sha256:35246d87a7c88ea9b771c65d33171b2611b02a8253b4b12ce6f94376c55f99f2"
FPS, W, H = 24, 1280, 720
WORKERS, MEM, CPUS, SCALE = 4, "3g", None, 1   # set by main()


def shots(v, tl, total):
    out = []
    for s in yload(v.shots).get("shots", []):
        f = s["from"]
        if isinstance(f, str) and f.startswith("end:"): t0 = total + float(f[4:])      # "end:-9": nine seconds before the end (credits)
        else: t0 = ref(tl, f)
        t0 += s.get("shift", 0)
        if "from_at_least" in s: t0 = max(t0, ref(tl, s["from_at_least"]))   # never before this
        sh = {k: v_ for k, v_ in s.items() if k not in ("from", "shift")}
        # song moments a scene acts on, as references to the words, resolved here to seconds:
        # `winks` (the star's light dips there), `waves` (the small figure waves)
        for key in ("winks", "waves"):
            if key in s: sh[key + "_t"] = [round(ref(tl, r), 3) for r in s[key]]
        # any `<name>_at: <reference>` is one such moment, for a scene to read as ctx.shot.<name>_at_t
        for key, r in s.items():
            if key.endswith("_at") and isinstance(r, (str, int, float)): sh[key + "_t"] = round(ref(tl, r), 3)
        out.append({**sh, "t0": round(t0, 3)})
    out.sort(key=lambda x: x["t0"])
    for a, b in zip(out, out[1:] + [None]): a["t1"] = b["t0"] if b else total
    return out


def ref(tl, r):
    """A time in a timeline: a number, or "line:<words>" (that line's start), "lineend:<words>", "word:<words>|<word>"
    (that word's start, when the timeline has word times), "section:<title>"; any of them may end "@<seconds>"."""
    if isinstance(r, (int, float)): return float(r)
    r, _, off = str(r).partition("@"); off = float(off) if off else 0.0
    kind, _, arg = r.partition(":")
    kind, _, nth = kind.partition("#"); nth = int(nth) if nth else 1   # "line#2:..." the second line with those words, "#-1" the last
    def find(words):
        hits = [s for s in tl if s["type"] == "line" and words.strip().lower() in s["text"].lower()]
        return (hits[nth - 1] if nth > 0 else hits[nth]) if hits and (nth > 0 and len(hits) >= nth or nth < 0 and len(hits) >= -nth) else None
    if kind == "section": x = next((s["start"] for s in tl if s["type"] == "section" and s["title"] == arg.strip()), None)
    elif kind in ("line", "lineend"):
        ln = find(arg)
        x = ln and (ln["start"] if kind == "line" else ln["end"])
    elif kind == "word":
        ph, _, wd = arg.partition("|"); wd, _, wn = wd.partition("#"); wn = int(wn) if wn else 1   # "|winks#2": the second "winks"
        key = "".join(c for c in wd.lower() if c.isalnum())
        ln = find(ph)
        hits = [w for w in (ln or {}).get("words", []) if "".join(c for c in w["w"].lower() if c.isalnum()) == key]
        x = hits[wn - 1]["start"] if len(hits) >= wn else None
    else: x = None
    if x is None: raise SystemExit(f"shots3d.yaml: can't place {r!r}")
    return x + off


def data(v):
    tl = jload(v.timeline); beats = jload(v.beats)
    d = {"timeline": tl, "beats": beats, "shots": shots(v, tl, beats["duration"])}
    path = v.p("build", "scene3d.json"); jdump(d, path)
    return d, path


def container(v, name, script, args):
    # Windows has no getuid, and its timeout.exe is a pause, not GNU timeout
    user = f"{os.getuid()}:{os.getgid()}" if hasattr(os, "getuid") else "1000:1000"
    limit = ["timeout", "7200"] if os.name != "nt" else []
    return [*limit, "docker", "run", "--rm", "-i", "--name", f"{OWNER}-{name}-{os.getpid()}", "--memory", MEM,
            "--cpus", str(CPUS or max(2, (os.cpu_count() or 8) // max(1, WORKERS))), "-e", f"SCENE3D_SCALE={SCALE}",
            "--network", "none", "--user", user, "-e", "HOME=/tmp", "-v", f"{REPO}:/repo:ro",
            "-w", "/repo/engine", IMAGE, "node", script, *args]


def worker(v, path, f0, f1, out, n):
    """One container rendering frames [f0, f1) into an mp4 (no sound)."""
    node = container(v, f"three-{n}", "render.mjs", [v.rel(path), str(f0), str(f1), str(FPS)])
    enc = ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W * SCALE}x{H * SCALE}", "-r", str(FPS),
           "-i", "-", "-vf", "vflip", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
           # a few threads and a short lookahead keep each worker's encoder near 1 GB even at 4K
           "-threads", "3", "-x264-params", "rc-lookahead=10", out]
    a = subprocess.Popen(node, stdout=subprocess.PIPE)
    b = subprocess.Popen(enc, stdin=a.stdout); a.stdout.close()
    return a, b


def run_all(jobs):
    procs = [(worker(*j), j) for j in jobs]
    bad = []
    for (a, b), j in procs:
        b.wait(); a.wait()
        if a.returncode or b.returncode: bad.append((j[4], a.returncode, b.returncode))
    if bad: raise SystemExit(f"workers failed: {bad}")


def tele(v, t0, t1, out):
    _, dpath = data(v)
    total = jload(dpath)["beats"]["duration"]
    f0, f1 = int(t0 * FPS), int((t1 or total) * FPS)
    cmd = container(v, "tele", "tele.mjs", ["/repo/engine", v.rel(dpath), str(f0), str(f1), str(FPS)])
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w") as fh: subprocess.run(cmd, stdout=fh, check=True)
    jdump(jload(dpath), out + ".data.json")
    say("wrote", out, f"({f1 - f0} frames)")
    return subprocess.run([sys.executable, os.path.join(REPO, "tools", "telecheck.py"), out]).returncode


def stills(v, d, path, times):
    outdir = v.p("build", "stills"); os.makedirs(outdir, exist_ok=True)
    jobs = []
    for i, t in enumerate(times or [s["t0"] + 1.5 for s in d["shots"]]):
        f = int(round(t * FPS)); jobs.append((v, path, f, f + 1, os.path.join(outdir, f"{t:08.2f}.mp4"), i))
    for k in range(0, len(jobs), WORKERS):
        run_all(jobs[k:k + WORKERS])
    pngs = []
    for j in jobs:
        png = j[4][:-4] + ".png"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", j[4], "-frames:v", "1", png], check=True); os.remove(j[4]); pngs.append(png)
    cols = 4
    sheet = v.p("build", "contact.png")
    inputs = sum((["-i", p] for p in pngs), [])
    lay = "|".join(f"{(k % cols) * 320}_{(k // cols) * 180}" for k in range(len(pngs)))
    filt = "".join(f"[{k}]scale=320:180[s{k}];" for k in range(len(pngs))) + "".join(f"[s{k}]" for k in range(len(pngs))) + \
        (f"xstack=inputs={len(pngs)}:layout={lay}:fill=black" if len(pngs) > 1 else "null")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", filt, sheet], check=True)
    say("wrote", os.path.relpath(sheet, REPO), "and", len(pngs), "stills in", os.path.relpath(outdir, REPO))


def video(v, d, path, t0, t1, out):
    total = d["beats"]["duration"]; t1 = t1 or total
    f0, f1 = int(t0 * FPS), int(t1 * FPS)
    parts = out + ".parts"; os.makedirs(parts, exist_ok=True)
    step = math.ceil((f1 - f0) / WORKERS)
    jobs = [(v, path, s, min(s + step, f1), f"{parts}/{i:03d}.mp4", i) for i, s in enumerate(range(f0, f1, step))]
    t = time.time(); run_all(jobs); say(f"rendered {f1 - f0} frames in {time.time() - t:.0f} s")
    with open(parts + "/list.txt", "w") as fh: fh.writelines(f"file '{os.path.abspath(j[4])}'\n" for j in jobs)
    cat = ["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", parts + "/list.txt"]
    if v.audio and os.path.exists(v.audio):
        cat += ["-ss", str(t0), "-t", str(t1 - t0), "-i", v.audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac",
                "-b:a", "192k", "-shortest", out]
    else:
        cat += ["-c:v", "copy", out]   # a video without its sound (film 1 ships no audio)
    subprocess.run(cat, check=True)
    for j in jobs: os.remove(j[4])
    os.remove(parts + "/list.txt"); os.rmdir(parts)
    say("wrote", out)


def main():
    global WORKERS, MEM, CPUS, SCALE, FPS
    ap = argparse.ArgumentParser(); ap.add_argument("what", choices=("stills", "video", "tele", "data")); ap.add_argument("video")
    ap.add_argument("--times", type=float, nargs="*"); ap.add_argument("--out"); ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--from", dest="t0", type=float, default=0); ap.add_argument("--to", dest="t1", type=float)
    ap.add_argument("--mem", default="3g", help="memory cap a worker"); ap.add_argument("--cpus", type=float, help="cpus a worker")
    ap.add_argument("--scale", type=int, default=1, help="frame size 1280x720 times this (3 = 4K)")
    ap.add_argument("--fps", type=int, default=FPS)
    a = ap.parse_args(); v = Video(a.video)
    WORKERS, MEM, CPUS, SCALE, FPS = a.workers, a.mem, a.cpus, a.scale, a.fps
    if a.what != "data" and not os.path.isdir(os.path.join(REPO, "engine", "node_modules")):
        raise SystemExit("engine/node_modules is missing: run tools/setup.sh first")
    if a.what == "tele":
        sys.exit(tele(v, a.t0, a.t1, a.out or v.p("build", "tele.jsonl")))
    d, path = data(v)
    if a.what == "data": say("wrote", os.path.relpath(path, REPO), f"({len(d['shots'])} shots)"); return
    if a.what == "stills": return stills(v, d, path, a.times)
    if not a.out: raise SystemExit("video: --out <file.mp4>")
    video(v, d, path, a.t0, a.t1, a.out)


if __name__ == "__main__":
    main()
