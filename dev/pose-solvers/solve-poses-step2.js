const fs = require('fs'), vm = require('vm');
const ctx = {Math}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2] + '/assets/rig.js', 'utf8') + ';this.fk3=fk3;this.P=P;', ctx);
const { fk3, P } = ctx;
const r1 = v => Math.round(v * 10) / 10;
const ang = (a, b, c) => { const u=[0,1,2].map(i=>a[i]-b[i]), v=[0,1,2].map(i=>c[i]-b[i]);
  return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/Math.hypot(...u)/Math.hypot(...v))))*180/Math.PI; };
const GROUND = 139;
/* Fixed from gait data: knee flexion and foot angle per key. Free: thigh
   angle per stance key (0..4) and hip height per key (0..3; 4..7 mirror).
   Swing keys 5..7 keep their research thigh angles. Goal: the foot on the
   belt moves back at one steady speed, both feet touch in double support,
   thighs stay close to the gait-data values, hip bob stays small. */
const KNEE = [4, 15, 7, 6, 32, 56, 62, 20], FOOT = [104, 90, 90, 74, 48, 40, 62, 98];
const THIGH0 = [20, 16, 3, -11, -16, -4, 18, 25];
const legPose = (th, y, k) => { const f = (k + 4) % 8;
  return P({ x: 88, y, t: 5, nl1: th[k], nl2: th[k] - KNEE[k], nf: FOOT[k], fl1: th[f], fl2: th[f] - KNEE[f], ff: FOOT[f] }); };
function loss(v) {
  const th = [v[0], v[1], v[2], v[3], v[4], THIGH0[5], THIGH0[6], THIGH0[7]], Y = [v[5], v[6], v[7], v[8]];
  const J = k => fk3(legPose(th, Y[k % 4], k));
  const j0 = J(0), j1 = J(1), j2 = J(2), j3 = J(3);
  // contact points of the near foot: heel(=ankle) k0..k2, toe k1..k4. k4 toe == far toe at k0.
  const heel = [j0.na, j1.na, j2.na], toe = [j1.nf, j2.nf, j3.nf, j0.ff];
  let L = 0;
  for (const p of heel) L += 20 * (p[1] - GROUND) ** 2;
  L += 20 * (j3.nf[1] - GROUND) ** 2 + 20 * (j0.ff[1] - GROUND) ** 2;
  const sp = [heel[0][0] - heel[1][0], heel[1][0] - heel[2][0], toe[0][0] - toe[1][0], toe[1][0] - toe[2][0], toe[2][0] - toe[3][0]];
  const m = sp.reduce((a, b) => a + b) / sp.length;
  for (const s of sp) L += 8 * (s - m) ** 2;
  for (let k = 0; k < 5; k++) L += 0.15 * (th[k] - THIGH0[k]) ** 2;
  L += 0.5 * (Math.max(...Y) - Math.min(...Y) - 2.5) ** 2 * (Math.max(...Y) - Math.min(...Y) > 2.5);
  // swing foot clearance (far leg at keys 1..3 = near at 5..7; near at 5..7 mirrors)
  for (const j of [j1, j2, j3]) for (const p of [j.fan, j.ff]) if (p[1] > GROUND - 1.2) L += 50 * (p[1] - GROUND + 1.2) ** 2;
  return { L, sp, m };
}
let v = [...THIGH0.slice(0, 5), 92.5, 91, 90.1, 89], step = 2, best = loss(v).L;
for (let it = 0; it < 4000 && step > 1e-3; it++) {
  let improved = false;
  for (let i = 0; i < v.length; i++) for (const d of [step, -step]) {
    const w = v.slice(); w[i] += d; const l = loss(w).L;
    if (l < best) { best = l; v = w; improved = true; }
  }
  if (!improved) step /= 2;
}
const th = [v[0], v[1], v[2], v[3], v[4], THIGH0[5], THIGH0[6], THIGH0[7]].map(r1), Y = v.slice(5).map(r1);
const res = loss([...th.slice(0, 5), ...Y]);
console.log('thighs', th, 'hipY', Y, 'belt speeds', res.sp.map(r1), 'loss', r1(res.L));
const ARM = k => { const c = Math.cos(2 * Math.PI * k / 8); const up = -15 * c + 2, flex = 24 - 10 * c; return [r1(up), r1(up + flex)]; };
const walk = [];
for (let k = 0; k < 8; k++) {
  const f = (k + 4) % 8, a = ARM(k), b = ARM(k + 4);
  const p = { x: 88, y: Y[k % 4], t: 5, ht: -2, nl1: th[k], nl2: r1(th[k] - KNEE[k]), nf: FOOT[k],
    fl1: th[f], fl2: r1(th[f] - KNEE[f]), ff: FOOT[f], na1: a[0], na2: a[1], fa1: b[0], fa2: b[1] };
  const j = fk3(P(p));
  console.log(`k${k} lowest foot y=${r1(Math.max(j.na[1], j.nf[1], j.fan[1], j.ff[1]))} kneeNear=${r1(ang(j.hipN, j.nk, j.na))}° kneeFar=${r1(ang(j.hipF, j.fkn, j.fan))}° swingToeY=${r1(k < 4 ? j.ff[1] : j.nf[1])}`);
  walk.push('P({ ' + Object.entries(p).map(([a, b]) => `${a}: ${b}`).join(', ') + ' })');
}
/* Bench bottom, second try: softer forearm-vertical weight. */
const base = { x: 96, y: 112, t: -88, ht: 8, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 };
const J0 = fk3(P(base)), S = J0.shN;
let bb = null;
for (let a1 = -200; a1 <= 0; a1 += 1) for (let az = -140; az <= -60; az += 1) for (let a2 = -200; a2 <= -100; a2 += 1) {
  const j = fk3(P(Object.assign({}, base, { na1: a1, naA: az, na2: a2 }))), h = j.nh, e = j.ne;
  const c = 4 * (h[2] - 25) ** 2 + 3 * (h[0] - S[0] - 9) ** 2 + 2 * (h[1] - 100.6) ** 2 + 0.15 * (e[0] - h[0]) ** 2 + 0.05 * (ang(j.shN, e, h) - 77) ** 2;
  if (!bb || c < bb.c) bb = { c, a1, az, a2, j };
}
console.log(`bench bottom v2: a1=${bb.a1} az=${bb.az} a2=${bb.a2} hand=${bb.j.nh.map(r1)} elbowPos=${bb.j.ne.map(r1)} elbow=${r1(ang(bb.j.shN, bb.j.ne, bb.j.nh))}° forearmTiltX=${r1(bb.j.ne[0]-bb.j.nh[0])}`);
const old = JSON.parse(fs.readFileSync(__dirname + '/solved-poses.json'));
fs.writeFileSync(__dirname + '/solved-poses.json', JSON.stringify(Object.assign(old, { walk, benchBottom2: `na1: ${bb.a1}, na2: ${bb.a2}, naA: ${bb.az}` }), null, 1));
console.log(old.bench.join('\n'));
