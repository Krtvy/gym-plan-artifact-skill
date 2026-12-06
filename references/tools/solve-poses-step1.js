const fs = require('fs'), vm = require('vm');
const ctx = {Math, console}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2] + '/assets/rig.js', 'utf8') + ';this.fk3=fk3;this.P=P;', ctx);
const { fk3, P } = ctx;
const r1 = v => Math.round(v * 10) / 10;
const ang = (a, b, c) => { const u=[0,1,2].map(i=>a[i]-b[i]), v=[0,1,2].map(i=>c[i]-b[i]);
  return Math.acos((u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/Math.hypot(...u)/Math.hypot(...v))*180/Math.PI; };

/* WALK: 8 keys. Per leg: [thigh elevation, knee flexion, foot elevation].
   0 contact, 1 down, 2 passing, 3 up (heel rise), 4 pre-swing,
   5 toe-off, 6 mid-swing, 7 terminal swing. Shin = thigh - knee flexion,
   so the knee can only ever bend the human way. */
const LEG = [ [20, 4, 104], [16, 15, 90], [3, 7, 90], [-11, 6, 74],
              [-16, 32, 48], [-4, 56, 40], [18, 62, 62], [25, 20, 98] ];
const ARM = k => { const c = Math.cos(2 * Math.PI * k / 8);
  const up = -15 * c + 2, flex = 24 - 10 * c; return [up, up + flex]; };
const walk = [];
for (let k = 0; k < 8; k++) {
  const n = LEG[k], f = LEG[(k + 4) % 8], a = ARM(k), b = ARM(k + 4);
  const pose = P({ x: 88, y: 90, t: 5, ht: -2,
    nl1: n[0], nl2: n[0] - n[1], nf: n[2], fl1: f[0], fl2: f[0] - f[1], ff: f[2],
    na1: r1(a[0]), na2: r1(a[1]), fa1: r1(b[0]), fa2: r1(b[1]) });
  const j = fk3(pose), low = Math.max(j.na[1], j.nf[1], j.fan[1], j.ff[1]);
  pose.y = r1(pose.y + 139 - low);
  const j2 = fk3(pose);
  walk.push(pose);
  console.log(`walk k${k} hipY=${pose.y} nearAnkle=${j2.na.slice(0,2).map(r1)} nearToe=${j2.nf.slice(0,2).map(r1)} farAnkle=${j2.fan.slice(0,2).map(r1)} farToe=${j2.ff.slice(0,2).map(r1)} kneeNear=${r1(ang(j2.hipN,j2.nk,j2.na))}° kneeFar=${r1(ang(j2.hipF,j2.fkn,j2.fan))}°`);
}

/* BENCH: grid-search IK. Hand z fixed (grip on the bar). Bottom: bar on the
   lower chest, elbow about 77°, forearm close to vertical in side view.
   Lockout: arm straight over the shoulder. Middle: halfway. */
const base = { x: 96, y: 112, t: -88, ht: 8, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 };
const J0 = fk3(P(base)), S = J0.shN;
const chestY = x => { const hip = J0.hipM, sh = J0.shM, t = (hip[0] - x) / (hip[0] - sh[0]);
  const W = [8.2, 7.4, 9.6, 8.8], AT = [0, .36, .74, 1];
  let w = W[3]; for (let i = 0; i < 3; i++) if (t >= AT[i] && t <= AT[i + 1]) w = W[i] + (W[i+1]-W[i]) * (t - AT[i]) / (AT[i+1]-AT[i]);
  return hip[1] + (sh[1] - hip[1]) * t - w; };
const HZ = 25;
function solve(tg) {
  let best = null;
  for (let a1 = -200; a1 <= 0; a1 += 1) for (let az = -140; az <= -60; az += 1) for (let a2 = -200; a2 <= -100; a2 += 1) {
    const j = fk3(P(Object.assign({}, base, { na1: a1, naA: az, na2: a2 }))), h = j.nh, e = j.ne;
    let c = 4 * (h[2] - HZ) ** 2;
    if (tg.straight) c += 2 * (a1 - a2) ** 2 + 3 * (h[0] - S[0] - tg.dx) ** 2;
    else c += 3 * (h[0] - S[0] - tg.dx) ** 2 + 2 * (h[1] - tg.y) ** 2 + 0.6 * (e[0] - h[0]) ** 2
            + 0.05 * (ang(j.shN, e, h) - tg.elbow) ** 2;
    if (!best || c < best.c) best = { c, a1, az, a2, j };
  }
  return best;
}
const bottomY = chestY(S[0] + 9) - 0.6;
const keys = [ solve({ straight: true, dx: 0 }),
               solve({ dx: 5, y: (bottomY + S[1] - 36) / 2 + 2, elbow: 118 }),
               solve({ dx: 9, y: bottomY, elbow: 77 }) ];
const bench = keys.map((k, i) => { const j = k.j;
  console.log(`bench ${['lockout','middle','bottom'][i]}: hand=${j.nh.map(r1)} elbowPos=${j.ne.map(r1)} elbow=${r1(ang(j.shN, j.ne, j.nh))}° chestSurfaceY=${r1(chestY(j.nh[0]))} shoulder=${S.map(r1)}`);
  return P(Object.assign({}, base, { na1: k.a1, na2: k.a2, naA: k.az, fa1: k.a1, fa2: k.a2, faA: -k.az })); });
const fmt = (p, ks) => 'P({ ' + ks.map(k => `${k}: ${p[k]}`).join(', ') + ' })';
fs.writeFileSync(__dirname + '/solved-poses.json', JSON.stringify({
  walk: walk.map(p => fmt(p, ['x','y','t','ht','nl1','nl2','nf','fl1','fl2','ff','na1','na2','fa1','fa2'])),
  bench: bench.map(p => fmt(p, ['x','y','t','ht','na1','na2','naA','fa1','fa2','faA','nl1','nl2','fl1','fl2','nlA','flA','nf','ff'])) }, null, 1));
