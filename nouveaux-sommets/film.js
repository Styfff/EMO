// film.js · "Nouveaux sommets" — opening film, silkscreen travel poster. One timeline for the whole film.
// 100 BPM, 4/4: beat 0.6 s, bar 2.4 s, 33 bars = 79.2 s. No text, no voice.
import { makeTextures, squeegee, wipeRegion, wipeFront, ink, inkFinish, paperSheet, rectPath, polyPath, clamp, lerp, hash, vnoise, mix } from './engine/silk.js';
import { drawWorld, PAL, PRINT_PAL, PAPER, PW, PH, NP, routeAt, sAtX, skyY, DASHES, ROUTE_LEN, SUMMIT, DOOR_X, TERRAIN, SUN, ROCK, SHADE } from './engine/world.js';
import { handPos } from './engine/figures.js';

export const BPM = 100, B = 60 / BPM, BAR = 4 * B, DUR = 79.2;
const W = 1920, H = 1080, S0 = H / PH;
const bt = (bar, beat = 0) => +(bar * BAR + beat * B).toFixed(4);
const ss = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const seg = (t, a, b) => clamp((t - a) / (b - a));
const twos = t => Math.floor(t * 12) / 12;

// ---------------- timeline ----------------
export const T = {
  lamp: bt(0, 1),                                   // 0.6
  skyPull: [bt(2), 1.2],                            // 4.8: the squeegee crosses the mesh and prints the night
  far: [bt(3), .5], shade: [bt(3, 1), .45], rock: [bt(3, 2), .5], near: [bt(4), .5], tent: [bt(4, .5), .35], door: bt(4, 2),
  exit: [0, 1, 2, 3, 4].map(k => bt(5, k)),         // 12.0 … 14.4
  rope: bt(6, 2), go: bt(6, 3),                     // 15.6, 16.2
  dawn: [bt(7), .8],                                // 16.8
  wipe1: bt(8, 1),                                  // 19.8: a boulder crosses the frame → the glacier
  wipe2: bt(12, 2),                                 // 30.0: a cloud bank crosses → the arête in the storm
  slip: bt(17), sil1: [bt(18), bt(19)], pullTogether: bt(18, 3), snap: bt(19), day: [bt(19), .45],
  sun: [bt(20), .4], arriveL: bt(23, 1), sil2: [bt(24), bt(25)], plant: bt(25),
  wall: [bt(27), bt(29, 2)], pin: bt(29), chord: bt(31), chime: bt(32), end: DUR,
};
const GAPX = 96;                                    // distance between two prints on the drying line (wall units)

// ---------------- the rope team ----------------
const sx = x => sAtX(x);
const SP = 46;                                      // spacing along the route while walking
const S_DOOR = sx(DOOR_X), CAMP_SPOT = sx(1000);
const SEGS = [                                      // leader arc length: [t0, s0, t1, s1]
  [T.go, CAMP_SPOT, T.wipe1, sx(1200)],
  [T.wipe1, sx(1950), T.wipe2, sx(2620)],
  [T.wipe2, sx(3440), T.slip, sx(3700)],
];
const S_SUM = sx(SUMMIT[0]), SUM0 = sx(4860), SUM_SPEED = (S_SUM - SUM0) / (T.arriveL - bt(21));
const facingSlope = (s) => { const a = routeAt(s - 6), b = routeAt(s + 6); return Math.atan2(b[1] - a[1], b[0] - a[0]); };

function climberAt(k, s, o = {}) {
  const [x, y] = routeAt(s), sl = facingSlope(s);
  return { x: x + (o.dx || 0), y: y + (o.dy || 0), dir: o.dir ?? 1, phase: s / 34 + k * .21, walk: o.walk ?? 1, slope: sl, lean: o.lean ?? (.1 + Math.max(0, -sl) * .5), crouch: o.crouch || 0, arm: o.arm || 'axe', raise: o.raise, handW: o.handW, k };
}
export function team(t) {
  if (t < T.exit[0]) return null;
  const cs = []; let rope = 0;
  if (t < T.go) {                                  // camp: out of the tent one per beat, walk to a spot, rope up
    for (let k = 0; k < 5; k++) {
      const te = T.exit[k]; if (t < te) continue;
      const spot = CAMP_SPOT - SP * k, dur = Math.max(.4, (spot - S_DOOR) / 105);
      const u = seg(t, te + .25, te + .25 + dur), s = lerp(S_DOOR, spot, u);
      const moving = u > 0 && u < 1 ? 1 : 0;
      const c = climberAt(k, s, { walk: moving, crouch: 1 - ss(seg(t, te, te + .35)) });
      c.phase = s / 34; cs.push(c);
    }
    rope = ss(seg(t, T.rope - .2, T.rope + .3));
    return { cs, rope, ropeOn: t > T.exit[4] + .2 };
  }
  let L = null, mode = 'walk';
  for (const [t0, s0, t1, s1] of SEGS) if (t >= t0 && t < t1) L = lerp(s0, s1, (t - t0) / (t1 - t0));
  if (t >= T.slip && t < bt(19, 2)) { L = SEGS[2][3]; mode = 'struggle'; }
  if (t >= bt(19, 2) && t < bt(21)) { L = SEGS[2][3] + (t - bt(19, 2)) * 25; mode = 'walk'; }
  if (t >= bt(21)) { L = SUM0 + (t - bt(21)) * SUM_SPEED; mode = 'summit'; }
  if (L == null) return null;
  const storm = t >= T.wipe2 && t < T.snap;
  for (let k = 0; k < 5; k++) {
    let s = L - SP * k, o = {};
    if (storm) o.lean = .32;
    if (mode === 'summit') {
      const spot = S_SUM - 30 * k, Lu = SUM0 + (t - bt(21)) * SUM_SPEED;
      s = Math.min(Lu - 55 * k, spot);
      const arrive = bt(21) + (spot + 55 * k - SUM0) / SUM_SPEED;
      o.walk = 1 - ss(seg(t, arrive - .15, arrive + .1));
      if (t > arrive) o.lean = .02;
    }
    if (mode === 'struggle') {
      const slipU = eo(seg(t, T.slip, T.slip + .35)), back = ss(seg(t, T.pullTogether, T.snap));
      o.walk = 0; o.arm = 'brace'; o.crouch = .45 * (1 - back) ; o.lean = .2;
      if (t >= T.pullTogether) { o.arm = 'pull'; o.crouch = .15; }
      if (k === 3) { const f = slipU * (1 - back); o.dx = -14 * f; o.dy = 30 * f; o.crouch = .9 * f; o.lean = -.4 * f + .2 * (1 - f); }
      if (k === 0) { const turn = ss(seg(t, bt(18, 1), bt(18, 1.4))) * (1 - ss(seg(t, T.snap + .2, T.snap + .6))); o.dir = 1 - 2 * turn; }
    }
    const c = climberAt(k, s, o);
    if (mode === 'struggle' && k === 3) c.slope = 0;
    cs.push(c);
  }
  rope = mode === 'struggle' ? 1 : .55;
  // the flag pole (leader): lifted overhead in the second silence, planted on the downbeat
  let pole = null, flag = null;
  if (t >= T.sil2[0]) {
    const c = cs[0], lift = ss(seg(t, T.sil2[0] + .3, T.sil2[1] - .4)), thrust = eo(seg(t, T.plant - .12, T.plant));
    const g = [c.x, c.y], LEN = 82;
    if (t < T.plant - .12) {
      c.arm = 'raise'; c.raise = lift;
      const h = handPos(c); pole = { bot: [h[0] + 1, h[1] + LEN * .3 - 4 * lift], top: [h[0] + 1 + 3 * lift, h[1] - LEN * .7 - 4 * lift] };
    } else {
      const bx = c.x + 13, top = [bx + 1.5, g[1] - LEN + 4], bot = [bx, g[1] + 5];
      const lifted = 1 - thrust; pole = { bot: [bot[0], bot[1] - 40 * lifted], top: [top[0], top[1] - 40 * lifted] };
      c.arm = 'raise'; c.raise = .25 + .6 * lifted; c.handW = [bx, pole.top[1] + 26];
    }
    if (t >= T.plant) flag = { x: pole.top[0] + 1, y: pole.top[1] + 2, w: 56, h: 34, t: twos(t), p: eo(seg(t, T.plant, T.plant + .5)) };
  }
  return { cs, rope, ropeOn: true, pole, flag };
}

// ---------------- the stamped route ----------------
function dashFront(t) {
  if (t < T.go + .6) return 0;
  const tq = Math.floor((t - T.go) / B) * B + T.go;          // one dash per beat while walking
  const tm = team(tq); if (!tm) return 0;
  let front = sAtX(tm.cs[0].x) + 70;
  if (t >= T.wipe1 && t < T.wipe1 + .4) front = Math.max(front, sx(1200) + 70);
  if (t >= bt(19, 2)) {                                   // during the crane the route runs ahead to the summit, on eighth notes
    const u = clamp((Math.floor((t - bt(19, 2)) / (B / 2)) * (B / 2)) / (bt(21) - bt(19, 2)));
    front = Math.max(front, lerp(SEGS[2][3] + 70, S_SUM, u));
  }
  return front;
}

// ---------------- palettes over time ----------------
function palAt(t) { return t < T.dawn[0] ? 'night' : t < T.wipe2 ? 'dawn' : t < T.snap ? 'storm' : 'day'; }

// ---------------- cameras (world) ----------------
const KEYS = [   // t, cx, cy, z  (eased between keys, z in log space)
  [bt(2, 2), 880, 240, 2.3], [T.far[0], 880, 240, 2.3], [T.far[0] + .5, 860, 300, 1.75], [T.shade[0], 860, 300, 1.75], [T.shade[0] + .5, 840, 360, 1.4],
  [T.rock[0], 840, 360, 1.4], [T.rock[0] + .5, 820, 410, 1.15], [T.near[0], 820, 410, 1.15], [T.near[0] + .5, 800, 450, 1.0], [T.door, 800, 450, 1.0],
  [T.go, 870, 600, 1.6],
];
function keyCam(t) {
  if (t <= KEYS[0][0]) return KEYS[0].slice(1);
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i], b = KEYS[i + 1];
    if (t <= b[0]) { const u = eio((t - a[0]) / (b[0] - a[0] || 1)); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), u))]; }
  }
  return KEYS[KEYS.length - 1].slice(1);
}
const clampCy = (cy, z) => Math.min(cy, PH - PH / 2 / z + 2);
function leaderXY(t) { const tm = team(t); return tm ? [tm.cs[0].x, tm.cs[0].y] : [1000, 812]; }
function groupXY(t) { const tm = team(t); let x = 0, y = 0; for (const c of tm.cs) { x += c.x; y += c.y; } return [x / 5, y / 5]; }
export function cam(t) {
  if (t < T.go) return keyCam(t);
  if (t < T.wipe1) { const [lx] = leaderXY(t), u = ss(seg(t, T.go, T.go + 1.5)); return [lerp(870, lx - 110, u), 600, 1.6]; }
  if (t < T.wipe2) {
    const [lx, ly] = leaderXY(t), pin = eio(seg(t, bt(9), bt(9) + 1.4)), u = eio(seg(t, bt(11), T.wipe2 - .1));
    const zIn = Math.exp(lerp(Math.log(1.6), Math.log(2.5), pin));
    const z = Math.exp(lerp(Math.log(zIn), Math.log(1.25), u));
    const cx0 = lx - lerp(60, 15, pin), cy0 = ly - lerp(130, 55, pin);
    return [cx0 + (lx + 150 - cx0) * u, clampCy(lerp(cy0, 470, u), z), z];
  }
  if (t < T.slip) {
    const [lx] = leaderXY(t), u = seg(t, T.wipe2, T.slip);
    const z = Math.exp(lerp(Math.log(1.4), Math.log(2.35), eio(u)));
    return [lx - 40 + 40 * u, skyY(lx) - lerp(130, 95, u), z];
  }
  const sum0 = [5300, 255, 1.9], sum1 = [5390, 196, 2.6];
  if (t < bt(19, 2)) {
    const a = cam(T.slip - 1e-3), [gx, gy] = groupXY(T.slip + .4), u = eio(seg(t, T.slip, T.slip + .6));
    const zz = Math.exp(lerp(Math.log(a[2]), Math.log(4.6), u));
    return [lerp(a[0], gx - 4, u), lerp(a[1], gy - 34, u), zz];
  }
  if (t < bt(21)) {
    const [gx, gy] = groupXY(T.slip + .4), a = [gx - 4, gy - 34, 4.6], u = eio(seg(t, bt(19, 2), bt(21)));
    const lz = lerp(Math.log(a[2]), Math.log(sum0[2]), u), w = (Math.log(a[2]) - lz) / (Math.log(a[2]) - Math.log(sum0[2]));
    return [lerp(a[0], sum0[0], w), lerp(a[1], sum0[1], w), Math.exp(lz)];
  }
  const u = eio(seg(t, T.sil2[0] - .6, T.plant + .2)), dr = seg(t, T.plant, T.wall[0]);
  return [lerp(sum0[0], sum1[0], u) + 12 * dr, lerp(sum0[1], sum1[1], u), Math.exp(lerp(Math.log(sum0[2]), Math.log(sum1[2]), u)) * (1 + .03 * dr)];
}
function shake(t) {
  let x = 0, y = 0;
  if (t > T.wipe2 && t < T.snap) { const a = 3.2 * ss(seg(t, T.wipe2, T.wipe2 + 1.5)) * (1 - .7 * seg(t, T.sil1[0], T.sil1[1])); x += (vnoise(t * 5.1) - .5) * 2 * a; y += (vnoise(t * 4.3 + 9) - .5) * 2 * a; }
  if (t >= T.snap) { const k = t - T.snap; y += 14 * Math.exp(-k * 11) * Math.cos(k * 40); }
  if (t >= T.pin && t < T.pin + .5) { const k = t - T.pin; y += 4 * Math.exp(-k * 14) * Math.cos(k * 50); }
  return [x, y];
}

// ---------------- canvas helpers ----------------
let ctx, TX;
export function setup(canvas) { ctx = canvas.getContext('2d'); TX = makeTextures(PAPER, 7); return { dur: DUR, ev: events() }; }
function setCam(cx, cy, z, sh = [0, 0]) { const k = S0 * z; ctx.setTransform(k, 0, 0, k, W / 2 - cx * k + sh[0], H / 2 - cy * k + sh[1]); }
function viewRect(cx, cy, z, pad = 30) { const hw = W / 2 / (S0 * z), hh = H / 2 / (S0 * z); return [cx - hw - pad, cy - hh - pad, cx + hw + pad, cy + hh + pad]; }
const BOX = [-400, -400, W + 800, H + 800];
function rotM(a) { return new DOMMatrix().translate(W / 2, H / 2).rotate(a * 180 / Math.PI).translate(-W / 2, -H / 2); }
function pullRegion(p, ang, dir, seed) { if (p >= 1) return null; const o = new Path2D(); o.addPath(wipeRegion(BOX, dir, p, seed, 44, 7), rotM(ang)); return o; }
function pullFront(p, ang, dir) {
  const f = wipeFront(BOX, dir, p, 44), m = rotM(ang), P = (x, y) => { const q = m.transformPoint(new DOMPoint(x, y)); return [q.x, q.y]; };
  if (dir === 'down') { const a = P(-400, f), b = P(W + 400, f), o = P(0, 0), d = P(0, 1); return { a, b, lead: [d[0] - o[0], d[1] - o[1]] }; }
  const a = P(f, -400), b = P(f, H + 400), o = P(0, 0), d = P(1, 0); return { a, b, lead: [d[0] - o[0], d[1] - o[1]] };
}
function blade(p, ang, dir, beads, seed, handle = .3, scale = 1.5) {
  if (p <= 0 || p >= 1) return;
  const f = pullFront(p, ang, dir), o = 22 * scale;
  const bd = beads.length === 1 ? [{ t0: 0, t1: 1, color: beads[0] }] : beads.map((c, i) => ({ t0: i / beads.length + .004, t1: (i + 1) / beads.length, color: c }));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  squeegee(ctx, [f.a[0] + f.lead[0] * o, f.a[1] + f.lead[1] * o], [f.b[0] + f.lead[0] * o, f.b[1] + f.lead[1] * o], f.lead, { beads: bd, seed, roll: p * 40, scale, handle, shadow: .16 });
  ctx.restore();
}

// ---------------- the print state at time t ----------------
const PULLS = { far: T.far, shade: T.shade, rock: T.rock, near: T.near, tent: T.tent };
const PULL_ANG = { far: -.06, shade: .05, rock: -.04, near: .07, tent: -.05 };
const pp = (t, [t0, d]) => clamp((t - t0) / d);
function snowPath(t, v) {
  const p = new Path2D(), tq = twos(t), N = 170, span = [v[2] - v[0] + 400, v[3] - v[1] + 300];
  for (let i = 0; i < N; i++) {
    const x0 = hash(i * 3.3) * span[0], y0 = hash(i * 7.1 + 2) * span[1], sp = 520 + hash(i * 1.7) * 380;
    const x = v[0] - 200 + ((x0 + tq * sp) % span[0]), y = v[1] - 150 + ((y0 + tq * sp * .38) % span[1]), l = 12 + hash(i * 5.9) * 26, w = .8 + hash(i * 2.2) * .9;
    const dx = l, dy = l * .38, n = Math.hypot(dx, dy), nx = -dy / n * w, ny = dx / n * w;
    p.moveTo(x + nx, y + ny); p.lineTo(x + dx + nx * .3, y + dy + ny * .3); p.lineTo(x + dx - nx * .3, y + dy - ny * .3); p.lineTo(x - nx, y - ny); p.closePath();
  }
  return p;
}
function worldState(t, palName, view, o = {}) {
  const pal = PAL[palName], tm = team(t);
  const sepRaw = palName === 'storm' ? ss(seg(t, T.wipe2, T.wipe2 + 1.8)) * (1 + .3 * Math.sin(t * 1.3)) * (t >= T.sil1[0] ? 1 + .5 * seg(t, T.slip, T.snap) : 1) : 0;
  const sep = t >= T.snap ? 0 : sepRaw;
  const st = {
    pal, T: TX, view, sep, reg: 1,
    prog: (name) => {
      if (name === 'sky') return 1;
      if (PULLS[name]) return pp(t, PULLS[name]);
      if (name === 'sun') return pp(t, T.sun);
      if (name === 'cloud') return 1;
      return 1;
    },
    clip: (name) => PULLS[name] ? pullRegion(pp(t, PULLS[name]), PULL_ANG[name], 'down', 11 + name.length) : name === 'sun' ? pullRegion(pp(t, T.sun), .3, 'down', 5) : null,
    off: (name, depth) => {
      if (sep <= 0) return [0, 0];
      const d = name === 'team' || name === 'dash' || name === 'flag' ? .06 : depth;
      return [(vnoise(t * .8 + d * 13) - .5) * 2 * 30 * d * sep, ((vnoise(t * .6 + d * 7 + 5) - .5) * 2 * 14 - 6) * d * sep];
    },
    door: t >= T.door ? 1 : 0,
    dash: [0, dashFront(t)],
    stormDrift: twos(t) * 22,
  };
  if (tm) {
    const vis = tm.cs.filter((c, k) => t >= T.exit[k] || t >= T.go);
    st.climbers = vis.map(c => { if (c.handW) { /* arm reaches the pole */ } return c; });
    st.rope = tm.ropeOn ? tm.rope : 0;
    if (!tm.ropeOn) st.rope = null;
    if (tm.pole) st.pole = tm.pole;
    if (tm.flag) st.flag = tm.flag;
  }
  if (palName === 'storm' && t < T.snap) st.snow = snowPath(t, view);
  return Object.assign(st, o);
}

// ---------------- the opening: a screen lit from below, the summit as a stencil ----------------
const STEN = { s: .9, x: W / 2 - 720, y: H / 2 - 405 };                // stencil (P4) → screen
const FOCUS = [STEN.x + (SUMMIT[0] - 3 * PW) * STEN.s, STEN.y + SUMMIT[1] * STEN.s];
function openingZoom(t) { const u = eio(seg(t, T.lamp, T.skyPull[0] + T.skyPull[1])); return { oz: Math.exp(lerp(Math.log(1.25), Math.log(9), u)), u }; }
function drawOpening(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0B0A09'; ctx.fillRect(0, 0, W, H);
  const on = t >= T.lamp ? (t < T.lamp + .12 ? (Math.floor((t - T.lamp) * 48) % 2 ? .35 : .85) : 1) : 0;
  const { oz, u } = openingZoom(t);
  const c = [lerp(FOCUS[0], W / 2, ss(u * 1.4)), lerp(FOCUS[1], H / 2, ss(u * 1.4))];
  ctx.setTransform(oz, 0, 0, oz, c[0] - FOCUS[0] * oz, c[1] - FOCUS[1] * oz);
  // the workbench (dark planks; only the lamp's spill reaches them)
  for (let i = -6; i < 14; i++) { ctx.fillStyle = i % 2 ? '#1A1612' : '#1E1914'; ctx.fillRect(i * 160 - 200, -300, 160, H + 600); }
  if (on > 0) {
    ctx.save(); ctx.globalAlpha = .55 * on; ctx.fillStyle = '#3A2E22'; ctx.fillRect(STEN.x - 140, STEN.y - 120, 1440 + 280, 810 + 240); ctx.restore();
    // the mesh lit from below: warm where the stencil is open, dark emulsion elsewhere
    ctx.save(); ctx.beginPath(); ctx.rect(STEN.x, STEN.y, 1440, 810); ctx.clip();
    ctx.fillStyle = mix('#0B0A09', '#1F3A3E', on); ctx.fillRect(STEN.x, STEN.y, 1440, 810);
    ctx.translate(STEN.x, STEN.y); ctx.scale(STEN.s, STEN.s); ctx.translate(-3 * PW, 0);
    ctx.fillStyle = mix('#0B0A09', '#F4DFA4', on); ctx.fill(TERRAIN);
    ctx.fillStyle = mix('#0B0A09', '#1F3A3E', on); ctx.save(); ctx.clip(TERRAIN); ctx.fill(ROCK); ctx.fill(SHADE); ctx.restore();
    ctx.restore();
    // the weave
    ctx.save(); ctx.beginPath(); ctx.rect(STEN.x, STEN.y, 1440, 810); ctx.clip();
    ctx.strokeStyle = 'rgba(30,24,14,.32)'; ctx.lineWidth = .55; ctx.beginPath();
    const st = 5.4, x0 = Math.max(STEN.x, (0 - (c[0] - FOCUS[0] * oz)) / oz - 10), x1 = Math.min(STEN.x + 1440, (W - (c[0] - FOCUS[0] * oz)) / oz + 10);
    const y0 = Math.max(STEN.y, (0 - (c[1] - FOCUS[1] * oz)) / oz - 10), y1 = Math.min(STEN.y + 810, (H - (c[1] - FOCUS[1] * oz)) / oz + 10);
    for (let x = STEN.x + Math.ceil((x0 - STEN.x) / st) * st; x < x1; x += st) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
    for (let y = STEN.y + Math.ceil((y0 - STEN.y) / st) * st; y < y1; y += st) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
    ctx.stroke(); ctx.restore();
    // frame and tape
    const fw = 40, fr = new Path2D(); fr.rect(STEN.x - fw - 12, STEN.y - fw - 12, 1440 + 2 * fw + 24, 810 + 2 * fw + 24); fr.rect(STEN.x - 12, STEN.y - 12, 1440 + 24, 810 + 24);
    ctx.fillStyle = mix('#0B0A09', '#9C978B', on); ctx.fill(fr, 'evenodd');
    ctx.fillStyle = mix('#0B0A09', '#3C6E9E', on);
    ctx.fillRect(STEN.x - 12, STEN.y - 12, 1440 + 24, 12); ctx.fillRect(STEN.x - 12, STEN.y + 810, 1440 + 24, 12); ctx.fillRect(STEN.x - 12, STEN.y, 12, 810); ctx.fillRect(STEN.x + 1440, STEN.y, 12, 810);
    ctx.fillStyle = mix('#0B0A09', '#C4BFB2', on); ctx.fillRect(STEN.x - fw - 12, STEN.y - fw - 12, 1440 + 2 * fw + 24, 5);
  }
}

// ---------------- screen-space transitions ----------------
function sweepRegion(p, ang, dir, seed) { const o = new Path2D(); if (p <= 0) return o; o.addPath(wipeRegion(BOX, dir, p, seed, 60, 7), rotM(ang)); return o; }
// a foreground silhouette crossing the frame (full cover for about one frame at tc)
function silhouette(t, tc, color, kind) {
  const u = seg(t, tc - .32, tc + .32); if (u <= 0 || u >= 1) return false;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const ramp = 360, span = W + 2 * ramp + 230, x = kind === 'cloud' ? lerp(-span, W, u) : lerp(W, -span, u);   // cloud with the wind (left → right); boulder the other way
  const p = new Path2D(), r = (i) => hash(i * 9.1 + (kind === 'cloud' ? 3 : 1));
  p.moveTo(x, H + 50); let i = 0;
  for (let xx = 0; xx <= span; xx += kind === 'cloud' ? 60 : 80, i++) {
    const edge = Math.min(xx, span - xx), topY = H - edge * (H + 120) / ramp;
    p.lineTo(x + xx + (r(i) - .5) * 24, Math.max(-90 + r(i + 50) * 60, topY + (r(i + 9) - .5) * (kind === 'cloud' ? 90 : 60)));
  }
  p.lineTo(x + span, H + 50); p.closePath();
  ctx.fillStyle = color; ctx.fill(p);
  ctx.globalAlpha = .18; ctx.fillStyle = '#000'; ctx.translate(kind === 'cloud' ? -14 : 14, 10); ctx.fill(p);
  ctx.restore();
  return true;
}

// ---------------- the world view at time t ----------------
function drawWorldAt(t, palName, camv, o = {}) {
  const [cx, cy, z] = camv, sh = o.shake || [0, 0];
  setCam(cx, cy, z, sh);
  const v = viewRect(cx, cy, z, 60);
  drawWorld(ctx, worldState(t, palName, v, o.st || {}));
}
function drawPulls(t) {
  const pal = PAL[palAt(t)];
  for (const [name, span] of Object.entries(PULLS)) {
    const p = pp(t, span); if (p <= 0 || p >= 1) continue;
    const col = name === 'tent' ? pal.acc : name === 'shade' ? pal.shade : name === 'rock' ? pal.mid : pal[name];
    blade(p, PULL_ANG[name], 'down', [col], 7 + name.length, .28, 1.5);
  }
  const ps = pp(t, T.sun); if (ps > 0 && ps < 1) blade(ps, .3, 'down', [pal.acc], 5, .2, 1.3);
}

// ---------------- the drying line on the workshop wall ----------------
const PX = (i, t) => i * (PW + GAPX) + (i === 3 ? 300 * (1 - ss(seg(t, T.wall[0] + 2.2, T.pin))) : 0);
function wallCam(t) {
  const a = cam(T.wall[0] - 1e-3), dx = PX(3, T.wall[0]) - 3 * PW;
  const start = [a[0] + dx, a[1], a[2]], endW = NP * PW + (NP - 1) * GAPX, end = [endW / 2, 470, W / (S0 * (endW + 640))];
  const u = eio(seg(t, T.wall[0], T.wall[1])), lz = lerp(Math.log(start[2]), Math.log(end[2]), u), w = (Math.log(start[2]) - lz) / (Math.log(start[2]) - Math.log(end[2]));
  const drift = seg(t, T.wall[1], DUR) * .03;
  return [lerp(start[0], end[0], w), lerp(start[1], end[1], w), Math.exp(lz) * (1 + drift)];
}
function drawWall(t) {
  const [cx, cy, z] = wallCam(t), sh = shake(t);
  setCam(cx, cy, z, sh);
  const v = viewRect(cx, cy, z, 80);
  // planks
  const pw = 260;
  for (let i = Math.floor(v[0] / pw) - 1; i <= Math.ceil(v[2] / pw); i++) {
    const tone = ['#5B4F43', '#625547', '#574B40', '#5F5245'][((i % 4) + 4) % 4];
    ctx.fillStyle = tone; ctx.fillRect(i * pw, v[1], pw, v[3] - v[1]);
    ctx.fillStyle = 'rgba(30,22,15,.35)'; ctx.fillRect(i * pw, v[1], 4, v[3] - v[1]);
    ctx.strokeStyle = 'rgba(40,30,20,.16)'; ctx.lineWidth = 3;
    for (let k = 0; k < 4; k++) { const gx = i * pw + 40 + k * 55 + hash(i * 3 + k) * 20; ctx.beginPath(); ctx.moveTo(gx, v[1]); for (let y = v[1]; y < v[3]; y += 120) ctx.lineTo(gx + Math.sin(y * .004 + k + i) * 9, y); ctx.stroke(); }
  }
  // the workbench below, with the squeegee left on it
  const by = 1260;
  ctx.fillStyle = "#352B22"; ctx.fillRect(v[0], by, v[2] - v[0], v[3] - by);
  ctx.fillStyle = '#7A6550'; ctx.fillRect(v[0], by, v[2] - v[0], 26);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(v[0], by + 26, v[2] - v[0], 30);
  ctx.save(); ctx.translate(900, by);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(30, -10, 1500, 22);
  ctx.fillStyle = '#C48A52'; ctx.fillRect(0, -120, 1500, 96); ctx.fillStyle = '#D9A56C'; ctx.fillRect(0, -120, 1500, 18);
  ctx.fillStyle = '#9A958B'; ctx.fillRect(-16, -120, 16, 96); ctx.fillRect(1500, -120, 16, 96);
  ctx.fillStyle = '#23201E'; ctx.fillRect(-10, -24, 1520, 24);
  ctx.fillStyle = PAL.day.acc; ctx.fillRect(40, -10, 1420, 10);
  ctx.restore();
  // the line
  const ly = -96;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(v[0], ly + 14, v[2] - v[0], 6);
  ctx.fillStyle = '#2E2822'; ctx.fillRect(v[0], ly, v[2] - v[0], 7);
  for (let i = 0; i < NP; i++) {
    const X = PX(i, t), M = 30;
    const wob = i === 3 ? (t < T.pin ? Math.sin(t * 2.4) * .006 * (1 - seg(t, T.pin - 1, T.pin)) : .005 * Math.exp(-(t - T.pin) * 5) * Math.sin((t - T.pin) * 30)) : 0;
    ctx.save(); ctx.translate(X + PW / 2, -M); ctx.rotate(wob); ctx.translate(-X - PW / 2, M);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(X - M + 16, -M + 22, PW + 2 * M, PH + 2 * M);
    ctx.translate(X - i * PW, 0);
    ctx.save(); ctx.beginPath(); ctx.rect(i * PW - M, -M, PW + 2 * M, PH + 2 * M); ctx.clip();
    paperSheet(ctx, TX, i * PW - M, -M, PW + 2 * M, PH + 2 * M, .6);
    ctx.beginPath(); ctx.rect(i * PW, 0, PW, PH); ctx.clip();
    const pn = PRINT_PAL[i];
    const vv = [Math.max(i * PW, v[0] - X + i * PW), Math.max(0, v[1]), Math.min((i + 1) * PW, v[2] - X + i * PW), Math.min(PH, v[3])];
    if (vv[2] > vv[0] && vv[3] > vv[1]) {
      const tt = i === 3 ? T.wall[0] - .01 : i === 2 ? 36 : DUR, full = { dash: [0, ROUTE_LEN], sep: 0, snow: null, prog: () => 1, clip: () => null, off: () => [0, 0] };
      const extra = i === 3 ? { dash: [0, ROUTE_LEN], sep: 0, prog: () => 1, clip: () => null, off: () => [0, 0] } : Object.assign(full, { climbers: null, rope: null, flag: null, pole: null, door: 1 });
      drawWorld(ctx, worldState(tt, pn, vv, extra));
    }
    ctx.restore();
    // clothespins
    for (const px of [X - i * PW + i * PW + 110, X - i * PW + i * PW + PW - 110]) {
      const closed = i < 3 || t >= T.pin || px < X + PW / 2;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(px - 11 + 8, ly - 30 + 10, 26, 100);
      ctx.fillStyle = '#C9A06A'; ctx.fillRect(px - 13, ly - 30, 12, 98); ctx.fillRect(px + 1 + (closed ? 0 : 6), ly - 30, 12, 98);
      ctx.fillStyle = '#7A7468'; ctx.fillRect(px - 15, ly + 8, 30 + (closed ? 0 : 6), 9);
    }
    ctx.restore();
  }
}

// ---------------- render ----------------
export function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (t < T.skyPull[0]) { drawOpening(t); return; }
  // the squeegee crosses the lit screen and prints the night behind it
  const ps = pp(t, T.skyPull);
  if (ps < 1) {
    drawOpening(t);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clip(sweepRegion(ps, 0, 'right', 4));
    drawWorldAt(t, 'night', keyCam(t), { st: { prog: (n) => n === 'sky' ? 1 : 0 } });
    ctx.restore();
    blade(ps, 0, 'right', [PAL.night.sky2, PAL.night.sky1], 3, .45, 1.8);
    return;
  }
  if (t >= T.wall[0]) { drawWall(t); return; }
  const c = cam(t), sh = shake(t);
  // dawn: re-inked from the top down
  const pd = pp(t, T.dawn);
  if (pd > 0 && pd < 1) {
    drawWorldAt(t, 'night', c, { shake: sh });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clip(sweepRegion(pd, .04, 'down', 6)); drawWorldAt(t, 'dawn', c, { shake: sh }); ctx.restore();
    blade(pd, .04, 'down', [PAL.dawn.sky2, PAL.dawn.sky1, PAL.dawn.far, PAL.dawn.mid], 6, .25, 1.6);
    return;
  }
  // the snap and the diagonal re-ink: storm → clear sky
  const py = pp(t, T.day);
  if (py > 0 && py < 1) {
    drawWorldAt(t, 'storm', c, { shake: sh });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clip(sweepRegion(py, .55, 'right', 9)); drawWorldAt(t, 'day', c, { shake: sh }); ctx.restore();
    blade(py, .55, 'right', [PAL.day.sky2, PAL.day.sky1, PAL.day.far], 9, .3, 1.8);
    return;
  }
  drawWorldAt(t, palAt(t), c, { shake: sh });
  drawPulls(t);
  silhouette(t, T.wipe1, PAL.dawn.near, 'rock');
  silhouette(t, T.wipe2, PAL.storm.far, 'cloud');
}

// ---------------- sound and cue events ----------------
export function events() {
  const ev = [];
  const E = (t, type, o = {}) => ev.push({ t: +t.toFixed(3), type, ...o });
  E(T.lamp, 'lamp');
  E(T.skyPull[0], 'pull', { dur: T.skyPull[1], size: 1.4 });
  for (const [n, [t0, d]] of Object.entries(PULLS)) E(t0, 'pull', { dur: d, size: n === 'tent' ? .6 : 1, ink: n });
  E(T.door, 'glow');
  T.exit.forEach((t, k) => E(t, 'exit', { k }));
  E(T.rope, 'rope'); E(T.go, 'go');
  E(T.dawn[0], 'pull', { dur: T.dawn[1], size: 1.3, ink: 'dawn' });
  // dashes: one per beat while walking
  let last = 0;
  for (let t = T.go; t < bt(21); t += B / 2) { const f = dashFront(t + 1e-3); const n = DASHES.filter(s => s <= f).length; if (n > last) { E(t, 'dash', { n: n - last }); last = n; } }
  // footsteps of the leader (one per half cycle)
  E(T.wipe1, 'wipe', { kind: 'rock' }); E(T.wipe2, 'wipe', { kind: 'cloud' });
  E(T.slip, 'slip'); E(T.slip + .12, 'rope_tight'); E(T.slip + .25, 'axes');
  E(bt(18, 1), 'turn'); E(T.pullTogether, 'heave');
  E(T.snap, 'snap'); E(T.day[0], 'pull', { dur: T.day[1], size: 1.5, ink: 'day' });
  E(T.sun[0], 'pull', { dur: T.sun[1], size: .7, ink: 'sun' });
  for (let k = 0; k < 5; k++) E(T.arriveL + k * .3, 'arrive', { k });
  E(T.sil2[0] + .3, 'lift'); E(T.plant, 'plant'); E(T.plant, 'flag');
  E(T.wall[0] + 2.2, 'slide', { dur: T.pin - T.wall[0] - 2.2 }); E(T.pin, 'pin');
  E(T.chord, 'chord'); E(T.chime, 'chime');
  // footsteps from the walk cycle (for the foley)
  let lp = null;
  for (let t = T.exit[0]; t < T.wall[0]; t += 1 / 48) {
    const tm = team(t); if (!tm) continue; const c = tm.cs[0]; if (c.walk < .5) { lp = null; continue; }
    const half = Math.floor(c.phase * 2); if (lp != null && half !== lp) E(t, 'step', { storm: t > T.wipe2 && t < T.snap ? 1 : 0, sum: t > bt(21) ? 1 : 0 }); lp = half;
  }
  ev.sort((a, b) => a.t - b.t);
  return ev;
}
