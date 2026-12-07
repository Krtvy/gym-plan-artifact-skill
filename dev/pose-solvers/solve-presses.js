/* Batch C: presses and the machine fly (inclinepress, chestpress,
   shoulderpress, ohp, fly).  Usage: node dev/pose-solvers/solve-presses.js <skill dir>

   Research targets:
   - Incline dumbbell press: bench at 30° (Rodriguez-Ridao 2020: top upper-
     chest activity at 30°, front delts take over past 45°). Bottom: dumbbells
     at upper-chest level, forearms vertical, elbows about 60° out from the
     body and a little below the chest. Top: arms straight, dumbbells over
     the shoulders and slightly together.
   - Machine chest press: upright back pad, handles at mid-chest height,
     elbows about 45-60° out, press straight forward to just short of lockout.
   - Dumbbell shoulder press: bottom at ear height, forearms vertical, upper
     arms just below horizontal and about 30° in front of the body (the
     scapular plane); top: arms straight over the shoulders, slightly in.
   - Barbell overhead press: grip just outside the shoulders, bar on the
     collarbones; the bar travels straight up over mid-foot, the torso leans
     back a little so the bar passes in front of the face, then moves under
     the bar at lockout. Whole body (and bar) balanced over mid-foot.
   - Machine chest fly: arms at shoulder height, small fixed elbow bend, open
     to about in line with the body, close until the handles meet.

   Rig limit: each arm bends in one vertical plane, so a forearm that points
   forward with the elbow flared out and back cannot be drawn; the chest
   press is shown with the elbows tucked down by the sides. */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, com, armIK, place, grid, fmt, D } = L;
const r1 = v => +v.toFixed(1), out = {}, say = (...a) => console.log(...a);
const S = Math.sin, C = Math.cos, ANK = [90.5, 139.2], MID = ANK[0] + 3;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]);
const norm = a => { const m = Math.hypot(...a); return a.map(v => v / m); }, len = a => Math.hypot(...a);
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / len(a) / len(b)))) / D;
/* torso frame: u up the spine, n out of the chest (z is lateral) */
const frame = t => ({ u: [S((180 - t) * D), C((180 - t) * D), 0], n: [S((90 - t) * D), C((90 - t) * D), 0] });
/* elbow from angles: A from the spine-down axis toward the side, fwd toward
   the chest normal (+) or behind it (-); hand straight above (forearm vertical) */
function elbowUp(Sh, t, A, fwd, side) {
  const { u, n } = frame(t);
  const d = norm(add(add([0, 0, 0], u, -C(A * D) * C(fwd * D)), add([0, 0, side * S(A * D) * C(fwd * D)], n, S(fwd * D))));
  const E = add(Sh, d, 20); return { E, H: add(E, [0, -18, 0]) };
}
/* hand target at reach d (37.7 = elbows about 13° short of locked) */
const reach = (Sh, dx, z, d = 37.7) => [Sh[0] + dx, Sh[1] - Math.sqrt(d * d - dx * dx - (z - Sh[2]) ** 2), z];
const nearest = E => (a, b) => (Math.abs(a.ey - E[1]) < Math.abs(b.ey - E[1]) ? a : b);
function arms(j, Hn, Hf, En, Ef) {
  const a = armIK(j.shN, Hn, En && nearest(En)), b = armIK(j.shF, Hf, Ef && nearest(Ef));
  return { na1: a.e1, na2: a.e2, naA: a.az, fa1: b.e1, fa2: b.e2, faA: b.az };
}
const report = (name, p, extra = '') => { const j = fk3(p), { u } = frame(p.t);
  const el = 180 - ang(sub(j.shN, j.ne), sub(j.nh, j.ne)), ab = ang(sub(j.ne, j.shN), u.map(v => -v));
  say(`${name}: elbow bend ${r1(el)}°, upper arm ${r1(ab)}° from the body, hand (${r1(j.nh[0])}, ${r1(j.nh[1])}, ${r1(j.nh[2])}) vs shoulder (${r1(j.shN[0])}, ${r1(j.shN[1])})${extra}`); };
const pressKeys = (name, base, bottom, top) => {
  const j = fk3(P(base)), Hm = [(bottom.Hn[0] + top.Hn[0]) / 2, (bottom.Hn[1] + top.Hn[1]) / 2, (bottom.Hn[2] + top.Hn[2]) / 2];
  const ps = [P(Object.assign({}, base, arms(j, bottom.Hn, bottom.Hf, bottom.En, bottom.Ef))),
    P(Object.assign({}, base, arms(j, Hm, [Hm[0], Hm[1], -Hm[2]]))),
    P(Object.assign({}, base, arms(j, top.Hn, top.Hf)))];
  ps.forEach((p, i) => report(`${name} ${['bottom', 'mid', 'top'][i]}`, p)); return ps; };

/* ---- incline dumbbell press, bench 30° ---- */
{
  const base = { x: 96, y: 104, t: -60, ht: 10, nl1: 70, nl2: 25, fl1: 66, fl2: 28, nlA: 10, flA: -10, nf: 100, ff: 100 };
  const j = fk3(P(base)), n = elbowUp(j.shN, base.t, 60, -15, 1), f = elbowUp(j.shF, base.t, 60, -15, -1);
  out.inclinepress = pressKeys('incline', base, { Hn: n.H, Hf: f.H, En: n.E, Ef: f.E },
    { Hn: reach(j.shN, 1, 10), Hf: reach(j.shF, 1, -10) });
}

/* ---- machine chest press ---- */
{
  const base = { x: 86, y: 104, t: -8, ht: 2, nl1: 80, nl2: 8, fl1: 80, fl2: 8, nlA: 10, flA: -10, nf: 98, ff: 98 };
  const j = fk3(P(base)), { n } = frame(base.t), y = j.shN[1] + 7;          // mid-chest height
  const chest = j.shN[0] + n[0] * 6;
  /* The elbow has to stay in the vertical plane through shoulder and hand,
     so with the hands beside the chest it can only drop below the shoulder:
     the drawing shows a tucked-elbow press (the elbow cannot go back and out). */
  const top = Math.sqrt(37.7 ** 2 - (y - j.shN[1]) ** 2 - 4);
  const ps = [[chest + 3, 22], [chest + 17, 20], [j.shN[0] + top, 14]].map(([x, z]) =>
    P(Object.assign({}, base, arms(j, [x, y, z], [x, y, -z]))));
  ps.forEach((p, i) => report(`chestpress ${['bottom', 'mid', 'top'][i]}`, p));
  out.chestpress = ps;
}

/* ---- standing presses, balanced over mid-foot ---- */
const legs = a => ({ nl1: a + 1, nl2: a - 1, fl1: a + 1, fl2: a - 1, nlA: 4, flA: -4, nf: 90, ff: 90 });
function standing(armsFor, load, extraErr = () => 0) {
  return grid([['t', -12, 6, 0.25], ['a', -4, 5, 0.25]], v => {
    let p = place(Object.assign({ t: v.t, ht: 0 }, legs(v.a)), ANK), j = fk3(p);
    const ar = armsFor(j, v); if (!ar) return null;
    p = place(Object.assign({ t: v.t, ht: ar.ht || 0 }, legs(v.a), ar.arms), ANK); j = fk3(p);
    const c = com(j, load(j));
    return { err: (c[0] - MID) ** 2 + 0.02 * v.t * v.t + 0.02 * v.a * v.a + extraErr(j, ar), p, j, c, ar };
  });
}
{ /* dumbbell shoulder press */
  const db = j => [[0.08, j.nh], [0.08, j.fh]];
  const bottom = standing(j => { const n = elbowUp(j.shN, 0, 80, 30, 1), f = elbowUp(j.shF, 0, 80, 30, -1);
    return { arms: arms(j, n.H, f.H, n.E, f.E) }; }, db);
  const top = standing(j => ({ arms: arms(j, reach(j.shN, 1, 9), reach(j.shF, 1, -9)) }), db);
  const jb = bottom.j, jt = top.j, Hm = [(jb.nh[0] + jt.nh[0]) / 2, (jb.nh[1] + jt.nh[1]) / 2, (jb.nh[2] + jt.nh[2]) / 2];
  const mid = standing(j => ({ arms: arms(j, Hm, [Hm[0], Hm[1], -Hm[2]]) }), db);
  out.shoulderpress = [bottom, mid, top].map((b, i) => { report(`shoulderpress ${['bottom', 'mid', 'top'][i]}`, b.p, `, ear y ${r1(b.j.hd[1])}, COM x ${r1(b.c[0])}`); return b.p; });
}
{ /* barbell overhead press, grip z ±16, bar 0.5 body mass */
  const G = 16, bar = j => [[0.5, [(j.nh[0] + j.fh[0]) / 2, (j.nh[1] + j.fh[1]) / 2, 0]]];
  const on = (j, B) => arms(j, [B[0], B[1], G], [B[0], B[1], -G]);
  const bottom = standing((j, v) => { const { n } = frame(v.t), B = add(j.shM, n, 5); return { arms: on(j, B), B }; }, bar,
    (j, ar) => 4 * (ar.B[0] - MID) ** 2);
  const BX = MID;
  const mid = standing((j, v) => { const B = [BX, j.hd[1] - 2]; return { arms: on(j, B), B, ht: -8 }; }, bar,
    j => { const face = j.hd[0] + 6; return face > BX - 2 ? 10 * (face - BX + 2) ** 2 : 0; });
  const top = standing((j, v) => { const dx = BX - j.shN[0], h = 37.8 ** 2 - dx * dx - (G - 12) ** 2; if (h < 0) return null;
    return { arms: on(j, [BX, j.shN[1] - Math.sqrt(h)]), B: [BX] }; }, bar);
  out.ohp = [bottom, mid, top].map((b, i) => { report(`ohp ${['bottom', 'face', 'top'][i]}`, b.p, `, bar x ${r1((b.j.nh[0] + b.j.fh[0]) / 2)}, face x ${r1(b.j.hd[0] + 6)}, trunk ${b.v.t}°, COM x ${r1(b.c[0])}`); return b.p; });
}

/* ---- machine chest fly ---- */
{
  const base = { x: 86, y: 104, t: -6, ht: 0, nl1: 80, nl2: 8, fl1: 80, fl2: 8, nlA: 10, flA: -10, nf: 98, ff: 98 };
  /* arms just below shoulder height, 12° soft elbow; open 95° (just behind
     the body line), closed when the handles meet in front of the chest */
  const at = az => P(Object.assign({}, base, { na1: 84, na2: 96, naA: az, fa1: 84, fa2: 96, faA: -az }));
  const close = grid([['az', -30, 20, 0.25]], v => ({ err: (fk3(at(v.az)).nh[2] - 3) ** 2 })).v.az;
  out.fly = [at(95), at(close)];
  out.fly.forEach((p, i) => { const j = fk3(p); say(`fly ${['open', 'closed'][i]}: hand (${r1(j.nh[0])}, ${r1(j.nh[1])}, ${r1(j.nh[2])}), shoulder y ${r1(j.shN[1])}, azimuth ${p.naA}`); });
}
for (const k in out) out[k] = L.smooth(out[k]);
console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), null, 1));
