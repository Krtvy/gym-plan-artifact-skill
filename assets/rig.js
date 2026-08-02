/* gym-plan-artifact animation rig v3 — 3D-jointed vector human with side and
   front camera views.
   Conventions (degrees): limb elevation angles are ABSOLUTE — 0 = straight
   down, 90 = forward (+x), 180 = up, negative = backward. Each limb also has
   an azimuth (naA/faA/nlA/flA): 0 = moving in the sagittal plane, positive
   rotates the limb's plane toward the near side (+z), negative toward the far
   side. Note the interaction: for NEGATIVE elevations, a NEGATIVE azimuth
   sends the limb to +z. Torso t: 0 upright, + leans forward, −90 ≈ lying on
   back head-left. Keep interpolated angles numerically continuous (write 210,
   not −150) so joints never spin the long way.

   Cameras (canvas viewBox 0 0 200 152):
   - 'side'  — x,y. Floor y=141, standing hip y=90.
   - 'front' — z,y. The viewer stands where the lifter is facing; body
               centerline z=0 maps to canvas x=100, heights unchanged.
   - 'over'  — x,z. Used automatically as the "front" camera for exercises
               flagged `lying`, because a lifter on their back faces the
               ceiling: a literal front camera would look at the soles of
               their feet and collapse the body to a blob. */
const RAD = d => d * Math.PI / 180;
const LEN = { torso: 33, neck: 4, head: 8, uarm: 20, farm: 18, thigh: 26, shin: 23, foot: 9 };
const FLOOR = 141;
const dir3 = (a, az) => { const s = Math.sin(RAD(a));
  return [s * Math.cos(RAD(az)), Math.cos(RAD(a)), s * Math.sin(RAD(az))]; };
const at3 = (o, a, az, l) => { const d = dir3(a, az);
  return [o[0] + d[0] * l, o[1] + d[1] * l, o[2] + d[2] * l]; };

/* `sh` raises the shoulder girdle without moving the hips — the only way to
   animate a real shrug, since the torso is otherwise one rigid segment. */
const BASE = { x: 90, y: 90, t: 3, ht: 0, sh: 0,
  na1: 8, na2: 6, naA: 6, fa1: -6, fa2: -4, faA: -6,
  nl1: 2, nl2: -1, nlA: 4, fl1: -2, fl2: 1, flA: -4, nf: 90, ff: 90 };
const P = o => Object.assign({}, BASE, o);

function fk3(p) {
  const hipM = [p.x, p.y, 0];
  const shM = at3(hipM, 180 - p.t, 0, LEN.torso);
  shM[1] -= p.sh;
  const hd = at3(shM, 180 - p.t - p.ht, 0, LEN.neck + LEN.head);
  const shN = [shM[0], shM[1], 12], shF = [shM[0], shM[1], -12];
  const hipN = [p.x, p.y, 8.5], hipF = [p.x, p.y, -8.5];
  const ne = at3(shN, p.na1, p.naA, LEN.uarm), nh = at3(ne, p.na2, p.naA, LEN.farm);
  const fe = at3(shF, p.fa1, p.faA, LEN.uarm), fh = at3(fe, p.fa2, p.faA, LEN.farm);
  const nk = at3(hipN, p.nl1, p.nlA, LEN.thigh), na = at3(nk, p.nl2, p.nlA, LEN.shin);
  const fkn = at3(hipF, p.fl1, p.flA, LEN.thigh), fan = at3(fkn, p.fl2, p.flA, LEN.shin);
  return { hipM, shM, hd, shN, shF, hipN, hipF, ne, nh, fe, fh, nk, na, fkn, fan,
           nf: at3(na, p.nf, p.nlA, LEN.foot), ff: at3(fan, p.ff, p.flA, LEN.foot) };
}

const projFor = mode =>
  mode === 'front' ? pt => [100 + pt[2], pt[1]]
  : mode === 'over' ? pt => [pt[0], 76 - pt[2]]
  : pt => [pt[0], pt[1]];

const NS = 'http://www.w3.org/2000/svg';
function svgEl(parent, tag, attrs) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e); return e;
}

/* ---- Silhouette drawing ----------------------------------------------------
   Limbs are FILLED tapered shapes, not stroked lines: each segment is a
   trapezoid between two joint radii, with a disc at every joint so knees and
   elbows stay round while the limb narrows toward the wrist/ankle. Same fill
   on overlapping pieces means the union reads as one smooth body. Radii below
   are half-widths in canvas units — thigh 7.6 at the hip down to 4.0 at the
   ankle is roughly human at this scale. */
const R = { sh: 5.4, elbow: 4.2, wrist: 3.3, hand: 3.6,
            hip: 7.6, knee: 5.7, ankle: 3.9, toe: 2.4, neck: 4.2, head: 7.6 };
/* Torso half-widths at hip / waist / chest / shoulder. The side camera sees
   body DEPTH (fairly even); the symmetric cameras see shoulder-to-hip SPAN,
   so the taper is far more pronounced. */
const TORSO_W = { side: [8.2, 7.4, 9.6, 8.8], flat: [9.2, 8.4, 12.2, 13.2] };
const TORSO_AT = [0, 0.36, 0.74, 1];

function makeFigure(svg, mode) {
  const proj = projFor(mode);
  const flat = mode !== 'side';
  const poly = cls => svgEl(svg, 'polygon', { class: cls });
  const disc = (cls, r) => svgEl(svg, 'circle', { class: cls, r });
  const put = (e, p) => { e.setAttribute('cx', p[0].toFixed(1)); e.setAttribute('cy', p[1].toFixed(1)); };
  const setPts = (e, arr) =>
    e.setAttribute('points', arr.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
  /* Trapezoid between two projected joints, half-width ra → rb. */
  function taper(e, a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * 1, ny = dx / L * 1;
    setPts(e, [[a[0] + nx * ra, a[1] + ny * ra], [b[0] + nx * rb, b[1] + ny * rb],
               [b[0] - nx * rb, b[1] - ny * rb], [a[0] - nx * ra, a[1] - ny * ra]]);
  }
  /* A two-bone chain (arm or leg) plus its end shape (hand or foot). */
  function chain(cls, r0, r1, r2, endR) {
    const s1 = poly(cls), s2 = poly(cls), e1 = poly(cls);
    const j0 = disc(cls, r0), j1 = disc(cls, r1), j2 = disc(cls, r2), j3 = disc(cls, endR);
    return (A, B, C, D) => {
      taper(s1, A, B, r0, r1); taper(s2, B, C, r1, r2); taper(e1, C, D, r2 * 0.9, endR);
      put(j0, A); put(j1, B); put(j2, C); put(j3, D);
    };
  }
  const parts = {};
  const near = 'fig near', far = flat ? 'fig near' : 'fig far';
  /* Draw order = depth order: far side, then body, then near side. */
  parts.fLeg = chain(far, R.hip, R.knee, R.ankle, R.toe);
  parts.fArm = chain(far, R.sh, R.elbow, R.wrist, R.hand);
  parts.torso = poly(near);
  parts.neck = poly(near);
  parts.head = disc('fig head', R.head);
  parts.nLeg = chain(near, R.hip, R.knee, R.ankle, R.toe);
  parts.nArm = chain(near, R.sh, R.elbow, R.wrist, R.hand);
  const W = TORSO_W[flat ? 'flat' : 'side'];

  return function setPose(p) {
    const j = fk3(p);
    const P2 = q => proj(q);
    const hip = P2(j.hipM), sh = P2(j.shM), hd = P2(j.hd);
    /* Torso: sample up the hip→shoulder axis, offsetting by the half-width at
       each station, so the silhouette narrows at the waist and flares at the
       chest instead of being a uniform bar. */
    const dx = sh[0] - hip[0], dy = sh[1] - hip[1], L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L, L2 = [], R2 = [];
    for (let i = 0; i < TORSO_AT.length; i++) {
      const t = TORSO_AT[i], cx = hip[0] + dx * t, cy = hip[1] + dy * t, w = W[i];
      L2.push([cx + nx * w, cy + ny * w]); R2.push([cx - nx * w, cy - ny * w]);
    }
    setPts(parts.torso, L2.concat(R2.reverse()));
    taper(parts.neck, sh, hd, R.neck, R.neck * 0.8);
    put(parts.head, hd);
    parts.fLeg(P2(j.hipF), P2(j.fkn), P2(j.fan), P2(j.ff));
    parts.fArm(P2(j.shF), P2(j.fe), P2(j.fh), P2(j.fh));
    parts.nLeg(P2(j.hipN), P2(j.nk), P2(j.na), P2(j.nf));
    parts.nArm(P2(j.shN), P2(j.ne), P2(j.nh), P2(j.nh));
    return j;
  };
}

/* Static scenery, drawn before the figure so it sits behind. */
function drawProps(svg, props, mode) {
  const ln = (x1, y1, x2, y2, w) =>
    svgEl(svg, 'line', { class: 'prop', x1, y1, x2, y2, 'stroke-width': w, 'stroke-linecap': 'round' });
  const rect = (x, y, w, h, rx) => svgEl(svg, 'rect', { class: 'prop', x, y, width: w, height: h, rx });
  const C = 100;
  for (const p of props) {
    if (p.t === 'floor') {
      if (mode !== 'over') svgEl(svg, 'line', { class: 'floor', x1: 8, y1: FLOOR + 1.5, x2: 192, y2: FLOOR + 1.5,
        'stroke-width': 2.5, 'stroke-linecap': 'round' });
    } else if (p.t === 'bench') {
      if (mode === 'over') rect(p.x, 63, p.w, 26, 6);
      else if (mode === 'front') { rect(C - 16, p.y, 32, 7, 3);
        ln(C - 11, p.y + 6, C - 11, FLOOR, 4); ln(C + 11, p.y + 6, C + 11, FLOOR, 4); }
      else { rect(p.x, p.y, p.w, 7, 3);
        ln(p.x + 9, p.y + 6, p.x + 9, FLOOR, 4); ln(p.x + p.w - 9, p.y + 6, p.x + p.w - 9, FLOOR, 4); }
    } else if (p.t === 'seat') {
      if (mode === 'over') rect(p.x - 10, 64, 20, 24, 4);
      else if (mode === 'front') { if (p.back != null) rect(C - 15, p.y - 36, 30, 36, 5);
        rect(C - 14, p.y, 28, 6, 2.5); ln(C, p.y + 5, C, FLOOR, 5); }
      else { rect(p.x - 16, p.y, 32, 6, 2.5); ln(p.x, p.y + 5, p.x, FLOOR, 5);
        if (p.back != null) { const e = at3([p.x - 13, p.y + 2, 0], 180 - p.back, 0, 40);
          ln(p.x - 13, p.y + 2, e[0], e[1], 6); } }
    } else if (p.t === 'tread') {
      if (mode === 'over') { rect(48, 59, 84, 34, 5); rect(128, 66, 8, 20, 3); }
      else if (mode === 'front') { rect(C - 30, FLOOR + 0.5, 60, 5.5, 2.5);
        ln(C - 26, FLOOR, C - 26, 112, 3); ln(C + 26, FLOOR, C + 26, 112, 3); ln(C - 30, 112, C + 30, 112, 3.5); }
      else { rect(48, FLOOR + 0.5, 84, 5.5, 2.5);
        ln(130, FLOOR, 136, 116, 3.5); rect(130, 111, 13, 5, 2); }
    } else if (p.t === 'pullbar') {
      if (mode === 'over') ln(90, 48, 90, 104, 3.5);
      else if (mode === 'front') { ln(C - 34, 2, C - 34, p.y, 3); ln(C + 34, 2, C + 34, p.y, 3);
        ln(C - 40, p.y, C + 40, p.y, 3.5); }
      else { ln(62, 2, 62, p.y, 3); ln(138, 2, 138, p.y, 3); ln(56, p.y, 144, p.y, 3.5); }
    } else if (p.t === 'mat') {
      if (mode === 'over') rect(p.x, 58, p.w, 36, 6);
      else if (mode === 'front') rect(C - 24, FLOOR - 2.5, 48, 4, 2);
      else rect(p.x, FLOOR - 2.5, p.w, 4, 2);
    } else if (p.t === 'frame') {
      if (mode === 'over') ln(p.x, 54, p.x, 98, 4);
      else if (mode === 'front') { ln(C - 30, 58, C - 30, FLOOR, 4); ln(C + 30, 58, C + 30, FLOOR, 4); }
      else ln(p.x, 58, p.x, FLOOR, 4);
    } else if (p.t === 'dipbar') {
      if (mode === 'over') { ln(60, 60, 130, 60, 3.5); ln(60, 92, 130, 92, 3.5); }
      else if (mode === 'front') { ln(C - 17, p.y, C - 17, FLOOR, 3.5); ln(C + 17, p.y, C + 17, FLOOR, 3.5);
        ln(C - 24, p.y, C - 10, p.y, 3.5); ln(C + 10, p.y, C + 24, p.y, 3.5); }
      else { ln(62, p.y, 128, p.y, 3.5); ln(70, p.y, 70, FLOOR, 3.5); ln(120, p.y, 120, FLOOR, 3.5); }
    }
  }
}

/* Moving equipment, drawn after the figure so it reads on top. */
function makeWeight(svg, w, mode) {
  if (!w) return null;
  const proj = projFor(mode), flat = mode !== 'side';
  const circ = (cls, r) => svgEl(svg, 'circle', { class: cls, r });
  const lin = (cls, wd) => svgEl(svg, 'line', { class: cls, 'stroke-width': wd, 'stroke-linecap': 'round' });
  const put = (e, p3) => { const p = proj(p3);
    e.setAttribute('cx', p[0].toFixed(1)); e.setAttribute('cy', p[1].toFixed(1)); };
  const seg2 = (e, a, b) => { e.setAttribute('x1', a[0].toFixed(1)); e.setAttribute('y1', a[1].toFixed(1));
    e.setAttribute('x2', b[0].toFixed(1)); e.setAttribute('y2', b[1].toFixed(1)); };
  if (w.t === 'db') {
    const b = circ(flat ? 'iron' : 'iron faint', 5.2), a = circ('iron', 5.2);
    return j => { put(a, j.nh); put(b, j.fh); };
  }
  if (w.t === 'db1') { const a = circ('iron', 6); return j => put(a, j.nh); }
  if (w.t === 'bar') {
    const bar = lin('barline', 3.5), p1 = circ('iron', 7.2), p2 = circ('iron', 7.2);
    return j => {
      let a, b;
      const anchor = w.at === 'sh' ? j.shM : w.at === 'hip' ? j.hipM : null;
      if (flat) {
        if (anchor) { const s = proj(anchor), dy = mode === 'front' ? (w.dy || 0) : 0;
          a = [s[0] - 26, s[1] + dy]; b = [s[0] + 26, s[1] + dy]; }
        else { const n = proj(j.nh), f = proj(j.fh);
          const dx = f[0] - n[0], dy = f[1] - n[1], m = Math.hypot(dx, dy) || 1;
          const ux = dx / m * 7, uy = dy / m * 7;
          a = [n[0] - ux, n[1] - uy]; b = [f[0] + ux, f[1] + uy]; }
      } else {
        const c = anchor ? [anchor[0] + (w.dx || 0), anchor[1] + (w.dy || 0)] : proj(j.nh);
        a = [c[0] - 18, c[1]]; b = [c[0] + 18, c[1]];
      }
      seg2(bar, a, b);
      const t = flat ? 0 : 3;
      p1.setAttribute('cx', (a[0] + t).toFixed(1)); p1.setAttribute('cy', a[1].toFixed(1));
      p2.setAttribute('cx', (b[0] - t).toFixed(1)); p2.setAttribute('cy', b[1].toFixed(1));
    };
  }
  if (w.t === 'cable') {
    const c = lin('cable', 1.8), h = lin('barline', 3.5);
    return j => {
      const a = mode === 'front' ? [100, w.a[1]] : mode === 'over' ? [w.a[0], 76] : w.a;
      const n = proj(j.nh), f = proj(j.fh), m = [(n[0] + f[0]) / 2, (n[1] + f[1]) / 2];
      seg2(c, a, m);
      if (flat) seg2(h, n, f); else seg2(h, [m[0] - 8, m[1]], [m[0] + 8, m[1]]);
    };
  }
  if (w.t === 'sled') {
    const s = lin('barline', 5);
    return j => {
      const n = proj(j.nf), f = proj(j.ff), m = [(n[0] + f[0]) / 2 + 2, (n[1] + f[1]) / 2 - 1];
      if (mode === 'over') seg2(s, [m[0], 76 - 16], [m[0], 76 + 16]);
      else if (mode === 'front') seg2(s, [m[0] - 18, m[1]], [m[0] + 18, m[1]]);
      else seg2(s, [m[0] - 8, m[1] - 14], [m[0] + 8, m[1] + 14]);
    };
  }
  if (w.t === 'pad') { const a = circ('iron', 3.5); return j => put(a, j.na); }
  return null;
}

/* Animator. Ping-pong through the pose list with whole-pass easing, or a
   seamless forward loop when `cyclic` (gait etc.). `asym` sets what fraction
   of the cycle the forward pass takes — real lifting is asymmetric: a slow
   eccentric and a faster concentric (e.g. asym 0.6 = descent takes 60%).
   `view` is 'side' or 'front'; a `lying` exercise renders its front view from
   overhead (see the camera notes at the top). */
function makeAnimator(svg, ex, view) {
  const mode = view === 'front' ? (ex.lying ? 'over' : 'front') : 'side';
  drawProps(svg, [{ t: 'floor' }].concat(ex.props || []), mode);
  const setPose = makeFigure(svg, mode);
  const weight = makeWeight(svg, ex.weight, mode);
  const poses = ex.poses, n = poses.length;
  const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
  function sample(u) {
    if (ex.cyclic) { const q = u * n, i = Math.floor(q) % n;
      return blend(poses[i], poses[(i + 1) % n], ease(q - Math.floor(q))); }
    const fwd = ex.asym == null ? 0.5 : ex.asym;
    const s = u < fwd ? ease(u / fwd) : 1 - ease((u - fwd) / (1 - fwd));
    const q = s * (n - 1), i = Math.min(Math.floor(q), n - 2);
    return blend(poses[i], poses[i + 1], q - i);
  }
  let raf = null, t0 = null;
  const show = p => { const j = setPose(p); if (weight) weight(j); };
  function frame(ts) {
    if (t0 === null) t0 = ts;
    show(sample(((ts - t0) % ex.dur) / ex.dur));
    raf = requestAnimationFrame(frame);
  }
  return {
    start() { if (!raf) raf = requestAnimationFrame(frame); },
    stop() { if (raf) { cancelAnimationFrame(raf); raf = null; t0 = null; } },
    still() { show(sample(ex.cyclic ? 0.1 : (ex.asym == null ? 0.3 : ex.asym * 0.6))); }
  };
}

/* ---- Pose library. dur = ms for one full cycle. `lying` marks exercises
   performed horizontally, whose front view renders from overhead. ---- */
const ANIMS = {
  walk: { dur: 1200, cyclic: true, props: [{ t: 'tread' }], poses: [
    P({ x: 88, y: 90.5, t: 5, nl1: 20, nl2: 12, nf: 75, fl1: -18, fl2: 25, ff: 35,
        na1: -15, na2: 18, fa1: 18, fa2: 50 }),
    P({ x: 88, y: 89, t: 5, nl1: 0, nl2: 2, nf: 90, fl1: 8, fl2: 55, ff: 60,
        na1: 2, na2: 35, fa1: 2, fa2: 38 }),
    P({ x: 88, y: 90.5, t: 5, nl1: -18, nl2: 25, nf: 35, fl1: 20, fl2: 12, ff: 75,
        na1: 18, na2: 50, fa1: -15, fa2: 18 }),
    P({ x: 88, y: 89, t: 5, nl1: 8, nl2: 55, nf: 60, fl1: 0, fl2: 2, ff: 90,
        na1: 2, na2: 38, fa1: 2, fa2: 35 }) ] },

  squat: { dur: 2100, asym: 0.58, poses: [
    P({ t: 6, na1: 80, na2: 83, naA: 20, fa1: 77, fa2: 80, faA: -20 }),
    P({ x: 86, y: 98, t: 18, na1: 80, na2: 83, naA: 20, fa1: 77, fa2: 80, faA: -20,
        nl1: 42, nl2: -14, fl1: 40, fl2: -12, nlA: 12, flA: -12 }),
    P({ x: 80, y: 117, t: 34, na1: 80, na2: 83, naA: 20, fa1: 77, fa2: 80, faA: -20,
        nl1: 85, nl2: -32, fl1: 83, fl2: -30, nlA: 18, flA: -18, nf: 95, ff: 95 }) ] },

  backsquat: { dur: 2300, asym: 0.58, weight: { t: 'bar', at: 'sh', dy: -4 }, poses: [
    P({ t: 6, na1: -35, na2: -155, naA: -40, fa1: -38, fa2: -158, faA: 40 }),
    P({ x: 86, y: 98, t: 18, na1: -35, na2: -155, naA: -40, fa1: -38, fa2: -158, faA: 40,
        nl1: 42, nl2: -14, fl1: 40, fl2: -12, nlA: 12, flA: -12 }),
    P({ x: 80, y: 117, t: 34, na1: -35, na2: -155, naA: -40, fa1: -38, fa2: -158, faA: 40,
        nl1: 85, nl2: -32, fl1: 83, fl2: -30, nlA: 18, flA: -18, nf: 95, ff: 95 }) ] },

  benchpress: { dur: 1900, asym: 0.6, lying: true, props: [{ t: 'bench', x: 50, w: 80, y: 116 }],
    weight: { t: 'bar' }, poses: [
    P({ x: 96, y: 112, t: -88, ht: 8, na1: -172, na2: -174, naA: -8, fa1: -170, fa2: -172, faA: 8,
        nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8, na1: -95, na2: -168, naA: -45, fa1: -93, fa2: -166, faA: 45,
        nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8, na1: -30, na2: -165, naA: -75, fa1: -28, fa2: -163, faA: 75,
        nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }) ] },

  dbbench: { dur: 1900, asym: 0.6, lying: true, props: [{ t: 'bench', x: 50, w: 80, y: 116 }],
    weight: { t: 'db' }, poses: [
    P({ x: 96, y: 112, t: -88, ht: 8, na1: -172, na2: -174, naA: -8, fa1: -170, fa2: -172, faA: 8,
        nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8, na1: -95, na2: -168, naA: -45, fa1: -93, fa2: -166, faA: 45,
        nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8, na1: -30, na2: -165, naA: -75, fa1: -28, fa2: -163, faA: 75,
        nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }) ] },

  inclinepress: { dur: 1800, asym: 0.45, props: [{ t: 'seat', x: 96, y: 108, back: -48 }],
    weight: { t: 'db' }, poses: [
    P({ x: 96, y: 104, t: -42, na1: -40, na2: -140, naA: -60, fa1: -38, fa2: -138, faA: 60,
        nl1: 70, nl2: 25, fl1: 66, fl2: 28, nlA: 10, flA: -10 }),
    P({ x: 96, y: 104, t: -42, na1: -158, na2: -163, naA: -12, fa1: -156, fa2: -161, faA: 12,
        nl1: 70, nl2: 25, fl1: 66, fl2: 28, nlA: 10, flA: -10 }) ] },

  chestpress: { dur: 1600, asym: 0.42, props: [{ t: 'seat', x: 86, y: 108, back: -6 }, { t: 'frame', x: 134 }],
    weight: { t: 'db' }, poses: [
    P({ x: 86, y: 104, t: -4, na1: 38, na2: 100, naA: 35, fa1: 34, fa2: 96, faA: -35,
        nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10 }),
    P({ x: 86, y: 104, t: -4, na1: 86, na2: 89, naA: 12, fa1: 82, fa2: 85, faA: -12,
        nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10 }) ] },

  latpulldown: { dur: 1800, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108 }],
    weight: { t: 'cable', a: [118, 4] }, poses: [
    P({ x: 86, y: 104, t: -8, na1: 168, na2: 172, naA: 45, fa1: 164, fa2: 168, faA: -45,
        nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10 }),
    P({ x: 86, y: 104, t: -14, na1: -12, na2: 152, naA: 45, fa1: -16, fa2: 148, faA: -45,
        nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10 }) ] },

  shoulderpress: { dur: 1600, asym: 0.45, weight: { t: 'db' }, poses: [
    P({ t: 2, na1: 25, na2: 172, naA: 55, fa1: 21, fa2: 168, faA: -55 }),
    P({ t: -2, na1: 172, na2: 176, naA: 25, fa1: 168, fa2: 172, faA: -25 }) ] },

  ohp: { dur: 1700, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ t: 2, na1: 30, na2: 168, naA: 45, fa1: 27, fa2: 165, faA: -45 }),
    P({ t: -2, na1: 170, na2: 174, naA: 20, fa1: 167, fa2: 171, faA: -20 }) ] },

  row: { dur: 1500, asym: 0.45, props: [{ t: 'bench', x: 58, w: 44, y: 124 }],
    weight: { t: 'cable', a: [188, 116] }, poses: [
    P({ x: 78, y: 120, t: 8, na1: 82, na2: 85, naA: 8, fa1: 78, fa2: 81, faA: -8,
        nl1: 70, nl2: 55, fl1: 66, fl2: 51, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 78, y: 120, t: -10, na1: -28, na2: 70, naA: 22, fa1: -32, fa2: 66, faA: -22,
        nl1: 70, nl2: 55, fl1: 66, fl2: 51, nlA: 10, flA: -10, nf: 100, ff: 100 }) ] },

  legpress: { dur: 1700, asym: 0.42, props: [{ t: 'seat', x: 76, y: 116, back: -48 }],
    weight: { t: 'sled' }, poses: [
    P({ x: 76, y: 112, t: -48, na1: -15, na2: 25, fa1: -19, fa2: 21,
        nl1: 155, nl2: 100, fl1: 151, fl2: 96, nlA: 12, flA: -12, nf: 205, ff: 202 }),
    P({ x: 76, y: 112, t: -48, na1: -15, na2: 25, fa1: -19, fa2: 21,
        nl1: 118, nl2: 122, fl1: 115, fl2: 119, nlA: 12, flA: -12, nf: 205, ff: 202 }) ] },

  legext: { dur: 1500, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108, back: -10 }],
    weight: { t: 'pad' }, poses: [
    P({ x: 86, y: 104, t: -8, na1: 25, na2: 40, fa1: 20, fa2: 35,
        nl1: 80, nl2: 15, fl1: 76, fl2: 10, nlA: 9, flA: -9, nf: 120, ff: 115 }),
    P({ x: 86, y: 104, t: -8, na1: 25, na2: 40, fa1: 20, fa2: 35,
        nl1: 80, nl2: 78, fl1: 76, fl2: 74, nlA: 9, flA: -9, nf: 120, ff: 115 }) ] },

  legcurl: { dur: 1500, asym: 0.45, lying: true, props: [{ t: 'bench', x: 56, w: 84, y: 122 }],
    weight: { t: 'pad' }, poses: [
    P({ x: 92, y: 118, t: -88, ht: -14, na1: 30, na2: -95, fa1: 26, fa2: -91,
        nl1: 92, nl2: 92, fl1: 90, fl2: 90, nlA: 8, flA: -8, nf: 126, ff: 124 }),
    P({ x: 92, y: 118, t: -88, ht: -14, na1: 30, na2: -95, fa1: 26, fa2: -91,
        nl1: 92, nl2: 176, fl1: 90, fl2: 174, nlA: 8, flA: -8, nf: 210, ff: 208 }) ] },

  calfraise: { dur: 1300, asym: 0.45, weight: { t: 'db' }, poses: [
    P({ na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78 }),
    P({ y: 85, na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78, nf: 58, ff: 56 }) ] },

  curl: { dur: 1400, asym: 0.42, weight: { t: 'db' }, poses: [
    P({ na1: 7, na2: 8, naA: 72, fa1: 7, fa2: 8, faA: -72 }),
    P({ na1: 7, na2: 140, naA: 72, fa1: 7, fa2: 140, faA: -72 }) ] },

  barbellcurl: { dur: 1500, asym: 0.42, weight: { t: 'bar' }, poses: [
    P({ na1: 6, na2: 7, naA: 70, fa1: 6, fa2: 7, faA: -70 }),
    P({ na1: 6, na2: 140, naA: 70, fa1: 6, fa2: 140, faA: -70 }) ] },

  hammercurl: { dur: 1400, asym: 0.42, weight: { t: 'db' }, poses: [
    P({ na1: 7, na2: 8, naA: 72, fa1: 7, fa2: 8, faA: -72 }),
    P({ na1: 7, na2: 140, naA: 72, fa1: 7, fa2: 140, faA: -72 }) ] },

  pushdown: { dur: 1300, asym: 0.42, weight: { t: 'cable', a: [108, 4] }, poses: [
    P({ t: 10, na1: 18, na2: 115, naA: 12, fa1: 14, fa2: 111, faA: -12 }),
    P({ t: 10, na1: 18, na2: 14, naA: 12, fa1: 14, fa2: 10, faA: -12 }) ] },

  overheadext: { dur: 1500, asym: 0.45, weight: { t: 'db1' }, poses: [
    P({ t: 4, na1: 168, na2: 295, naA: 15, fa1: 164, fa2: 291, faA: -15 }),
    P({ t: 4, na1: 168, na2: 186, naA: 15, fa1: 164, fa2: 182, faA: -15 }) ] },

  lateralraise: { dur: 1500, asym: 0.45, weight: { t: 'db' }, poses: [
    P({ na1: 8, na2: 10, naA: 65, fa1: 8, fa2: 10, faA: -65 }),
    P({ na1: 82, na2: 84, naA: 65, fa1: 82, fa2: 84, faA: -65 }) ] },

  fly: { dur: 1700, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108, back: -6 }],
    weight: { t: 'db' }, poses: [
    P({ x: 86, y: 104, t: -4, na1: 85, na2: 87, naA: 78, fa1: 85, fa2: 87, faA: -78,
        nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10 }),
    P({ x: 86, y: 104, t: -4, na1: 87, na2: 89, naA: 12, fa1: 87, fa2: 89, faA: -12,
        nl1: 75, nl2: 10, fl1: 71, fl2: 13, nlA: 10, flA: -10 }) ] },

  onearmrow: { dur: 1400, asym: 0.45, lying: true, props: [{ t: 'bench', x: 100, w: 52, y: 124 }],
    weight: { t: 'db1' }, poses: [
    P({ x: 88, y: 96, t: 72, ht: -40, na1: 6, na2: 8, naA: 18, fa1: 8, fa2: 10, faA: -18,
        nl1: -25, nl2: -18, fl1: 38, fl2: -75, nlA: 8, flA: -14, nf: 80, ff: -50 }),
    P({ x: 88, y: 96, t: 72, ht: -40, na1: -50, na2: -15, naA: -18, fa1: 8, fa2: 10, faA: -18,
        nl1: -25, nl2: -18, fl1: 38, fl2: -75, nlA: 8, flA: -14, nf: 80, ff: -50 }) ] },

  rdl: { dur: 1900, asym: 0.62, weight: { t: 'bar' }, poses: [
    P({ t: 4, na1: 7, na2: 7, naA: 72, fa1: 7, fa2: 7, faA: -72 }),
    P({ x: 83, y: 91, t: 42, ht: -15, na1: 8, na2: 8, naA: 72, fa1: 8, fa2: 8, faA: -72,
        nl1: -9, nl2: 3, fl1: -11, fl2: 5, nlA: 8, flA: -8 }),
    P({ x: 76, y: 91, t: 78, ht: -30, na1: 10, na2: 10, naA: 72, fa1: 10, fa2: 10, faA: -72,
        nl1: -16, nl2: 6, fl1: -19, fl2: 9, nlA: 8, flA: -8 }) ] },

  lunge: { dur: 1700, asym: 0.58, weight: { t: 'db' }, poses: [
    P({ na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74 }),
    P({ y: 114, t: 8, na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74,
        nl1: 85, nl2: -4, fl1: -35, fl2: -82, nlA: 8, flA: -8, nf: 95, ff: -55 }) ] },

  kneeraise: { dur: 1600, asym: 0.45, props: [{ t: 'pullbar', y: 10 }], poses: [
    P({ x: 90, y: 81, t: 0, na1: 176, na2: 178, naA: 25, fa1: 173, fa2: 175, faA: -25,
        nl1: 4, nl2: 2, fl1: 1, fl2: 0, nlA: 6, flA: -6, nf: 130, ff: 128 }),
    P({ x: 90, y: 81, t: -8, na1: 176, na2: 178, naA: 25, fa1: 173, fa2: 175, faA: -25,
        nl1: 100, nl2: 25, fl1: 96, fl2: 21, nlA: 6, flA: -6, nf: 130, ff: 128 }) ] },

  crunch: { dur: 1500, asym: 0.45, lying: true, props: [{ t: 'mat', x: 30, w: 110 }], poses: [
    P({ x: 92, y: 132, t: -84, ht: 22, na1: -155, na2: 67, naA: -30, fa1: -151, fa2: 63, faA: 30,
        nl1: 118, nl2: 14, fl1: 114, fl2: 11, nlA: 12, flA: -12, nf: 95, ff: 92 }),
    P({ x: 92, y: 132, t: -50, ht: 16, na1: -124, na2: 96, naA: -30, fa1: -120, fa2: 92, faA: 30,
        nl1: 118, nl2: 14, fl1: 114, fl2: 11, nlA: 12, flA: -12, nf: 95, ff: 92 }) ] },

  /* ---- Poses below were solved with the IK helper (references/animation-guide.md)
     so hands land exactly on the floor / bar / handle rather than near it. ---- */

  pushup: { dur: 1900, asym: 0.55, lying: true, props: [{ t: 'mat', x: 30, w: 110 }], poses: [
    P({ x: 87.4, y: 115.5, t: 67.7, ht: -18, na1: 0, na2: 0, naA: -10, fa1: 0, fa2: 0, faA: 10,
        nl1: -67.8, nl2: -67.8, fl1: -67.8, fl2: -67.8, nlA: 8, flA: -8, nf: 39, ff: 39 }),
    P({ x: 85.8, y: 123.3, t: 77.3, ht: -18, na1: -45.5, na2: 52.4, naA: -38,
        fa1: -45.5, fa2: 52.4, faA: 38,
        nl1: -77.3, nl2: -77.3, fl1: -77.3, fl2: -77.3, nlA: 8, flA: -8, nf: 39, ff: 39 }) ] },

  pullup: { dur: 2100, asym: 0.45, props: [{ t: 'pullbar', y: 10 }], poses: [
    P({ x: 90, y: 79, t: 0, ht: 0, na1: 177.5, na2: 154, naA: 35, fa1: 177.5, fa2: 154, faA: -35,
        nl1: -18, nl2: -25, fl1: -21, fl2: -28, nlA: 8, flA: -8, nf: 60, ff: 60 }),
    P({ x: 90, y: 60, t: -4, ht: -10, na1: 207.2, na2: 87.5, naA: 35, fa1: 207.2, fa2: 87.5, faA: -35,
        nl1: -25, nl2: -35, fl1: -28, fl2: -38, nlA: 8, flA: -8, nf: 60, ff: 60 }) ] },

  dip: { dur: 1800, asym: 0.55, props: [{ t: 'dipbar', y: 100 }], poses: [
    P({ x: 92, y: 96, t: 2, ht: -6, na1: -10.7, na2: 14.1, naA: 12, fa1: -10.7, fa2: 14.1, faA: -12,
        nl1: -45, nl2: -75, fl1: -48, fl2: -78, nlA: 8, flA: -8, nf: 40, ff: 40 }),
    P({ x: 92, y: 114, t: 6, ht: -6, na1: -52.7, na2: 67.4, naA: 12, fa1: -52.7, fa2: 67.4, faA: -12,
        nl1: -45, nl2: -75, fl1: -48, fl2: -78, nlA: 8, flA: -8, nf: 40, ff: 40 }) ] },

  /* A real shrug: `sh` lifts the shoulder girdle while the hips stay put. */
  shrug: { dur: 1300, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ sh: 0, na1: 7, na2: 7, naA: 72, fa1: 7, fa2: 7, faA: -72 }),
    P({ sh: 7, na1: 7, na2: 7, naA: 72, fa1: 7, fa2: 7, faA: -72 }) ] },

  hipthrust: { dur: 1900, asym: 0.45, lying: true, props: [{ t: 'bench', x: 44, w: 46, y: 112 }],
    weight: { t: 'bar', at: 'hip', dy: -6 }, poses: [
    P({ x: 100, y: 132, t: 298.1, ht: 0, na1: -70, na2: -80, naA: 20, fa1: -70, fa2: -80, faA: -20,
        nl1: 120.8, nl2: 14.2, fl1: 118, fl2: 12, nlA: 8, flA: -8, nf: 95, ff: 95 }),
    P({ x: 100, y: 118, t: 273.8, ht: 0, na1: -70, na2: -80, naA: 20, fa1: -70, fa2: -80, faA: -20,
        nl1: 89.8, nl2: 5, fl1: 87, fl2: 3, nlA: 8, flA: -8, nf: 95, ff: 95 }) ] },

  facepull: { dur: 1500, asym: 0.45, weight: { t: 'cable', a: [168, 52] }, poses: [
    P({ t: 2, na1: 123, na2: 45.5, naA: 25, fa1: 123, fa2: 45.5, faA: -25 }),
    P({ t: 2, na1: 167.8, na2: 53.7, naA: 60, fa1: 167.8, fa2: 53.7, faA: -60 }) ] },

  kbswing: { dur: 1700, asym: 0.45, weight: { t: 'db1' }, poses: [
    P({ x: 76, y: 92, t: 65, ht: -25, na1: 6.2, na2: -63.1, naA: 8, fa1: 6.2, fa2: -63.1, faA: -8,
        nl1: -14, nl2: 6, fl1: -16, fl2: 8, nlA: 8, flA: -8 }),
    P({ x: 90, y: 90, t: 2, ht: 0, na1: 55.6, na2: 104.1, naA: 8, fa1: 55.6, fa2: 104.1, faA: -8,
        nl1: 2, nl2: -1, fl1: 0, fl2: 1, nlA: 8, flA: -8 }) ] },

  lyinglegraise: { dur: 1600, asym: 0.45, lying: true, props: [{ t: 'mat', x: 30, w: 110 }], poses: [
    P({ x: 92, y: 132, t: -84, ht: 14, na1: 80, na2: 85, naA: 25, fa1: 80, fa2: 85, faA: -25,
        nl1: 85.2, nl2: 85.2, fl1: 84, fl2: 84, nlA: 8, flA: -8, nf: 120, ff: 120 }),
    P({ x: 92, y: 132, t: -84, ht: 14, na1: 80, na2: 85, naA: 25, fa1: 80, fa2: 85, faA: -25,
        nl1: 175.2, nl2: 175.2, fl1: 174, fl2: 174, nlA: 8, flA: -8, nf: 120, ff: 120 }) ] },

  bentrow: { dur: 1600, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ x: 84, y: 92, t: 58.7, ht: -20, na1: -9.1, na2: 16.6, naA: 10, fa1: -9.1, fa2: 16.6, faA: -10,
        nl1: -12, nl2: 4, fl1: -14, fl2: 6, nlA: 8, flA: -8, nf: 95, ff: 95 }),
    P({ x: 84, y: 92, t: 58.7, ht: -20, na1: -74.3, na2: 45.3, naA: 10, fa1: -74.3, fa2: 45.3, faA: -10,
        nl1: -12, nl2: 4, fl1: -14, fl2: 6, nlA: 8, flA: -8, nf: 95, ff: 95 }) ] },

  uprightrow: { dur: 1400, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ t: 2, na1: 5, na2: 5, naA: 20, fa1: 5, fa2: 5, faA: -20 }),
    P({ t: 2, na1: 88, na2: -30, naA: 20, fa1: 88, fa2: -30, faA: -20 }) ] },

  plank: { dur: 2600, asym: 0.5, lying: true, props: [{ t: 'mat', x: 26, w: 130 }], poses: [
    P({ x: 88, y: 123, t: 81, ht: -35, na1: 18, na2: 85, naA: 15, fa1: 14, fa2: 81, faA: -15,
        nl1: -63, nl2: -75, fl1: -60, fl2: -72, nlA: -8, flA: 8, nf: -90, ff: -88 }),
    P({ x: 88, y: 121, t: 81, ht: -35, na1: 18, na2: 85, naA: 15, fa1: 14, fa2: 81, faA: -15,
        nl1: -63, nl2: -75, fl1: -60, fl2: -72, nlA: -8, flA: 8, nf: -90, ff: -88 }) ] },
};
