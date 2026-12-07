/* Batch B: leg machines (legpress, legext, legcurl).
   Usage: node dev/pose-solvers/solve-leg-machines.js <skill dir>

   Research targets:
   - 45° leg press: back on the pad, hips stay down, feet flat on the plate
     (the plate is square to the 45° rail, so the feet never rotate). Lower
     to about 90° of knee bend (Escamilla 2001: knee forces rise with depth),
     press to soft knees (about 10°). The ankle travels in a straight line up
     the rail; a middle key keeps the blend on that line.
   - Leg extension: back on the pad, thigh still on the seat, knee on the
     machine's pivot, pad on the front of the lower shin. Knee 90° -> 0°
     (the full machine range; Graves 1989 trained 120-60 and 60-0 arcs).
     Ankle stays neutral (toes pulled up).
   - Prone leg curl: face down, hips bent about 30° by the angled bench and
     kept down (Maeo 2021: prone machine, hip ~30°, knee 0-90°). Pad on the
     back of the lower leg; ankle neutral; hands on the front handles. */
const L = require('../../scripts/pose-tools/solve-lib')(process.argv[2] || '.');
const { fk3, P, armIK, grid, fmt, kneeFlex, D } = L;
const r1 = v => +v.toFixed(1), out = {}, say = (...a) => console.log(...a);
const S = Math.sin, C = Math.cos;
/* 2-link leg IK, hip H to ankle A; the knee bends to the front/top side */
function legIK(H, A) {
  const dx = A[0] - H[0], dy = A[1] - H[1], d = Math.hypot(dx, dy);
  const phi = Math.atan2(dx, dy) / D, a = Math.acos((26 * 26 + d * d - 23 * 23) / (2 * 26 * d)) / D;
  const th = phi + a, K = [H[0] + 26 * S(th * D), H[1] + 26 * C(th * D)];
  return { th, sh: Math.atan2(A[0] - K[0], A[1] - K[1]) / D };
}
const unwrap = (v, ref) => v + 360 * Math.round((ref - v) / 360);
const hipFlex = (t, th) => { const tor = 180 - t; let d = Math.abs(unwrap(th, tor) - tor); return 180 - d; };

/* ---- 45° leg press ---- */
{
  const H = [76, 112], t = -56, U = [S(135 * D), C(135 * D)], N = [-U[1], U[0]];  // rail dir, normal
  const AR = { na1: -15, na2: 25, fa1: -19, fa2: 21 };
  const dist = f => Math.sqrt(26 * 26 + 23 * 23 + 2 * 26 * 23 * C(f * D));          // hip-ankle at knee flex f
  const key = (h, f) => { const d = dist(f), s = Math.sqrt(d * d - h * h);
    const A = [H[0] + N[0] * h + U[0] * s, H[1] + N[1] * h + U[1] * s], k = legIK(H, A);
    return { A, th: k.th, sh: k.sh }; };
  /* Where the feet sit on the plate (rail offset h) trades hip bend for
     ankle bend: feet high = more hip, feet low = more ankle. Solve for the
     middle of the plate: ankle bend at the bottom about 25° (normal range
     20-35°) and hip bend about 125°. The back pad is set 34° above horizontal (t -56):
     with the plate square to a 45° rail, a more upright back forces the
     hips past 135° at a 90° knee, which rounds the lower back. */
  const df = k => 225 - k.sh - 90;
  const best = grid([['h', -20, 14, 0.25]], v => {
    const b = key(v.h, 90); if (!(b.th > 0)) return null;
    return { err: (df(b) - 25) ** 2 + 0.5 * (hipFlex(t, b.th) - 125) ** 2 };
  });
  const h = best.v.h;
  out.legpress = [90, 50, 10].map(f => { const k = key(h, f);
    const o = { x: H[0], y: H[1], t, ht: 6, nl1: k.th, nl2: k.sh, fl1: k.th, fl2: k.sh, nlA: 10, flA: -10, nf: 225, ff: 225 };
    /* hands on the side handles, level with the hips */
    const j0 = fk3(P(Object.assign({}, o, AR))), G = [H[0] + 4, H[1] + 2];
    const n = armIK(j0.shN, [G[0], G[1], 17]), fa = armIK(j0.shF, [G[0], G[1], -17]);
    const p = P(Object.assign(o, { na1: n.e1, na2: n.e2, naA: n.az, fa1: fa.e1, fa2: fa.e2, faA: fa.az }));
    const j = fk3(p);
    say(`legpress knee ${f}°: knee ${r1(kneeFlex(j.hipN, j.nk, j.na))}°, hip flexion ${r1(hipFlex(t, k.th))}°, ankle dorsiflexion ${r1(225 - k.sh - 90)}°, ankle (${r1(k.A[0])}, ${r1(k.A[1])}), rail offset ${h}`);
    return p; });
}

/* ---- leg extension ---- */
{
  const t = -10, th = 86, AR = { na1: 25, na2: 40, fa1: 20, fa2: 35 };
  out.legext = [90, 0].map(f => { const sh = th - f;
    const p = P(Object.assign({ x: 86, y: 104, t, ht: 4, nl1: th, nl2: sh, fl1: th, fl2: sh, nlA: 8, flA: -8, nf: sh + 90, ff: sh + 90 }, AR));
    const j = fk3(p); say(`legext: knee ${r1(kneeFlex(j.hipN, j.nk, j.na))}°, hip flexion ${r1(hipFlex(t, th))}°`); return p; });
}

/* ---- prone leg curl (head toward +x) ---- */
{
  const th = -78, t = 108, H = [78, 104];          // thighs 12° down to the knees, torso 18° down to the head
  const base = { x: H[0], y: H[1], t, ht: -22, nl1: th, fl1: th, nlA: 4, flA: -4, na1: 0, na2: 0, fa1: 0, fa2: 0 };
  const j = fk3(P(Object.assign({}, base, { nl2: th, fl2: th, nf: th + 90, ff: th + 90 })));
  const n = (a, b, o) => { const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy); return [-dy / m * o, dx / m * o]; };
  /* pad top under the body: knee end, hip hump, head end (6.5 below the joints) */
  const K = j.nk, Hm = j.hipM, Sm = j.shM, dn = (p, q) => { const v = n(p, q, 6.5); return v[1] < 0 ? [-v[0], -v[1]] : v; };
  const a = dn(K, Hm), b = dn(Hm, Sm);
  const pts = [[K[0] + 3 + a[0], K[1] + a[1]], [Hm[0] + (a[0] + b[0]) / 2, Hm[1] + (a[1] + b[1]) / 2], [Sm[0] + 6 + b[0], Sm[1] + b[1]]].map(v => v.map(r1));
  const HND = [pts[2][0] - 2, pts[2][1] + 6];        // handles just under the front of the pad
  const keys = [0, 45, 90].map(f => {
    const sh = th - f, o = Object.assign({}, base, { nl2: sh, fl2: sh, nf: sh + 90, ff: sh + 90 });
    const j0 = fk3(P(o));
    const nA = armIK(j0.shN, [HND[0], HND[1], 19]), fA = armIK(j0.shF, [HND[0], HND[1], -19]);
    const p = P(Object.assign(o, { na1: nA.e1, na2: nA.e2, naA: nA.az, fa1: fA.e1, fa2: fA.e2, faA: fA.az }));
    const jj = fk3(p);
    say(`legcurl: knee ${r1(kneeFlex(jj.hipN, jj.nk, jj.na))}°, hip flexion ${r1(hipFlex(t, th))}°, hands ${r1(jj.nh[0])},${r1(jj.nh[1])}, heel y ${r1(jj.na[1])}`);
    return { p, j: jj }; });
  say('legcurl bench pts', JSON.stringify(pts));
  out.legcurl = keys.map(k => k.p);
  out._legcurlBench = pts;
}
const bench = out._legcurlBench; delete out._legcurlBench;
console.log('\n' + JSON.stringify(Object.assign(Object.fromEntries(Object.entries(out).map(([k, ps]) => [k, ps.map(fmt)])), {}), null, 1));
console.error('BENCH ' + JSON.stringify(bench));
