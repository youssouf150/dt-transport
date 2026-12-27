#!/bin/bash
# Reconstruit, repart d'une base neuve et rejoue le parcours du navigateur.
cd "$(dirname "$0")/.."; npx vite build 2>&1 | grep -iE "error"; cp dist/index.html /tmp/site/; cp dist/index.html /tmp/essai/; tests/base.sh >/dev/null 2>&1; python3 tests/navigateur.py 2>&1 | tail -${1:-14}
