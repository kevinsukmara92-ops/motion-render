#!/bin/sh
# Font Noto Serif (OFL) tidak disimpan di git; unduh saat render.
set -eu
mkdir -p "$(dirname "$0")/fonts"
base="https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoSerif"
curl -fsSL "$base/NotoSerif-Italic.ttf" -o "$(dirname "$0")/fonts/NotoSerif-Italic.ttf"
curl -fsSL "$base/NotoSerif-SemiBold.ttf" -o "$(dirname "$0")/fonts/NotoSerif-SemiBold.ttf"
