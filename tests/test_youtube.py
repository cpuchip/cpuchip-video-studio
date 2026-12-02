"""tools/youtube: the uploader's guards and the token's scopes, with a stand-in for YouTube (no network and no
Google libraries needed)."""
import io, json, os, sys, tempfile, unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "youtube"))
import creds, upload, captions  # noqa: E402

GOOD = {"title": "A star that winks", "description": "Why Algol dims every 2 days and 21 hours.", "tags": ["algol"],
        "category": 28, "visibility": "private", "rights_cleared": True, "synthetic_media": False}


def folder(meta):
    d = Path(tempfile.mkdtemp())
    import yaml
    (d / "meta.yaml").write_text(yaml.safe_dump(meta), encoding="utf-8")
    (d / "film.mp4").write_bytes(b"\x00" * 16)
    return d


class Call:
    def __init__(self, log, name, kw, result):
        self.log, self.name, self.kw, self.result = log, name, kw, result

    def execute(self):
        self.log.append((self.name, self.kw))
        return self.result

    def next_chunk(self):
        self.log.append((self.name, self.kw))
        return None, self.result


class Resource:
    def __init__(self, yt, kind):
        self.yt, self.kind = yt, kind

    def __getattr__(self, verb):
        return lambda **kw: Call(self.yt.log, f"{self.kind}.{verb}", kw, self.yt.answer(self.kind, verb, kw))


class FakeYT:
    """Records every call; answers the few reads the tools make."""
    def __init__(self, snippet=None, tracks=()):
        self.log, self.snippet, self.tracks_ = [], snippet or {}, list(tracks)

    def answer(self, kind, verb, kw):
        if (kind, verb) == ("videos", "list"):
            return {"items": [{"id": kw.get("id"), "snippet": dict(self.snippet)}]}
        if (kind, verb) == ("captions", "list"):
            return {"items": self.tracks_}
        return {"id": "NEW"}

    def videos(self): return Resource(self, "videos")
    def thumbnails(self): return Resource(self, "thumbnails")
    def captions(self): return Resource(self, "captions")


def Media(path, **kw):
    return ("media", os.path.basename(path))


class Guards(unittest.TestCase):
    def test_public_is_refused(self):
        with self.assertRaises(SystemExit) as e:
            upload.check(dict(GOOD, visibility="public"), folder(GOOD))
        self.assertIn("not allowed", str(e.exception))
        self.assertNotIn("public", upload.ALLOWED_VISIBILITY)

    def test_rights_and_disclosure_are_required(self):
        for drop in ("rights_cleared", "synthetic_media"):
            m = {k: v for k, v in GOOD.items() if k != drop}
            with self.assertRaises(SystemExit, msg=drop):
                upload.check(m, folder(m))
        with self.assertRaises(SystemExit):
            upload.check(dict(GOOD, rights_cleared="yes"), folder(GOOD))   # true means the boolean true

    def test_angle_bracket_refused_before_any_network(self):
        m = dict(GOOD, description="Brightness 2.1 < 3.4 at minimum")
        def no_network(*a, **k):
            raise AssertionError("the network was reached before the refusal")
        old = creds.service, creds.load
        creds.service, creds.load = no_network, no_network
        try:
            with self.assertRaises(SystemExit) as e:
                upload.main([str(folder(m))])
            self.assertIn("invalidDescription", str(e.exception))
        finally:
            creds.service, creds.load = old

    def test_dry_run_prints_the_request_and_sends_nothing(self):
        def no_network(*a, **k):
            raise AssertionError("dry run reached the network")
        old = creds.service, creds.load
        creds.service, creds.load = no_network, no_network
        out = io.StringIO()
        try:
            with redirect_stdout(out):
                self.assertEqual(upload.main([str(folder(GOOD)), "--dry-run"]), 0)
        finally:
            creds.service, creds.load = old
        body = json.loads(out.getvalue().split("\ndry run")[0])["body"]
        self.assertEqual(body["status"]["privacyStatus"], "private")
        self.assertIs(body["status"]["containsSyntheticMedia"], False)
        self.assertEqual(body["snippet"]["categoryId"], "28")

    def test_upload_sends_private_and_the_disclosure(self):
        yt = FakeYT()
        vis, mp4, thumb = upload.check(GOOD, folder(GOOD))
        self.assertEqual(upload.upload(yt, GOOD, vis, mp4, thumb, Media), "NEW")
        name, kw = yt.log[0]
        self.assertEqual((name, kw["part"]), ("videos.insert", "snippet,status"))
        self.assertEqual(kw["body"]["status"]["privacyStatus"], "private")


class SnippetOnly(unittest.TestCase):
    def test_update_never_sends_status_and_keeps_what_meta_leaves_out(self):
        yt = FakeYT(snippet={"title": "Old", "description": "Kept description", "categoryId": "22",
                             "tags": ["x"], "channelTitle": "someone"})
        upload.update_snippet(yt, "VID", {"title": "New title"})
        updates = [kw for name, kw in yt.log if name == "videos.update"]
        self.assertEqual(len(updates), 1)
        self.assertEqual(updates[0]["part"], "snippet")
        self.assertNotIn("status", updates[0]["body"])
        snip = updates[0]["body"]["snippet"]
        self.assertEqual(snip["title"], "New title")
        self.assertEqual(snip["description"], "Kept description")   # not deleted by a partial write
        self.assertEqual(snip["categoryId"], "22")


class TokenScopes(unittest.TestCase):
    def test_a_refresh_keeps_the_tokens_own_scopes(self):
        d = Path(tempfile.mkdtemp()); tok = d / "token.json"
        tok.write_text(json.dumps({"token": "old", "refresh_token": "r", "scopes": creds.SCOPES}))

        class FakeCreds:
            calls = []
            def __init__(self, data): self.data, self.valid, self.expired, self.refresh_token = data, False, True, "r"
            @classmethod
            def from_authorized_user_file(cls, path, scopes=None):
                cls.calls.append(scopes)
                data = json.loads(Path(path).read_text())
                if scopes is not None:
                    data["scopes"] = scopes
                return cls(data)
            @property
            def scopes(self): return self.data["scopes"]
            def refresh(self, req): self.data["token"], self.valid = "new", True
            def to_json(self): return json.dumps(self.data)

        c = creds.load(tok, Credentials=FakeCreds, Request=lambda: None)
        self.assertEqual(FakeCreds.calls, [None])          # loaded with no scopes argument of its own
        saved = json.loads(tok.read_text())
        self.assertEqual(saved["token"], "new")
        self.assertEqual(saved["scopes"], creds.SCOPES)    # force-ssl still there after the refresh
        self.assertIn("https://www.googleapis.com/auth/youtube.force-ssl", c.scopes)


class Captions(unittest.TestCase):
    ASR = {"id": "A1", "snippet": {"trackKind": "asr", "language": "en", "name": "English"}}
    OURS = {"id": "T1", "snippet": {"trackKind": "standard", "language": "en", "name": "English"}}

    def srt(self):
        p = Path(tempfile.mkdtemp()) / "en.srt"; p.write_text("1\n00:00:00,000 --> 00:00:01,000\nHi\n"); return p

    def test_a_second_track_needs_replace(self):
        yt = FakeYT(tracks=[self.OURS])
        with self.assertRaises(SystemExit):
            captions.put(yt, "VID", self.srt(), "en", "English", False, Media)

    def test_replace_updates_ours_and_never_an_asr_track(self):
        yt = FakeYT(tracks=[self.ASR, self.OURS])
        verb, _ = captions.put(yt, "VID", self.srt(), "en", "English", True, Media)
        self.assertEqual(verb, "replaced")
        ids = [kw["body"]["id"] for name, kw in yt.log if name == "captions.update"]
        self.assertEqual(ids, ["T1"])

    def test_only_an_asr_track_means_a_new_insert(self):
        yt = FakeYT(tracks=[self.ASR])
        verb, _ = captions.put(yt, "VID", self.srt(), "en", "English", False, Media)
        self.assertEqual(verb, "uploaded")
        self.assertFalse([1 for name, kw in yt.log if name == "captions.update"])


if __name__ == "__main__":
    unittest.main()
