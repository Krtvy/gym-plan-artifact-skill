/* Usage: node dev/pose-solvers/solve-kbswing.js <skill dir>   (prints solved key poses for ANIMS) */
/* Solve kettlebell swing key poses (hardstyle two-hand swing): ankles fixed,
   straight arms, both hands on the handle (gz 2), whole-body balance over
   mid-foot. Hike: hips back, soft knees, shins near vertical, forearms on the
   inner thighs. Connect: upright, arms against the body. Float: standing
   tall, glutes locked, arms straight out at chest height. */
const fs = require('fs'), vm = require('vm'); const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2] + '/assets/rig.js', 'utf8') + ';this.fk3=fk3;this.P=P;', ctx);
const { fk3, P } = ctx, D = Math.PI / 180;
const ANK = [90.5, 139.2], MID = ANK[0] + 3, GZ = 2;
function build(t, k, ht, a, el) {
  const legs = { nl1: a, nl2: a - k, fl1: a, fl2: a - k, nlA: 6, flA: -6, nf: 90, ff: 90 };
  const arms = { na1: el, na2: el, naA: 0, fa1: el, fa2: el, faA: 0, gz: GZ };
  const p0 = P({ x: 0, y: 0, t, ht, ...legs, ...arms }), j0 = fk3(p0);
  return P({ x: ANK[0] - j0.na[0], y: ANK[1] - j0.na[1], t, ht, ...legs, ...arms });
}
const m = (a, b) => (a[0] + b[0]) / 2;
/* centre of mass x: rough segment masses (Winter's tables), bell 15 % */
function comX(j) {
  const parts = [[0.50, m(j.hipM, j.shM)], [0.08, j.hd[0]], [0.05, m(j.shN, j.nh)], [0.05, m(j.shF, j.fh)],
    [0.10, m(j.hipN, j.nk)], [0.10, m(j.hipF, j.fkn)], [0.05, m(j.nk, j.na)], [0.05, m(j.fkn, j.fan)], [0.15, j.nh[0]]];
  return parts.reduce((s, [w, x]) => s + w * x, 0) / parts.reduce((s, [w]) => s + w, 0);
}
const KEYS = {
  hike:    { t: [50, 72], k: 20, ht: -14, el: [-60, 0], a: [8, 34], tgt: j => [j.hipN[0] + 0.5 * (j.nk[0] - j.hipN[0]), j.hipN[1] + 0.5 * (j.nk[1] - j.hipN[1])] },
  connect: { t: [4, 16], k: 8, ht: -4, el: [-15, 10], a: [0, 16], tgt: j => [j.hipN[0] + 3, j.hipN[1] + 7] },
  float:   { t: [-6, 3], k: 2, ht: 0, el: [80, 92], a: [-4, 8], tgt: j => [null, j.shM[1] + 2] } };
const out = {};
for (const [name, K] of Object.entries(KEYS)) {
  let best = null;
  for (let t = K.t[0]; t <= K.t[1]; t += 1) for (let a = K.a[0]; a <= K.a[1]; a += 0.5) for (let el = K.el[0]; el <= K.el[1]; el += 1) {
    const p = build(t, K.k, K.ht, a, el), j = fk3(p), [tx, ty] = K.tgt(j);
    const shin = a - K.k, shinPen = shin < -4 ? -4 - shin : shin > 6 ? shin - 6 : 0;
    const err = (comX(j) - MID) ** 2 * 4 + (tx == null ? 0 : (j.nh[0] - tx) ** 2) + (j.nh[1] - ty) ** 2 + 4 * shinPen ** 2;
    if (!best || err < best.err) best = { err, p, j, t, a, el };
  }
  const { p, j } = best, r1 = v => +v.toFixed(1);
  console.log(`${name}: torso ${best.t}°, shin ${r1(best.a - K.k)}°, arms ${best.el}°, COM x ${r1(comX(j))} (mid-foot ${MID}), hands (${r1(j.nh[0])}, ${r1(j.nh[1])}, z ${r1(j.nh[2])}), hip ${r1(p.x)}, ankle (${r1(j.na[0])}, ${r1(j.na[1])})`);
  const keys = ['x', 'y', 't', 'ht', 'na1', 'na2', 'naA', 'fa1', 'fa2', 'faA', 'gz', 'nl1', 'nl2', 'fl1', 'fl2', 'nlA', 'flA', 'nf', 'ff'];
  out[name] = `P({ ${keys.map(k2 => `${k2}: ${+p[k2].toFixed(1)}`).join(', ')} })`;
}
console.log([out.hike, out.connect, out.float].join(',\n'));
