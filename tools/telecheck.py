"""Read a scene3d film's telemetry (tools/scene3d.py tele: what each frame draws, without drawing it) and report what
frame reading has missed before. Every check is about what a viewer can see: an element counts only where its
alpha, times its shot's weight in a cross-fade, times the curtain's opening, is high enough.

usage: telecheck.py <tele.jsonl> [--data <scene3d.json>]   (data defaults to <tele.jsonl>.data.json, written beside it)

The checks, and the fault each was built from:
  subject   the shot's subject (shot param `subject`, else the lamp named Algol when the scene has one) is off the frame,
            behind the camera, or under a print or a panel for more than half the time the shot is on screen, or for
            SUBJECT_GAP seconds at a stretch (a lamp the scene puts out on purpose is not counted)
            (2026-11-14, take B's 1782: the portrait, the ladder and the graph over the wrong sky, Algol off screen)
  shudder   one wink with two bottoms: the subject's light goes deep, comes part way back (under FULL_BACK of its full
            light) and goes deep again (2026-11-16, cpuchip: "down then up half then down again" in 1782)
  winks     a planned wink (shot param `winks`) with no dip in the subject's light near it, or no ring drawn round it
  cues      a scene looks up the time of a line that is nowhere near its own shot, so that cue can never fire there
            (2026-11-14: "Wink back" found the first chorus, 100 s before BACK HOME, and the last wink never came)
  nowhere   type or a mark drawn where its position is not a number (NaN): it is never seen (found on its first run, in
            Case Two's lens shot)
  overlap   two pieces of type over each other, both readable
  flash     a print or a piece of type on screen for under FLASH_S, then gone (2026-11-14: 1880's observatory print)
  still     a panel or print whose drawing does not change for STILL_S or more (2026-11-14: "stuck displays")
The light it reads is the lamp's own (opacity times its glow's area), not the picture's: the glow and the bloom make a
dip shallower on screen than here (Algol's core measured 104/178 at the bottom of a wink the lamp sets to 0.02).
Exit 1 when anything is reported."""
import argparse, json, math, os, sys
from collections import defaultdict

W, H = 1280, 720
SEEN = 0.5            # an element's visible alpha from which it is on screen
READ = 0.3            # type is readable from here (for overlap)
SUBJECT_MISS = 0.5    # more than this share of a shot's screen time without its subject is reported,
SUBJECT_GAP = 4.0     # and so is any one absence this long (our fact-checker's review: 8.7 s of 1782 is only 38% of it)
COVER_A, COVER_AREA = 0.5, 2500   # a print or a filled rect at least this opaque and this big hides what is under it
DEEP, FULL_BACK = 0.5, 0.8        # a wink's bottom is under DEEP of full light; back to FULL_BACK counts as recovered
WINK_NEAR, RING_NEAR, DIP_AT = 1.0, 40, 0.6   # s round a planned wink; px from the subject; a dip goes under this
CUE_FAR = 5.0         # s outside its shot from which a line's time is reported as a cue that cannot fire there
FLASH_S, FLASH_ON, STILL_S = 1.0, 0.2, 6.0   # a flash: on screen (from FLASH_ON) under FLASH_S, and readable (SEEN) at its peak
PANEL_AREA = 20000    # px^2: a filled rect or a picture this big is a panel or a print


def mmss(t): return f"{int(t // 60)}:{t % 60:04.1f}"


def area(b): return max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])


def inter(a, b): return area([max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])])


def load(path):
    frames = [json.loads(l) for l in open(path) if l.strip()]
    frames.sort(key=lambda f: f["t"])
    return frames


def runs(ts, dt):
    """[(start, end)] of consecutive frame times"""
    out = []
    for t in ts:
        if out and t - out[-1][1] <= dt * 1.5: out[-1][1] = t
        else: out.append([t, t])
    return [(a, b + dt) for a, b in out]


def subject_of(shot, f):
    if shot.get("subject"): return shot["subject"]
    for s in f["shots"]:
        if s["k"] == shot["k"] and any(l["kind"] == "lamp" and l["name"] == "Algol" for l in s["lights"]): return "Algol"
    return None


def light(l): return l["op"] * l["sc"] ** 2


def check(frames, data):
    shots = data["shots"]
    for k, s in enumerate(shots): s["k"] = k
    dt = (frames[-1]["t"] - frames[0]["t"]) / max(1, len(frames) - 1) if len(frames) > 1 else 1 / 24
    out = defaultdict(list)
    per = defaultdict(list)   # shot -> [(frame, that shot's record in it)]
    lost = defaultdict(list)   # type or marks drawn at a place that is not a number: the canvas draws nothing
    for f in frames:
        sinfo = {s["k"]: s for s in f["shots"]}
        keep = []
        for e in f["els"]:
            e["v"] = e["a"] * (1 - sinfo[e["sh"]]["black"]) if e["sh"] in sinfo else 0
            if any(x is None for x in e["b"]):
                if e["v"] >= FLASH_ON: lost[(e["sh"], f"\"{e['s'][:50]}\"" if "s" in e else f"a {e['k']}")].append(f["t"])
            else: keep.append(e)
        f["els"] = keep
        for s in f["shots"]: per[s["k"]].append((f, s))
    t_first, t_last = frames[0]["t"], frames[-1]["t"]

    # ---- the subject, its light, its winks -------------------------------------------------------------------
    for k, rows in sorted(per.items()):
        shot = shots[k]; name = subject_of(shot, rows[0][0])
        if not name: continue
        on, miss, series = [], [], []
        for f, s in rows:
            frac = s["w"] * (1 - s["black"])
            lamp = next((l for l in s["lights"] if l["kind"] == "lamp" and l["name"] == name), None)
            if lamp is None: continue
            series.append((f["t"], light(lamp), frac, lamp))
            if frac < SEEN or not lamp["vis"] or lamp["op"] < 0.02: continue   # a lamp the scene has put out is its choice, not a miss
            on.append(f["t"])
            why = None
            if not lamp["front"]: why = "behind the camera"
            elif not (0 <= lamp["x"] <= W and 0 <= lamp["y"] <= H): why = f"off the frame at ({lamp['x']:.0f}, {lamp['y']:.0f})"
            else:
                over = [e for e in f["els"] if e["sh"] == k and e["k"] in ("img", "rect") and e["v"] >= COVER_A and area(e["b"]) >= COVER_AREA
                        and e["b"][0] <= lamp["x"] <= e["b"][2] and e["b"][1] <= lamp["y"] <= e["b"][3]]
                if over:   # a print is named by its picture (its paper edge is a rect under it)
                    e = next((x for x in over if x["k"] == "img"), over[0])
                    why = f"under the print {e['src']}" if e["k"] == "img" else "under a panel"
            if why: miss.append((f["t"], why))
        longest = max(runs([t for t, _ in miss], dt), key=lambda r: r[1] - r[0]) if miss else (0, 0)
        if on and (len(miss) > SUBJECT_MISS * len(on) or longest[1] - longest[0] >= SUBJECT_GAP):
            whys = defaultdict(int)
            for _, w in miss: whys[w.split(" at (")[0]] += 1
            out["subject"].append(f"shot {k} {shot['scene']} ({mmss(shot['t0'])}-{mmss(shot['t1'])}): {name} unseen for "
                                  f"{len(miss) * dt:.1f} of {len(on) * dt:.1f} s on screen ({100 * len(miss) / len(on):.0f}%), longest "
                                  f"{mmss(longest[0])}-{mmss(longest[1])}; " + ", ".join(f"{w} {n * dt:.1f} s" for w, n in sorted(whys.items(), key=lambda x: -x[1])))
        if not series: continue
        full = max(v for _, v, _, _ in series) or 1
        L = [(t, v / full, fr) for t, v, fr, _ in series]
        # troughs: runs under DEEP; between two, the light must come back to FULL_BACK, or it was one wink with two bottoms
        deep = [(t, v) for t, v, fr in L if v < DEEP and fr >= SEEN]
        tr = runs([t for t, _ in deep], dt)
        plan = list(shot.get("winks_t", [])) + [v for kk, v in shot.items() if kk.endswith("_at_t") and "wink" in kk]
        planned = lambda a, b: next((i for i, w in enumerate(plan) if a - WINK_NEAR <= w <= b + WINK_NEAR), None)
        for (a0, a1), (b0, b1) in zip(tr, tr[1:]):
            mid = [v for t, v, fr in L if a1 <= t < b0]
            pa, pb = planned(a0, a1), planned(b0, b1)
            if pa is not None and pb is not None and pa != pb: continue   # two planned winks, close together
            if mid and max(mid) < FULL_BACK:
                lo1 = min(v for t, v in deep if a0 <= t < a1); lo2 = min(v for t, v in deep if b0 <= t < b1)
                out["shudder"].append(f"shot {k} {shot['scene']}: {name} down to {lo1:.2f} at {mmss(a0)}, back only to {max(mid):.2f}, "
                                      f"down again to {lo2:.2f} at {mmss(b0)}")
        for w in shot.get("winks_t", []):
            if not (shot["t0"] <= w < shot["t1"]) or not (t_first <= w <= t_last): continue
            near = [(t, v) for t, v, fr in L if abs(t - w) <= WINK_NEAR and fr >= SEEN]
            if not near: out["winks"].append(f"shot {k} {shot['scene']}: the wink planned at {mmss(w)} is not on screen"); continue
            if min(v for _, v in near) > DIP_AT:
                out["winks"].append(f"shot {k} {shot['scene']}: the wink planned at {mmss(w)} has no dip (light no lower than {min(v for _, v in near):.2f})")
            # the ring that marks a wink is drawn round the star as it begins (algolfilm.pings); the star kit's own ring
            # (sky.ring) is a steady marker, lit all shot, and is not counted
            ringed = False
            for f, s in rows:
                if abs(f["t"] - w) > WINK_NEAR: continue
                lamp = next((l for l in s["lights"] if l["kind"] == "lamp" and l["name"] == name), None)
                if lamp and any(e["sh"] == k and e["k"] == "path" and e["v"] >= 0.1 and any(math.hypot(c[0] - lamp["x"], c[1] - lamp["y"]) <= RING_NEAR for c in (e.get("arcs") or []))
                                for e in f["els"]): ringed = True; break
            if not ringed: out["winks"].append(f"shot {k} {shot['scene']}: the wink planned at {mmss(w)} has no ring round {name}")

    for (k, what), ts in sorted(lost.items(), key=lambda x: x[1][0]):
        for a, b in runs(ts, dt):
            out["nowhere"].append(f"{mmss(a)}-{mmss(b)}: shot {k} {shots[k]['scene']} draws {what} at a place that is not a number (never seen)")

    # ---- cues that cannot fire -------------------------------------------------------------------------------
    # A scene that finds the line being sung by time reads the times of every line in order up to it: a scan, not a cue.
    # A cue looks one line up by its words, so only a far line read on its own (neither neighbour's time read) is one.
    reads = {}
    for f in frames:
        for c in f.get("cues") or []: reads.setdefault((c["sh"], c["line"]), c)
    order = [i for i, x in enumerate(data["timeline"]) if x.get("type") == "line"]
    nxt = {a: b for a, b in zip(order, order[1:])}; prv = {b: a for a, b in zip(order, order[1:])}
    for (k, i), c in sorted(reads.items()):
        shot = shots[k]
        if (k, nxt.get(i)) in reads or (k, prv.get(i)) in reads: continue
        if c["end"] < shot["t0"] - CUE_FAR or c["start"] > shot["t1"] + CUE_FAR:
            out["cues"].append(f"shot {k} {shot['scene']} ({mmss(shot['t0'])}-{mmss(shot['t1'])}) reads the {'film' if c['film'] else 'song'} "
                               f"line \"{c['text'][:60]}\" at {mmss(c['start'])}, {c['start'] - shot['t0']:+.1f} s from the shot's start")

    # ---- type over type --------------------------------------------------------------------------------------
    spans = defaultdict(list)
    for f in frames:
        txt = [e for e in f["els"] if e["k"] == "text" and e["v"] >= READ]
        for i, a in enumerate(txt):
            for b in txt[i + 1:]:
                if a["ph"] == "cap" and b["ph"] == "cap": continue      # the caption's own pieces (the karaoke fill, the tag)
                if a["sh"] != b["sh"]: continue                         # a cross-fade: one shot's type dissolving into the next's
                if a["s"] == b["s"] and inter(a["b"], b["b"]) >= 0.9 * min(area(a["b"]), area(b["b"])): continue   # one string twice (a cross-fade)
                if inter(a["b"], b["b"]) >= 0.15 * min(area(a["b"]), area(b["b"])):
                    ka = "the caption" if a["ph"] == "cap" else f"\"{a['s'][:40]}\""; kb = "the caption" if b["ph"] == "cap" else f"\"{b['s'][:40]}\""
                    spans[tuple(sorted((ka, kb)))].append(f["t"])
    for key, ts in sorted(spans.items(), key=lambda x: x[1][0]):
        for a, b in runs(ts, dt):
            if b - a >= 2 * dt: out["overlap"].append(f"{mmss(a)}-{mmss(b)}: {key[0]} over {key[1]}")

    # ---- flashes and still panels: elements followed from frame to frame -------------------------------------
    tracks = []   # {key, ts: frame times, e: its latest mark, sigs: what is drawn inside it a frame, peak, ss: its strings}
    live = {}
    for f in frames:
        now = {}
        for e in f["els"]:
            if e["ph"] != "ov" or e["v"] < FLASH_ON or e["k"] not in ("text", "img", "rect"): continue
            if e["k"] == "rect" and area(e["b"]) < PANEL_AREA: continue
            if e["k"] == "img": key = ("img", e["src"])
            elif e["k"] == "text":   # the same string, or the same place, size and start (a counter, typing)
                key = next((kk for kk, p in live.items() if kk[0] == "text" and p["sh"] == e["sh"] and (kk[1] == e["s"] or (p["px"] == e["px"] and abs(p["b"][1] - e["b"][1]) < 4 and
                            min(abs(p["b"][0] - e["b"][0]), abs(p["b"][2] - e["b"][2]), abs((p["b"][0] + p["b"][2]) - (e["b"][0] + e["b"][2])) / 2) < 6))), ("text", e["s"]))
            else: key = next((kk for kk, p in live.items() if kk[0] == "rect" and inter(p["b"], e["b"]) >= 0.5 * area(e["b"])), ("rect", tuple(e["b"])))
            now[key] = e
        for key, e in now.items():
            tr = next((x for x in reversed(tracks) if x["key"] == key and f["t"] - x["ts"][-1] <= dt * 1.5), None)
            if tr is None: tr = {"key": key, "ts": [], "e": e, "sigs": [], "peak": 0, "ss": set()}; tracks.append(tr)
            tr["ts"].append(f["t"]); tr["e"] = e; tr["peak"] = max(tr["peak"], e["v"])
            if "s" in e: tr["ss"].add(e["s"])
            if e["k"] in ("img", "rect"):   # what is drawn inside it, this frame
                inside = [(x["k"], tuple(round(v) for v in x.get("d", x["b"])), tuple(x.get("sr") or ()), round(x["v"], 2), x.get("s")) for x in f["els"]
                          if x["ph"] == "ov" and x["v"] >= 0.05 and e["b"][0] <= (x["b"][0] + x["b"][2]) / 2 <= e["b"][2] and e["b"][1] <= (x["b"][1] + x["b"][3]) / 2 <= e["b"][3]]
                tr["sigs"].append((f["t"], hash(tuple(inside))))
        live = {k: v for k, v in now.items()}
    def handed_off(tr, a, b):   # a word that flies into a line that stays ("0.764" into "at least 0.764 of the star's diameter")
        if tr["key"][0] != "text": return False
        s = tr["e"]["s"]
        return any(o is not tr and o["key"][0] == "text" and any(s in x and x != s for x in o["ss"]) and o["ts"][0] <= b + 0.5 and o["ts"][-1] >= b
                   for o in tracks)
    for tr in tracks:
        a, b = tr["ts"][0], tr["ts"][-1] + dt
        name = f"the print {tr['key'][1]}" if tr["key"][0] == "img" else f"\"{tr['e']['s'][:50]}\"" if tr["key"][0] == "text" else f"the panel at {[round(x) for x in tr['e']['b']]}"
        if b - a < FLASH_S and tr["peak"] >= SEEN and a > t_first + dt and b < t_last and not handed_off(tr, a, b):
            out["flash"].append(f"{mmss(a)}-{mmss(b)}: {name}, {b - a:.2f} s")
        if tr["sigs"]:
            s0 = 0
            for i in range(1, len(tr["sigs"]) + 1):
                if i == len(tr["sigs"]) or tr["sigs"][i][1] != tr["sigs"][s0][1]:
                    t0, t1 = tr["sigs"][s0][0], tr["sigs"][i - 1][0] + dt
                    if t1 - t0 >= STILL_S: out["still"].append(f"{mmss(t0)}-{mmss(t1)}: {name} unchanged for {t1 - t0:.1f} s")
                    s0 = i
    return out


ORDER = ("subject", "shudder", "winks", "cues", "nowhere", "overlap", "flash", "still")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("tele"); ap.add_argument("--data")
    a = ap.parse_args()
    data = json.load(open(a.data or a.tele + ".data.json"))
    frames = load(a.tele)
    out = check(frames, data)
    print(f"{a.tele}: {len(frames)} frames, {mmss(frames[0]['t'])}-{mmss(frames[-1]['t'])}, {len(data['shots'])} shots")
    for k in ORDER:
        print(f"{k}: {len(out[k])}")
        for x in out[k]: print("  " + x)
    return 1 if any(out[k] for k in ORDER) else 0


if __name__ == "__main__":
    sys.exit(main())
