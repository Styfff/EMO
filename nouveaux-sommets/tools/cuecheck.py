"""Every visual hit must land on the music grid (100 BPM, eighth notes = 0.3 s) and on its cue in the score.
Run: python tools/cuecheck.py  (reads events.json). Exit 1 on any miss over 1 ms."""
import json, os, sys
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ev = json.load(open(os.path.join(D, 'events.json')))['ev']
B = .6; bt = lambda bar, beat=0: bar * 4 * B + beat * B
# visual event → the score's cue (bar, beat) written in music/compose.py
CUES = {'lamp': [bt(0, 1)], 'snap': [bt(19)], 'plant': [bt(25)], 'pin': [bt(29)], 'chord': [bt(31)], 'chime': [bt(32)], 'heave': [bt(18, 3)], 'slip': [bt(17)],
        'exit': [bt(5, k) for k in range(5)], 'arrive': [bt(23, 1) + .3 * k for k in range(5)]}
GRID = {'pull', 'dash', 'wipe', 'rope', 'go', 'glow', 'lamp', 'snap', 'plant', 'pin', 'slip', 'heave', 'exit', 'arrive', 'chord', 'chime'}
bad = 0
for e in ev:
    t, tp = e['t'], e['type']
    if tp in GRID:
        off = (t / .3 - round(t / .3)) * .3
        if abs(off) > .001: print(f'off grid  {tp:8s} {t:7.3f}  {off*1000:+.1f} ms'); bad += 1
for tp, ts in CUES.items():
    got = sorted(e['t'] for e in ev if e['type'] == tp)
    for a, b in zip(got, ts):
        if abs(a - b) > .001: print(f'cue miss  {tp:8s} visual {a:.3f}  score {b:.3f}'); bad += 1
    if len(got) != len(ts): print(f'count     {tp}: {len(got)} visual vs {len(ts)} cues'); bad += 1
print('cuecheck:', 'OK, all hits on the grid (0 ms)' if not bad else f'{bad} problem(s)')
sys.exit(1 if bad else 0)
