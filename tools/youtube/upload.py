#!/usr/bin/env python3
"""Upload a finished video to YouTube as private or unlisted. It can never make it public.

The person who made the video watches it and flips it public in YouTube Studio; that click is the publish. So
"public" is not in ALLOWED_VISIBILITY, and there is no flag to override it.

A video's folder holds the mp4, an optional thumbnail.(jpg|png), and meta.yaml:
  title: ...                 at most 100 characters
  description: ...           at most 5000 characters, and no < or > (YouTube refuses those)
  tags: [...]
  category: 28               YouTube's category id (22 People & Blogs, 28 Science & Technology)
  visibility: private        private or unlisted
  made_for_kids: false
  rights_cleared: true       required: every voice, picture and figure in it is yours to post
  synthetic_media: true      required, true or false: YouTube's altered or synthetic content disclosure

After the upload, the video's id and link are written back into meta.yaml.

Usage:
  python3 tools/youtube/upload.py <folder> --dry-run   check everything and print the request; no network
  python3 tools/youtube/upload.py <folder>             upload
  python3 tools/youtube/upload.py <folder> --update    change title, description, tags and category on the video
                                                       meta.yaml names (the snippet only; never its status)
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import creds as C  # noqa: E402

ALLOWED_VISIBILITY = {"private", "unlisted"}   # "public" is deliberately absent
DEFAULT_CATEGORY = 28


def load_meta(folder):
    import yaml
    return yaml.safe_load((Path(folder) / "meta.yaml").read_text(encoding="utf-8")) or {}


def check(meta, folder):
    """Every refusal happens here, before anything touches the network. Returns (visibility, mp4, thumbnail)."""
    folder = Path(folder)
    vis = str(meta.get("visibility", "private")).lower()
    if vis not in ALLOWED_VISIBILITY:
        raise SystemExit(f"visibility {vis!r} is not allowed. This tool uploads private or unlisted; making a "
                         f"video public is your own click in YouTube Studio.")
    for k in ("title", "description"):
        if not meta.get(k):
            raise SystemExit(f"meta.yaml is missing {k}")
    if len(meta["title"]) > 100:
        raise SystemExit(f"the title is {len(meta['title'])} characters (YouTube's limit is 100)")
    if len(meta["description"]) > 5000:
        raise SystemExit(f"the description is {len(meta['description'])} characters (YouTube's limit is 5000)")
    bad = sorted({ch for ch in meta["description"] + meta["title"] if ch in "<>"})
    if bad:
        raise SystemExit(f"the title or description holds {' '.join(bad)}: YouTube refuses the upload with "
                         f"400 invalidDescription. Write it in words (\"below\", \"above\").")
    if meta.get("rights_cleared") is not True:
        raise SystemExit("meta.yaml: rights_cleared is not true, so nothing is uploaded")
    if not isinstance(meta.get("synthetic_media"), bool):
        raise SystemExit("meta.yaml: set synthetic_media: true or false (YouTube's AI disclosure)")
    mp4 = next(iter(sorted(folder.glob("*.mp4"))), None)
    if mp4 is None:
        raise SystemExit(f"no .mp4 in {folder}")
    thumb = next(iter(sorted(folder.glob("thumbnail.*"))), None)
    return vis, mp4, thumb


def insert_body(meta, vis):
    return {
        "snippet": {"title": meta["title"], "description": meta["description"],
                    "tags": list(meta.get("tags") or []),
                    "categoryId": str(meta.get("category", DEFAULT_CATEGORY))},
        "status": {"privacyStatus": vis,
                   "selfDeclaredMadeForKids": bool(meta.get("made_for_kids", False)),
                   "containsSyntheticMedia": bool(meta["synthetic_media"])},
    }


def update_snippet(yt, video_id, meta):
    """Change the snippet only. videos.update deletes any property of the parts it sends that the request leaves
    out, so this reads the current snippet first and sends it back with meta's fields laid over it. It never sends
    `status`: a status write replaces the whole status object, and would undo a public flip made in Studio."""
    cur = yt.videos().list(part="snippet", id=video_id).execute().get("items", [])
    if not cur:
        raise SystemExit(f"no video {video_id} on this channel")
    snip = dict(cur[0]["snippet"])
    for key, field in (("title", "title"), ("description", "description"), ("tags", "tags")):
        if meta.get(key) is not None:
            snip[field] = meta[key]
    if meta.get("category") is not None:
        snip["categoryId"] = str(meta["category"])
    keep = {k: snip[k] for k in ("title", "description", "tags", "categoryId", "defaultLanguage") if k in snip}
    return yt.videos().update(part="snippet", body={"id": video_id, "snippet": keep}).execute()


def upload(yt, meta, vis, mp4, thumb, MediaFileUpload):
    body = insert_body(meta, vis)
    media = MediaFileUpload(str(mp4), chunksize=8 * 1024 * 1024, resumable=True)
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    while resp is None:
        status, resp = req.next_chunk()
        if status:
            print(f"  {int(status.progress() * 100):3d}%", end="\r", flush=True)
    vid = resp["id"]
    if thumb:
        yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(thumb))).execute()
    return vid


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    if not args:
        raise SystemExit(__doc__)
    folder = Path(args[0])
    meta = load_meta(folder)
    vis, mp4, thumb = check(meta, folder)
    if "--dry-run" in argv:
        print(json.dumps({"part": "snippet,status", "body": insert_body(meta, vis), "file": mp4.name,
                          "thumbnail": thumb.name if thumb else None}, indent=2, ensure_ascii=False))
        print("dry run: nothing was sent")
        return 0
    yt = C.service(C.load())
    if "--update" in argv:
        vid = meta.get("youtube_id")
        if not vid:
            raise SystemExit("meta.yaml has no youtube_id to update")
        update_snippet(yt, vid, meta)
        print(f"updated the snippet of https://youtu.be/{vid}; its status was not touched")
        return 0
    from googleapiclient.http import MediaFileUpload
    vid = upload(yt, meta, vis, mp4, thumb, MediaFileUpload)
    meta["youtube_id"], meta["youtube_url"] = vid, f"https://youtu.be/{vid}"
    import yaml
    (folder / "meta.yaml").write_text(yaml.safe_dump(meta, sort_keys=False, allow_unicode=True), encoding="utf-8")
    print(f"\nuploaded https://youtu.be/{vid} ({vis}); the id is in meta.yaml")
    print(f"watch it, then make it public yourself: https://studio.youtube.com/video/{vid}/edit")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
