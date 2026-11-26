"""Foley, ambience and the score → out/mix.wav. Every sound is placed from events.json (exported by the page).
Foley by material: squeegee on mesh, wet ink, snow underfoot, rope, ice axes, wood-and-metal clamp, paper, a wooden clothespin."""
import os, sys, json
LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar')
sys.path.insert(0, LIB)
import numpy as np, soundfile as sf
from core.audio.sfx import SR, add, limit, noise, brown, bp, lp, hp, t_, env_exp, norm, clack, creak, thump, whoosh

D = os.path.dirname(os.path.abspath(__file__))
EVJ = json.load(open(os.path.join(D, 'events.json')))
EV, DUR = EVJ['ev'], EVJ['dur']
N = int(DUR * SR)
rng = np.random.default_rng(11)
amb = np.zeros((N, 2)); fol = np.zeros((N, 2))
tt = np.arange(N) / SR
def evs(tp, **kw): return [e for e in EV if e['type'] == tp and all(e.get(k) == v for k, v in kw.items())]
def ev1(tp): return evs(tp)[0]['t']

# ---------------- building blocks ----------------
def scrape(d, bright=1.0, heavy=0.0):                      # rubber blade over nylon mesh, ~250 Hz mesh grain
    x_t = t_(d); n = noise(d)
    grain = .65 + .35 * np.abs(np.sin(2 * np.pi * (230 + 50 * bright) * x_t + rng.random() * 6)) ** 2
    x = bp(n, 700 * bright, min(9000, 5200 * bright), 2) * grain + lp(noise(d), 380) * (.5 + heavy) * .6
    e = np.minimum(1, x_t / .02) * np.minimum(1, (d - x_t) / .06) * (1 - .25 * x_t / d)
    return norm(x * e)
def squelch(f=140):
    d = .16; x_t = t_(d)
    return norm(np.sin(2 * np.pi * f * x_t * (1 - .9 * x_t)) * env_exp(d, .05) + lp(noise(d), 900) * env_exp(d, .03) * .5)
def crunch(v=1.0, dark=0.):                                 # boot in snow: granular, compressed
    d = .16; x_t = t_(d); n = noise(d) * (rng.random(len(x_t)) > .35)
    x = bp(n, 900 - 400 * dark, 5200 - 2000 * dark) * env_exp(d, .045) + lp(noise(d), 260) * env_exp(d, .02) * .6
    return norm(x) * v
def stamp():
    d = .12; x_t = t_(d)
    return norm(lp(noise(d), 1400) * env_exp(d, .01) + np.sin(2 * np.pi * 170 * x_t) * env_exp(d, .025) * .6 + bp(noise(d), 2500, 6000) * env_exp(d, .005) * .4)
def chink(f=3100):                                          # steel on steel / ice
    d = .5; x_t = t_(d)
    return norm(sum(a * np.sin(2 * np.pi * f * k * x_t) * env_exp(d, tau) for k, a, tau in [(1, 1, .09), (2.71, .5, .05), (4.13, .3, .03)]) + hp(noise(d), 4000) * env_exp(d, .004))
def zip_(d=.55):
    x_t = t_(d); rate = 60 + 40 * np.sin(np.pi * x_t / d)
    teeth = (np.sin(2 * np.pi * np.cumsum(rate) / SR) > .7).astype(float)
    return norm(bp(noise(d), 1500, 7000) * teeth * np.sin(np.pi * x_t / d) ** .5)
def rustle(d=.4):
    x_t = t_(d); return norm(bp(noise(d), 1200, 6000) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 13 * x_t))) * np.sin(np.pi * x_t / d) ** 1.5)
def breath(d=.9):                                           # five people heaving together
    x_t = t_(d); x = sum(bp(noise(d), 500 + 150 * k, 2600 + 200 * k) * np.roll(np.sin(np.pi * np.clip(x_t / d, 0, 1)) ** 2, int(.02 * k * SR)) for k in range(5))
    return norm(x)
def flutter(d, v=1.0):
    x_t = t_(d); am = .5 + .5 * np.sign(np.sin(2 * np.pi * (7 + .8 * np.sin(2 * np.pi * .3 * x_t)) * x_t)) * .6
    return norm(bp(noise(d), 300, 3200) * am) * v
def lamp_hum(d):
    x_t = t_(d); return (np.sin(2 * np.pi * 100 * x_t) * .6 + np.sin(2 * np.pi * 200 * x_t) * .25 + bp(noise(d), 2000, 6000) * .05)
def clamp_snap():                                            # the wood-and-metal clamp: every layer in register
    L = int(.5 * SR); out = np.zeros(L)
    for x, g in [(thump(1.0, 62), .9), (clack(.7, 1.0), .8), (chink(1800), .35)]: out[:min(L, len(x))] += x[:L] * g
    return norm(out)
def peg(v=1.0):                                              # wooden clothespin closing
    d = .12; x_t = t_(d)
    return norm(hp(noise(d), 1500) * env_exp(d, .004) + sum(a * np.sin(2 * np.pi * f * x_t) * env_exp(d, tau) for f, a, tau in [(1150, .7, .02), (2100, .5, .012), (520, .4, .03)])) * v

# ---------------- ambience ----------------
def seg_env(a, b, fi, fo): return np.clip(np.minimum((tt - a) / max(fi, 1e-3), (b - tt) / max(fo, 1e-3)), 0, 1)
def bed(x, env, g, roll=700): amb[:, 0] += x * env * g; amb[:, 1] += np.roll(x, roll) * env * g
room = lp(brown(DUR), 240) * .5 + bp(noise(DUR), 150, 900) * .07
lamp_t = ev1('lamp'); WALL = ev1('slide') - 2.2
bed(room, seg_env(0, 6.2, .01, 1.0) + seg_env(WALL + .8, DUR + 5, 2.5, .1), .05)
bed(lamp_hum(DUR) * .2, seg_env(lamp_t, 6.0, .05, 1.0), .03, 0)
gust = lambda f, ph: .55 + .45 * np.sin(2 * np.pi * f * tt + ph) ** 2
wind_soft = lp(noise(DUR), 700) * .7 + bp(noise(DUR), 1200, 3500) * .08
wind_hard = lp(noise(DUR), 1100) * .8 + bp(noise(DUR), 400, 2400) * .35 + bp(noise(DUR), 2500, 6000) * .06
DAWN = 16.8; STORM = evs('wipe', kind='cloud')[0]['t']; SNAP = ev1('snap'); SIL1 = SNAP - 2.4; SIL2 = ev1('plant') - 2.4; PLANT = ev1('plant')
bed(wind_soft * gust(.11, .3), seg_env(4.0, DAWN + .6, 1.6, .8), .05)                       # night wind, J-cut under the workshop
bed(wind_soft * gust(.17, 1.1), seg_env(DAWN, STORM + .3, .8, .6), .045)                     # dawn breeze on the glacier
storm_env = seg_env(STORM - .4, SNAP, .5, .005) * (1 - .75 * np.clip((tt - SIL1 - .3) / 1.4, 0, 1))
bed(wind_hard * gust(.23, .4) * (.8 + .4 * np.sin(2 * np.pi * .07 * tt) ** 2), storm_env, .11)
bed(wind_soft * gust(.09, 2.0), seg_env(SNAP + .5, WALL + 3.2, 1.5, 2.2), .04)               # summit air; L-cut over the pull-back
sil2_env = seg_env(SIL2 - .2, PLANT + .2, .4, .3)
bed(wind_soft * gust(.3, .5), sil2_env, .035)

# ---------------- foley from the events ----------------
for e in EV:
    t, tp = e['t'], e['type']
    if tp == 'lamp':
        add(fol, clack(.55, 1.0), t - .02, .5, -.1); add(fol, thump(.3, 90), t, .2)
    elif tp == 'pull':
        d, size = e.get('dur', .5), e.get('size', 1.)
        add(fol, scrape(d + .08, bright=1.2 if e.get('ink') in ('day', 'sun') else 1.0, heavy=.3 * size), t, .30 * size, -.25 + .5 * rng.random())
        add(fol, squelch(150 - 30 * size), t, .12 * size, 0)
    elif tp == 'glow':
        add(fol, peg(.4), t, .12, .2)
    elif tp == 'exit':
        if e['k'] == 0: add(fol, zip_(.5), t - .45, .18, -.2)
        add(fol, rustle(.3), t + .05, .08, -.1); add(fol, crunch(.8), t + .3, .14, -.1)
    elif tp == 'rope':
        add(fol, creak(.8), t - .1, .14, .1)
    elif tp == 'go':
        add(fol, chink(3400), t, .05, .3)
    elif tp == 'step':
        add(fol, crunch(.8, dark=.4 if e.get('storm') else 0), t, .08 if e.get('storm') else .1, -.15 + .3 * rng.random())
    elif tp == 'dash':
        add(fol, stamp(), t, .14, .15)
    elif tp == 'wipe':
        if e['kind'] == 'rock': add(fol, whoosh(.6, 1.0), t - .32, .22, .3)
        else: add(fol, lp(whoosh(.9, 1.0), 2500), t - .5, .4, -.3); add(fol, scrape(.7, .7, .5), t - .35, .15, 0)
    elif tp == 'slip':
        add(fol, crunch(1.0, .2), t, .35, -.1); add(fol, lp(scrape(.4, .6, .8), 3000), t + .03, .25, -.1)
    elif tp == 'rope_tight':
        add(fol, creak(1.0), t, .3, 0); add(fol, thump(.6, 110), t, .15)
    elif tp == 'axes':
        for k in range(4): add(fol, chink(2900 + 300 * k), t + .06 * k, .09, -.4 + .25 * k)
    elif tp == 'turn':
        add(fol, rustle(.35), t, .12, .3)
    elif tp == 'heave':
        add(fol, breath(.7), t - .05, .2, 0); add(fol, creak(1.0), t + .25, .25, 0)
    elif tp == 'snap':
        add(fol, clamp_snap(), t, .9, 0)
    elif tp == 'arrive':
        add(fol, crunch(.9), t, .12, -.3 + .15 * e['k'])
    elif tp == 'lift':
        add(fol, rustle(.6), t, .14, .2); add(fol, whoosh(.8, .5), t + .6, .08, .2)
    elif tp == 'plant':
        add(fol, thump(1.0, 75), t, .45); add(fol, crunch(1.0, .3), t, .3)
    elif tp == 'flag':
        add(fol, flutter(.5, 1.0), t + .02, .2, .3)
        loop = flutter(5.0, 1.0) * np.minimum(1, np.minimum(t_(5.0) / .3, (5.0 - t_(5.0)) / 1.5)); add(fol, loop, t + .45, .07, .35)
    elif tp == 'slide':
        d = e['dur']; x = bp(noise(d), 1800, 5000) * (.6 + .4 * np.sin(2 * np.pi * 9 * t_(d)) ** 2) * np.sin(np.pi * t_(d) / d) ** .7
        add(fol, norm(x), t, .05, .4)
    elif tp == 'pin':
        add(fol, peg(1.0), t, .4, .3)

# ---------------- music ----------------
mus, sr = sf.read(os.path.join(D, 'music/score.wav'), always_2d=True)
m = np.zeros((N, 2)); L = min(N, len(mus)); m[:L] = mus[:L]
mix = m * 1.0 + fol * .9 + amb
fo = int(.6 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
for c in range(2): mix[:, c] = limit(mix[:, c], .92)
assert np.isfinite(mix).all()
os.makedirs(os.path.join(D, 'out'), exist_ok=True)
sf.write(os.path.join(D, 'out/mix.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
print(f'mix.wav {DUR}s  music {rms(m):.1f} dB  foley {rms(fol * .9):.1f} dB  ambience {rms(amb):.1f} dB  peak {20*np.log10(np.abs(mix).max()):.1f} dBFS')
