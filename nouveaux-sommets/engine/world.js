// world.js · the panorama of "Nouveaux sommets": one mountain range 6400 × 900 u, cut into four 1600 × 900 prints.
// Geometry is built once (deterministic); drawWorld() prints it with any palette and any print state.
import { ink, inkFinish, paperSheet, polyPath, circlePath, ringPath, rectPath, ridgeLine, bandSteps, hash, mulberry, clamp, lerp } from './silk.js';
import { climberPath, ropePath, flagPath, polePath } from './figures.js';

export const PW = 1600, PH = 900, NP = 4, WW = PW * NP;
export const PAPER = '#F3EEE3';

// ---------- palettes: sky1 · sky2 (bands) · far · shade (snow in shadow, the lit-face ink) · mid (rock) · near · acc ----------
export const PAL = {
  night: { sky1: '#2E3F63', sky2: '#1D2745', far: '#41557A', shade: '#8C9DBC', mid: '#55698E', near: '#0E1524', acc: '#F0643C', night: 1 },
  dawn:  { sky1: '#F6CD98', sky2: '#EE9A73', far: '#9A7FA8', shade: '#D9B9C6', mid: '#3E6F8A', near: '#1C3146', acc: '#E8553D' },
  storm: { sky1: '#C9CCD3', sky2: '#8E95A6', far: '#6B7186', shade: '#AEB2BE', mid: '#474E63', near: '#1E2230', acc: '#E8553D', storm: 1 },
  day:   { sky1: '#E6EFF5', sky2: '#7FB3D8', far: '#4F8CC0', shade: '#B4CFE6', mid: '#1F5F99', near: '#0E2A4A', acc: '#E8553D', day: 1 },
};
export const PRINT_PAL = ['night', 'dawn', 'storm', 'day'];

// ---------- skyline (main range) ----------
const CP = [[-300, 560], [180, 420], [560, 245], [760, 300], [980, 400], [1300, 470], [1700, 360], [2150, 235], [2350, 270], [2650, 380], [3000, 470],
  [3400, 420], [3700, 432], [4100, 352], [4400, 338], [4750, 292], [5050, 228], [5300, 170], [5520, 222], [5900, 345], [6300, 420], [6750, 455]];
function buildLine(cps, rough, seed) {
  let pts = [];
  for (let i = 0; i < cps.length - 1; i++) {
    const a = cps[i], b = cps[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const seg = ridgeLine(a, b, len * rough, 4, seed + i * 17);
    if (i) seg.shift();
    pts = pts.concat(seg);
  }
  return pts;
}
export const SKY = buildLine(CP, .085, 11);
// keep the summit exactly at its control point (the flag stands on it)
export function lineY(pts, x) {
  let lo = 0, hi = pts.length - 1;
  if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[hi][0]) return pts[hi][1];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], u = (x - a[0]) / (b[0] - a[0] || 1);
  return lerp(a[1], b[1], u);
}
export const skyY = x => lineY(SKY, x);
const FAR = buildLine([[-300, 430], [300, 360], [700, 410], [1150, 300], [1600, 380], [2000, 330], [2500, 300], [2900, 350], [3300, 300], [3800, 280], [4300, 300], [4800, 260], [5600, 280], [6100, 250], [6750, 330]], .12, 5);

const TOP = -400, BOT = 1100;
function under(pts) { const p = new Path2D(); p.moveTo(pts[0][0], BOT); for (const q of pts) p.lineTo(q[0], q[1]); p.lineTo(pts[pts.length - 1][0], BOT); p.closePath(); return p; }
function above(pts) { const p = new Path2D(); p.moveTo(pts[0][0], TOP); for (const q of pts) p.lineTo(q[0], q[1]); p.lineTo(pts[pts.length - 1][0], TOP); p.closePath(); return p; }
export const TERRAIN = under(SKY), SKYP = above(SKY), FARP = under(FAR);

// ---------- route: camp → glacier → col → the arête (on the skyline) → summit ----------
export const SUMMIT = [5300, 170];
const R0 = [[700, 818], [900, 812], [1150, 806], [1450, 796], [1750, 776], [2050, 742], [2350, 690], [2600, 622], [2820, 548], [2960, 492]];
export const ROUTE = R0.concat((() => { const o = []; for (let x = 3000; x <= 5300; x += 20) o.push([x, skyY(x)]); return o; })());
ROUTE[ROUTE.length - 1] = [SUMMIT[0], skyY(SUMMIT[0])];
export const ROUTE_S = (() => { const s = [0]; for (let i = 1; i < ROUTE.length; i++) s.push(s[i - 1] + Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1])); return s; })();
export const ROUTE_LEN = ROUTE_S[ROUTE_S.length - 1];
export function routeAt(s) {               // → [x, y, slope angle]
  s = clamp(s, 0, ROUTE_LEN);
  let lo = 0, hi = ROUTE_S.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ROUTE_S[m] <= s) lo = m; else hi = m; }
  const a = ROUTE[lo], b = ROUTE[hi], u = (s - ROUTE_S[lo]) / (ROUTE_S[hi] - ROUTE_S[lo] || 1);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[1] - a[1], b[0] - a[0])];
}
export function sAtX(x) { let lo = 0, hi = ROUTE_LEN; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (routeAt(m)[0] < x) lo = m; else hi = m; } return lo; }
// the dashed route: one dash every 40 u of arc length
export const DASH_STEP = 40;
export const DASHES = (() => { const o = []; for (let s = 30; s < ROUTE_LEN - 10; s += DASH_STEP) o.push(s); return o; })();
function dashPath(s0, s1) {
  const p = new Path2D();
  for (const s of DASHES) {
    if (s < s0 || s > s1) continue;
    const a = routeAt(s), b = routeAt(s + 20), nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1, w = 3.4;
    const lift = s > sAtX(2990) ? 6 : 2;   // on the arête the trace sits just under the crest line
    const ox = nx / l * w, oy = ny / l * w, dy = lift;
    p.moveTo(a[0] + ox, a[1] + oy + dy); p.lineTo(b[0] + ox, b[1] + oy + dy); p.lineTo(b[0] - ox, b[1] - oy + dy); p.lineTo(a[0] - ox, a[1] - oy + dy); p.closePath();
  }
  return p;
}

// ---------- terrain features ----------
const rnd = mulberry(77);
// shaded snow facets (shade ink): the right-hand face of each peak, sun from the upper left
function facet(xp, wdt, depth, seed) {
  const pts = [];
  for (let x = xp; x <= xp + wdt; x += 12) pts.push([x, skyY(x) + 1]);
  const r = mulberry(seed), n = 7;
  const e = [xp + wdt, skyY(xp + wdt) + depth * .35];
  pts.push(e);
  for (let i = 1; i < n; i++) { const u = i / n; const x = lerp(xp + wdt, xp + wdt * .08, u), base = lerp(e[1], skyY(xp) + depth, u); pts.push([x + (r() - .5) * 26, base + (r() - .5) * depth * .25]); }
  pts.push([xp + 2, skyY(xp) + 6]);
  return polyPath(pts);
}
// rock bands (mid ink): strata below a stretch of skyline, jagged lower edge, broken into pieces
function band(x0, x1, o0, dmax, seed) {   // rock ribs hanging from the crest, snow couloirs between them
  const r = mulberry(seed), top = [], bot = [];
  for (let x = x0; x <= x1; x += 12) top.push([x, skyY(x) + o0 + (r() - .5) * 3]);
  top.push([x1, skyY(x1) + o0]);
  let x = x1, k = 0;
  while (x > x0) {
    const w = Math.min(x - x0, 26 + r() * 70), xa = x, xb = x - w, xm = lerp(xa, xb, .3 + .4 * r());
    const u = (xm - x0) / (x1 - x0), e = Math.pow(Math.sin(Math.PI * clamp(u, .02, .98)), .6);
    const big = (k++ % 3 === 0) ? 1 : .45 + .4 * r();
    const d = dmax * e * big * (.6 + .4 * r()), sl = (skyY(xm + 20) - skyY(xm - 20)) / 40;
    const base = o0 + Math.max(4, d * (.12 + .3 * r()));
    bot.push([xa, skyY(xa) + base]);
    bot.push([lerp(xa, xm, .55) + sl * d * .15, skyY(xm) + o0 + d * (.45 + .2 * r())]);   // a shoulder on the way down
    bot.push([xm + sl * d * .35 + (r() - .5) * 10, skyY(xm) + o0 + d]);
    x = xb;
  }
  bot.push([x0, skyY(x0) + o0 + 3]);
  return polyPath(top.concat(bot));
}
function crag(x, y, w, h, seed) {          // a low, broken outcrop with a flat-ish base
  const r = mulberry(seed), pts = [[x - w / 2, y]], n = 9;
  for (let i = 1; i < n; i++) { const u = i / n; pts.push([x - w / 2 + w * u + (r() - .5) * w * .06, y - h * Math.pow(Math.sin(Math.PI * u), .7) * (.55 + .6 * r())]); }
  pts.push([x + w / 2, y]); pts.push([x + w * .2, y + h * .1]); pts.push([x - w * .3, y + h * .08]);
  return polyPath(pts);
}
function lens(x, y, w, h, ang) {           // a crevasse
  const p = new Path2D(), c = Math.cos(ang), s = Math.sin(ang);
  const P = (u, v) => [x + u * c - v * s, y + u * s + v * c];
  let q = P(-w / 2, 0); p.moveTo(...q);
  for (let i = 1; i <= 12; i++) { const u = -w / 2 + w * i / 12; q = P(u, -h * Math.sin(Math.PI * i / 12)); p.lineTo(...q); }
  for (let i = 11; i >= 1; i--) { const u = -w / 2 + w * i / 12; q = P(u, h * .35 * Math.sin(Math.PI * i / 12)); p.lineTo(...q); }
  p.closePath(); return p;
}
function union(list) { const p = new Path2D(); for (const q of list) p.addPath(q); return p; }

export const SHADE = union([
  facet(560, 190, 260, 1), facet(2150, 230, 300, 2), facet(4100, 120, 120, 3), facet(4750, 120, 120, 4), facet(5300, 240, 260, 5),
  facet(1700, 150, 160, 6), facet(180, 140, 160, 7), facet(3400, 100, 90, 8),
  // crevasses on the glacier
  lens(1660, 700, 120, 9, -.08), lens(1900, 676, 150, 10, -.12), lens(2140, 640, 110, 8, -.16), lens(2230, 760, 160, 10, -.1), lens(2480, 600, 120, 9, -.25),
  lens(2700, 700, 180, 11, -.2), lens(2560, 790, 140, 9, -.1), lens(1500, 740, 90, 7, -.05),
]);
export const ROCK = union([
  band(230, 545, 6, 120, 21), band(600, 900, 26, 150, 22), band(1500, 1700, 8, 70, 23),
  band(1760, 2130, 8, 150, 24), band(2200, 2560, 26, 170, 25), band(2620, 2900, 12, 90, 33),
  band(3040, 3340, 18, 110, 26), band(3440, 3820, 20, 130, 27), band(3920, 4330, 22, 150, 28), band(4440, 4900, 22, 140, 29),
  band(5000, 5262, 20, 120, 30), band(5360, 5640, 16, 120, 31), band(5760, 6600, 14, 140, 32),
  crag(3300, 800, 220, 60, 48), crag(4950, 800, 280, 70, 49), crag(5800, 830, 260, 60, 50),
]);
// near ink: foreground boulders and dark slabs along the bottom edge
export const NEAR = union([
  crag(60, 930, 260, 130, 61), crag(330, 920, 180, 80, 62), crag(1450, 925, 240, 110, 63), crag(1980, 930, 200, 90, 64), crag(2900, 930, 300, 150, 65),
  crag(3420, 920, 180, 70, 66), crag(4200, 935, 320, 160, 67), crag(4800, 930, 200, 90, 68), crag(5650, 935, 300, 150, 69), crag(6250, 925, 260, 120, 70),
  // two small tents at camp
  polyPath([[470, 822], [500, 786], [536, 776], [566, 800], [580, 824]]), polyPath([[372, 826], [398, 796], [428, 790], [450, 810], [460, 828]]),
]);
// the red tent (accent) and its door (knocked out to paper when the lamp is on)
export const TENT = (() => { const p = new Path2D(); p.moveTo(640, 828); p.bezierCurveTo(642, 760, 700, 728, 742, 728); p.bezierCurveTo(790, 728, 846, 760, 852, 828); p.closePath(); return p; })();
export const TENT_DOOR = (() => { const p = new Path2D(); p.moveTo(722, 828); p.bezierCurveTo(724, 790, 736, 770, 748, 770); p.bezierCurveTo(762, 770, 772, 790, 774, 828); p.closePath(); return p; })();
export const TENT_SEAMS = union([polyPath([[696, 740], [700, 742], [668, 828], [662, 828]]), polyPath([[788, 740], [792, 738], [826, 828], [820, 828]])]);
export const DOOR_X = 748;
// moon and stars (night only), sun (day only)
export const MOON = [1120, 130, 44];
export const STARS = (() => { const p = new Path2D(), r = mulberry(91); for (let i = 0; i < 140; i++) { const x = -200 + r() * 6800, y = -60 + r() * 360, s = r() < .85 ? 1.6 + r() * 1.4 : 3 + r() * 1.5; if (Math.hypot(x - 1120, y - 130) < 60) continue; p.moveTo(x + s, y); p.arc(x, y, s, 0, 7); p.closePath(); } return p; })();
export const SUN = [5600, 118];
// storm clouds: two loose bands drifting with the wind
export function cloudPath(level, drift) {
  const p = new Path2D(), r = mulberry(300 + level), y0 = level ? 250 : 120, th = level ? 90 : 130;
  p.moveTo(-600 + drift, y0 + th);
  for (let x = -600; x <= 7000; x += 60) p.lineTo(x + drift, y0 + th + Math.sin(x * .011 + level) * 18 + (r() - .5) * 8);
  for (let x = 7000; x >= -600; x -= 50) p.lineTo(x + drift, y0 - Math.abs(Math.sin(x * .006 + level * 2)) * th * .8 - (r()) * 10);
  p.closePath();
  return p;
}

// ---------- print a part of the world ----------
const R2 = (seed, amp) => [(hash(seed * 3.1 + 1) - .5) * 2 * amp, (hash(seed * 7.7 + 1.3) - .5) * 2 * amp];
function inverse(p) { const q = new Path2D(); q.rect(-1e5, -1e5, 2e5, 2e5); q.addPath(p); return q; }

// st = { pal, T, prog(layer)→0..1, clip(layer)→Path2D in device space | null, off(layer, depth)→[dx,dy], sep, reg,
//        dash: [s0, s1], climbers: [...], rope, flag, t, view: [x0,y0,x1,y1], stormDrift, snow }
export function drawWorld(ctx, st) {
  const pal = st.pal, v = st.view || [-300, -300, WW + 300, PH + 300];
  const prog = st.prog || (() => 1), reg = st.reg ?? 1, sep = st.sep || 0;
  paperSheet(ctx, st.T, v[0], v[1], v[2] - v[0], v[3] - v[1], .6);
  const M = ctx.getTransform();
  const layer = (name, depth, seed, fn) => {
    const p = prog(name); if (p <= 0) return;
    const c = p < 1 && st.clip ? st.clip(name) : null;
    const off = st.off ? st.off(name, depth) : [0, 0];
    ctx.save();
    if (c) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clip(c); ctx.setTransform(M); }
    ctx.translate(off[0], off[1]);
    fn(R2(seed, 2.2 * reg), depth);
    ctx.restore();
  };
  const loose = (path, depth) => {         // a loose stencil: thickness shadow and a sliver of bare paper along its upper edge
    if (sep <= 0 || depth < .2) return;
    ctx.save(); ctx.translate(0, -8 * sep * depth); ctx.globalAlpha = .24 * Math.min(1, sep * 1.5); ctx.fillStyle = '#140f14'; ctx.fill(path); ctx.restore();
    ctx.save(); ctx.translate(1.5 * sep, -3.2 * sep); ctx.fillStyle = PAPER; ctx.fill(path); ctx.restore();
  };
  // sky: light ink, then the darker stepped bands; moon and stars stay bare paper
  layer('sky', 0, 1, (rg) => {
    const holes = new Path2D();
    if (pal.night) { holes.addPath(STARS); holes.moveTo(MOON[0] + MOON[2], MOON[1]); holes.arc(MOON[0], MOON[1], MOON[2], 0, 7); holes.closePath(); }
    ctx.save(); if (pal.night) ctx.clip(inverse(holes), 'evenodd');
    ink(ctx, { path: SKYP }, { color: pal.sky1, reg: rg, sheen: .6 });
    ctx.save(); ctx.clip(SKYP);
    ink(ctx, { path: bandSteps(-400, WW + 800, -260, 330, 6) }, { color: pal.sky2, reg: [rg[0] * .5, rg[1] + 1], sheen: .8, trap: 1 });
    ctx.restore(); ctx.restore();
  });
  // the sun (day): accent disc and two rings, the sky showing between them
  layer('sun', .05, 3, (rg) => {
    if (!pal.day) return;
    const [x, y] = SUN;
    const p = new Path2D(); p.moveTo(x + 46, y); p.arc(x, y, 46, 0, 7); p.closePath();
    p.addPath(ringPath(x, y, 60, 70)); p.addPath(ringPath(x, y, 84, 90));
    ctx.save(); ctx.clip(SKYP); ink(ctx, { path: p }, { color: pal.acc, reg: rg, sheen: 1, rule: 'nonzero' }); ctx.restore();
  });
  layer('far', .25, 4, (rg, d) => {
    ctx.save(); ctx.clip(SKYP); loose(FARP, d); ink(ctx, { path: FARP }, { color: pal.far, reg: rg, sheen: 1, trap: 1 }); ctx.restore();
  });
  if (pal.storm) layer('cloud', .5, 5, (rg, d) => {
    const dr = st.stormDrift || 0;
    const c0 = cloudPath(0, dr), c1 = cloudPath(1, -dr * .7);
    loose(c0, d); ink(ctx, { path: c0 }, { color: pal.far, reg: rg, sheen: 1, trap: 1 });
    loose(c1, d * 1.2); ink(ctx, { path: c1 }, { color: pal.shade, reg: [-rg[0], rg[1]], sheen: 1, trap: 1 });
  });
  layer('shade', .55, 6, (rg, d) => { ctx.save(); ctx.clip(TERRAIN); loose(SHADE, d); ink(ctx, { path: SHADE }, { color: pal.shade, reg: rg, sheen: .8, trap: 1 }); ctx.restore(); });
  layer('rock', .62, 7, (rg, d) => { ctx.save(); ctx.clip(TERRAIN); loose(ROCK, d); ink(ctx, { path: ROCK }, { color: pal.mid, reg: rg, sheen: 1, trap: 1 }); ctx.restore(); });
  layer('near', .85, 8, (rg, d) => { loose(NEAR, d); ink(ctx, { path: NEAR }, { color: pal.near, reg: rg, sheen: 1, trap: 1 }); });
  // the red tent; its door burns paper-bright once the lamp is lit
  layer('tent', .85, 9, (rg) => {
    const door = st.door ?? 0;
    ink(ctx, { path: TENT, knock: door > 0 ? TENT_DOOR : undefined }, { color: pal.acc, reg: rg, sheen: 1, trap: 1 });
    ink(ctx, { path: TENT_SEAMS }, { color: pal.near, reg: [rg[0] * .6, rg[1] * .6], sheen: 0 });
    if (door > 0 && pal.night) { ctx.save(); ctx.translate(rg[0], rg[1]); ctx.fillStyle = PAPER; ctx.fill(TENT_DOOR); ctx.restore(); }
  });
  // the route, stamped dash by dash
  if (st.dash && st.dash[1] > st.dash[0]) layer('dash', .62, 10, (rg) => ink(ctx, { path: dashPath(st.dash[0], st.dash[1]) }, { color: pal.acc, reg: rg, sheen: .7 }));
  // the rope team
  if (st.climbers && st.climbers.length) layer('team', .9, 12, (rg) => {
    const path = new Path2D();
    for (const c of st.climbers) path.addPath(climberPath(c));
    if (st.rope != null && st.climbers.length > 1) path.addPath(ropePath(st.climbers, st.rope));
    if (st.pole) path.addPath(polePath(st.pole));
    ink(ctx, { path }, { color: pal.near, reg: [rg[0] * .5, rg[1] * .5], sheen: .6 });
  });
  // the flag (accent), printed last
  if (st.flag) layer('flag', .9, 13, (rg) => ink(ctx, { path: flagPath(st.flag) }, { color: pal.acc, reg: rg, sheen: 1, trap: 1 }));
  // blowing snow: bare-paper streaks (storm)
  if (st.snow) { ctx.save(); ctx.fillStyle = PAPER; ctx.globalAlpha = .9; ctx.fill(st.snow); ctx.restore(); }
  if (st.finish !== false) inkFinish(ctx, st.T, v[0], v[1], v[2] - v[0], v[3] - v[1], .6, 1);
}
