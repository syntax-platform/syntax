#!/usr/bin/env bash
# From T3 Code (.agents/skills/launch-video/scripts/new.sh at f15c6d26), MIT License (THIRD-PARTY-NOTICES.md).
# Creates a launch-video working directory: a story over frozen pages of the real app (beats/). Usage: new.sh <dir>
set -euo pipefail
dir=${1:?usage: new.sh <dir>}
skill=$(cd "$(dirname "$0")/.." && pwd)
repo=$(cd "$skill/../../.." && pwd)
if [ -e "$dir/story.html" ]; then echo "$dir/story.html already exists" >&2; exit 1; fi
mkdir -p "$dir"
cp "$skill/template/story.html" "$dir/story.html"
cp "$skill/assets/kit.js" "$dir/"
cp "$repo/node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2" "$dir/jakarta.woff2"
echo "$dir is ready: edit $dir/story.html"
