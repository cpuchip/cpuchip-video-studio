"""The song's pulse, for visuals that hit the music: run in the container (numpy only).

usage: beats.py <wav> <out.json> [--fps 24]

Writes {tempo, beats: [t...], downbeats: [t...], drops: [t...], frames: {rms, low, high, onset}} where each frame
list has one value per video frame (0..1, normalised over the song). The tempo comes from the autocorrelation of the
onset envelope (60-180 bpm), refined in 0.05 bpm steps with fractional beat periods (a whole number of analysis
frames per beat rounds 140 bpm to 136 or 144), the phase being the one whose beats most out-hit the half-beats between
them; a drop is a beat where the loudness of the next two bars jumps well above the two bars before it."""
import json, subprocess, sys
import numpy as np

SR, HOP, NFFT = 22050, 256, 2048


def load(wav):
    a = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", wav, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                                     capture_output=True, check=True).stdout, np.float32)
    return a


def main():
    wav, out = sys.argv[1], sys.argv[2]
    fps = int(sys.argv[sys.argv.index("--fps") + 1]) if "--fps" in sys.argv else 24
    a = load(wav); dur = len(a) / SR
    win = np.hanning(NFFT).astype(np.float32)
    n = 1 + (len(a) - NFFT) // HOP
    frames = np.lib.stride_tricks.as_strided(a, (n, NFFT), (a.strides[0] * HOP, a.strides[0]))
    mag = np.abs(np.fft.rfft(frames * win, axis=1))
    freqs = np.fft.rfftfreq(NFFT, 1 / SR)
    t = (np.arange(n) * HOP + NFFT / 2) / SR
    logm = np.log1p(mag * 10)
    flux = np.maximum(0, np.diff(logm, axis=0, prepend=logm[:1])).sum(axis=1)
    flux = flux - np.convolve(flux, np.ones(16) / 16, mode="same")  # local mean removed: onsets, not loudness
    flux = np.maximum(flux, 0)
    rms = np.sqrt((frames ** 2).mean(axis=1))
    low = mag[:, (freqs >= 30) & (freqs < 150)].sum(axis=1)
    high = mag[:, freqs >= 4000].sum(axis=1)

    # tempo and phase from the kick (the 35-120 Hz band's rises): the full band's onsets carry voice and hats, and their
    # comb barely tells a beat from the half-beat between (measured on the Suno take: 0.107 against 0.093)
    lowlog = np.log1p(mag[:, (freqs >= 35) & (freqs < 120)].sum(axis=1))
    kick = np.maximum(0, np.diff(lowlog, prepend=lowlog[:1]))
    kick = np.maximum(0, kick - np.convolve(kick, np.ones(32) / 32, mode="same"))
    env = kick / (kick.std() + 1e-9)
    ac = np.correlate(env, env, mode="full")[len(env) - 1:]
    fr = SR / HOP
    lags = np.arange(int(fr * 60 / 180), int(fr * 60 / 60))
    bpm = 60 * fr / lags
    score = ac[lags] * np.exp(-0.5 * ((bpm - 130) / 50) ** 2)
    coarse = float(60 * fr / lags[np.argmax(score)])
    def contrast(bpm, ph):  # mean onset on the beats minus half a beat later
        per = fr * 60 / bpm; k = np.round(np.arange(ph, n - per, per)).astype(int)
        return env[k].mean() - env[np.round(k + per / 2).astype(int)].mean()
    best = (-1e9, coarse, 0.0)
    for bpm in np.arange(coarse - 5, coarse + 5, 0.05):
        per = fr * 60 / bpm
        for ph in np.linspace(0, per, 48, endpoint=False):
            c = contrast(bpm, ph)
            if c > best[0]: best = (c, float(bpm), float(ph))
    _, tempo, ph = best; per = fr * 60 / tempo
    beats = [float(t[min(n - 1, int(round(k)))]) for k in np.arange(ph, n, per)]
    # downbeats: of the four phases of the bar, the one with the most low-band energy
    lowb = [low[min(n - 1, int((b * SR - NFFT / 2) / HOP))] for b in beats]
    ph = max(range(4), key=lambda p: sum(lowb[p::4]))
    downbeats = beats[ph::4]
    # drops: a downbeat where the next two bars are much louder than the two before
    def loud(t0, t1):
        i0, i1 = max(0, int(t0 * fr)), min(n, int(t1 * fr))
        return float(rms[i0:i1].mean()) if i1 > i0 else 0.0
    bar = 4 * 60 / tempo
    drops = [d for d in downbeats if loud(d, d + 2 * bar) > 1.6 * loud(d - 2 * bar, d) and loud(d, d + 2 * bar) > np.percentile(rms, 50)]

    # kicks: the bass envelope's peaks, each above a running threshold and at least 0.2 s apart. These, not the grid,
    # drive the visuals' hits: the grid barely tells a beat from the half-beat on this take (kick 0.126 vs 0.109)
    thr = np.convolve(kick, np.ones(int(fr * 2)) / int(fr * 2), mode="same") * 2.5 + 0.02
    kicks, last = [], -1.0
    for i in range(1, n - 1):
        if kick[i] > thr[i] and kick[i] >= kick[i - 1] and kick[i] >= kick[i + 1] and t[i] - last >= 0.2:
            kicks.append(round(float(t[i]), 3)); last = t[i]

    def per_frame(x):
        x = x / (np.percentile(x, 99) + 1e-9)
        idx = np.clip(((np.arange(int(dur * fps)) / fps) * fr).astype(int), 0, n - 1)
        return [round(float(min(1.0, v)), 3) for v in x[idx]]
    sm = lambda x, k: np.convolve(x, np.ones(k) / k, mode="same")
    res = {"duration": round(dur, 3), "fps": fps, "tempo": round(tempo, 2), "beats": [round(b, 3) for b in beats],
           "downbeats": [round(b, 3) for b in downbeats], "drops": [round(b, 3) for b in drops], "kicks": kicks,
           "frames": {"rms": per_frame(sm(rms, 8)), "low": per_frame(sm(low, 4)), "high": per_frame(sm(high, 4)), "onset": per_frame(flux)}}
    json.dump(res, open(out, "w"))
    print(f"tempo {tempo:.1f} bpm, {len(beats)} beats, {len(kicks)} kicks, drops at {[round(d, 1) for d in drops]}", file=sys.stderr)


if __name__ == "__main__":
    main()
