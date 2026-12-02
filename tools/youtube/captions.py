#!/usr/bin/env python3
"""Caption tracks on an uploaded video: list them, upload one, replace one, or upload many from a manifest.

YouTube's automatic captions mishear science words, so we upload our own tracks made from the script, one .srt a
language. Every captions call needs the youtube.force-ssl scope; auth.py asks for it. If a call comes back 403
insufficientPermissions, the token was made without it: run auth.py again.

Usage:
  python3 tools/youtube/captions.py list <videoId>
  python3 tools/youtube/captions.py upload <videoId> <file.srt> --lang en --name English [--replace]
  python3 tools/youtube/captions.py batch <manifest.json> [--replace] [--dry-run]

`upload` refuses to add a second track with the same language and name unless --replace is given; then it updates
that track in place. It never touches the tracks YouTube made itself (trackKind "asr").
A batch manifest is a JSON list of {"video_id", "file", "lang", "name"}, with files relative to the manifest. Names
with letters outside ASCII (Español, 日本語) go through a file because not every shell passes them intact.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import creds as C  # noqa: E402


def tracks(yt, video_id):
    return yt.captions().list(part="id,snippet", videoId=video_id).execute().get("items", [])


def show(items):
    if not items:
        print("  (no caption tracks)")
    for it in items:
        s = it["snippet"]
        print(f"  {it['id']}  lang={s.get('language')}  name={s.get('name')!r}  kind={s.get('trackKind')}  "
              f"status={s.get('status')}  draft={s.get('isDraft')}")


def put(yt, video_id, path, lang, name, replace, MediaFileUpload):
    """Insert a track, or with replace update the one of the same language and name. Never an asr track."""
    same = [t for t in tracks(yt, video_id)
            if t["snippet"].get("trackKind") != "asr"
            and t["snippet"].get("language") == lang and t["snippet"].get("name") == name]
    media = MediaFileUpload(str(path), mimetype="application/octet-stream", resumable=False)
    if same:
        if not replace:
            raise SystemExit(f"a {lang} track named {name!r} already exists ({same[0]['id']}); "
                             f"pass --replace to update it")
        res = yt.captions().update(part="snippet", body={"id": same[0]["id"], "snippet": {"isDraft": False}},
                                   media_body=media).execute()
        return "replaced", res["id"]
    res = yt.captions().insert(part="snippet", body={"snippet": {"videoId": video_id, "language": lang,
                                                                 "name": name, "isDraft": False}},
                               media_body=media).execute()
    return "uploaded", res["id"]


def _yt():
    c = C.load()
    return C.service(c), sorted(c.scopes or [])


def cmd_list(a):
    yt, scopes = _yt()
    print("token scopes:", ", ".join(s.rsplit("/", 1)[-1] for s in scopes))
    show(tracks(yt, a.video_id))


def cmd_upload(a, yt=None):
    from googleapiclient.http import MediaFileUpload
    path = Path(a.file)
    if not path.is_file():
        raise SystemExit(f"no such file: {path}")
    yt = yt or _yt()[0]
    verb, tid = put(yt, a.video_id, path, a.lang, a.name, a.replace, MediaFileUpload)
    print(f"{verb} {path.name} as {a.lang} {a.name!r} on {a.video_id}: track {tid}")


def cmd_batch(a):
    m = Path(a.manifest)
    rows = json.loads(m.read_text(encoding="utf-8"))
    for r in rows:   # every file checked before any upload starts
        r["path"] = (m.parent / r["file"]).resolve()
        if not r["path"].is_file():
            raise SystemExit(f"the manifest names a missing file: {r['path']}")
    print(f"{len(rows)} tracks in {m.name}" + (" (dry run)" if a.dry_run else ""))
    if a.dry_run:
        for r in rows:
            print(f"  {r['video_id']}  {r['lang']:6} {r['name']!r:36} {r['path'].name}")
        return
    yt = _yt()[0]
    for r in rows:
        cmd_upload(argparse.Namespace(video_id=r["video_id"], file=str(r["path"]), lang=r["lang"],
                                      name=r["name"], replace=a.replace), yt)
    print(f"batch done: {len(rows)} of {len(rows)}")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("list"); p.add_argument("video_id"); p.set_defaults(fn=cmd_list)
    p = sub.add_parser("upload"); p.add_argument("video_id"); p.add_argument("file")
    p.add_argument("--lang", required=True, help="BCP-47 language code, such as en or es")
    p.add_argument("--name", required=True, help="the track name viewers see, such as English")
    p.add_argument("--replace", action="store_true"); p.set_defaults(fn=cmd_upload)
    p = sub.add_parser("batch"); p.add_argument("manifest")
    p.add_argument("--replace", action="store_true"); p.add_argument("--dry-run", action="store_true")
    p.set_defaults(fn=cmd_batch)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
