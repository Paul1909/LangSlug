# Rendering Gleis 31, Kreis 4 and Vollgas

The game plays the bundled WAVs directly. To edit and rebuild the scores on macOS, use Python 3 and the Xcode command line tools. Gleis 31 and Vollgas also use the built-in General MIDI sound bank.

Run these commands from the game directory. They write three WAVs and intermediate files to a new temporary directory and leave the current game mix intact.

```sh
src="$PWD/tools/music"
out="$(mktemp -d)"
(
  set -eu
  cd "$out"
  sh "$src/gleis31/build.sh"
  sh "$src/vollgas/build.sh"
  clang++ -O3 -std=c++17 "$src/kreis4/kreis4.cpp" -o synth
  ./synth
)
printf '%s\n' "$out"
```

To use a new mix, copy its WAV into `assets/audio/` and bump the cache version in `sw.js`. If you change the tempo or bar count, update the jukebox metadata in `index.html` and the loop checks in `tests/music.js`.
