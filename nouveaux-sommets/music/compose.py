"""Original score for "Nouveaux sommets": D major, B minor storm, 100 BPM 4/4, 33 bars (79.2 s).
Acoustic and hand-played: steel-string guitar (physical model), jazz double bass, cajón, frame drum, harmonica, hand chimes.
Writes music/score.wav. Run from anywhere: LIB must point to the library (build.sh sets it)."""
import os, sys
LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar')
sys.path.insert(0, LIB)
import numpy as np, soundfile as sf
from core.audio import sampler as S, pluck as P
from core.audio.sfx import SR, add, limit

D = os.path.dirname(os.path.abspath(__file__))
B = .6; BAR = 4 * B; DUR = 79.2; TAIL = 2.0
bt = lambda bar, beat=0: bar * BAR + beat * B
S.seed(5)
N = int((DUR + TAIL) * SR)
gtr = np.zeros((N, 2)); bass = np.zeros((N, 2)); perc = np.zeros((N, 2)); lead = np.zeros((N, 2)); bell = np.zeros((N, 2))
rng = np.random.default_rng(3)

CH = {
    'D': ['D3', 'A3', 'D4', 'F#4'], 'G': ['G2', 'B2', 'D3', 'G3', 'B3', 'G4'], 'A': ['A2', 'E3', 'A3', 'C#4', 'E4'],
    'Bm': ['B2', 'F#3', 'B3', 'D4', 'F#4'], 'A/C#': ['C#3', 'E3', 'A3', 'E4'], 'D/F#': ['F#2', 'A2', 'D3', 'A3', 'D4', 'F#4'],
    'F#': ['F#2', 'C#3', 'F#3', 'A#3', 'C#4', 'F#4'], 'Em': ['E2', 'B2', 'E3', 'G3', 'B3', 'E4'], 'Asus': ['A2', 'E3', 'A3', 'D4', 'E4'],
}
ROOT = {'D': 'D2', 'G': 'G1', 'A': 'A1', 'Bm': 'B1', 'A/C#': 'C#2', 'D/F#': 'F#1', 'F#': 'F#1', 'Em': 'E2', 'Asus': 'A1'}

def strum(t, ch, vel=.6, up=False, dur=1.2, pan=-.18, damp=None):
    kw = {} if damp is None else {'damp': damp}
    x = P.strum('acoustic_guitar', CH[ch] if not up else CH[ch][-4:], dur, vel, spread=.018 if not up else .012, up=up, **kw)
    add(gtr, x, t, 1.0, pan)
def pick(t, note, vel=.5, dur=1.4, pan=-.25, **kw): add(gtr, P.pluck('acoustic_guitar', note, dur, vel, **kw), t, 1.0, pan)
def bnote(t, note, dur=.55, vel=.7): add(bass, S.note('jazz_bass', note, dur, vel=vel), t, 1.0, .05)
def hit(t, inst, var, vel=.7, pan=0., gain=1.): add(perc, S.hit(inst, var, vel), t, gain, pan)
def harm(t, note, dur, vel=.55): add(lead, S.note('harmonica', note, dur, vel=vel, attack=.03), t, 1.0, .22)
def chime(t, note, vel=.5, pan=.3): add(bell, S.note('hand_chimes', note, 3.0, vel=vel), t, 1.0, pan)

def groove(bar, ch, vel=.55, eighths=False):
    """folk strum: D . D U . U D U (accelerates by subdivision when eighths=True)"""
    pat = [(0, 1, 0), (1, .8, 0), (1.5, .55, 1), (2.5, .6, 1), (3, .85, 0), (3.5, .5, 1)] if not eighths else [(i * .5, .9 if i % 2 == 0 else .55, i % 2) for i in range(8)]
    for b, v, u in pat: strum(bt(bar, b), ch, vel * v, up=bool(u), dur=.55 if u else .7)
def arp(bar, ch, vel=.42, pattern=(0, 2, 1, 3, 2, 3, 1, 2)):
    notes = CH[ch]
    for i, k in enumerate(pattern): pick(bt(bar, i * .5), notes[min(k + 1, len(notes) - 1)], vel * (1 if i % 2 == 0 else .8), dur=1.1)
def cajon_bar(bar, vel=.6, half=False):
    hit(bt(bar, 0), 'cajon', 'bass', vel)
    if not half:
        hit(bt(bar, 1), 'cajon', 'slap', vel * .75, .1); hit(bt(bar, 2), 'cajon', 'bass', vel * .7)
        hit(bt(bar, 2.5), 'cajon', 'bass', vel * .45); hit(bt(bar, 3), 'cajon', 'slap', vel * .8, .1)
        for k in range(8): hit(bt(bar, k * .5 + .25), 'shaker', 'down' if k % 2 else 'up', .22 * vel, .45)
    else:
        hit(bt(bar, 2), 'cajon', 'slap', vel * .8, .1)

# ---- 0–2: the lamp, the stencil, the mesh. Guitar harmonics alone ----
pick(bt(0, 1), 'D5', .5, 3.5, harmonic=True)
pick(bt(0, 3), 'A4', .42, 3.0, harmonic=True)
pick(bt(1, 1), 'F#5', .4, 3.0, harmonic=True)
pick(bt(1, 3), 'E5', .38, 3.0, harmonic=True)
strum(bt(2), 'D', .62, dur=2.0)                              # 4.8: the squeegee crosses the mesh
pick(bt(2, 2), 'A4', .35, 2.0, harmonic=True)
# ---- 3–6: camp. One chord per ink pull; bass enters; one bass note per climber ----
for t, ch, v in [(bt(3), 'D', .55), (bt(3, 1), 'A/C#', .45), (bt(3, 2), 'Bm', .5), (bt(4), 'G', .58), (bt(4, .5), 'G', .32)]: strum(t, ch, v, dur=1.6)
bnote(bt(3), 'D2', 1.0); bnote(bt(3, 2), 'B1', 1.0); bnote(bt(4), 'G1', 1.0)
chime(bt(4, 2), 'A5', .35)                                    # the door lights up
arp(4, 'G', .36, (2, 3, 1, 2)); arp(5, 'D', .4); arp(6, 'A', .42)
for k, n in enumerate(['D2', 'E2', 'F#2', 'G2', 'A2']): bnote(bt(5, k), n, .5, .62)
bnote(bt(6, 2), 'A1', .6, .6); bnote(bt(6, 3), 'C#2', .5, .55)
hit(bt(5, 2), 'cajon', 'tone', .3); hit(bt(6), 'cajon', 'bass', .35); hit(bt(6, 2), 'cajon', 'slap', .3)
# ---- 7–12: the glacier at dawn. The groove; harmonica from bar 9 ----
prog = ['D', 'A', 'Bm', 'G', 'D/F#', 'G']
for i, ch in enumerate(prog):
    bar = 7 + i; groove(bar, ch, .5 + .03 * i); cajon_bar(bar, .5 + .03 * i)
    r = ROOT[ch]; bnote(bt(bar), r, .55); bnote(bt(bar, 2), r, .5, .6); bnote(bt(bar, 3.5), r, .2, .45)
mel = [(9, 0, 'F#5', 1.4), (9, 1.5, 'E5', .45), (9, 2, 'D5', .9), (9, 3, 'A4', .9), (10, 0, 'B4', .9), (10, 1, 'D5', .9), (10, 2, 'E5', 1.4), (10, 3.5, 'F#5', .45),
       (11, 0, 'G5', 1.9), (11, 2, 'F#5', .9), (11, 3, 'E5', .9), (12, 0, 'E5', 1.6)]
for bar, b, n, d in mel: harm(bt(bar, b), n, d, .5)
for k, n in enumerate(['A2', 'G2', 'F#2', 'E2']): bnote(bt(12, 2 + k * .5), n, .32, .65)   # 30.0: the clouds come down
# ---- 13–17: the storm. B minor, half-time: frame drum, muted guitar, bass pedal ----
for i, ch in enumerate(['Bm', 'G', 'Bm', 'F#']):
    bar = 13 + i
    hit(bt(bar), 'frame_drum', 'large', .75, -.1); hit(bt(bar, 2), 'frame_drum', 'large_muted', .45, .1)
    for k in range(8): strum(bt(bar, k * .5), ch, .3 if k % 2 else .4, up=bool(k % 2), dur=.12, damp=.85)
    bnote(bt(bar), 'B1' if ch != 'G' else 'G1', 1.1, .7); bnote(bt(bar, 2.5), 'B1' if ch != 'G' else 'G1', .4, .5)
harm(bt(14, 2), 'B4', 1.6, .38); harm(bt(16, 2), 'A#4', 1.6, .4)
hit(bt(17), 'frame_drum', 'large', 1.0); bnote(bt(17), 'B1', 2.0, .8); strum(bt(17), 'Bm', .5, dur=2.2, damp=.6)   # 40.8: the slip
add(perc, S.hit('sus_cymbal', 'bow', .35), bt(17, 1), .7, .2)
# ---- 18: silence (wind only, in the mix) ----
# ---- 19–21: the snap. D major, everyone in; the guitar in eighths ----
strum(bt(19), 'D', .95, dur=2.4); bnote(bt(19), 'D2', 1.2, .9); hit(bt(19), 'cajon', 'bass', 1.0); hit(bt(19), 'frame_drum', 'large', .9)
chime(bt(19), 'D6', .55); chime(bt(19, .5), 'A5', .4, -.3)
pick(bt(19, .25), 'D4', .5, 1.0, bend=[(0, 0), (.3, 7)])      # the diagonal squeegee: a slide up
chime(bt(20), 'F#6', .5)                                     # 48.0: the sun
for i, ch in enumerate(['D', 'A/C#', 'Bm']):
    bar = 19 + i
    if i: groove(bar, ch, .62, eighths=True)
    else:
        for k in range(1, 8): strum(bt(bar, k * .5), ch, .5 if k % 2 else .62, up=bool(k % 2), dur=.5)
    r = ROOT[ch]
    if i: cajon_bar(bar, .7)
    else: bnote(bt(bar, 2), r, .5, .65)
    if i: bnote(bt(bar), r, .55, .75); bnote(bt(bar, 1.5), r, .3, .5); bnote(bt(bar, 2), r, .5, .65); bnote(bt(bar, 3), r, .5, .55)
mel2 = [(20, 0, 'A5', 1.4), (20, 1.5, 'F#5', .45), (20, 2, 'E5', .9), (20, 3, 'D5', .9), (21, 0, 'F#5', 1.9), (21, 2, 'E5', .9), (21, 3, 'D5', .45), (21, 3.5, 'E5', .45)]
for bar, b, n, d in mel2: harm(bt(bar, b), n, d, .52)
# ---- 22–23: the summit. Accents on every arrival ----
for i, ch in enumerate(['G', 'A']):
    bar = 22 + i; groove(bar, ch, .58, eighths=True); cajon_bar(bar, .65)
    r = ROOT[ch]; bnote(bt(bar), r, .55, .75); bnote(bt(bar, 2), r, .5, .65); bnote(bt(bar, 3), r, .5, .55)
harm(bt(22), 'D5', .9, .5); harm(bt(22, 1), 'E5', .9, .5); harm(bt(22, 2), 'F#5', 1.4, .52); harm(bt(22, 3.5), 'G5', .45, .5); harm(bt(23), 'A5', 1.5, .55)
for k in range(5): chime(bt(23, 1) + .3 * k, ['A5', 'B5', 'C#6', 'D6', 'E6'][k], .32 + .04 * k, -.4 + .2 * k)
# ---- 24: silence 2 (wind only) ----
# ---- 25–26: the flag. Tutti, the harmonica theme again ----
strum(bt(25), 'D', 1.0, dur=2.4); bnote(bt(25), 'D2', 1.2, .95); hit(bt(25), 'cajon', 'bass', 1.0); hit(bt(25), 'frame_drum', 'large', .85)
chime(bt(25), 'D6', .6); chime(bt(25), 'A6', .45, -.3); chime(bt(25, 1), 'F#6', .4, .2)
for i, ch in enumerate(['D', 'G']):
    bar = 25 + i
    if i: groove(bar, ch, .6, eighths=True)
    else:
        for k in range(2, 8): strum(bt(bar, k * .5), ch, .5 if k % 2 else .6, up=bool(k % 2), dur=.5)
    if i: cajon_bar(bar, .7)
    else: hit(bt(bar, 2), 'cajon', 'bass', .6); hit(bt(bar, 3), 'cajon', 'slap', .6)
    r = ROOT[ch]; bnote(bt(bar, 2), r, .5, .65); bnote(bt(bar, 3), r, .5, .55)
    if i: bnote(bt(bar), r, .55, .75)
for bar, b, n, d in mel:
    if bar <= 10: harm(bt(bar + 16, b), n, d, .55)
# ---- 27–32: the drying line. Fingerpicking, chimes, the last chord ----
for i, ch in enumerate(['A', 'D', 'G', 'A']):
    bar = 27 + i; arp(bar, ch, .4 - .02 * i)
    bnote(bt(bar), ROOT[ch], 1.6, .6)
hit(bt(27), 'cajon', 'bass', .45)
chime(bt(28), 'A5', .3); chime(bt(29), 'D6', .38)              # 69.6: the pin
strum(bt(31), 'D', .7, dur=4.5); bnote(bt(31), 'D2', 3.0, .7); pick(bt(31, 1), 'A4', .35, 4.0, harmonic=True)
chime(bt(32), 'D6', .8, 0.); chime(bt(32, 1.5), 'A6', .55, .3)
harm(bt(31), 'F#4', 3.4, .32); harm(bt(31), 'D5', 3.4, .3)

# ---- balance and render ----
def norm_rms(x, target):
    r = np.sqrt((x ** 2).mean() + 1e-12); return x * (target / r) if r > 0 else x
mix = gtr * 1.0 + bass * .85 + perc * .7 + lead * .55 + bell * .75
mix = S.room(mix.astype(np.float32), size=.32, mix=.14)
# the two silences: nothing from the band (the mix keeps the wind)
for a, b in [(bt(18) + .03, bt(19) - .01), (bt(24) + .03, bt(25) - .01)]:
    i0, i1 = int(a * SR), int(b * SR); fade = int(.04 * SR)
    mix[i0:i0 + fade] *= np.linspace(1, 0, fade)[:, None]; mix[i0 + fade:i1] = 0
for c in range(2): mix[:, c] = limit(mix[:, c], .9)
sf.write(os.path.join(D, 'score.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
used = ['jazz_bass', 'cajon', 'shaker', 'frame_drum', 'harmonica', 'hand_chimes', 'sus_cymbal']
open(os.path.join(D, 'instruments.txt'), 'w').write('\n'.join(used) + '\n')
print('score.wav', round(len(mix) / SR, 2), 's  peak', round(20 * np.log10(np.abs(mix).max() + 1e-9), 1), 'dBFS')
