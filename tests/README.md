# Tests

Run them all with `tools/test.sh` (after `tools/setup.sh`). The Python tests run in the tools image; the engine's
check of its orbit math (`engine/rochetest.mjs`) runs in the Playwright image.

A test that has never failed proves nothing, so each one was run against a deliberately broken copy of the tool and
seen to fail before it was trusted. The breaks, and what failed (2026-12-02):

| Test | The break | What it said |
|---|---|---|
| test_scene3d | `ref()` subtracts the `@` shift instead of adding it | `test_kinds`: 11.5 != 10.5; `test_shot_list`: 11.6 != 11.4 |
| test_beats | kicks must be 0.9 s apart instead of 0.2 | 16 kicks, not more than 29 |
| test_demo | one caption's words changed in `demo.py` | timeline.json differs from what demo.py makes |
| test_telecheck | the subject's miss share and gap set so high nothing is reported | exit 0 where 1 was expected |
| test_leakscan | `email` left out of the classes checked inside binary files | the address in a picture's metadata was not found |
| test_leakscan | the machine-name pattern made unmatchable | `--selftest` missed its planted example |
| test_leakscan | a home-folder path planted in a tool's first line | the repo-is-clean test reported it |
| rochetest.mjs | the L1 point moved by 0.01 | 9 FAILED |
| test_youtube | "public" added to the uploader's allowed list | `test_public_is_refused` |
| test_youtube | the `rights_cleared` check removed | `test_rights_and_disclosure_are_required` |
| test_youtube | the angle-bracket check removed | `test_angle_bracket_refused_before_any_network` |
| test_youtube | the update sends `status` with the snippet | `test_update_never_sends_status_...` |
| test_youtube | the update starts from an empty snippet instead of the video's own | `test_update_never_sends_status_...` (KeyError on the kept description) |
| test_youtube | the token loaded with a two-scope list of the tool's own | `test_a_refresh_keeps_the_tokens_own_scopes` |
| test_youtube | YouTube's own (asr) captions track no longer skipped | `test_replace_updates_ours_...` and `test_only_an_asr_track_...` |
| test_youtube | the dry run asks for a YouTube connection first | `test_dry_run_prints_the_request_and_sends_nothing` |

Each break was made in a scratch copy of the repo, and every test passes on the tree as committed.

test_youtube uses a stand-in for YouTube, so it never needs the Google libraries or the network. Its breaks were made
on 2026-12-02. Separately, every request the YouTube tools make was built once with the real Google client
(google-api-python-client 2.202.0, google-auth 2.62.2) and its bundled description of the API, answered by the
library's own mock: the update went out as `part=snippet` with the video's other fields kept, and a refresh kept all
three scopes. No real upload is tested here; that needs an account.

The film's port has its own check, done once by hand: frames of film 1 rendered from this repo and from the
project it came from are identical byte for byte (at 60, 110, 215, 225 and 265 s), with the same data
file. Two different frames compared the same way differ in 921,593 of 921,600 pixels, so the comparison can fail.
