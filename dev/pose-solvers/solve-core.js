/* Batch F: core (crunch, kneeraise, plank).
   Usage: node dev/pose-solvers/solve-core.js <skill dir>

   Targets:
   - Crunch: hook lying, knees 90°, feet flat; curl until the shoulder
     blades clear the floor (about 25-30° of upper-trunk lift; the lower back
     stays down), chin off the chest, hands crossed on the chest. Rig limit:
     the torso is one rigid piece, so it pivots at the hips; 28° keeps the
     lift in the crunch range rather than a sit-up.
   - Hanging knee raise: dead hang, grip just outside the shoulders, knees to
     hip height or higher (hip 100°, knee 90°) with a small pelvic curl. A
     hanging body always settles with its centre of mass under the bar, so
     the trunk tips back as the legs come up: solved, not guessed.
   - Forearm plank: elbows under the shoulders, forearms flat and forward,
     one straight line head-hips-heels, toes on the floor, neck neutral.
     Two keys differ only by a small breath. */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, com, armIK, grid, fmt, D, FLOOR } = L;
const r1 = v => +v.toFixed(1), out = {}, say = (...a) => console.log(...a);
const S = Math.sin, C = Math.cos;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const frame = t => ({ u: [S((180 - t) * D), C((180 - t) * D), 0], n: [S((90 - t) * D), C((90 - t) * D), 0] });
/* P() fills a missing x, y with the standing hip (90, 90), so shift from P(o) */
const shift = (o, dx, dy) => { const b = P(o); return P(Object.assign({}, o, { x: b.x + dx, y: b.y + dy })); };

/* ---- crunch ---- */
{
  const H = [92, 132], A = [125.9, 139.2];
  const dx = A[0] - H[0], dy = A[1] - H[1], d = Math.hypot(dx, dy);
  const phi = Math.atan2(dx, dy) / D, al = Math.acos((26 * 26 + d * d - 23 * 23) / (2 * 26 * d)) / D;
  const th = phi + al, K = [H[0] + 26 * S(th * D), H[1] + 26 * C(th * D)], sh = Math.atan2(A[0] - K[0], A[1] - K[1]) / D;
  const legs = { nl1: th, nl2: sh, fl1: th, fl2: sh, nlA: 8, flA: -8, nf: 90, ff: 90 };
  out.crunch = [[-88, 4], [-60, 14]].map(([t, ht]) => {
    const o = Object.assign({ x: H[0], y: H[1], t, ht }, legs), j = fk3(P(o)), { u, n } = frame(t);
    const c = add(add(j.shM, u, -7), n, 6);                     // mid-chest, on the front
    const hi = (a, b) => (a.ey < b.ey ? a : b);                  // elbows up off the chest
    const a = armIK(j.shN, [c[0], c[1], -4], hi), b = armIK(j.shF, [c[0], c[1], 4], hi);
    const p = P(Object.assign(o, { na1: a.e1, na2: a.e2, naA: a.az, fa1: b.e1, fa2: b.e2, faA: b.az }));
    const jj = fk3(p);
    say(`crunch t ${t}: knee ${r1(th - sh)}° flex, foot flat at ankle (${r1(jj.na[0])}, ${r1(jj.na[1])}), shoulder lift ${r1(132 - 6 - jj.shM[1])}, hands (${r1(jj.nh[0])}, ${r1(jj.nh[1])}, ${r1(jj.nh[2])})`);
    return p; });
}

/* ---- hanging knee raise ---- */
{
  const BAR = [90, 12];                                          // grip point under the bar line
  const keys = [[0, 5], [50, 45], [100, 90]].map(([hf, kf]) => grid([['t', -30, 10, 0.25]], v => {
    const th = -v.t + hf, o = { t: v.t, ht: 0, nl1: th, nl2: th - kf, fl1: th, fl2: th - kf, nlA: 6, flA: -6, nf: th - kf + 60, ff: th - kf + 60 };
    /* arms straight to the bar: choose the arm elevation that reaches it */
    const best = grid([['e', 150, 215, 0.25]], w => {
      const q = Object.assign({}, o, { na1: w.e, na2: w.e, naA: 0, fa1: w.e, fa2: w.e, faA: 0, gz: 16 });
      const j = fk3(P(q)), hx = (j.nh[0] + j.fh[0]) / 2, hy = (j.nh[1] + j.fh[1]) / 2;
      const p = shift(q, BAR[0] - hx, BAR[1] - hy), jj = fk3(p), c = com(jj);
      return { err: (c[0] - BAR[0]) ** 2, p, j: jj, c };
    });
    return Object.assign(best, { err: best.err + 0.002 * (best.p.na1 - (180 - v.t)) ** 2 });
  }));
  out.kneeraise = keys.map(b => b.p);
  keys.forEach((b, i) => say(`kneeraise ${i}: trunk ${b.p.t}°, arm ${r1(b.p.na1)}°, hip ${[0, 50, 100][i]}° knee ${[5, 45, 90][i]}°, COM x ${r1(b.c[0])} (bar 90), knee y ${r1(b.j.nk[1])} vs hip y ${r1(b.j.hipN[1])}, lowest point y ${r1(Math.max(b.j.nf[1], b.j.na[1]))}`));
}

/* ---- forearm plank ---- */
{
  const E_Y = FLOOR - 2.5, TOE_Y = FLOOR - 0.6;
  const best = grid([['t', 60, 89, 0.05]], v => {
    const o = { x: 0, y: 0, t: v.t, ht: 0, na1: 0, na2: 90, naA: 0, fa1: 0, fa2: 90, faA: 0,
      nl1: -v.t, nl2: -v.t, fl1: -v.t, fl2: -v.t, nlA: 4, flA: -4, nf: 90 - v.t, ff: 90 - v.t };
    const j = fk3(P(o)), p = shift(o, 0, E_Y - j.ne[1]), jj = fk3(p);
    return { err: (jj.nf[1] - TOE_Y) ** 2, p, j: jj };
  });
  const p0 = shift(best.p, 88 - best.j.hipM[0], 0);
  const breath = Object.assign({}, p0, { nl1: p0.nl1 + 2, fl1: p0.fl1 + 2, t: p0.t - 2, na1: 2, fa1: 2 });
  const j1 = fk3(breath), j0 = fk3(p0);
  const p1 = shift(breath, j0.ne[0] - j1.ne[0], j0.ne[1] - j1.ne[1]);
  out.plank = [p0, p1];
  const j = fk3(p0);
  say(`plank: body line ${r1(90 - p0.t)}° above level, elbow (${r1(j.ne[0])}, ${r1(j.ne[1])}) under shoulder (${r1(j.shN[0])}, ${r1(j.shN[1])}), hand (${r1(j.nh[0])}, ${r1(j.nh[1])}), toe y ${r1(j.nf[1])}, breath hip rise ${r1(j.hipM[1] - fk3(p1).hipM[1])}, toe drift ${r1(fk3(p1).nf[0] - j.nf[0])}`);
}
for (const k in out) out[k] = L.smooth(out[k]);
console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), null, 1));
