"""Rebuild just the alternate in-game calls from the eight saved first takes."""
from pathlib import Path
from math import sin, cos, pi, exp, sqrt, log10
import struct
import wave

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'audio' / 'voices'
RATE = 22050
# Manual edit points in seconds. Keep the quiet consonants and laugh tails.
CUTS = {
    'lucky-attack':   (.035, .990),
    'lucky-special':  (.035, 1.390),
    'uli-attack':     (.467, 1.349),
    'uli-special':    (.030, .852),
    'marco-attack':   (.040, 1.173),
    'marco-special':  (.492, 1.978),
    'bibi-attack':    (.034, .716),
    'bibi-special':   (.034, .975),
}
# Broad cuts to soften boxy and sharp frequencies without pitch shifting.
EQ = {
    'lucky': [(255, .94, -2.1), (2250, .8, 1.4)],
    'uli': [(340, .85, -1.6), (2250, .92, 1.1)],
    'marco': [(220, .84, -2.1), (2800, .8, 1.6)],
    'bibi': [(1780, 1.12, -2.3), (3460, 1.26, -1.2)],
}

def bell(data, hz, q, db):
    a = 10**(db/40)
    w = 2*pi*hz/RATE
    b = sin(w)/(2*q)
    norm = 1 + b/a
    b0, b1, b2 = (1+b*a)/norm, -2*cos(w)/norm, (1-b*a)/norm
    a2 = (1-b/a)/norm
    y1 = y2 = 0
    for i, x in enumerate(data):
        y = x*b0 + y1
        y1, y2 = x*b1 - y*b1 + y2, x*b2 - y*a2
        data[i] = y

def balance(data):
    # Gently catch loud vowels, then match speech levels over active frames.
    avg = 0
    attack, release = exp(-1/(RATE*.009)), exp(-1/(RATE*.105))
    for i,x in enumerate(data):
        k = attack if x*x > avg else release
        avg = k*avg + (1-k)*x*x
        above = max(0, 10*log10(avg+1e-12)+16)
        data[i] = x * 10**(-above*.45/20)
    n = round(RATE*.02)
    active = []
    for j in range(0,len(data),n):
        frame = data[j:j+n]
        if sum(x*x for x in frame) > .00032*len(frame):
            active.extend(frame)
    gain = min(.83/max(map(abs,data)), .149/sqrt(sum(x*x for x in active)/len(active)))
    for i,x in enumerate(data):
        # 8 ms in, 48 ms out. No time stretching or new reverb.
        u = min(1, i/(RATE*.008), (len(data)-1-i)/(RATE*.048))
        data[i] = x*gain*(.5-.5*cos(pi*u))

def render(name, cut_in, cut_out):
    with wave.open(str(ROOT/'original'/(name+'.wav')), 'rb') as src:
        assert src.getparams()[:3] == (1,2,RATE)
        a,b = round(cut_in*RATE),round(cut_out*RATE)
        assert 0 <= a < b <= src.getnframes()
        src.setpos(a)
        samples = [s/32768 for (s,) in struct.iter_unpack('<h',src.readframes(b-a))]
    for band in EQ[name.split('-')[0]]:
        bell(samples,*band)
    balance(samples)
    with wave.open(str(ROOT/'clean'/(name+'.wav')), 'wb') as dst:
        dst.setparams((1,2,RATE,0,'NONE','NONE'))
        dst.writeframes(struct.pack('<%dh'%len(samples),*(round(x*32767) for x in samples)))

if __name__ == '__main__':
    (ROOT/'clean').mkdir(exist_ok=True)
    for key, cut in CUTS.items():
        render(key,*cut)
