#!/bin/sh
# One command rebuilds the film: events → score → mix → picture → master (−14 LUFS) → poster.
# Usage: sh build.sh            (LIB defaults to the library path below)
set -e
LIB=${LIB:-/root/lemo-opuscar}
HERE=$(cd "$(dirname "$0")" && pwd)
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the Lemo-Opuscar library folder"; exit 1; }
PY="$LIB/.venv/bin/python"
cd "$LIB"
"$PY" core/audio/sampler.py --need jazz_bass cajon shaker frame_drum harmonica hand_chimes sus_cymbal
node core/render/events.mjs "$HERE"
"$PY" "$HERE/tools/cuecheck.py"
"$PY" "$HERE/music/compose.py"
"$PY" "$HERE/mix.py"
node core/render/video.mjs "$HERE" --fps 24 --workers 3 --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/nouveaux-sommets.mp4" 24 1
ffmpeg -y -loglevel error -ss 61.5 -i "$HERE/nouveaux-sommets.mp4" -frames:v 1 -q:v 2 "$HERE/poster.jpg"
echo "done: $HERE/nouveaux-sommets.mp4"
