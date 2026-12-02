#!/usr/bin/env python3
"""Sign in once and save a token for the YouTube tools.

Opens a browser at Google's consent screen (google-auth-oauthlib's InstalledAppFlow with a local server), then
writes .credentials/token.json. Run it by hand, at a browser. The uploader never runs it for you, so an upload started
by an agent can't stop and wait for a sign-in.

Needs .credentials/client_secret.json first (docs/YOUTUBE.md, step 3).

Usage:
  python3 tools/youtube/auth.py           sign in and save the token
  python3 tools/youtube/auth.py --check   only load the saved token, refresh it if needed, and print its scopes
"""
import sys

sys.path.insert(0, __import__("os").path.dirname(__file__))
import creds as C  # noqa: E402


def main(argv):
    if "--check" in argv:
        c = C.load()
        print("token ok; scopes:", ", ".join(s.rsplit("/", 1)[-1] for s in sorted(c.scopes or [])))
        return 0
    if not C.CLIENT_SECRET.exists():
        sys.exit(f"missing {C.CLIENT_SECRET}: download your Desktop app client's JSON there first")
    from google_auth_oauthlib.flow import InstalledAppFlow
    flow = InstalledAppFlow.from_client_secrets_file(str(C.CLIENT_SECRET), scopes=C.SCOPES)
    creds = flow.run_local_server(port=0)
    C.CRED_DIR.mkdir(exist_ok=True)
    C.TOKEN.write_text(creds.to_json(), encoding="utf-8")
    C.TOKEN.chmod(0o600)
    print(f"saved {C.TOKEN.relative_to(C.ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
