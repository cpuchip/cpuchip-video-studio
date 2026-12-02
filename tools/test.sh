#!/usr/bin/env bash
# Run every test: the Python tests in the tools image, and the engine's own check of its orbit math in the Playwright
# image. Needs tools/setup.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."
PW="mcr.microsoft.com/playwright@sha256:35246d87a7c88ea9b771c65d33171b2611b02a8253b4b12ce6f94376c55f99f2"
OWNER="${CVS_OWNER:-cvs}"
docker run --rm --name "$OWNER-test-$$" --memory 2g --network none --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0='*' \
  -v "$PWD:/repo" -w /repo cvs-tools python3 -m unittest discover -s tests -v
docker run --rm --name "$OWNER-test-node-$$" --memory 1g --network none --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/repo:ro" -w /repo "$PW" node engine/rochetest.mjs
