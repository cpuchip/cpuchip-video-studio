#!/usr/bin/env bash
# One-time setup: the tools image, and three.js for the engine (installed from engine/package-lock.json inside the
# Playwright image, so the host needs only docker, python3 with PyYAML, and ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."
PW="mcr.microsoft.com/playwright@sha256:35246d87a7c88ea9b771c65d33171b2611b02a8253b4b12ce6f94376c55f99f2"
OWNER="${CVS_OWNER:-cvs}"
docker build -q -t cvs-tools tools/ >/dev/null && echo "built the tools image (cvs-tools)"
docker run --rm --name "$OWNER-setup-$$" --memory 2g --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD/engine:/engine" -w /engine "$PW" npm ci --no-audit --no-fund --loglevel=error
echo "installed engine/node_modules"
