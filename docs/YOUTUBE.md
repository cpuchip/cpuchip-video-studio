# Uploading to YouTube

`tools/youtube/` holds the uploader and the captions tool we use for our own channel, with our token, channel and
playlists taken out. To use them you make your own small Google app: a Cloud project with the YouTube API turned on
and an OAuth client that lets these scripts act for your account. We did this once, by hand, and it took an
afternoon, mostly because of the traps listed at the end. This page is written so your coding agent can walk you
through the same steps. The console's buttons move often, so each step points at Google's own page and says what to
look for there.

## What the tools do, and what they refuse to do

| Tool | Does |
|---|---|
| `tools/youtube/auth.py` | Opens a browser once; you sign in and agree; it saves `.credentials/token.json`. `--check` loads and refreshes the saved token and prints its scopes. |
| `tools/youtube/upload.py <folder>` | Uploads the folder's mp4 with the title, description, tags and thumbnail from its `meta.yaml`, then writes the video's id back into `meta.yaml`. `--dry-run` checks everything and prints the request without touching the network. `--update` changes the title, description, tags and category of a video already up. |
| `tools/youtube/captions.py` | Lists a video's caption tracks, uploads one `.srt` a language, replaces one, or uploads many from a manifest. |

- **The uploader can't make a video public.** Its list of allowed settings holds only `private` and `unlisted`, and no
  flag overrides that. You watch the upload, then make it public yourself in YouTube Studio. That click is the
  publish. It matters more than it sounds: Google's page for `videos.insert` says that if you don't give a privacy
  setting, "the uploaded video's privacy status defaults to public", and it notes that videos uploaded from
  unverified API projects "are not restricted to private viewing mode"
  (https://developers.google.com/youtube/v3/docs/videos/insert). So the uploader always sends one.
- **It refuses to upload without two answers** in `meta.yaml`: `rights_cleared: true` (every voice, picture and figure
  is yours to post) and `synthetic_media: true` or `false` (YouTube's altered or synthetic content disclosure).
- **Every refusal happens before the network.** A title over 100 characters, a description over 5000, or a `<` or
  `>` in either (YouTube refuses those, below) stops the run before anything is sent.
- **Two scripts, on purpose.** Only `auth.py` ever opens a browser. If signing in were part of the upload, an upload
  started by an agent at night could stop and wait for a browser that nobody is at.
- **The credentials never go in git.** Both files live in `.credentials/`, which `.gitignore` already lists.

A video's folder:

```
videos/<slug>/upload/
  final.mp4
  thumbnail.jpg        optional
  meta.yaml
```

```yaml
title: Why Does That Star Wink?
description: |
  Algol dims every 2 days and 21 hours. ...
tags: [astronomy, algol]
category: 28            # 28 is Science & Technology, 22 is People & Blogs
visibility: private     # private or unlisted
made_for_kids: false
rights_cleared: true
synthetic_media: false
```

## Step by step

1. **Install the libraries** where you'll run the uploader: `pip install -r tools/youtube/requirements.txt`. (The
   tests don't need them; they use a stand-in for YouTube.)
2. **Make a Google Cloud project and turn on the YouTube Data API v3.** Visit the Enabled APIs page. Google's words:
   "Make sure that the YouTube Data API is on the list of enabled APIs. If it isn't, then open the API
   Library and enable the API." (https://developers.google.com/youtube/v3/getting-started)
3. **Set up the consent screen and make a client.**
   - Choose the "External" audience. While the app is in "Testing", add your own Google account as a test user.
     Google's audience page says testing projects "are limited to up to 100 test users listed in the OAuth consent
     screen" (https://support.google.com/cloud/answer/15549945).
   - Make the client: go to the Clients page, "Click Create client", then "Select the Desktop app application type"
     (https://developers.google.com/youtube/v3/guides/auth/installed-apps).
   - Download the client's JSON and save it as `.credentials/client_secret.json` in this repo. The folder is ignored
     by git.
4. **Sign in once:** `python3 tools/youtube/auth.py`. A browser opens. Because your app isn't verified, Google may first
   show a warning screen (https://support.google.com/cloud/answer/7454865); you're the developer and the only user,
   so continue past it. Agree to the three scopes,
   and the script saves the token. The scopes it asks for:
   - `youtube.upload` to upload and set thumbnails;
   - `youtube` to change a video's details afterwards (`--update`);
   - `youtube.force-ssl` for captions. Every captions call needs it
     (https://developers.google.com/youtube/v3/docs/captions/insert). We first left it out, and our captions upload
     failed with 403 `insufficientPermissions` until we signed in again with it added.
5. **Before each upload,** run `python3 tools/youtube/auth.py --check`. If it fails, sign in again first (next
   section says why it will).
6. **Dry run, then upload:**
   ```bash
   python3 tools/youtube/upload.py videos/<slug>/upload --dry-run
   python3 tools/youtube/upload.py videos/<slug>/upload
   ```
   It prints a link to the video in YouTube Studio. Watch it there, then make it public yourself.
7. **Captions,** one `.srt` a language. Ours come from the script, because YouTube's automatic captions mishear
   science words:
   ```bash
   python3 tools/youtube/captions.py upload <videoId> captions/en.srt --lang en --name English
   python3 tools/youtube/captions.py batch captions/manifest.json --dry-run
   ```
   A second track with the same language and name is refused unless you pass `--replace`, which updates yours in
   place. Tracks YouTube made itself are never touched.

## Things that cost us an afternoon each

- **Testing mode expires the refresh token in 7 days.** Google's words: a project "configured for an external user
  type and a publishing status of "Testing" is issued a refresh token expiring in 7 days"
  (https://developers.google.com/identity/protocols/oauth2). So while your app stays in Testing, any upload more than
  a week after you last signed in needs you at a browser first. Run `auth.py --check` before you stage an upload on a
  deadline. The way out is to publish the app ("A project's publishing status is considered In production after
  selecting the Publish app button"), but Google adds that the project "may be subject to verification" before it
  can ask for sensitive scopes (same audience page as step 3). We haven't done that yet.
- **A refresh can narrow the token.** Our first uploader loaded the token with its own two-scope list. When it
  refreshed an expired token it wrote the file back without the captions scope, and the captions batch that followed
  got 403. Now only `auth.py` asks for scopes, and every other tool loads the token with the scopes it already has
  (`tools/youtube/creds.py`). A test checks that a refresh keeps them.
- **An update deletes what it leaves out.** Google's page for `videos.update`: "If you are submitting an update request,
  and your request does not specify a value for a property that already has a value, the property's existing value
  will be deleted." (https://developers.google.com/youtube/v3/docs/videos/update) So `--update` reads the video's
  details first and sends them back with your changes laid over them. And it sends only `snippet`, never `status`:
  had you made the video public in Studio, a status write that says `private` would quietly undo it.
- **The AI disclosure can be set but not read back.** `containsSyntheticMedia` is accepted on upload, but in our
  tests it came back empty from `videos.list`. Check it in Studio by eye.
- **Descriptions refuse angle brackets.** A description holding `<` or `>` was refused with 400 `invalidDescription`
  before any bytes moved. Write "below" for "<". The uploader now refuses first, with that message.
- **Podcast playlists aren't in the API.** Making a playlist a podcast, and its square thumbnail, are done in Studio
  by hand.
- **On Windows, moving the file right after the upload can fail,** because the upload library may still hold the mp4
  open. This uploader doesn't move anything, it only writes the id into `meta.yaml`. If you add a move, treat a
  failure as bookkeeping: the upload has already succeeded, so read the id before you retry.

## How we know the tools work

`tests/test_youtube.py` runs with a stand-in for YouTube that records every call. It checks that "public" is refused,
that the two answers are required, that an angle bracket stops the run before the network, that a dry run sends
nothing, that an update never sends `status` and keeps what `meta.yaml` leaves out, that a refresh keeps the token's
scopes, and that captions never touch YouTube's own tracks. Each test was seen to fail on a broken copy of the tool
([tests/README.md](../tests/README.md)). We also built every request the tools make with the real Google client and
its bundled description of the API, without sending them, to check the method and parameter names.

What no test here can show is a real upload. That needs your account, and the first one you do is the real test:
upload private, and look at it in Studio.
