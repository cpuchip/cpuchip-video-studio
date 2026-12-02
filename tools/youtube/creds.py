"""Where the YouTube credentials live, and how the tools load them.

Both files sit in `.credentials/` at the repo's root, which `.gitignore` keeps out of git:
  .credentials/client_secret.json   your OAuth "Desktop app" client, downloaded from the Google Cloud console
  .credentials/token.json           written by auth.py after you sign in and agree

Only auth.py asks for scopes. Every other tool loads the token with the scopes the token already holds. An uploader
that loaded it with its own shorter list once refreshed the token and wrote it back without the captions scope, and
the captions run that followed was refused (403 insufficientPermissions).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CRED_DIR = ROOT / ".credentials"
TOKEN = CRED_DIR / "token.json"
CLIENT_SECRET = CRED_DIR / "client_secret.json"

# Asked for once, by auth.py. youtube.upload uploads; youtube sets thumbnails and playlists; youtube.force-ssl is
# needed by every captions call.
SCOPES = ["https://www.googleapis.com/auth/youtube.upload",
          "https://www.googleapis.com/auth/youtube",
          "https://www.googleapis.com/auth/youtube.force-ssl"]


def load(token=TOKEN, Credentials=None, Request=None):
    """The saved credentials, refreshed if they have expired, with the token's own scopes kept.

    Credentials and Request are google-auth's classes; tests pass stand-ins."""
    if Credentials is None:
        from google.oauth2.credentials import Credentials
    if Request is None:
        from google.auth.transport.requests import Request
    token = Path(token)
    if not token.exists():
        raise SystemExit(f"no token at {token}: run tools/youtube/auth.py first")
    creds = Credentials.from_authorized_user_file(str(token))   # no scopes argument: the token's own
    if not creds.valid:
        if creds.expired and creds.refresh_token:
            creds.refresh(Request())
            token.write_text(creds.to_json(), encoding="utf-8")
        else:
            raise SystemExit("the token cannot be refreshed: run tools/youtube/auth.py again")
    return creds


def service(creds):
    from googleapiclient.discovery import build
    return build("youtube", "v3", credentials=creds)
