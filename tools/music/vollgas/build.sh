#!/bin/sh
# macOS. Run "sh build.sh [output.wav]" with Python 3 and Xcode command-line tools.
set -eu
dir=$(cd "$(dirname "$0")" && pwd)
out=${1:-vollgas.wav}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
(
  cd "$work"
  export PYTHONDONTWRITEBYTECODE=1
  python3 "$dir/pack.py"
  python3 "$dir/vollgas.py"
  clang++ -std=c++17 -O3 "$dir/render.cpp" -o render
  ./render vollgas
)
cp "$work/vollgas.wav" "$out"
