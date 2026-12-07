/* Batch D: pulls (latpulldown, row, onearmrow).
   Usage: node dev/pose-solvers/solve-pulls.js <skill dir>

   Research and coaching targets (the evidence here is mostly coaching
   consensus; see the batch notes):
   - Lat pulldown, front: thighs under the pad, grip about 1.5x shoulder
     width, slight lean back (sources give 10-30°; we go 8° at the top to 18°
     at the bottom). Bar pulled to the upper chest, forearms vertical under
     the bar, elbows down and out; arms straight (not locked) at the top.
     Front pulldowns over behind-the-neck (similar lat activity, safer
     shoulder: Signorile 2002, Lusk 2010).
   - Seated cable row: sit tall, knees soft, chest over the hips at the
     finish (small forward lean at the stretch only), close neutral grip,
     handle to the belly button, elbows close and behind the body.
   - One-arm dumbbell row: knee and same-side hand on a flat bench (top at
     ~44 cm), other foot on the floor, back nearly flat, working arm hangs
     straight, then rows to the hip: upper arm along the body, elbow close,
     forearm vertical at the top. */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, armIK, grid, fmt, D } = L;
const r1 = v => +v.toFixed(1), out = {}, extra = {}, say = (...a) => console.log(...a);
const S = Math.sin, C = Math.cos;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]);
const norm = a => { const m = Math.hypot(...a); return a.map(v => v / m); }, len = a => Math.hypot(...a);
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / len(a) / len(b)))) / D;
const frame = t => ({ u: [S((180 - t) * D), C((180 - t) * D), 0], n: [S((90 - t) * D), C((90 - t) * D), 0] });
const nearest = E => (a, b) => (Math.hypot(a.ex - E[0], a.ey - E[1]) < Math.hypot(b.ex - E[0], b.ey - E[1]) ? a : b);
/* armIK picks by elbow height; give it the elbow x too for "nearest" picks */
function ik(Sh, H, E) {
  const both = []; armIK(Sh, H, (a, b) => { both.push(a, b); return a; });
  for (const s of both) { const az = s.az * D; s.ex = Sh[0] + 20 * S(s.e1 * D) * C(az); }
  return E ? nearest(E)(both[0], both[1]) : (both[0].ey > both[1].ey ? both[0] : both[1]);
}
const armsTo = (j, Hn, Hf, En, Ef) => { const a = ik(j.shN, Hn, En), b = ik(j.shF, Hf, Ef);
  return { na1: a.e1, na2: a.e2, naA: a.az, fa1: b.e1, fa2: b.e2, faA: b.az }; };
const flexAt = (j, s = 'N') => { const sh = j['sh' + s], e = s === 'N' ? j.ne : j.fe, h = s === 'N' ? j.nh : j.fh;
  return 180 - ang(sub(sh, e), sub(h, e)); };

/* ---- lat pulldown ---- */
{
  const seat = { x: 86, y: 104, nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10, nf: 100, ff: 100 };
  const G = 22;
  const bottom = (() => { const o = Object.assign({ t: -18, ht: 4 }, seat), j = fk3(P(o)), { n } = frame(o.t);
    const f = (j.shM[0] + n[0] * 6.5) - j.shN[0];                   // bar touches the upper chest
    const ey = Math.sqrt(400 - f * f - (G - 12) ** 2);
    const En = [j.shN[0] + f, j.shN[1] + ey, G], Hn = add(En, [0, -18, 0]);
    return Object.assign(o, armsTo(j, Hn, [Hn[0], Hn[1], -G], En, [En[0], En[1], -G])); })();
  const top = (() => { const o = Object.assign({ t: -8, ht: -4 }, seat), j = fk3(P(o)), f = 4;
    const Hn = [j.shN[0] + f, j.shN[1] - Math.sqrt(37.7 ** 2 - f * f - (G - 12) ** 2), G];
    return Object.assign(o, armsTo(j, Hn, [Hn[0], Hn[1], -G])); })();
  const jb = fk3(P(bottom)), jt = fk3(P(top));
  const mid = (() => { const o = Object.assign({ t: -13, ht: 0 }, seat), j = fk3(P(o));
    const Hn = [(jb.nh[0] + jt.nh[0]) / 2, (jb.nh[1] + jt.nh[1]) / 2, G], En = [(jb.ne[0] + jt.ne[0]) / 2, (jb.ne[1] + jt.ne[1]) / 2];
    return Object.assign(o, armsTo(j, Hn, [Hn[0], Hn[1], -G], En, En)); })();
  out.latpulldown = [top, mid, bottom].map(P);
  out.latpulldown.forEach((p, i) => { const j = fk3(p); say(`pulldown ${['top', 'mid', 'bottom'][i]}: elbow bend ${r1(flexAt(j))}°, bar (${r1(j.nh[0])}, ${r1(j.nh[1])}) shoulder y ${r1(j.shN[1])}, elbow (${r1(j.ne[0])}, ${r1(j.ne[1])}, ${r1(j.ne[2])})`); });
  extra.latpulldown = { a: [r1(jt.nh[0] + 1), 4] };
}

/* ---- seated cable row ---- */
{
  const seat = { x: 78, y: 120, nl1: 70, nl2: 55, fl1: 66, fl2: 51, nlA: 10, flA: -10, nf: 100, ff: 100 };
  const Z = 3;
  const fin = (() => { const o = Object.assign({ t: -4, ht: 0 }, seat), j = fk3(P(o)), { u, n } = frame(o.t);
    const Hn = add(add(j.hipM, u, 9), n, 9); Hn[2] = Z;          // handle at the belly button
    const behind = [j.shN[0] - 15, j.shN[1] + 14];
    return { o: Object.assign(o, armsTo(j, Hn, [Hn[0], Hn[1], -Z], behind, behind)), Hn }; })();
  const Y = fin.Hn[1];                                          // cable runs level at this height
  const str = (() => { const o = Object.assign({ t: 12, ht: -4 }, seat), j = fk3(P(o)), dy = Y - j.shN[1];
    const Hn = [j.shN[0] + Math.sqrt(37.7 ** 2 - dy * dy - (12 - Z) ** 2), Y, Z];
    return Object.assign(o, armsTo(j, Hn, [Hn[0], Hn[1], -Z])); })();
  const js = fk3(P(str)), jf = fk3(P(fin.o));
  const mid = (() => { const o = Object.assign({ t: 4, ht: -2 }, seat), j = fk3(P(o));
    const Hn = [(js.nh[0] + jf.nh[0]) / 2, Y, Z], E = [(js.ne[0] + jf.ne[0]) / 2 - 3, (js.ne[1] + jf.ne[1]) / 2];
    return Object.assign(o, armsTo(j, Hn, [Hn[0], Hn[1], -Z], E, E)); })();
  out.row = [str, mid, fin.o].map(P);
  out.row.forEach((p, i) => { const j = fk3(p); say(`row ${['stretch', 'mid', 'finish'][i]}: trunk ${p.t}°, elbow bend ${r1(flexAt(j))}°, handle (${r1(j.nh[0])}, ${r1(j.nh[1])}), elbow x ${r1(j.ne[0])} vs shoulder x ${r1(j.shN[0])}`); });
  extra.row = { a: [188, r1(Y)] };
}

/* ---- one-arm dumbbell row (near arm works; far knee and far hand on the bench) ---- */
{
  const TOP = 118;                                              // bench top, ~44 cm
  /* the standing leg must reach the floor with a soft knee (hip-to-ankle
     <= 47.5, about 20° of knee bend), so the bench thigh tilts forward */
  const best = grid([['t', 72, 88, 0.5], ['k', -8, 40, 0.5], ['fa', -10, 30, 0.5]], v => {
    const o = { x: 0, y: 0, t: v.t, ht: -10, fl1: v.k, fl2: -90, ff: 0, fa1: v.fa, fa2: v.fa, faA: -4 };
    const j = fk3(P(o)), kneeY = j.fkn[1] + 3.5, handY = j.fh[1] + 2;
    const hipY = j.hipN[1] + (TOP - kneeY), reachErr = Math.max(0, Math.hypot(6, 139.2 - hipY) - 47.5);
    return { err: (kneeY - handY) ** 2 * 50 + 200 * reachErr ** 2 + (v.t - 82) ** 2 + 0.05 * v.k * v.k + 0.1 * v.fa * v.fa, kneeY, j };
  });
  const v = best.v, dy = TOP - best.kneeY;
  const base = { x: 0, y: dy, t: v.t, ht: -10, fl1: v.k, fl2: -90, flA: -4, ff: 0, fa1: v.fa, fa2: v.fa, faA: -4 };
  /* near foot planted beside the bench, a little behind the hip, knee soft */
  const j0 = fk3(P(Object.assign({}, base, { nl1: 0, nl2: 0 }))), H = j0.hipN, A = [H[0] - 6, 139.2];
  const d = Math.hypot(A[0] - H[0], A[1] - H[1]), phi = Math.atan2(A[0] - H[0], A[1] - H[1]) / D;
  const al = Math.acos(Math.min(1, (26 * 26 + d * d - 23 * 23) / (2 * 26 * d))) / D, th = phi + al;
  const K = [H[0] + 26 * S(th * D), H[1] + 26 * C(th * D)], sh = Math.atan2(A[0] - K[0], A[1] - K[1]) / D;
  Object.assign(base, { nl1: th, nl2: sh, nlA: 8, nf: 90 });
  const j = fk3(P(base)), { u, n } = frame(base.t);
  const hang = (() => { const Hn = [j.shN[0] + 2, j.shN[1] + 37.7, 13]; return Object.assign({}, base, armsTo(j, Hn, j.fh)); })();
  const Et = add(j.shN, norm(add(u.map(x => -x * C(15 * D)), n.map(x => -x * S(15 * D)))), 20); Et[2] = 13;
  const Ht = add(Et, [0, 18, 0]);
  const top = Object.assign({}, base, armsTo(j, Ht, j.fh, Et));
  const jh = fk3(P(hang)), jt = fk3(P(top));
  const Hm = [(jh.nh[0] + jt.nh[0]) / 2, (jh.nh[1] + jt.nh[1]) / 2, 13], Em = [(jh.ne[0] + jt.ne[0]) / 2 - 4, (jh.ne[1] + jt.ne[1]) / 2 - 3];
  const mid = Object.assign({}, base, armsTo(j, Hm, j.fh, Em));
  /* shift the whole scene so the hips sit near x 88 */
  const sx = 88 - j.hipM[0];
  out.onearmrow = [hang, mid, top].map(o => P(Object.assign(o, { x: o.x + sx })));
  const jj = fk3(out.onearmrow[0]);
  const x0 = r1(jj.fkn[0] - 26), x1 = r1(jj.fh[0] + 7);
  /* the pad sits under the far knee and hand only (centre z -11, edge at
     z +5), so the working arm and dumbbell hang clear beside it */
  extra.onearmrow = { bench: { t: 'bench', x: x0, w: r1(x1 - x0), y: TOP, z: -11 } };
  out.onearmrow.forEach((p, i) => { const q = fk3(p); say(`onearmrow ${['hang', 'mid', 'top'][i]}: trunk ${p.t}°, elbow bend ${r1(flexAt(q))}°, hand (${r1(q.nh[0])}, ${r1(q.nh[1])}), elbow (${r1(q.ne[0])}, ${r1(q.ne[1])}, ${r1(q.ne[2])}), hip (${r1(q.hipN[0])}, ${r1(q.hipN[1])}); far knee y ${r1(q.fkn[1])}, far hand y ${r1(q.fh[1])}, far shin end x ${r1(q.fan[0])}, near ankle (${r1(q.na[0])}, ${r1(q.na[1])})`); });
}
for (const k in out) out[k] = L.smooth(out[k]);
console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), null, 1));
console.error('EXTRA ' + JSON.stringify(extra));
