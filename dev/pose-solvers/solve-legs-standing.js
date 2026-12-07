/* Batch A: standing leg exercises (squat, backsquat, lunge, calfraise).
   Usage: node dev/pose-solvers/solve-legs-standing.js <skill dir>

   Research targets (sources in references/animation-guide.md, "Pose sources"):
   - Squat to parallel: thighs parallel at the bottom, heels down, ankle
     dorsiflexion 30° (top of the normal 20-35° range: the rig's thigh is long
     next to its shin, so less ankle bend tips the trunk past 55°),
     feet planted, toes and knees out 15° (constant so the feet do not twist).
     Trunk lean is not set: it is solved so the whole body (and the bar)
     balances over mid-foot. High-bar back squat: bar on the upper traps,
     slightly more ankle dorsiflexion, grip just outside the shoulders.
   - Forward lunge: front knee ~100° flexion, front shin ~12° forward, back
     knee ~90° and just above the floor, torso nearly upright, about 60% of
     the weight over the front foot; rear toes stay planted, rear heel lifts.
   - Calf raise: rise to ~35° plantarflexion (~70% of the ~50° standing
     maximum), pivoting on the ball of the foot, knees straight, body
     balanced over the forefoot at the top. */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, com, armIK, place, grid, fmt, kneeFlex, D, FLOOR } = L;
const ANK = [90.5, 139.2], MID = ANK[0] + 3;
const r1 = v => +v.toFixed(1), out = {};
const say = (...a) => console.log(...a);

/* ---- squats ---- */
const ARMS_FWD = { na1: 85, na2: 88, naA: 6, fa1: 85, fa2: 88, faA: -6 };
function squatKey(thigh, shin, opts) {
  const legs = { nl1: thigh, nl2: -shin, fl1: thigh, fl2: -shin, nlA: 15, flA: -15, nf: 90, ff: 90 };
  return grid([['t', -2, 70, 0.5]], v => {
    let o = Object.assign({ t: v.t, ht: -0.3 * v.t }, legs, opts.arms || ARMS_FWD);
    let p = place(o, ANK), j = fk3(p);
    let extra = [];
    if (opts.bar) {                                     // hands on the bar, bar on the traps
      const B = L.barAnchor(j, opts.bar);
      const n = armIK(j.shN, [B[0], B[1], 20]), f = armIK(j.shF, [B[0], B[1], -20]);
      Object.assign(o, { na1: n.e1, na2: n.e2, naA: n.az, fa1: f.e1, fa2: f.e2, faA: f.az });
      p = place(o, ANK); j = fk3(p);
      /* Balance on where a real bar sits (about 5 cm behind the shoulder
         joint); it is drawn further back because the rig's shoulder joint
         sits mid-depth in a thick chest. */
      extra = [[opts.barMass, L.barAnchor(j, Object.assign({}, opts.bar, { back: 3 }))]];
    }
    const c = com(j, extra);
    return { err: (c[0] - MID) ** 2, p, j, c };
  });
}
function squat(name, keys, opts) {
  out[name] = keys.map(([th, sh]) => {
    const b = squatKey(th, sh, opts), j = b.j;
    say(`${name}: thigh ${th}°, shin ${sh}° forward -> knee ${r1(kneeFlex(j.hipN, j.nk, j.na))}° flexion, trunk ${b.v.t}°, COM x ${r1(b.c[0])} (mid-foot ${MID})` +
      (opts.bar ? `, bar x ${r1(L.barAnchor(j, opts.bar)[0])}, hands ${r1(j.nh[0])},${r1(j.nh[1])},${r1(j.nh[2])}` : ''));
    return b.p;
  });
}
squat('squat', [[4, 2], [45, 16], [90, 30]], {});
const BAR = { t: 'bar', at: 'back' };
squat('backsquat', [[4, 2], [45, 16], [90, 30]], { bar: BAR, barMass: 0.8 });

/* ---- forward lunge (far leg steps; near leg is the planted rear leg) ---- */
{
  const T = [ANK[0] + 9, ANK[1]];                     // rear toe, planted throughout
  const S = Math.sin, C = Math.cos;
  const ARMS = { na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74 };
  const t = 4, ht = -2;
  /* rear ankle from rear knee and the fixed toe (two circles) */
  function rearAnkle(K) {
    const dx = T[0] - K[0], dy = T[1] - K[1], d = Math.hypot(dx, dy);
    if (d > 23 + 9 || d < 23 - 9) return null;
    const a = (23 * 23 - 81 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, 23 * 23 - a * a));
    const mx = K[0] + dx * a / d, my = K[1] + dy * a / d;
    const s1 = [mx + h * dy / d, my - h * dx / d], s2 = [mx - h * dy / d, my + h * dx / d];
    const A = s1[1] < s2[1] ? s1 : s2;                  // heel up: the higher ankle
    return A[1] <= T[1] + 0.01 ? A : null;
  }
  const el = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / D;  // rig elevation of a->b
  function build(hx, hy, r, f, s) {
    const K = [hx + 26 * S(r * D), hy + 26 * C(r * D)], A = rearAnkle(K);
    if (!A) return null;
    const o = Object.assign({ x: hx, y: hy, t, ht, nl1: r, nl2: el(K, A), nf: el(A, T), fl1: f, fl2: s, ff: 90, nlA: 0, flA: 0 }, ARMS);
    return { p: P(o), K, A };
  }
  const flex = (a, b) => Math.abs(a - b);
  /* bottom */
  /* the rear thigh points back, the rear ankle trails the rear knee, and
     the front foot lands well ahead of the hips */
  const bot = grid([['hy', 100, 122, 1], ['s', -24, 0, 1], ['hx', T[0] + 5, T[0] + 40, 1], ['r', -45, -2, 1]], v => {
    const cf = (ANK[1] - v.hy - 23 * C(v.s * D)) / 26; if (Math.abs(cf) > 1) return null;
    const f = Math.acos(cf) / D, b = build(v.hx, v.hy, v.r, f, v.s); if (!b) return null;
    if (b.A[0] > b.K[0] - 4) return null;
    if (b.p.nf < 30 || b.p.nf > 65) return null;      // rear foot on the ball: heel up 25-60°
    const j = fk3(b.p), front = j.fan[0] + 3, c = com(j);
    if (j.fan[0] < v.hx + 10) return null;
    const err = (flex(f, v.s) - 100) ** 2 + (v.s + 12) ** 2 + (flex(v.r, b.p.nl2) - 90) ** 2 +
      10 * (b.K[1] - (FLOOR - 7)) ** 2 + (c[0] - (T[0] + 0.6 * (front - T[0]))) ** 2;
    return { err, p: b.p, j, f };
  });
  const F = [bot.j.fan[0], bot.j.fan[1]];             // front ankle, fixed from landing on
  /* Between landing and the bottom both feet are fixed (front ankle F, rear
     toe T): solve the hips and rear thigh, the front leg by 2-link IK to F.
     Landing: knees soft, weight shared. Halfway: a solved middle key so the
     blend between keys cannot slide either foot. */
  function between(fFlex, rFlex, comFrac, hy0, hy1) {
    return grid([['hy', hy0, hy1, 0.5], ['hx', T[0], F[0] - 8, 0.5], ['r', -40, 0, 1]], v => {
      const dx = F[0] - v.hx, dy = F[1] - v.hy, d = Math.hypot(dx, dy); if (d > 48.9) return null;
      const phi = Math.atan2(dx, dy) / D, a = Math.acos((26 * 26 + d * d - 23 * 23) / (2 * 26 * d)) / D;
      const f = phi + a, K2 = [v.hx + 26 * S(f * D), v.hy + 26 * C(f * D)], s2 = el(K2, F);
      const b = build(v.hx, v.hy, v.r, f, s2); if (!b || b.A[0] > b.K[0] - 2) return null;
      const j = fk3(b.p), c = com(j);
      return { err: (flex(f, s2) - fFlex) ** 2 + (flex(v.r, b.p.nl2) - rFlex) ** 2 + 2 * (c[0] - (T[0] + comFrac * (F[0] + 3 - T[0]))) ** 2, p: b.p, j };
    });
  }
  const land = between(12, 8, 0.45, 88, 104);
  const half = between(52, 48, 0.55, 96, 110);
  /* standing, feet together */
  const stand = grid([['a', -4, 8, 0.25]], v => {
    const p = place(Object.assign({ t: 2, ht: 0, nl1: v.a + 2, nl2: v.a - 1, fl1: v.a + 2, fl2: v.a - 1, nlA: 0, flA: 0, nf: 90, ff: 90 }, ARMS), ANK);
    const j = fk3(p); return { err: (com(j)[0] - MID) ** 2, p, j };
  });
  /* swing: weight over the rear foot, front knee lifted, foot under the knee */
  const swing = grid([['a', -6, 8, 0.25]], v => {
    const p = place(Object.assign({ t: 3, ht: -1, nl1: v.a + 2, nl2: v.a - 1, fl1: 42, fl2: 4, nlA: 0, flA: 0, nf: 90, ff: 95 }, ARMS), ANK);
    const j = fk3(p); return { err: (com(j)[0] - MID) ** 2, p, j };
  });
  for (const [n, b] of [['stand', stand], ['swing', swing], ['land', land], ['half', half], ['bottom', bot]]) {
    const j = b.j;
    say(`lunge ${n}: front knee ${r1(kneeFlex(j.hipF, j.fkn, j.fan))}°, rear knee ${r1(kneeFlex(j.hipN, j.nk, j.na))}°, rear knee y ${r1(j.nk[1])}, rear toe (${r1(j.nf[0])}, ${r1(j.nf[1])}), front ankle (${r1(j.fan[0])}, ${r1(j.fan[1])}), COM x ${r1(com(j)[0])}`);
  }
  /* solved with the far leg stepping; the rig shows the near (front-drawn)
     leg stepping, so the knee readout follows the working front knee */
  const swapLegs = p => { const q = Object.assign({}, p);
    for (const [a, b] of [['nl1', 'fl1'], ['nl2', 'fl2'], ['nlA', 'flA'], ['nf', 'ff']]) [q[a], q[b]] = [p[b], p[a]];
    return q; };
  out.lunge = [stand.p, swing.p, land.p, half.p, bot.p].map(swapLegs);
}

/* ---- calf raise ---- */
{
  const ARMS = { na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78 };
  const legsAt = (a, foot) => ({ nl1: a + 1, nl2: a - 1, fl1: a + 1, fl2: a - 1, nlA: 4, flA: -4, nf: foot, ff: foot });
  const flat = grid([['a', -4, 6, 0.25]], v => {
    const p = place(Object.assign({ t: 1, ht: 0 }, legsAt(v.a, 90), ARMS), ANK);
    const j = fk3(p); return { err: (com(j)[0] - MID) ** 2, p, j };
  });
  const TOE = flat.j.nf;
  const top = grid([['a', -6, 10, 0.25]], v => {
    const o = Object.assign({ t: 1, ht: 0 }, legsAt(v.a, 55), ARMS);
    const j0 = fk3(P(Object.assign({}, o, { x: 0, y: 0 })));
    const p = P(Object.assign({}, o, { x: TOE[0] - j0.nf[0], y: TOE[1] - j0.nf[1] }));
    const j = fk3(p); return { err: (com(j)[0] - (TOE[0] - 1.5)) ** 2, p, j };
  });
  for (const [n, b] of [['flat', flat], ['top', top]])
    say(`calfraise ${n}: toe (${r1(b.j.nf[0])}, ${r1(b.j.nf[1])}), heel rise ${r1(flat.j.na[1] - b.j.na[1])}, COM x ${r1(com(b.j)[0])}`);
  out.calfraise = [flat.p, top.p];
}

console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), null, 1));
