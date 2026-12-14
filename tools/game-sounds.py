"""Make the seven start-only edits and Lucky's instrumental Synth Wave."""
from math import cos, exp, pi, sin, tanh
from pathlib import Path
import struct
import wave

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'audio' / 'voices'
RATE = 22050
# First retained sample, just ahead of the consonant or vowel at near zero.
# Everything after this point, including the natural release, stays intact.
STARTS = {
    'lucky-attack': 1307,
    'uli-attack': 11237, 'uli-special': 655,
    'marco-attack': 1432, 'marco-special': 10859,
    'bibi-attack': 900, 'bibi-special': 787,
}


def save(name, pcm):
    with wave.open(str(ROOT / 'play' / (name + '.wav')), 'wb') as dst:
        dst.setparams((1, 2, RATE, 0, 'NONE', 'NONE'))
        dst.writeframes(pcm)
    print(name, len(pcm) // 2, 'samples', round(len(pcm) / (2 * RATE), 4), 's')


def trim(name, start):
    with wave.open(str(ROOT / 'original' / (name + '.wav')), 'rb') as src:
        assert src.getparams()[:3] == (1, 2, RATE)
        src.setpos(start)
        save(name, src.readframes(src.getnframes() - start))


def synth_wave():
    # One continuous bass note. Keep the low end centred and let a pair of
    # detuned upper oscillators carry the sweep on small speakers.
    duration = 1.48
    size = round(duration * RATE)
    phase = 0
    samples = []
    for i in range(size):
        t = i / RATE
        # The staff in moves.js moves at 14 radians per second.
        crest = .5 + .5 * cos(14 * t)
        # A fast pitch dive settles on A1, then bends down as the wave fades.
        release = max(0, (t - .97) / (duration - .97))
        hz = (55 + 106 * exp(-t / .016) + 19 * exp(-t / .085)) * (1 - .33 * release**2)
        phase += 2 * pi * hz / RATE
        detune = .72 * sin(2 * pi * 1.1 * t)
        sweep = .38 + 1.24 * crest + 1.55 * exp(-t / .09)
        core = sin(phase)
        body = .5 * (sin(2 * phase + detune + sweep * sin(phase)) +
                     sin(2 * phase - detune + sweep * sin(phase)))
        growl = sin(3 * phase + sweep * sin(2 * phase + .18))
        edge = sin(4 * phase + sweep * sin(3 * phase))
        buzz = sin(6 * phase + 1.2 * sweep * sin(2 * phase + detune))
        tone = (.90 * core + .47 * body + .34 * growl + (.08 + .19 * crest) * edge
                + (.07 + .21 * crest + .14 * exp(-t / .08)) * buzz)
        attack = .5 - .5 * cos(pi * min(1, t / .003))
        tail = .5 + .5 * cos(pi * release)
        amp = (.56 + .45 * crest + .30 * exp(-t / .06)) * exp(-.31 * t)
        samples.append(attack * tail * amp * tanh(1.5 * tone))
    gain = .83 * 32767 / max(map(abs, samples))
    save('lucky-special', struct.pack('<%dh' % size, *(round(x * gain) for x in samples)))


if __name__ == '__main__':
    (ROOT / 'play').mkdir(exist_ok=True)
    for key, offset in STARTS.items():
        trim(key, offset)
    synth_wave()
