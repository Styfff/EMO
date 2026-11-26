// figures.js · the rope team as flat near-ink silhouettes (helmet, rucksack, ice axe), the rope, the flag.
// Every polygon is wound the same way so a whole team can be filled as one Path2D (nonzero) without holes.

const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
function poly(path, pts) { if (area(pts) < 0) pts = pts.slice().reverse(); path.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]); path.closePath(); }
function disc(path, x, y, r) { path.moveTo(x + r, y); path.arc(x, y, r, 0, Math.PI * 2); path.closePath(); }
// a thick polyline as one polygon (miter-free: quads + round joints)
function limb(path, pts, w0, w1 = w0) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const wa = (w0 + (w1 - w0) * i / (pts.length - 1)) / 2, wb = (w0 + (w1 - w0) * (i + 1) / (pts.length - 1)) / 2;
    const nx = -dy / l, ny = dx / l;
    poly(path, [[a[0] + nx * wa, a[1] + ny * wa], [b[0] + nx * wb, b[1] + ny * wb], [b[0] - nx * wb, b[1] - ny * wb], [a[0] - nx * wa, a[1] - ny * wa]]);
    if (i > 0) disc(path, a[0], a[1], wa);
  }
}
const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

// c = { x, y (ground under the body), dir ±1, phase (walk cycle 0..1), walk 0..1, slope (rad), lean (rad, + = forward),
//       crouch 0..1, arm: 'axe' | 'brace' | 'pull' | 'raise', raise 0..1, pole: { len, plant } }
export function climberGeom(c) {
  const d = c.dir || 1, k = c.s || 1, walk = c.walk ?? 0, ph = (c.phase || 0) * Math.PI * 2, sl = c.slope || 0, cr = c.crouch || 0;
  const P = (x, y) => [c.x + x * d * k, c.y + y * k];
  const hip = [0, -27 + cr * 7];
  const lean = (c.lean || 0) + (c.arm === 'pull' ? -.35 : 0);
  const shoulder = add(hip, rot([0, -23], lean));
  const neck = add(hip, rot([0, -26], lean));
  const head = add(hip, rot([2.4, -33], lean));
  return { d, k, P, hip, shoulder, neck, head, lean, walk, ph, sl, cr };
}
export function waist(c) { const g = climberGeom(c); return g.P(g.hip[0] + .5, g.hip[1] - 3); }
export function handPos(c) { const g = climberGeom(c); return g.P(...hand(c, g)); }
function hand(c, g) {
  if (c.handW) return [(c.handW[0] - c.x) / (g.d * g.k || 1e-3), (c.handW[1] - c.y) / g.k];
  if (c.arm === 'raise') { const r = c.raise || 0; return add(g.shoulder, [lerp(9, 4, r), lerp(12, -21, r)]); }
  if (c.arm === 'pull') return add(g.shoulder, [-12, 9]);
  if (c.arm === 'brace') return add(g.shoulder, [11, 9]);
  return add(g.shoulder, [10 + Math.sin(g.ph) * 2 * g.walk, 13]);
}
const lerp = (a, b, t) => a + (b - a) * t;

export function climberPath(c) {
  const g = climberGeom(c), { P, d } = g, path = new Path2D();
  const tanS = Math.tan(g.sl) * d;
  // legs: two phases half a cycle apart
  for (const i of [1, 0]) {
    const ph = g.ph + i * Math.PI;
    const fx = (c.stance ? c.stance[i] : Math.sin(ph) * 9 * g.walk), lift = Math.max(0, Math.cos(ph)) * 5 * g.walk;
    const foot = [fx, -lift + fx * tanS];
    const kx = (g.hip[0] + foot[0]) / 2 + 4.5 + g.cr * 4, ky = (g.hip[1] + foot[1]) / 2 + g.cr * 2;
    limb(path, [P(...g.hip), P(kx, ky), P(foot[0], foot[1] - 2)], 8.5, 6.4);
    poly(path, [P(foot[0] - 3.5, foot[1] - 4.5), P(foot[0] + 6.5, foot[1] - 3.5), P(foot[0] + 7, foot[1] + .5), P(foot[0] - 3.5, foot[1] + .5)]);
  }
  // torso and rucksack
  limb(path, [P(...g.hip), P(...g.shoulder)], 13, 14);
  const back = rot([-1, 0], g.lean), up = rot([0, -1], g.lean);
  const b0 = add(g.shoulder, [back[0] * 5 + up[0] * 1, back[1] * 5 + up[1] * 1]);
  const pts = [[0, 0], [-10, 1], [-11.5, 10], [-10, 22], [-2, 23]].map(([a, b]) => add(b0, [back[0] * -a + up[0] * -b, back[1] * -a + up[1] * -b]));
  poly(path, pts.map(q => P(...q)));
  // head and helmet
  disc(path, ...P(...g.head), 6.4 * g.k);
  const hc = add(g.head, rot([0, -1.6], g.lean));
  const helm = []; for (let i = 0; i <= 10; i++) { const a = Math.PI + Math.PI * i / 10; helm.push(add(hc, rot([Math.cos(a) * 8, Math.sin(a) * 7.4], g.lean))); }
  helm.push(add(hc, rot([8.6, .6], g.lean))); helm.push(add(hc, rot([-8.2, .6], g.lean)));
  poly(path, helm.map(q => P(...q)));
  // arm, ice axe or pole
  const h = hand(c, g), elbow = add(g.shoulder, [(h[0] - g.shoulder[0]) * .45 + (c.arm === 'raise' ? 5 : 2), (h[1] - g.shoulder[1]) * .55 + 3]);
  limb(path, [P(...g.shoulder), P(...elbow), P(...h)], 6.2, 5);
  if (c.pole) {
    const len = c.pole.len || 70, plant = c.pole.plant || 0;
    const top = add(h, [1, -len * .72 - plant]), bot = add(h, [-1, len * .28 - plant]);
    limb(path, [P(...bot), P(...top)], 2.8, 2.4);
    disc(path, ...P(...top), 2.6 * g.k);
  } else if (c.arm === 'brace') {      // axe planted in the snow, both arms on it
    const tip = [h[0] + 9, 0 + 6];
    limb(path, [P(...h), P(...tip)], 3, 2.6);
    poly(path, [P(h[0] - 6, h[1] - 2), P(h[0] + 7, h[1] - 4), P(h[0] + 7, h[1] - .5), P(h[0] - 5, h[1] + 1.2)]);
  } else if (c.arm !== 'pull') {       // axe as a walking cane: head in the hand, spike to the ground
    const tip = [h[0] + 4 + Math.sin(g.ph) * 3 * g.walk, h[1] + 24];
    limb(path, [P(...h), P(...tip)], 2.8, 2.4);
    poly(path, [P(h[0] - 7, h[1] - 1.5), P(h[0] + 6, h[1] - 3), P(h[0] + 6.5, h[1] + .2), P(h[0] - 6, h[1] + 1.4)]);
  }
  return path;
}

// the rope between consecutive climbers; tension 0 (slack) → 1 (tight)
export function ropePath(cs, tension) {
  const path = new Path2D();
  for (let i = 0; i < cs.length - 1; i++) {
    const a = waist(cs[i]), b = waist(cs[i + 1]), sag = (1 - tension) * 16 + 1.5, pts = [];
    for (let j = 0; j <= 10; j++) { const u = j / 10; pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(Math.PI * u) * sag]); }
    limb(path, pts, 2.4, 2.4);
  }
  return path;
}

// the flag on top of a pole: { x, y (top of the pole), w, h, t (wave phase), p (0..1 unfurled) }
export function flagPath(f) {
  const path = new Path2D(), n = 14, top = [], bot = [], w = f.w * (f.p ?? 1);
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = f.x + u * w, amp = 5 * u, wv = Math.sin(u * 5.2 - f.t * 9) * amp;
    top.push([x, f.y + wv + u * 3]); bot.push([x, f.y + f.h + wv * 1.1 + u * 3]);
  }
  // swallowtail notch at the fly end
  const end = top[n], endB = bot[n];
  const notch = [end[0] - w * .16, (end[1] + endB[1]) / 2];
  poly(path, top.concat([notch]).concat(bot.reverse()));
  return path;
}

export function polePath(pole) { const path = new Path2D(); limb(path, [pole.bot, pole.top], 3.2, 2.6); disc(path, pole.top[0], pole.top[1], 3); return path; }
