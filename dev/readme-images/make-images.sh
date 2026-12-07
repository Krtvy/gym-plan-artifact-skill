#!/bin/bash
# Rebuilds the README images from the current rig. Needs Google Chrome,
# Node 22+ and ffmpeg. Run from the repo root: bash dev/readme-images/make-images.sh
set -euo pipefail
B=dev/readme-images; T=$(mktemp -d)
page() { python3 $B/assemble.py shots "$1" > "$2"; }
guide() { python3 $B/assemble.py guide "$1" > "$2"; }
page library $T/library.html; page views $T/views.html; page gif $T/gif.html
guide light $T/light.html; guide dark $T/dark.html
node $B/shoot.js $T/library.html docs/animation-library-v7.png '#root' 1400 1000
node $B/shoot.js $T/views.html docs/camera-views-v7.png '#root' 1400 900
MAXH=1190 node $B/shoot.js $T/light.html docs/guide-light-v7.png body 1080 1500 reduced
MAXH=1190 node $B/shoot.js $T/dark.html docs/guide-dark-v7.png body 1080 1500 reduced
DPR=1 node $B/shoot.js $T/gif.html $T/sheet.png '#root' 3700 1000
# frame sheet at 1x: 4 frames per row, each 920x282; 80 frames -> 20 rows
ffmpeg -loglevel error -y -i $T/sheet.png -vf "untile=4x20,setpts=N/20/TB,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a" -r 20 -loop 0 docs/demo-v7.gif
ls -la docs/*.png docs/*.gif; rm -rf "$T"
