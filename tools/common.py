"""Shared helpers: the repo and video layout, and small YAML/JSON readers. Standard library and PyYAML only, so the
host-side tools run without numpy (the numpy tools run in the tools image, tools/Dockerfile)."""
import json, os, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# containers are named <owner>-<step>-<pid>, so whoever shares the machine can see whose they are
OWNER = os.environ.get("CVS_OWNER", "cvs")


def say(*a):
    print(*a, file=sys.stderr, flush=True)


def yload(path, default=None):
    import yaml
    if not os.path.exists(path):
        if default is not None: return default
        raise SystemExit(f"missing {path}")
    with open(path, encoding="utf-8") as fh:
        return yaml.safe_load(fh) or {}


def jload(path, default=None):
    if not os.path.exists(path):
        if default is not None: return default
        raise SystemExit(f"missing {path}")
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def jdump(obj, path):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    tmp = f"{path}.{os.getpid()}.tmp"   # two runs writing the same file at once each keep their own temp
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, indent=1, ensure_ascii=False)
        fh.write("\n")
    os.replace(tmp, path)


class Video:
    """One video: videos/<slug>/ with
      video.yaml        title, link, notes
      shots3d.yaml      the shot list (docs/ENGINE.md)
      timeline.json     the spoken or sung lines with their times (and word times when there are any)
      beats.json        the music's pulse (tools/beats.py)
      build/            what the tools make (not committed): scene3d.json, stills, renders, the demo's audio"""

    def __init__(self, name):
        cand = name if os.path.isdir(name) else os.path.join(REPO, "videos", name)
        if not os.path.isdir(cand):
            have = sorted(d for d in os.listdir(os.path.join(REPO, "videos")) if not d.startswith("_"))
            raise SystemExit(f"no video {name!r}; have: {', '.join(have)}")
        self.dir = os.path.abspath(cand)
        self.name = os.path.basename(self.dir)
        self.meta = yload(self.p("video.yaml"), {})

    def p(self, *parts):
        return os.path.join(self.dir, *parts)

    shots = property(lambda s: s.p("shots3d.yaml"))
    timeline = property(lambda s: s.p("timeline.json"))
    beats = property(lambda s: s.p("beats.json"))
    build = property(lambda s: s.p("build"))

    @property
    def audio(self):
        """The sound laid under a render, if the video has any: video.yaml `audio:` (relative to the video), or none."""
        a = self.meta.get("audio")
        return self.p(a) if a else None

    def rel(self, path):
        """Path as a container sees it (the repo is mounted at /repo)."""
        return "/repo/" + os.path.relpath(path, REPO).replace(os.sep, "/")
