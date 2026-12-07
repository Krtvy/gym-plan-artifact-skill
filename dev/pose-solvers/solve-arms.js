/* Batch E: arm isolation (curl, barbellcurl, hammercurl, pushdown,
   overheadext, lateralraise).  Usage: node dev/pose-solvers/solve-arms.js <skill dir>

   Targets:
   - Curls: elbows at the sides, upper arm still (it may drift ~10° forward
     at the top), elbow from nearly straight (5°) to about 135° (normal
     elbow range is 0-150°; the weight stops a little short). The forearm
     comes up IN FRONT (sagittal plane); hand width via `gz`. Body upright
     and balanced over mid-foot, no swing. Barbell: shoulder-width grip,
     bar in front of the thighs at the bottom. Hammer curl: same path (the
     rig cannot show the neutral wrist).
   - Rope pushdown: slight forward lean, upper arm along the ribs (neutral
     shoulder, as in Maeo 2023), elbow 95° -> fully straight, rope spreads
     at the bottom. Cable from the high pulley.
   - Overhead extension: upper arms near vertical, elbows forward of the
     head and pointing up (Maeo 2023: overhead position grew the triceps
     ~1.4x more than pushdowns), elbow 120° (dumbbell just behind the head) -> 5°.
   - Lateral raise: arm in the scapular plane (30° forward of the side),
     from 16° to 88° (just under shoulder height), soft fixed elbow,
     hands a little below the elbows ("lead with the elbows"). */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, com, place, grid, fmt, D } = L;
const r1 = v => +v.toFixed(1), out = {}, extra = {}, say = (...a) => console.log(...a);
const ANK = [90.5, 139.2], MID = ANK[0] + 3;
const legs = a => ({ nl1: a + 1, nl2: a - 1, fl1: a + 1, fl2: a - 1, nlA: 4, flA: -4, nf: 90, ff: 90 });
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
/* balance a standing pose: lean t (or fixed) and ankle lean a */
function stand(arms, load, t0 = 0, tFree = 4) {
  return grid([['t', t0 - tFree, t0 + tFree, 0.25], ['a', -4, 5, 0.25]], v => {
    const p = place(Object.assign({ t: v.t, ht: arms.ht != null ? arms.ht : -0.3 * v.t }, legs(v.a), arms), ANK), j = fk3(p);
    const c = com(j, load(j));
    return { err: (c[0] - MID) ** 2 + 0.05 * (v.t - t0) ** 2 + 0.02 * v.a * v.a, p, j, c };
  });
}
const both = o => Object.assign({ fa1: o.na1, fa2: o.na2, faA: -o.naA }, o);
const dbs = m => j => [[m, j.nh], [m, j.fh]], barAt = m => j => [[m, mid(j.nh, j.fh)]];
const show = (name, keys) => keys.forEach((b, i) => { const j = b.j;
  say(`${name} ${i}: trunk ${b.v.t}°, hand (${r1(j.nh[0])}, ${r1(j.nh[1])}, ${r1(j.nh[2])}), elbow (${r1(j.ne[0])}, ${r1(j.ne[1])}), shoulder (${r1(j.shN[0])}, ${r1(j.shN[1])}), head (${r1(j.hd[0])}, ${r1(j.hd[1])}), COM x ${r1(b.c[0])}`); });

/* ---- curls: [upper arm elevation, elbow flexion] per key ---- */
const curlKeys = [[0, 5], [4, 70], [12, 135]];
for (const [name, gz, load, e0] of [['curl', 17, dbs(0.1), 0], ['hammercurl', 17, dbs(0.1), 0], ['barbellcurl', 14, barAt(0.3), 9]]) {
  const keys = curlKeys.map(([eu, f], i) => { const e = i === 0 ? e0 : eu;
    return stand(both({ na1: e, na2: e + f, naA: 0, gz }), load); });
  show(name, keys); out[name] = keys.map(b => b.p);
}

/* ---- rope pushdown, lean 12° ---- */
{
  const keys = [[95, 11], [45, 13], [2, 15]].map(([f, gz]) => stand(both({ na1: -4, na2: -4 + f, naA: 0, gz }), () => [], 12, 0));
  show('pushdown', keys); out.pushdown = keys.map(b => b.p);
  extra.pushdown = { a: [r1(keys[0].j.nh[0] + 4), 4] };
}

/* ---- overhead triceps extension, one dumbbell in both hands ---- */
{
  const keys = [[120], [60], [5]].map(([f]) => stand(both({ na1: 168, na2: 168 + f, naA: 0, gz: 2, ht: 0 }), barAt(0.12)));
  show('overheadext', keys); out.overheadext = keys.map(b => b.p);
  const j = keys[0].j, dh = Math.hypot(j.nh[0] - j.hd[0], j.nh[1] - j.hd[1]);
  say(`overheadext bottom: dumbbell centre ${r1(dh)} from head centre (head r ~5, dumbbell r ~6)`);
}

/* ---- lateral raise, scapular plane ---- */
{
  const keys = [16, 52, 88].map(e => stand(both({ na1: e, na2: e - 12, naA: 60 }), dbs(0.05), 4, 2));
  show('lateralraise', keys); out.lateralraise = keys.map(b => b.p);
}
for (const k in out) out[k] = L.smooth(out[k]);
console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), null, 1));
console.error('EXTRA ' + JSON.stringify(extra));
