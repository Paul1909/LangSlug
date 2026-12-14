#!/bin/sh
# macOS with Xcode command line tools, Apple GM and Python 3.
# Run sh src/build.sh from an empty build folder containing src/.
set -eu
src=$(dirname "$0")
python3 -B "$src/pack.py"
python3 -B "$src/gleis31.py"
clang++ -O3 -std=c++17 "$src/render.cpp" -o render
./render gleis31
