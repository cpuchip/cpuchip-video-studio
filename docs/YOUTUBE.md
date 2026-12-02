# Uploading to YouTube

This repo does not ship an uploader yet (see "What's coming" at the end). This page is how we set ours up, written so
your coding agent can follow it step by step for your own channel. The console clicks change often, so for each one
it points at Google's own page and says what to look for there.

## The shape we use, and why

- **Two scripts, never one.** A consent script opens a browser once, you sign in and agree, and it saves a token
  file. The upload script only reads that token. If the two were one script, any upload could stop and wait for a
  browser, and an upload run by an agent at night would hang there.
- **The uploader cannot make a video public.** Its list of allowed privacy settings holds only `private` and
  `unlisted`, and it has no flag that overrides that. Making a video public is a click you make yourself in YouTube
  Studio after you have watched it.
- **It refuses to run without two answers** in the video's metadata file: that the rights are cleared (every voice,
  picture and figure), and whether the video contains synthetic media (YouTube's AI disclosure, below).
- **The token and the client secret never go in git.** Both are listed in `.gitignore` before the first run.

## Step by step

1. **Make a Google Cloud project and turn on the YouTube Data API v3.** Google's guide:
   https://developers.google.com/youtube/v3/getting-started
2. **Configure the OAuth consent screen** for an external app, add yourself as a test user, and make an OAuth client
   of the "Desktop app" type. Download its client secret JSON and keep it outside the repo. Google's pages:
   https://developers.google.com/youtube/v3/guides/auth/installed-apps and, for the audience and publishing status,
   https://support.google.com/cloud/answer/15549945
3. **Ask for these scopes** in the consent script:
   - `https://www.googleapis.com/auth/youtube.upload` to upload;
   - `https://www.googleapis.com/auth/youtube` to set thumbnails, playlists and the AI disclosure;
   - `https://www.googleapis.com/auth/youtube.force-ssl` for captions. Every captions call needs it
     (https://developers.google.com/youtube/v3/docs/captions/insert). We first left it out, and the captions upload
     failed with 403 `insufficientPermissions` until we asked for consent again with it added.
4. **Run the consent script once,** at a browser. It writes the token file.
5. **Before each upload,** run a check that loads the token, refreshes it, and prints which channel it serves and how
   old it is. If that check fails, run the consent script again before you start the upload.
6. **Upload** with `videos.insert` (https://developers.google.com/youtube/v3/docs/videos/insert), then captions with
   `captions.insert`, one track a language.

## Things that cost us an afternoon each

- **Testing mode expires the refresh token in 7 days.** Google's words: a project "configured for an external user
  type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days"
  (https://developers.google.com/identity/protocols/oauth2). If the app stays in Testing, any upload more than a week
  after the last consent needs you at a browser first. Ask for the consent step before you stage an upload on a
  deadline. Moving the app's publishing status to production removes the 7-day limit. We haven't done that yet, so
  read Google's audience page above for what it asks of you.
- **A refresh can narrow the token.** Our upload script once loaded the token with its own two-scope list. When it
  refreshed an expired access token, it wrote the file back without the captions scope, and the captions batch
  that followed got 403. The fix: load the token with the scopes the token already has. Keep the scope list only
  for the first consent.
- **`videos.update` with `part=status` replaces the whole status object**
  (https://developers.google.com/youtube/v3/docs/videos/update). If you flip a video to public in Studio between
  your script's read and its write, the write silently puts it back. Update `part=snippet` only, unless you mean to
  own every status field.
- **The AI disclosure can be set but not read back.** The status field `containsSyntheticMedia` is accepted on
  upload, but in our tests it read back as empty from `videos.list`. Confirm it in Studio by eye.
- **Descriptions refuse angle brackets.** A description holding `<` or `>` is refused with 400
  `invalidDescription` before any bytes move. Write "below" for "<".
- **Podcast playlists are not in the API.** Setting a playlist as a podcast, and its square thumbnail, are done in
  Studio by hand.
- **On Windows, moving the file right after the upload can fail,** because the upload library still holds the mp4
  open. Close the media handle before you move it, and treat a failure to move as bookkeeping. The upload has already
  succeeded by then: check the video ID before you retry.

## What's coming

Our uploader and captions tools live in a private repository next to our account's setup. They will come here with
the token, the channel and the playlists taken out, and with tests. Until then, the steps above are enough for an
agent to write its own.
