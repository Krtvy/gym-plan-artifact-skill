/* Shared helpers for the pose solvers (solve-*.js). Each solver states the
   research targets for one exercise family, searches the free pose numbers,
   and prints `P({...})` lines to paste into ANIMS.

   const L = require('./solve-lib')(skillDir);  // loads assets/rig.js */
const fs = require('fs'), vm = require('vm');
const D = Math.PI / 180;

module.exports = function (dir) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(dir + '/assets/rig.js', 'utf8') +
    ';this.fk3=fk3;this.P=P;this.BASE=BASE;this.ANIMS=ANIMS;this.LEN=LEN;this.FLOOR=FLOOR;this.dir3=dir3;this.barAnchor=barAnchor;', ctx);
  const { fk3, P, LEN } = ctx;

  /* Whole-body centre of mass, segment masses and centre positions after
     Winter, Biomechanics and Motor Control of Human Movement (4th ed.),
     table 4.1. `extra` adds carried loads: [[mass fraction of body, point]]. */
  const lerp = (a, b, f) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * f);
  function com(j, extra = []) {
    const parts = [
      [0.081, j.hd], [0.497, lerp(j.hipM, j.shM, 0.5)],
      [0.028, lerp(j.shN, j.ne, 0.436)], [0.028, lerp(j.shF, j.fe, 0.436)],
      [0.022, lerp(j.ne, j.nh, 0.6)], [0.022, lerp(j.fe, j.fh, 0.6)],
      [0.100, lerp(j.hipN, j.nk, 0.433)], [0.100, lerp(j.hipF, j.fkn, 0.433)],
      [0.0465, lerp(j.nk, j.na, 0.433)], [0.0465, lerp(j.fkn, j.fan, 0.433)],
      [0.0145, lerp(j.na, j.nf, 0.5)], [0.0145, lerp(j.fan, j.ff, 0.5)], ...extra];
    const m = parts.reduce((s, p) => s + p[0], 0);
    return [0, 1, 2].map(i => parts.reduce((s, p) => s + p[0] * p[1][i], 0) / m);
  }

  /* Two-link arm IK in the rig's own terms: both arm segments share one
     azimuth plane, so the plane is fixed by the hand target and the two
     elevations come from the triangle. Elevations are signed and |azimuth|
     stays under 90° so neighbouring keys interpolate smoothly. `pick` chooses
     between the two elbow solutions (default: the lower elbow). */
  function armIK(S, H, pick = (a, b) => (a.ey > b.ey ? a : b)) {
    const dx = H[0] - S[0], dy = H[1] - S[1], dz = H[2] - S[2];
    let az = Math.atan2(dz, dx);
    if (Math.abs(az) > Math.PI / 2) az = Math.atan2(-dz, -dx);
    const p = dx * Math.cos(az) + dz * Math.sin(az), q = dy;          // in-plane target
    const L1 = LEN.uarm, L2 = LEN.farm, d = Math.min(Math.hypot(p, q), L1 + L2 - 1e-6);
    const phi = Math.atan2(p, q), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const sol = [phi + al, phi - al].map(e1 => { const ep = L1 * Math.sin(e1), eq = L1 * Math.cos(e1);
      return { e1: e1 / D, e2: Math.atan2(p - ep, q - eq) / D, az: az / D, ey: S[1] + eq }; });
    return pick(sol[0], sol[1]);
  }

  /* Arm IK in a GIVEN azimuth plane (degrees). Use it when the hand sits
     about under or over the shoulder, where the plane is free and armIK
     would pick an arbitrary one (push-up elbows at 45°, for example). The
     hand's offset across the plane is ignored, so keep it small. `pick`
     as in armIK. */
  function planeIK(S, H, azDeg, pick = (a, b) => (a.ey > b.ey ? a : b)) {
    const az = azDeg * D, dx = H[0] - S[0], dy = H[1] - S[1], dz = H[2] - S[2];
    const p = dx * Math.cos(az) + dz * Math.sin(az), q = dy;
    const L1 = LEN.uarm, L2 = LEN.farm, d = Math.min(Math.hypot(p, q), L1 + L2 - 1e-6);
    const phi = Math.atan2(p, q), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const sol = [phi + al, phi - al].map(e1 => { const ep = L1 * Math.sin(e1), eq = L1 * Math.cos(e1);
      return { e1: e1 / D, e2: Math.atan2(p - ep, q - eq) / D, az: azDeg, ey: S[1] + eq, ex: S[0] + ep * Math.cos(az) }; });
    return pick(sol[0], sol[1]);
  }

  /* Move the hips so a chosen joint (default near ankle) lands on a point. */
  function place(o, at, joint = 'na') {
    const p0 = P(Object.assign({}, o, { x: 0, y: 0 })), j = fk3(p0);
    return P(Object.assign({}, o, { x: at[0] - j[joint][0], y: at[1] - j[joint][1] }));
  }

  /* Exhaustive search over named ranges: [[name, lo, hi, step], ...]. */
  function grid(ranges, score) {
    let best = null; const v = {};
    (function rec(i) {
      if (i === ranges.length) { const r = score(Object.assign({}, v)); if (r && (!best || r.err < best.err)) best = Object.assign({ v: Object.assign({}, v) }, r); return; }
      const [n, lo, hi, st] = ranges[i];
      for (let x = lo; x <= hi + 1e-9; x += st) { v[n] = +x.toFixed(4); rec(i + 1); }
    })(0);
    return best;
  }

  /* Make a run of key poses numerically continuous for each arm: the same
     arm can be written (e1, e2, az), with any 360° turn added, or flipped as
     (-e1, -e2, az ± 180). Pick, key by key, the form nearest the previous key
     so the blend never spins a joint the long way round. */
  function smooth(ps) {
    const wrap = (v, ref) => v + 360 * Math.round((ref - v) / 360);
    for (const [a, b, z] of [['na1', 'na2', 'naA'], ['fa1', 'fa2', 'faA']])
      for (let k = 1; k < ps.length; k++) {
        const q = ps[k - 1], p = ps[k]; if (p[a] == null || q[a] == null) continue;
        const forms = [[p[a], p[b], p[z]], [-p[a], -p[b], p[z] + 180], [-p[a], -p[b], p[z] - 180]].map(([e1, e2, az]) =>
          [wrap(e1, q[a]), wrap(e2, q[b]), wrap(az, q[z] || 0)]);
        const cost = f => Math.abs(f[0] - q[a]) + Math.abs(f[1] - q[b]) + Math.abs(f[2] - (q[z] || 0));
        const best = forms.reduce((m, f) => (cost(f) < cost(m) ? f : m));
        [p[a], p[b], p[z]] = best;
      }
    return ps;
  }
  const KEYS = ['x', 'y', 't', 'ht', 'sh', 'na1', 'na2', 'naA', 'fa1', 'fa2', 'faA', 'gz', 'nl1', 'nl2', 'nlA', 'fl1', 'fl2', 'flA', 'nf', 'ff'];
  const fmt = p => 'P({ ' + KEYS.filter(k => p[k] !== undefined && !(k === 'sh' && !p[k]))
    .map(k => `${k}: ${+(+p[k]).toFixed(1)}`).join(', ') + ' })';
  const kneeFlex = (hip, knee, ank) => { const u = [0, 1, 2].map(i => knee[i] - hip[i]), w = [0, 1, 2].map(i => ank[i] - knee[i]);
    return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / Math.hypot(...u) / Math.hypot(...w)))) / D; };
  return Object.assign({ com, armIK, planeIK, place, grid, fmt, kneeFlex, smooth, D }, ctx);
};
