"""Scan the repo for things that must never be published: keys and tokens, account ids, private voices, local paths,
private machine names and addresses, chat message numbers, session links, private names and email addresses.

usage: leakscan.py [--history] [--root DIR]     the working tree (every file git tracks or would track), and with
                                                --history every commit's tree and message too
       leakscan.py --selftest                   plant one example of each class in a temporary copy and check that
                                                every class is found (the positive control), then exit

Prints one line per hit: class, where, line, and the matched text with its middle hidden. Exit 1 on any hit.
The word lists are stored rot13-encoded so this file does not trip its own scan.
Names of people are not checked here: a list of them would itself be the leak. Keep such a list outside every tree
and check against it with a separate tool that prints only an id."""
import argparse, codecs, os, re, shutil, subprocess, sys, tempfile

R = lambda s: codecs.decode(s, "rot13")
# private workshop names: the agents and machines that built this (allowed only in docs/HOW-WE-MADE-IT.md and commit
# messages), and private repositories
TEAM = [R(w) for w in ("fghssyrhcnthf", "onfrpnzc", "nfgebzrgevpf", "fgneubyq", "fbebona", "pnfvz", "djraavirefr", "pynhqvirefr",
                       "Fghssl", "lbhghor-pchpuvc", "cbqpnfg-cvcryvar", "cevingr-jbexfcnpr")]
MACHINES = [R(w) for w in ("yrcgba", "srezvba", "guernqpuvc")]
VOICES = [R(w) for w in ("RyriraYnof", "uvttf", "Jvfc", "JVFC", "Guhax", "GUHAX")]
ALLOW_TEAM = {"docs/HOW-WE-MADE-IT.md"}
ALLOW_TEXT = [R("nfgebzrgevpf.pchpuvc.arg")]   # a public website, named in film 1's credits

CLASSES = {
    "secret": re.compile(r"(?:ya29\.[0-9A-Za-z_-]{20,}|AIza[0-9A-Za-z_-]{35}|sk-ant-[0-9A-Za-z_-]{10,}|\bsk_[0-9a-f]{32,}|"
                         r"gh[pousr]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{20,}|xox[abpr]-[0-9A-Za-z-]{10,}|"
                         r"-----BEGIN [A-Z ]*PRIVATE KEY-----|\"(?:refresh_token|client_secret|access_token)\"\s*:\s*\"[^\"]{8,})"),
    "account-id": re.compile(r"\bUC[0-9A-Za-z_-]{22}\b|\bPL[0-9A-Za-z_-]{11,32}\b"),
    "voice": re.compile(r"(?i:" + "|".join(re.escape(w) for w in VOICES if w.islower()) + r")|\b(?:" +
                        "|".join(re.escape(w) for w in VOICES if not w.islower()) + r")\b"),
    "local-path": re.compile(r"/home/[a-z_][a-z0-9_-]*/|/Users/[A-Za-z][\w.-]*/|[A-Za-z]:\\\\?Users\\\\?|" + R("BarQevir")),
    "machine": re.compile(r"(?i)\b(?:" + "|".join(MACHINES) + r")\b|\b172\.17\.\d+\.\d+\b|\b100\.110\.\d+\.\d+\b|" + R("argoveq")),
    "message-no": re.compile(r"(?<![\w#&])#\d{4,5}\b"),
    "session": re.compile(r"claude\.ai/code|session_0[0-9A-Za-z]{10,}|" + R("Pynhqr-Frffvba")),
    "team": re.compile(r"(?i)\b(?:" + "|".join(re.escape(w) for w in TEAM) + r")\b"),
    "email": re.compile(r"\b[\w.+-]{2,}@(?!users\.noreply\.github\.com|anthropic\.com)[\w-]{2,}(?:\.[\w-]+)*\."
                        r"(?:com|org|net|edu|gov|mil|io|co|ai|app|dev|me|info|us|uk|de|fr|jp|ca|au|ch|nl|se|no|it|es)\b"),
}
BINARY_CLASSES = ("secret", "local-path", "machine", "session", "email")   # what is worth finding in an image's metadata
SAMPLES = {  # one planted example a class, built here so this file holds none of them literally
    "secret": '"refresh_token": "' + "1//0g" + "x" * 30 + '"',
    "account-id": "U" + "C" + "abcdefghijklmnopqrstuv",
    "voice": VOICES[2] + " sings the chorus",
    "local-path": "/ho" + "me/someone/project",
    "machine": "rendered on " + MACHINES[0],
    "message-no": "as asked in #" + "12345",
    "session": "https://claude" + ".ai/code/session_0" + "abcdefghijkl",
    "team": "the " + TEAM[1] + " seat said",
    "email": "someone" + "@" + "example.org",
}


def hide(s):
    s = s.strip()
    return s if len(s) <= 6 else s[:3] + "..." + s[-2:]


def scan_text(rel, text, binary=False):
    hits = []
    for cls, rx in CLASSES.items():
        rx = re.compile(rx.pattern, (rx.flags & ~re.UNICODE) | re.ASCII)   # ASCII only: in a binary file, a latin-1 byte is not a letter
        if binary and cls not in BINARY_CLASSES: continue
        if cls == "team" and rel in ALLOW_TEAM: continue
        for n, line in enumerate(text.splitlines(), 1):
            if cls == "team":
                for a in ALLOW_TEXT: line = line.replace(a, "")
            for m in rx.finditer(line):
                hits.append((cls, rel, n, hide(m.group(0))))
    return hits


def read(path):
    raw = open(path, "rb").read()
    if b"\0" in raw[:8192]: return raw.decode("latin-1"), True
    try: return raw.decode("utf-8"), False
    except UnicodeDecodeError: return raw.decode("latin-1"), True


def tracked(root):
    """Every file git tracks or would track (not ignored), relative to root."""
    out = subprocess.run(["git", "-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                         capture_output=True, check=True).stdout.decode()
    return [f for f in out.split("\0") if f and os.path.isfile(os.path.join(root, f))]


def scan_tree(root):
    hits = []
    for rel in tracked(root):
        text, binary = read(os.path.join(root, rel))
        hits += scan_text(rel, text, binary)
    return hits


def scan_history(root):
    hits = []
    shas = subprocess.run(["git", "-C", root, "rev-list", "--all"], capture_output=True, text=True, check=True).stdout.split()
    seen = set()
    for sha in shas:
        msg = subprocess.run(["git", "-C", root, "log", "-1", "--format=%an <%ae>%n%cn <%ce>%n%B", sha], capture_output=True,
                             text=True, check=True).stdout
        for cls, where, n, m in scan_text(f"{sha[:8]}:message", msg):
            if cls != "team": hits.append((cls, where, n, m))   # agent names are allowed in the commit log
        tree = subprocess.run(["git", "-C", root, "ls-tree", "-r", "-z", sha], capture_output=True, check=True).stdout.decode()
        for ent in filter(None, tree.split("\0")):
            meta, rel = ent.split("\t", 1); blob = meta.split()[2]
            if blob in seen: continue
            seen.add(blob)
            raw = subprocess.run(["git", "-C", root, "cat-file", "blob", blob], capture_output=True, check=True).stdout
            binary = b"\0" in raw[:8192]
            try: text = raw.decode("latin-1" if binary else "utf-8")
            except UnicodeDecodeError: text, binary = raw.decode("latin-1"), True
            hits += [(c, f"{sha[:8]}:{rel}", n, m) for c, _, n, m in scan_text(rel, text, binary)]
    return hits


def selftest():
    tmp = tempfile.mkdtemp(prefix="leakscan-")
    try:
        subprocess.run(["git", "init", "-q", tmp], check=True)
        for cls, s in SAMPLES.items():
            with open(os.path.join(tmp, f"planted_{cls}.txt"), "w") as fh: fh.write(s + "\n")
        found = {c for c, *_ in scan_tree(tmp)}
        missed = sorted(set(SAMPLES) - found)
        for cls in SAMPLES: print(f"{'ok  ' if cls in found else 'MISS'} {cls}")
        # and the allowances: the team's names in the one file they may be in, and the public website
        os.makedirs(os.path.join(tmp, "docs"))
        for f in os.listdir(tmp):
            if f.startswith("planted_"): os.remove(os.path.join(tmp, f))
        with open(os.path.join(tmp, "docs", "HOW-WE-MADE-IT.md"), "w") as fh: fh.write(SAMPLES["team"] + "\n")
        with open(os.path.join(tmp, "credits.txt"), "w") as fh: fh.write("from " + ALLOW_TEXT[0] + "\n")
        extra = scan_tree(tmp)
        print(f"{'ok  ' if not extra else 'FAIL'} allowances ({len(extra)} hits)")
        return 1 if missed or extra else 0
    finally:
        shutil.rmtree(tmp)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--history", action="store_true"); ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    a = ap.parse_args()
    if a.selftest: sys.exit(selftest())
    hits = scan_tree(a.root) + (scan_history(a.root) if a.history else [])
    for c, where, n, m in hits: print(f"{c:11} {where}:{n}  {m}")
    print(f"{len(hits)} hits" + (" (tree and history)" if a.history else " (tree)"), file=sys.stderr)
    sys.exit(1 if hits else 0)


if __name__ == "__main__":
    main()
