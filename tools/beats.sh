#!/usr/bin/env bash
# Measure a video's pulse: tools/beats.py in the tools image. usage: tools/beats.sh <video> [<wav>]
# (the wav defaults to the video's build/audio.wav); writes videos/<video>/beats.json
set -euo pipefail
cd "$(dirname "$0")/.."
v="$1"; wav="${2:-videos/$v/build/audio.wav}"
docker run --rm --name "${CVS_OWNER:-cvs}-beats-$$" --memory 2g --network none --user "$(id -u):$(id -g)" \
  -v "$PWD:/repo" -w /repo cvs-tools python3 tools/beats.py "$wav" "videos/$v/beats.json"
