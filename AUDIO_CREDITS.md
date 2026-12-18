# Audio credits

## Jukebox

All six tracks were composed for Langstrasse Bordello. The stereo loops in `assets/audio/` are 16-bit PCM WAV files at 32 kHz.

Betonriff (24 bars at 108 BPM), Nachtzug (36 bars at 184 BPM) and Neonsturm (32 bars at 150 BPM) combine synthesized guitar, bass and keyboard parts with layered percussion using the macOS General MIDI kit.

The second set includes Gleis 31 (32 bars at 152 BPM), Kreis 4 (32 bars at 128 BPM) and Vollgas (36 bars at 168 BPM). Gleis 31 and Vollgas mix synthesized parts with macOS General MIDI instruments. Kreis 4 uses a custom synthesizer for all parts, including percussion. The [scores and rendering instructions](tools/music/README.md) are included.

## SBB ride

The station chimes, rolling wheels, door warning, ticket checks and brake sounds are synthesized in the game with Web Audio.

## Original soundtrack

The three OGG soundtrack files are dedicated to the public domain under CC0 1.0.
Attribution is retained to thank their creators.

## Ash Boulevard

- File: `assets/audio/stage-1-superhero-cc0.ogg`
- Title: SuperHero (no intro)
- Author: Cleyton Kauffman
- Source: https://opengameart.org/content/adventure-theme
- License: CC0 1.0 Universal

## Green Hell Run

- File: `assets/audio/stage-2-jungle-battle-cc0.ogg`
- Title: Jungle Battle Loop
- Author: omfgdude
- Source: https://opengameart.org/content/jungle-battle-loop
- License: CC0 1.0 Universal

## Iron Hive

- File: `assets/audio/stage-3-oldschool-action-cc0.ogg`
- Title: Oldschool Action Theme (main loop)
- Author: Joth
- Source: https://opengameart.org/content/oldschool-action-theme
- License: CC0 1.0 Universal

The distributed OGG files were normalized locally to -20 LUFS.

## Langstrasse Bordello additions

The default Announcer set uses five stereo WAVs supplied in Langstrasse Announcer Voices. Lucky’s regular attack and both moves by Uli and Grande Drago play the unmodified recordings in `assets/audio/voices/announcer/`. Bibini’s Miao Miao and Ottini and Lucky’s instrumental Synth Wave play from `assets/audio/voices/play/`.

The eight player-recorded first takes from the local recording page are preserved byte for byte in `assets/audio/voices/original/`. The recorder applied trimming, high-pass filtering, gain and limiting at export. The Original set in `assets/audio/voices/play/` uses seven of these recordings with only the beginnings trimmed. Every sample from the cut through the end is unchanged. Lucky’s Synth Wave uses an original synthesized bass note that pulses in time with the animated wave. The edit points and bass synthesis are in `tools/game-sounds.py`.

The optional `assets/audio/voices/clean/` copies use additional manual edits, EQ, compression and short fades. The instrumental wave replaces Lucky’s special vocal across all in-game sets.

The older synthetic performances directly in `assets/audio/voices/` include six Italian lines using macOS speech with hand-shaped pitch contours, timing and short echoes. Lucky’s old regular laugh layers the macOS Jester voice with a synthesized belly laugh. His archived growl uses layered vocal synthesis and filtered noise. The clips use mono PCM16 at 22.05 kHz. The instrumental answers and character tunes are generated at runtime in `tunes.js`. The club plays Nachtzug at 184 BPM.

## Saturday Night

The five `assets/audio/new/roxy-*.wav` parts form an original eight-bar arrangement at 150 BPM. Each runs for 12.8 seconds. The parts combine synthesized instruments and rendered General MIDI sounds from macOS. The K.O. of a musician drops that part from the live mix. The Bordello power-up brings in Neonsturm.

The 19 short event cues in the same directory cover combos, perfect dodges, low health, kebabs, the power-up and victory. The voices use locally synthesized speech with timing, pitch and layered effects. The laugh also includes a processed excerpt from the archived Lucky special. Turn off Extra Voices in Option to silence these calls independently of the original player recordings, Lucky’s bass and the score.

## Nora

Nora's lines and contextual callouts (`assets/audio/voices/nora/`, `assets/audio/new/*-nora.wav`) are synthetic German speech from the Eva K. voice for [Piper](https://github.com/rhasspy/piper) (CC0), with compression added afterwards. Her cowbell, Berta's charge (hooves, moo and bell) and the trample in `assets/audio/nora/` were synthesized with numpy.
