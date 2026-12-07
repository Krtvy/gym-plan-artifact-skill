/* Batch G: the library poses outside the user's plan (pushup, pullup, dip,
   shrug, hipthrust, facepull, lyinglegraise, bentrow, uprightrow).
   Usage: node dev/pose-solvers/solve-extras.js <skill dir>

   Targets (standard technique; physics where it decides the pose):
   - Push-up: hands under the shoulders (slightly wide), one straight line
     pivoting on the toes, chest to about a fist off the floor, elbows about
     45° from the body (cue), arms straight at the top.
   - Pull-up: grip just outside the shoulders, from a full dead hang to the
     chin over the bar, elbows down and back, slight lean back at the top;
     a hanging body keeps its centre of mass under the bar.
   - Dip: arms locked at the top, slight forward lean that grows as you go
     down, elbows to 90° at the bottom, knees bent; centre of mass over the
     hands.
   - Shrug: arms straight, bar in front of the thighs, shoulders straight up
     (about 5 units, ~10 cm), pause.
   - Hip thrust: shoulder blades on the bench edge (the pivot), feet flat;
     top = torso and thighs level, shins vertical, knees 90°; bottom = hips
     down with the torso 30° below level. Bench top at hip height (~38 cm).
   - Face pull: rope at eye level, pull to the forehead, elbows high and
     wide, finish with hands beside the ears (upper arms out to the sides,
     forearms up).
   - Lying leg raise: flat on the back, hands by the hips, straight legs
     from just above the floor (8°) to vertical, toes pointed.
   - Bent-over row: hinge to about 45°, soft knees, bar hangs over mid-foot
     at arm's length, rows to the belly button with the elbows back; whole
     body and bar balanced over mid-foot.
   - Upright row: about shoulder-width grip, lead with the elbows, bar to
     chest height only, elbows no higher than the shoulders. */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, com, armIK, planeIK, place, grid, fmt, D, FLOOR } = L;
const r1 = v => +v.toFixed(1), out = {}, extra = {}, say = (...a) => console.log(...a);
const S = Math.sin, C = Math.cos, ANK = [90.5, 139.2], MID = ANK[0] + 3;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), len = a => Math.hypot(...a), sub = (a, b) => a.map((v, i) => v - b[i]);
const frame = t => ({ u: [S((180 - t) * D), C((180 - t) * D), 0], n: [S((90 - t) * D), C((90 - t) * D), 0] });
const shift = (o, dx, dy) => { const b = P(o); return P(Object.assign({}, o, { x: b.x + dx, y: b.y + dy })); };
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const flex = j => 180 - Math.acos(Math.max(-1, Math.min(1, sub(j.shN, j.ne).reduce((s, v, i) => s + v * (j.nh[i] - j.ne[i]), 0) / len(sub(j.shN, j.ne)) / len(sub(j.nh, j.ne))))) / D;
const armsFrom = (a, b) => ({ na1: a.e1, na2: a.e2, naA: a.az, fa1: b.e1, fa2: b.e2, faA: b.az });
const legsStand = a => ({ nl1: a + 1, nl2: a - 1, fl1: a + 1, fl2: a - 1, nlA: 4, flA: -4, nf: 90, ff: 90 });
function stand(arms, load, t0 = 0, tFree = 4, ht) {
  return grid([['t', t0 - tFree, t0 + tFree, 0.25], ['a', -4, 5, 0.25]], v => {
    const ar = typeof arms === 'function' ? null : arms;
    let p = place(Object.assign({ t: v.t, ht: ht != null ? ht : -0.3 * v.t }, legsStand(v.a), ar || {}), ANK), j = fk3(p);
    if (!ar) { p = place(Object.assign({ t: v.t, ht: ht != null ? ht : -0.3 * v.t }, legsStand(v.a), arms(j, v)), ANK); j = fk3(p); }
    const c = com(j, load(j));
    return { err: (c[0] - MID) ** 2 + 0.05 * (v.t - t0) ** 2 + 0.02 * v.a * v.a, p, j, c };
  });
}

/* ---- push-up ---- */
{
  const T = [44, FLOOR - 0.6], HY = FLOOR - 1.5, HZ = 14;
  const body = t => { const o = { t, ht: -10, nl1: -t, nl2: -t, fl1: -t, fl2: -t, nlA: 6, flA: -6, nf: 90 - t, ff: 90 - t, na1: 0, na2: 0, fa1: 0, fa2: 0 };
    const j = fk3(P(o)); return shift(o, T[0] - j.nf[0], T[1] - j.nf[1]); };
  const chest = (j, t) => add(j.shM, frame(t).n, 6);          // front of the chest (faces the floor)
  const top = grid([['t', 50, 80, 0.05]], v => { const j = fk3(body(v.t)); return { err: (j.shN[1] + 37.6 - HY) ** 2, j }; });
  const cTop = chest(top.j, top.v.t)[1];
  const ts = [top.v.t];
  for (const target of [(FLOOR - 5 + cTop) / 2, FLOOR - 5])
    ts.push(grid([['t', 55, 95, 0.05]], v => ({ err: (chest(fk3(body(v.t)), v.t)[1] - target) ** 2 })).v.t);
  /* hands fixed on the floor where the bottom position puts the elbows at
     45°: back toward the feet and out (plane azimuth 135° from forward) */
  const jb = fk3(body(ts[2])), c45 = 5;
  const HN = [jb.shN[0] - c45, HY, jb.shN[2] + c45], HF = [jb.shF[0] - c45, HY, jb.shF[2] - c45];
  const back = (a, b) => (a.ex < b.ex ? a : b);
  out.pushup = ts.map(t => { const p = body(t), j = fk3(p);
    const pick = (S, H) => { const both = []; armIK(S, H, (a, b) => { both.push(a, b); return a; });
      for (const q of both) q.ex = S[0] + 20 * Math.sin(q.e1 * D) * Math.cos(q.az * D); return back(both[0], both[1]); };
    const q = P(Object.assign({}, p, armsFrom(pick(j.shN, HN), pick(j.shF, HF)))), jj = fk3(q);
    say(`pushup t ${r1(t)}: elbow bend ${r1(flex(jj))}°, hand (${r1(jj.nh[0])}, ${r1(jj.nh[1])}, ${r1(jj.nh[2])}), chest y ${r1(chest(jj, t)[1])}, toe (${r1(jj.nf[0])}, ${r1(jj.nf[1])}), elbow (${r1(jj.ne[0])}, ${r1(jj.ne[1])}, ${r1(jj.ne[2])}), upper arm ${r1(Math.acos(Math.max(-1, Math.min(1, sub(jj.ne, jj.shN).reduce((s, v, i) => s + v * -frame(t).u[i], 0) / 20))) / D)}° from the body`);
    return q; });
}

/* ---- pull-up ---- */
{
  const BAR = [90, 12], G = 17;
  const legs = t => ({ nl1: -t - 15, nl2: -t - 45, fl1: -t - 15, fl2: -t - 45, nlA: 6, flA: -6, nf: -t + 10, ff: -t + 10 });
  function hang(t, y) {                                          // x so that the centre of mass is under the bar
    let o = Object.assign({ x: 90, y, t, ht: t < -3 ? -8 : 0 }, legs(t));
    for (let k = 0; k < 3; k++) {
      const j = fk3(P(o)), a = armIK(j.shN, [BAR[0], BAR[1], G]), b = armIK(j.shF, [BAR[0], BAR[1], -G]);
      Object.assign(o, armsFrom(a, b)); const c = com(fk3(P(o))); o.x += BAR[0] - c[0];
    }
    const p = P(o), j = fk3(p); return { p, j, reach: len(sub([BAR[0], BAR[1], G], j.shN)) };
  }
  const bottom = grid([['y', 70, 95, 0.1]], v => { const h = hang(-2, v.y); return { err: (h.reach - 37.6) ** 2, h }; }).h;
  const top = grid([['y', 30, 70, 0.1], ['t', -16, 0, 1]], v => { const h = hang(v.t, v.y), chin = h.j.hd[1] + 5;
    return { err: (chin - (BAR[1] - 2)) ** 2 + 0.1 * (v.t + 10) ** 2 + (h.reach > 37.8 ? 100 : 0), h }; }).h;
  const midh = hang((bottom.p.t + top.p.t) / 2, (bottom.p.y + top.p.y) / 2);
  out.pullup = [bottom, midh, top].map((h, i) => { const j = h.j;
    say(`pullup ${['hang', 'mid', 'top'][i]}: trunk ${r1(h.p.t)}°, elbow bend ${r1(flex(j))}°, chin y ${r1(j.hd[1] + 5)} (bar ${BAR[1]}), COM x ${r1(com(j)[0])}, elbow (${r1(j.ne[0])}, ${r1(j.ne[1])}, ${r1(j.ne[2])}), feet y ${r1(j.nf[1])}`); return h.p; });
}

/* ---- dip ---- */
{
  const H = [95, 80], G = 17;                                    // bars ~1.15 m high
  const legs = t => ({ nl1: -t + 5, nl2: -t - 70, fl1: -t + 5, fl2: -t - 70, nlA: 6, flA: -6, nf: -t + 20, ff: -t + 20 });
  function support(t, y) {
    let o = Object.assign({ x: 92, y, t, ht: -6 }, legs(t));
    const backElbow = (a, b) => (a.e1 < b.e1 ? a : b);
    for (let k = 0; k < 3; k++) {
      const j = fk3(P(o)), a = armIK(j.shN, [H[0], H[1], G], backElbow), b = armIK(j.shF, [H[0], H[1], -G], backElbow);
      Object.assign(o, armsFrom(a, b)); const c = com(fk3(P(o))); o.x += H[0] - c[0];
    }
    const p = P(o), j = fk3(p); return { p, j, reach: len(sub([H[0], H[1], G], j.shN)) };
  }
  const reachFor = f => Math.sqrt(400 + 324 + 720 * C(f * D));
  const keys = [[5, 6], [50, 14], [90, 22]].map(([f, t]) => grid([['y', 60, 120, 0.1]], v => { const s = support(t, v.y);
    return { err: (s.reach - reachFor(f)) ** 2, s }; }).s);
  out.dip = keys.map((s, i) => { const j = s.j;
    say(`dip ${i}: trunk ${s.p.t}°, elbow bend ${r1(flex(j))}°, COM x ${r1(com(j)[0])} (hands ${H[0]}), shoulder y ${r1(j.shN[1])}, lowest foot y ${r1(Math.max(j.nf[1], j.na[1]))}`); return s.p; });
}

/* ---- shrug ---- */
{
  const bar = j => [[0.3, mid(j.nh, j.fh)]];
  out.shrug = [0, 5].map(sh => stand({ sh, na1: 9, na2: 9, naA: 0, fa1: 9, fa2: 9, faA: 0, gz: 15 }, bar, 0, 3).p);
}

/* ---- hip thrust ---- */
{
  const A = { };
  const top = { t: -90, ht: 8, nl1: 90, nl2: 0, fl1: 90, fl2: 0, nlA: 8, flA: -8, nf: 95, ff: 95 };
  let j = fk3(P(Object.assign({}, top, { x: 0, y: 0 })));
  const p0 = shift(Object.assign({}, top, { x: 0, y: 0 }), 0, ANK[1] - j.na[1]);
  j = fk3(p0);
  const contact = t => { const jj = fk3(t), { u, n } = frame(t.t); return add(add(jj.shM, u, -6), n, -5); };
  const C0 = contact(p0);                                         // pivot on the bench edge
  const A0 = [j.na[0], j.na[1]];
  const bottomT = -60;
  const bt = (() => { const o = Object.assign({}, top, { t: bottomT, x: 0, y: 0 });
    const c = contact(P(o)), q = shift(o, C0[0] - c[0], C0[1] - c[1]), jj = fk3(q), Hh = jj.hipN;
    const dx = A0[0] - Hh[0], dy = A0[1] - Hh[1], d = Math.hypot(dx, dy), phi = Math.atan2(dx, dy) / D;
    const al = Math.acos(Math.max(-1, Math.min(1, (26 * 26 + d * d - 23 * 23) / (2 * 26 * d)))) / D, th = phi + al;
    const K = [Hh[0] + 26 * S(th * D), Hh[1] + 26 * C(th * D)], sh = Math.atan2(A0[0] - K[0], A0[1] - K[1]) / D;
    return P(Object.assign({}, q, { nl1: th, nl2: sh, fl1: th, fl2: sh })); })();
  const W = { t: 'bar', at: 'hip', dy: -6 };
  out.hipthrust = [bt, p0].map(p => { const jj = fk3(p), B = L.barAnchor(jj, W);
    const a = armIK(jj.shN, [B[0], B[1], 18]), b = armIK(jj.shF, [B[0], B[1], -18]);
    const q = P(Object.assign({}, p, armsFrom(a, b))), q2 = fk3(q);
    say(`hipthrust t ${p.t}: knee bend ${r1(p.nl1 - p.nl2)}°, hip y ${r1(q2.hipM[1])}, ankle (${r1(q2.na[0])}, ${r1(q2.na[1])}), contact (${r1(contact(q)[0])}, ${r1(contact(q)[1])})`);
    return q; });
  const dx = 100 - fk3(out.hipthrust[1]).hipM[0];
  out.hipthrust = out.hipthrust.map(p => P(Object.assign({}, p, { x: p.x + dx })));
  extra.hipthrust = { bench: { t: 'bench', x: r1(C0[0] + dx - 46), w: 46, y: r1(C0[1]) } };
}

/* ---- face pull ---- */
{
  const keys = [
    j => { const dy = -12; const e = 180 - Math.acos(-dy / 37.7) / D; return { na1: e, na2: e, naA: -6, fa1: e, fa2: e, faA: 6 }; },
    () => ({ na1: 100, na2: 150, naA: 55, fa1: 100, fa2: 150, faA: -55 }),
    () => ({ na1: 92, na2: 180, naA: 90, fa1: 92, fa2: 180, faA: -90 })];
  const res = keys.map(f => stand((j, v) => f(j), () => [], -3, 3, 0));
  out.facepull = res.map(b => b.p);
  res.forEach((b, i) => say(`facepull ${i}: hand (${r1(b.j.nh[0])}, ${r1(b.j.nh[1])}, ${r1(b.j.nh[2])}), elbow y ${r1(b.j.ne[1])} vs shoulder y ${r1(b.j.shN[1])}, head y ${r1(b.j.hd[1])}`));
  extra.facepull = { a: [168, r1(res[0].j.nh[1])] };
}

/* ---- lying leg raise ---- */
{
  const base = { x: 92, y: 132, t: -88, ht: 4, na1: 84, na2: 86, naA: 22, fa1: 84, fa2: 86, faA: -22, nlA: 6, flA: -6 };
  out.lyinglegraise = [98, 180].map(e => P(Object.assign({}, base, { nl1: e, nl2: e, fl1: e, fl2: e, nf: e + 30, ff: e + 30 })));
  const j = fk3(out.lyinglegraise[0]); say(`lyinglegraise low: heel y ${r1(j.na[1])} (floor ${FLOOR}), hands (${r1(j.nh[0])}, ${r1(j.nh[1])})`);
}

/* ---- bent-over row ---- */
{
  const G = 16, bar = j => [[0.3, mid(j.nh, j.fh)]];
  const hangArms = j => { const H = [j.shN[0], j.shN[1] + 37.6, G];
    return armsFrom(armIK(j.shN, H), armIK(j.shF, [H[0], H[1], -G])); };
  /* legs: hips back, soft knees; bar straight below the shoulders, over mid-foot */
  /* lean kept near the cue's 45° */
  const best = grid([['t', 38, 60, 0.5], ['th', -50, 30, 0.5], ['k', 10, 35, 1]], v => {
    const t = v.t;
    let p = place(Object.assign({ t, ht: -25, nl1: v.th, nl2: v.th - v.k, fl1: v.th, fl2: v.th - v.k, nlA: 6, flA: -6, nf: 90, ff: 90 }), ANK), j = fk3(p);
    p = place(Object.assign({}, p, hangArms(j)), ANK); j = fk3(p);
    const c = com(j, bar(j)), bx = (j.nh[0] + j.fh[0]) / 2;
    /* balance needs the centre of mass over the foot (heel ~ankle-3 to toes
       ~ankle+12); technique wants the bar over mid-foot */
    const out = Math.max(0, ANK[0] - 1 - c[0], c[0] - (ANK[0] + 8));
    return { err: 20 * out * out + (bx - MID) ** 2 + 0.1 * (v.k - 20) ** 2 + 0.2 * (t - 45) ** 2, p, j, c };
  });
  const p0 = best.p, j0 = fk3(p0), { u, n } = frame(p0.t);
  const belly = add(add(j0.hipM, u, 9), n, 9);
  const backE = (a, b) => (a.ey < b.ey ? a : b);
  const top = P(Object.assign({}, p0, armsFrom(armIK(j0.shN, [belly[0], belly[1], G], backE), armIK(j0.shF, [belly[0], belly[1], -G], backE))));
  const mh = mid(j0.nh, belly);
  /* as the bar comes back to the belly the hips ease forward a touch so
     the centre of mass stays over the foot (same trunk angle and knees) */
  const rebalance = (q0, Hb) => grid([['d', -12, 12, 0.25]], v => {
    let q = place(Object.assign({}, q0, { nl1: q0.nl1 + v.d, nl2: q0.nl2 + v.d, fl1: q0.fl1 + v.d, fl2: q0.fl2 + v.d }), ANK), j = fk3(q);
    const sh = j.shN, d0 = sub(Hb, j0.shN), H = add(sh, d0);         // same hand path relative to the shoulder
    q = P(Object.assign({}, q, armsFrom(armIK(j.shN, [H[0], H[1], G], backE), armIK(j.shF, [H[0], H[1], -G], backE)))); j = fk3(q);
    const c = com(j, bar(j)); return { err: (c[0] - Math.max(c0, ANK[0] - 1)) ** 2 + 0.01 * v.d * v.d, p: q };
  }).p;
  const c0 = com(j0, bar(j0))[0];
  out.bentrow = [p0, rebalance(p0, [mh[0], mh[1], G]), rebalance(p0, [belly[0], belly[1], G])];
  out.bentrow.forEach((p, i) => { const j = fk3(p); say(`bentrow ${i}: trunk ${p.t}°, knee bend ${r1(p.nl1 - p.nl2)}°, bar x ${r1((j.nh[0] + j.fh[0]) / 2)} (mid-foot ${MID}), elbow bend ${r1(flex(j))}°, elbow (${r1(j.ne[0])}, ${r1(j.ne[1])}), COM x ${r1(com(j, bar(j))[0])}`); });
}

/* ---- upright row ---- */
{
  const bar = j => [[0.25, mid(j.nh, j.fh)]], hi = (a, b) => (a.ey < b.ey ? a : b);
  /* straight arms 9° forward, plane turned 30.5° out: hands at z 15 in front of the thighs (no gz, so all keys match) */
  const bottom = stand({ na1: 9, na2: 9, naA: 30.5, fa1: 9, fa2: 9, faA: -30.5 }, bar, 0, 3);
  const top = stand((j) => { const H = [j.shN[0] + 5, j.shN[1] + 12, 17];
    return armsFrom(armIK(j.shN, H, hi), armIK(j.shF, [H[0], H[1], -17], hi)); }, bar, 0, 3);
  const midk = stand((j) => { const H = [j.shN[0] + 6, j.shN[1] + 24, 16];
    return armsFrom(armIK(j.shN, H, hi), armIK(j.shF, [H[0], H[1], -16], hi)); }, bar, 0, 3);
  out.uprightrow = [bottom, midk, top].map((b, i) => { const j = b.j;
    say(`uprightrow ${i}: hand (${r1(j.nh[0])}, ${r1(j.nh[1])}, ${r1(j.nh[2])}), elbow (${r1(j.ne[0])}, ${r1(j.ne[1])}, ${r1(j.ne[2])}) vs shoulder y ${r1(j.shN[1])}`); return b.p; });
}
/* every key must carry the same optional fields (gz, sh): the motion layer
   blends the fields of the first key, and a missing one turns into NaN */
for (const k in out) for (const f of ['gz', 'sh']) if (out[k].some(p => p[f] != null) && out[k].some(p => p[f] == null)) throw new Error(k + ': ' + f + ' missing on some keys');
for (const k in out) out[k] = L.smooth(out[k]);
console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), null, 1));
console.error('EXTRA ' + JSON.stringify(extra));
