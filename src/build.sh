#!/bin/sh
# Rebuilds the website (repo root) from src/. Run from the repo root: sh src/build.sh <new-cache-name>
# Example: sh src/build.sh ccs-v12-0-1
set -e
[ -d src/node_modules ] || (cd src && npm install --no-audit --no-fund)
node src/mk.mjs /tmp/ccs-single.html
node src/build.mjs /tmp/ccs-single.html . "${1:?give a new cache name, e.g. ccs-v12-0-1}"
