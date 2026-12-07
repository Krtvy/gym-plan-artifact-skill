/* Usage: node dev/pose-solvers/solve-rdl.js <skill dir>   (prints solved key poses for ANIMS) */
/* Solve RDL key poses: ankles fixed, soft knees, hips back, arms hanging,
   bar over mid-foot AND touching the front of the legs. Overhand grip just
   outside the thighs (hand z = ±17). */
const fs = require('fs'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2] + '/assets/rig.js', 'utf8') + ';this.fk3=fk3;this.P=P;this.BASE=BASE;', ctx);
const { fk3, P } = ctx;
const D = Math.PI / 180;
const ANK = [90.5, 139.2], MID = ANK[0] + 3;          // standing ankle; mid-foot ~3 ahead
const HAND_Z = 17, SH_Z = 12, ARM = 38;
const lat = (HAND_Z - SH_Z) / ARM;
const R = { thigh: s => 7.4 - 2 * s, shin: s => 5.0 - 1.4 * s };   // front-surface half-widths
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const s = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return [Math.hypot(p[0] - a[0] - dx * s, p[1] - a[1] - dy * s), s];
}
function build(t, k, ht, a, f) {
  const el = Math.asin(f) / D;
  const legs = { nl1: a, nl2: a - k, fl1: a, fl2: a - k, nlA: 3, flA: -3, nf: 90, ff: 90 };
  const arms = { na1: el, na2: el, naA: 0, fa1: el, fa2: el, faA: 0, gz: HAND_Z };
  let p = P({ x: 0, y: 0, t, ht, ...legs, ...arms });
  const j0 = fk3(p);
  p = P({ x: ANK[0] - j0.na[0], y: ANK[1] - j0.na[1], t, ht, ...legs, ...arms });
  return p;
}
function score(t, k, ht, a, f, tgt) {
  const p = build(t, k, ht, a, f), j = fk3(p), h = j.nh;
  const [d1, s1] = segDist(h, j.hipN, j.nk), [d2, s2] = segDist(h, j.nk, j.na);
  const gap = Math.min(d1 - R.thigh(s1), d2 - R.shin(s2)) - 2.2;    // bar touches the legs
  const shin = a - k, shinPen = shin < -4 ? -4 - shin : shin > 6 ? shin - 6 : 0;  // shins ~vertical
  const ty = tgt(j), hy = h[1] - ty;                                   // bar height on the leg
  return { p, j, gap, barX: h[0], err: (h[0] - MID) ** 2 + 3 * gap * gap + 0.3 * hy * hy + 4 * shinPen * shinPen };
}
/* [torso range, knee bend, head, where the bar should be] */
const KEYS = [
  [[2, 6], 5, 0, j => j.hipN[1] + 6],                                   // top: bar at the top of the thighs
  [[25, 55], 13, -6, j => j.hipN[1] + 0.62 * (j.nk[1] - j.hipN[1])],   // halfway: bar near the knees
  [[50, 82], 22, -12, j => j.nk[1] + 0.3 * (j.na[1] - j.nk[1])] ];      // bottom: bar just below the knees
const out = [];
for (const [[t0, t1], k, ht, tgt] of KEYS) {
  let best = null;
  for (let t = t0; t <= t1; t += 1) for (let a = k - 6; a <= k + 8; a += 0.5) for (let f = -0.32; f <= 0.15; f += 0.01) {
    const r = score(t, k, ht, a, f, tgt); if (!best || r.err < best.err) best = { ...r, a, f, t };
  }
  const j = best.j, r1 = v => +v.toFixed(1);
  console.log(`torso ${best.t}° knee ${k}°: shin ${r1(best.a - k)}°, arms ${r1(Math.asin(best.f) / D)}° from vertical, hip (${r1(best.p.x)}, ${r1(best.p.y)}), bar x ${r1(best.barX)} vs mid-foot ${MID}, gap ${r1(best.gap)}, bar y ${r1(j.nh[1])} (hip ${r1(j.hipN[1])}, knee ${r1(j.nk[1])}), ankle (${r1(j.na[0])}, ${r1(j.na[1])}), hands z ${r1(j.nh[2])}/${r1(j.fh[2])}`);
  const p = best.p, keys = ['x', 'y', 't', 'ht', 'na1', 'na2', 'naA', 'fa1', 'fa2', 'faA', 'gz', 'nl1', 'nl2', 'fl1', 'fl2', 'nlA', 'flA', 'nf', 'ff'];
  out.push(`P({ ${keys.map(k2 => `${k2}: ${+p[k2].toFixed(1)}`).join(', ')} })`);
}
console.log(out.join(',\n'));
