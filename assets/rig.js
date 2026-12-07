/* gym-plan-artifact animation rig v5 — 3D-jointed human with side, front and
   diagonal camera views, a shaded muscular body, and the muscles each
   exercise works painted on it.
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
               their feet and collapse the body to a blob.
   - 'diagf' / 'diagb' — the side camera swung 40° and raised 18° (see
               DIAG). The "diag" view picks 'diagb' (from the head end, the
               spotter's view) for lying lifts, 'diagf' (the lifter's front
               corner) for the rest. */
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
  /* `gz` (optional): grip half-width on a bar or handle. Swings each arm
     out of its sagittal plane (a true rotation about the shoulder, in the
     plane of the arm and the z axis, so lengths hold) until the hand sits at
     z = ±gz. Keeps hands still on the bar while the arms swing forward and
     back; write such arms with azimuth 0 and signed elevation. */
  if (p.gz != null) for (const [s, e, h, sg] of [[shN, ne, nh, 1], [shF, fe, fh, -1]]) {
    const v = [h[0] - s[0], h[1] - s[1], 0], L = Math.hypot(v[0], v[1]);
    if (L < 4) continue;
    const u = [v[0] / L, v[1] / L];
    const sn = Math.max(-0.6, Math.min(0.6, (sg * p.gz - s[2]) / L)), cs = Math.sqrt(1 - sn * sn);
    for (const q of [e, h]) { const d = [q[0] - s[0], q[1] - s[1], q[2] - s[2]];
      const a = d[0] * u[0] + d[1] * u[1], b = d[2], c = [d[0] - u[0] * a, d[1] - u[1] * a];
      const a2 = a * cs - b * sn, b2 = a * sn + b * cs;
      q[0] = s[0] + u[0] * a2 + c[0]; q[1] = s[1] + u[1] * a2 + c[1]; q[2] = s[2] + b2; }
  }
  /* `nlB` / `flB` (optional): the shin's own azimuth, so the knee can swing
     out while the foot stays put (a clamshell). Default: the thigh's. */
  const nB = p.nlB != null ? p.nlB : p.nlA, fB = p.flB != null ? p.flB : p.flA;
  const nk = at3(hipN, p.nl1, p.nlA, LEN.thigh), na = at3(nk, p.nl2, nB, LEN.shin);
  const fkn = at3(hipF, p.fl1, p.flA, LEN.thigh), fan = at3(fkn, p.fl2, fB, LEN.shin);
  /* Wrist (optional): `nw` / `fw` bend the hand at the wrist, in degrees.
     Positive bends it the way the elbow bends (forward when the forearm
     hangs, up when it points forward), negative the other way; the bend is
     square to the dumbbell handle or bar, so it follows the palm turn.
     Without them the hand stays in line with the forearm, as before. With
     them, the forearm ends at the wrist (nwr) and the grip (nh), where the
     weight sits, is HAND.grip further on. nhb is where the hand points from. */
  const [nwr, nh2, nhb] = wristOf(ne, nh, p.nq, p.nw), [fwr, fh2, fhb] = wristOf(fe, fh, p.fq, p.fw);
  const j = { hipM, shM, hd, shN, shF, hipN, hipF, ne, nh: nh2, fe, fh: fh2, nk, na, fkn, fan, nwr, fwr, nhb, fhb,
           nf: at3(na, p.nf, nB, LEN.foot), ff: at3(fan, p.ff, fB, LEN.foot),
           fr: [Math.cos(RAD(p.t)), Math.sin(RAD(p.t)), 0] };      // fr: the way the chest faces
  /* `roll` (optional, degrees): turns the whole body about the long axis
     through the hips, for side-lying work. Write the pose lying face up
     (t about −90), then roll 90 lies it on its far side, near side up,
     back to the side camera; −90 lies it on its near side. */
  if (p.roll) { const c = Math.cos(RAD(p.roll)), sn = Math.sin(RAD(p.roll)), yc = hipM[1];
    for (const k in j) { const q = j[k], dirn = k === 'fr', y = q[1] - (dirn ? 0 : yc);
      j[k] = [q[0], (dirn ? 0 : yc) + y * c - q[2] * sn, y * sn + q[2] * c]; } }
  j.nq = p.nq; j.fq = p.fq;
  return j;
}

/* Diagonal camera: the side camera swung DIAG.yaw degrees around the body
   and raised DIAG.pitch degrees, looking slightly down. 'diagf' swings
   toward +x (the lifter's front), 'diagb' toward −x (the head end of a
   lifter lying head-left, the spotter's view). */
const DIAG = { yaw: 40, pitch: 18 };
function diagCam(sgn) {
  const cy = Math.cos(RAD(DIAG.yaw)), sy = Math.sin(RAD(DIAG.yaw));
  const cp = Math.cos(RAD(DIAG.pitch)), sp = Math.sin(RAD(DIAG.pitch));
  const toward = pt => (pt[0] - 100) * sgn * sy + pt[2] * cy;
  return { proj: pt => [100 + (pt[0] - 100) * cy - sgn * pt[2] * sy, FLOOR + (pt[1] - FLOOR) * cp + toward(pt) * sp],
           depth: pt => toward(pt) * cp + (FLOOR - pt[1]) * sp };
}
const isDiag = mode => mode === 'diagf' || mode === 'diagb';
const projFor = mode =>
  mode === 'front' ? pt => [100 + pt[2], pt[1]]
  : mode === 'over' ? pt => [pt[0], 76 - pt[2]]
  : isDiag(mode) ? diagCam(mode === 'diagf' ? 1 : -1).proj
  : pt => [pt[0], pt[1]];
/* How near a point is to the camera (bigger = nearer), for drawing order. */
const depthFor = mode =>
  mode === 'front' ? pt => pt[0]
  : mode === 'over' ? pt => -pt[1]
  : isDiag(mode) ? diagCam(mode === 'diagf' ? 1 : -1).depth
  : pt => pt[2];

const NS = 'http://www.w3.org/2000/svg';
function svgEl(parent, tag, attrs) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e); return e;
}

/* Equipment as 3D boxes and bars, for the diagonal camera. Sizes match the
   flat drawings below (side gives x and y, front gives z). `fit: false`
   keeps tall uprights out of the auto-zoom. */
function propShapes(p) {
  const B = (x0, x1, y0, y1, z0, z1) => ({ box: [x0, x1, y0, y1, z0, z1] });
  const L = (a, b, w, fit = true) => ({ line: [a, b, w], fit });
  switch (p.t) {
    case 'bench': { const c = p.z || 0;
      return [...[p.x + 9, p.x + p.w - 9].flatMap(x => [c - 11, c + 11].map(z => L([x, p.y + 6, z], [x, FLOOR, z], 3.5))),
        B(p.x, p.x + p.w, p.y, p.y + 7, c - 16, c + 16)]; }
    case 'seat': { const s = [L([p.x, p.y + 5, 0], [p.x, FLOOR, 0], 5), B(p.x - 16, p.x + 16, p.y, p.y + 6, -14, 14)];
      if (p.back != null) { const a = [p.x - 13, p.y + 2], e = at3([a[0], a[1], 0], 180 - p.back, 0, 40);
        s.push({ quad: [[a[0], a[1], -15], [a[0], a[1], 15], [e[0], e[1], 15], [e[0], e[1], -15]] }); }
      return s; }
    case 'tread': return [B(48, 132, FLOOR + 0.5, FLOOR + 6, -30, 30), L([130, FLOOR, -26], [136, 114, -26], 3),
      L([130, FLOOR, 26], [136, 114, 26], 3), B(130, 143, 111, 116, -30, 30)];
    case 'pullbar': return [L([90, -30, -34], [90, p.y, -34], 3, false), L([90, -30, 34], [90, p.y, 34], 3, false),
      L([90, p.y, -40], [90, p.y, 40], 3.5)];
    case 'mat': { const c = p.zc || 0, d = p.d || 18; return [B(p.x, p.x + p.w, FLOOR - 2.5, FLOOR + 1, c - d, c + d)]; }
    case 'curlbench': { const q = p.pts, s = [];
      for (let i = 0; i + 1 < q.length; i++) { const [a, b] = [q[i], q[i + 1]];
        s.push({ quad: [[a[0], a[1], -16], [b[0], b[1], -16], [b[0], b[1], 16], [a[0], a[1], 16]] },
          { quad: [[a[0], a[1], 16], [b[0], b[1], 16], [b[0], b[1] + 7, 16], [a[0], a[1] + 7, 16]] }); }
      for (const x of [q[0][0] + 6, q[q.length - 1][0] - 6]) for (const z of [-11, 11]) {
        const y = curlY(q, x); s.push(L([x, y + 6, z], [x, FLOOR, z], 3.5)); }
      return s; }
    case 'frame': return [L([p.x, 58, -30], [p.x, FLOOR, -30], 4), L([p.x, 58, 30], [p.x, FLOOR, 30], 4),
      L([p.x, 58, -30], [p.x, 58, 30], 4)];
    case 'post': return [L([p.x, p.y, p.z || 0], [p.x, FLOOR, p.z || 0], 4, false)];
    case 'dipbar': return [-16, 16].flatMap(z => [L([70, p.y, z], [70, FLOOR, z], 3.5), L([120, p.y, z], [120, FLOOR, z], 3.5),
      L([62, p.y, z], [128, p.y, z], 3.5)]);
  }
  return [];
}
/* top-surface height of a curlbench polyline at x */
function curlY(q, x) {
  for (let i = 0; i + 1 < q.length; i++) { const [a, b] = [q[i], q[i + 1]];
    if ((x - a[0]) * (x - b[0]) <= 0) return a[1] + (b[1] - a[1]) * (x - a[0]) / ((b[0] - a[0]) || 1); }
  return q[0][1];
}
const boxCorners = b => [0, 1].flatMap(i => [2, 3].flatMap(k => [4, 5].map(m => [b[i], b[k], b[m]])));
function hull2(pts) {                       // convex hull, monotone chain
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
/* Returns the elements that sit nearer the camera than the lifter, so the
   animator can lift them above the body (the near dip bar, for example). */
function drawProps3(svg, props, mode, bodyDepth, cx = 100) {
  const proj = projFor(mode), depth = depthFor(mode), front = [];
  const pts = a => a.map(q => proj(q).map(v => v.toFixed(1)).join(',')).join(' ');
  const fl = Array.from({ length: 36 }, (_, i) => { const a = i / 36 * 2 * Math.PI;
    return [cx + Math.cos(a) * 62, FLOOR, Math.sin(a) * 50]; });
  svgEl(svg, 'polygon', { class: 'floorp', points: pts(fl) });
  for (const p of props) for (const sh of propShapes(p)) {
    if (sh.box) { const c = boxCorners(sh.box), b = sh.box;
      svgEl(svg, 'polygon', { class: 'prop', points: hull2(c.map(proj)).map(q => q.map(v => v.toFixed(1)).join(',')).join(' ') });
      svgEl(svg, 'polygon', { class: 'prop prop-top', points: pts([[b[0], b[2], b[4]], [b[1], b[2], b[4]], [b[1], b[2], b[5]], [b[0], b[2], b[5]]]) }); }
    else if (sh.quad) svgEl(svg, 'polygon', { class: 'prop', points: pts(sh.quad) });
    else { const [a, b, w] = sh.line, A = proj(a), Bp = proj(b);
      const e = svgEl(svg, 'line', { class: 'prop', x1: A[0].toFixed(1), y1: A[1].toFixed(1), x2: Bp[0].toFixed(1), y2: Bp[1].toFixed(1),
        'stroke-width': w, 'stroke-linecap': 'round' });
      if ((depth(a) + depth(b)) / 2 > bodyDepth + 8) front.push(e); }
  }
  return front;
}
function drawProps(svg, props, mode, bodyDepth, cx) {
  if (isDiag(mode)) return drawProps3(svg, props, mode, bodyDepth, cx);
  const ln = (x1, y1, x2, y2, w) =>
    svgEl(svg, 'line', { class: 'prop', x1, y1, x2, y2, 'stroke-width': w, 'stroke-linecap': 'round' });
  const rect = (x, y, w, h, rx) => svgEl(svg, 'rect', { class: 'prop', x, y, width: w, height: h, rx });
  const C = 100;
  for (const p of props) {
    if (p.t === 'floor') {
      if (mode !== 'over') svgEl(svg, 'line', { class: 'floor', x1: 8, y1: FLOOR + 1.5, x2: 192, y2: FLOOR + 1.5,
        'stroke-width': 2.5, 'stroke-linecap': 'round' });
    } else if (p.t === 'bench') {
      const c = p.z || 0, cf = projFor('front')([0, 0, c])[0];
      if (mode === 'over') rect(p.x, 63 - c, p.w, 26, 6);
      else if (mode === 'front') { rect(cf - 16, p.y, 32, 7, 3);
        ln(cf - 11, p.y + 6, cf - 11, FLOOR, 4); ln(cf + 11, p.y + 6, cf + 11, FLOOR, 4); }
      else { rect(p.x, p.y, p.w, 7, 3);
        ln(p.x + 9, p.y + 6, p.x + 9, FLOOR, 4); ln(p.x + p.w - 9, p.y + 6, p.x + p.w - 9, FLOOR, 4); }
    } else if (p.t === 'curlbench') {
      const q = p.pts, x0 = Math.min(...q.map(v => v[0])), x1 = Math.max(...q.map(v => v[0])), top = Math.min(...q.map(v => v[1]));
      if (mode === 'over') rect(x0, 63, x1 - x0, 26, 6);
      else if (mode === 'front') { rect(C - 16, top, 32, 7, 3);
        ln(C - 11, top + 6, C - 11, FLOOR, 4); ln(C + 11, top + 6, C + 11, FLOOR, 4); }
      else { svgEl(svg, 'polygon', { class: 'prop', 'stroke-linejoin': 'round',
          points: q.concat(q.slice().reverse().map(v => [v[0], v[1] + 7])).map(v => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' ') });
        for (const x of [x0 + 6, x1 - 6]) ln(x, curlY(q, x) + 6, x, FLOOR, 4); }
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
      /* zc, d (optional): the mat's centre and half-width across the body. */
      const c = p.zc || 0, d = p.d || 18;
      if (mode === 'over') rect(p.x, 76 - c - d, p.w, d * 2, 6);
      else if (mode === 'front') rect(C + c - d - 6, FLOOR - 2.5, d * 2 + 12, 4, 2);
      else rect(p.x, FLOOR - 2.5, p.w, 4, 2);
    } else if (p.t === 'frame') {
      if (mode === 'over') ln(p.x, 54, p.x, 98, 4);
      else if (mode === 'front') { ln(C - 30, 58, C - 30, FLOOR, 4); ln(C + 30, 58, C + 30, FLOOR, 4); }
      else ln(p.x, 58, p.x, FLOOR, 4);
    } else if (p.t === 'post') {
      /* An upright: a band anchor or a cable tower. z = how far to the side. */
      const z = p.z || 0;
      if (mode === 'over') rect(p.x - 3, 76 - z - 3, 6, 6, 2);
      else if (mode === 'front') ln(C + z, p.y, C + z, FLOOR, 4);
      else ln(p.x, p.y, p.x, FLOOR, 4);
    } else if (p.t === 'dipbar') {
      if (mode === 'over') { ln(60, 60, 130, 60, 3.5); ln(60, 92, 130, 92, 3.5); }
      else if (mode === 'front') { ln(C - 17, p.y, C - 17, FLOOR, 3.5); ln(C + 17, p.y, C + 17, FLOOR, 3.5);
        ln(C - 24, p.y, C - 10, p.y, 3.5); ln(C + 10, p.y, C + 24, p.y, 3.5); }
      else { ln(62, p.y, 128, p.y, 3.5); ln(70, p.y, 70, FLOOR, 3.5); ln(120, p.y, 120, FLOOR, 3.5); }
    }
  }
}

/* Moving equipment, drawn after the figure so it reads on top. */
/* Where a body-borne bar sits (3D, z = 0), or null for a bar in the hands.
   'sh' / 'hip': fixed offsets (dx, dy) from the shoulder or hip centre.
   'back': the high-bar position on the upper traps, which tilts with the
   torso: `back` units behind the shoulder line, `up` units along the spine. */
function barAnchor(j, w) {
  if (!w || !w.at) return null;
  if (w.at === 'back') {
    const ux0 = j.shM[0] - j.hipM[0], uy0 = j.shM[1] - j.hipM[1], L = Math.hypot(ux0, uy0) || 1;
    const ux = ux0 / L, uy = uy0 / L, nx = uy, ny = -ux;          // n points out of the back
    const b = w.back != null ? w.back : 6.5, u = w.up != null ? w.up : 0.5;
    return [j.shM[0] + nx * b + ux * u, j.shM[1] + ny * b + uy * u, 0];
  }
  const a = w.at === 'sh' ? j.shM : w.at === 'hip' ? j.hipM : null;
  return a ? [a[0] + (w.dx || 0), a[1] + (w.dy || 0), 0] : null;
}
/* A dumbbell is a real 3D object: a short handle across the hand with a
   plate at each end. Its handle turns about the forearm by the pose's palm
   turn (`nq` near hand, `fq` far hand, degrees; absent = 0):
     0  handle across the body (curl, press: palms forward or back)
     90 handle front to back (hammer curl, neutral grip, lateral raise)
   so an Arnold press is 0 at the chin, 90 halfway, 180 at the top. The
   weight's `q` is the turn for poses that do not set one (hammer curl: 90). "Across"
   is the body's left-right axis made square to the forearm, blended with
   x × forearm so it never vanishes when the forearm points sideways. A
   handle has no direction, so its sign does not matter. Seen end-on (a curl
   from the side) the two plates overlap into one disc. */
const DB = { half: 5.6, plate: 3.9 };
function gripAxis(f, q) {
  const zp = [-f[0] * f[2], -f[1] * f[2], 1 - f[2] * f[2]];
  let xb = [0, -f[2], f[1]];
  if (zp[0] * xb[0] + zp[1] * xb[1] + zp[2] * xb[2] < 0) xb = xb.map(v => -v);
  let r = [0, 1, 2].map(i => zp[i] + xb[i]); const rl = Math.hypot(...r) || 1; r = r.map(v => v / rl);
  const n = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  const c = Math.cos(RAD(q || 0)), sn = Math.sin(RAD(q || 0));
  return [0, 1, 2].map(i => c * r[i] + sn * n[i]);
}
const unit3 = (e, h) => { const d = [h[0] - e[0], h[1] - e[1], h[2] - e[2]], L = Math.hypot(...d) || 1; return d.map(v => v / L); };
const HAND = { grip: 4.5 };
function wristOf(e, h, q, w) {
  if (!Number.isFinite(w)) return [h, h, e];
  const f = unit3(e, h), a = gripAxis(f, q);
  const b = [f[1] * a[2] - f[2] * a[1], f[2] * a[0] - f[0] * a[2], f[0] * a[1] - f[1] * a[0]];
  const c = Math.cos(RAD(w)), s = Math.sin(RAD(w)), d = [0, 1, 2].map(i => c * f[i] + s * b[i]);
  return [h, [0, 1, 2].map(i => h[i] + d[i] * HAND.grip), h];
}
function dbEnds(e, h, q) {
  const f = unit3(e, h), a = gripAxis(f, q);
  const m = [0, 1, 2].map(i => h[i] + f[i] * 1.5);
  return [m.map((v, i) => v - a[i] * DB.half), m.map((v, i) => v + a[i] * DB.half), m];
}
/* Point of a band or cable end: a joint name ('nk', 'nh', ...) or a fixed
   [x, y, z] anchor in body space. */
const qOf = (j, k, w) => (Number.isFinite(j[k]) ? j[k] : (w.q || 0));
const ptOf = (j, v) => typeof v === 'string' ? j[v] : v;

/* Weights in the diagonal camera are real 3D objects: the bar runs between
   the hands (or across the shoulders), plates are seen at an angle
   (ellipses). Each piece is drawn inside the arm group of the hand that
   holds it, so it is layered exactly like that hand. `back` is a group
   under the figure, for the middle of a bar resting behind the neck. */
function makeWeight3(svg, w, mode, back, arms) {
  const proj = projFor(mode), depth = depthFor(mode), cy = Math.cos(RAD(DIAG.yaw));
  const f1 = v => v.toFixed(1);
  const near = arms ? arms.nArm : svg, far = arms ? arms.fArm : svg;
  const ell = (cls, r, g = svg) => svgEl(g, 'ellipse', { class: cls, rx: f1(r * cy), ry: r });
  const lin = (cls, wd, g = svg) => svgEl(g, 'line', { class: cls, 'stroke-width': wd, 'stroke-linecap': 'round' });
  const putE = (e, p3) => { const p = proj(p3); e.setAttribute('cx', f1(p[0])); e.setAttribute('cy', f1(p[1])); };
  const seg = (e, a, b) => { const A = proj(a), B = proj(b);
    e.setAttribute('x1', f1(A[0])); e.setAttribute('y1', f1(A[1])); e.setAttribute('x2', f1(B[0])); e.setAttribute('y2', f1(B[1])); };
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  if (w.t === 'db') {
    const hands = [[near, 'nhb', 'nh', 'nq'], [far, 'fhb', 'fh', 'fq']].map(([g, e, h, q]) =>
      ({ e, h, q, bar: lin('barline', 2.2, g), p1: ell('iron', DB.plate, g), p2: ell('iron', DB.plate, g) }));
    return j => { for (const d of hands) { const [a, b] = dbEnds(j[d.e], j[d.h], qOf(j, d.q, w)); seg(d.bar, a, b); putE(d.p1, a); putE(d.p2, b); } };
  }
  if (w.t === 'db1' || w.t === 'pad') {
    const k = w.t === 'pad' ? 'na' : 'nh', e = ell('iron', w.t === 'pad' ? 3.5 : 6);
    return j => putE(e, j[k]);
  }
  if (w.t === 'band') {
    const b = lin('band', 2.6);
    return j => { const a = ptOf(j, w.from), c = ptOf(j, w.to), g = depth(mid(a, c)) < depth(j.hipM) - 2 ? back : svg;
      if (b.parentNode !== g) g.appendChild(b); seg(b, a, c); };
  }
  if (w.t === 'cables') {
    const parts = [[near, 'nh', 1], [far, 'fh', -1]].map(([g, h, sg]) => ({ h, sg, c: lin('cable', 1.6, g), k: ell('iron', 2.4, g) }));
    return j => { for (const p of parts) { seg(p.c, [w.a[0], w.a[1], p.sg * w.a[2]], j[p.h]); putE(p.k, j[p.h]); } };
  }
  if (w.t === 'bar') {
    const parts = [lin('barline', 3.5, far), lin('barline', 3.5, w.at === 'sh' || w.at === 'back' ? back : svg), lin('barline', 3.5, near)],
      plates = [ell('iron', w.plate || 7.2, near), ell('iron', w.plate || 7.2, far)];
    return j => {
      let pN, pF;
      const c = barAnchor(j, w);
      if (c) { pN = [c[0], c[1], 26]; pF = [c[0], c[1], -26]; }
      else { const d = [0, 1, 2].map(i => j.nh[i] - j.fh[i]), m = Math.hypot(...d) || 1, u = d.map(v => v / m);
        pN = add(j.nh, u, 7); pF = add(j.fh, u, -7); }
      const q1 = [0, 1, 2].map(i => pF[i] + (pN[i] - pF[i]) / 3), q2 = [0, 1, 2].map(i => pF[i] + (pN[i] - pF[i]) * 2 / 3);
      const segs = [[pF, q1], [q1, q2], [q2, pN]];
      segs.forEach(([a, b], i) => seg(parts[i], a, b));
      [pN, pF].forEach((p, i) => putE(plates[i], p));
    };
  }
  if (w.t === 'cable') {
    const c = lin('cable', 1.8), h = lin('barline', 3.5);
    return j => { seg(c, [w.a[0], w.a[1], 0], mid(j.nh, j.fh)); seg(h, j.nh, j.fh); };
  }
  if (w.t === 'sled') {
    const s = svgEl(svg, 'polygon', { class: 'prop' });
    return j => { const { c, u } = sledPlate(j);
      const P = [[-15, -18], [15, -18], [15, 18], [-15, 18]].map(o => proj([c[0] + u[0] * o[0], c[1] + u[1] * o[0], o[1]]));
      s.setAttribute('points', P.map(q => f1(q[0]) + ',' + f1(q[1])).join(' ')); };
  }
  return null;
}
/* Leg press plate: flat against the soles. c = centre, u = along the sole. */
function sledPlate(j) {
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  const a = mid(j.na, j.fan), t = mid(j.nf, j.ff), dx = t[0] - a[0], dy = t[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const u = [dx / L, dy / L], n = [-u[1], u[0]];          // n: out of the sole
  return { c: [(a[0] + t[0]) / 2 + n[0] * 3, (a[1] + t[1]) / 2 + n[1] * 3, 0], u };
}
function makeWeight(svg, w, mode, back, arms) {
  if (!w) return null;
  /* More than one piece of equipment (a band plus dumbbells, say). */
  if (Array.isArray(w)) { const us = w.map(x => makeWeight(svg, x, mode, back, arms)).filter(Boolean);
    return us.length ? j => us.forEach(u => u(j)) : null; }
  if (isDiag(mode)) return makeWeight3(svg, w, mode, back, arms);
  const proj = projFor(mode), flat = mode !== 'side';
  const circ = (cls, r) => svgEl(svg, 'circle', { class: cls, r });
  const lin = (cls, wd) => svgEl(svg, 'line', { class: cls, 'stroke-width': wd, 'stroke-linecap': 'round' });
  const put = (e, p3) => { const p = proj(p3);
    e.setAttribute('cx', p[0].toFixed(1)); e.setAttribute('cy', p[1].toFixed(1)); };
  const seg2 = (e, a, b) => { e.setAttribute('x1', a[0].toFixed(1)); e.setAttribute('y1', a[1].toFixed(1));
    e.setAttribute('x2', b[0].toFixed(1)); e.setAttribute('y2', b[1].toFixed(1)); };
  if (w.t === 'db') {
    /* Side camera: the far dumbbell is drawn faint, as before. */
    const hands = [['fhb', 'fh', 'fq', flat ? 'iron' : 'iron faint'], ['nhb', 'nh', 'nq', 'iron']].map(([e, h, q, cls]) =>
      ({ e, h, q, bar: lin(cls === 'iron' ? 'barline' : 'cable', 2.2), p1: circ(cls, DB.plate), p2: circ(cls, DB.plate) }));
    return j => { for (const d of hands) { const [a, b] = dbEnds(j[d.e], j[d.h], qOf(j, d.q, w));
      seg2(d.bar, proj(a), proj(b)); put(d.p1, a); put(d.p2, b); } };
  }
  if (w.t === 'band') {
    /* A band behind the body (around the far side of the knees) is drawn
       under the figure, so the body hides it. */
    const b = lin('band', 2.6), depth = depthFor(mode);
    return j => { const a = ptOf(j, w.from), c = ptOf(j, w.to), m = [0, 1, 2].map(i => (a[i] + c[i]) / 2);
      const g = back && depth(m) < depth(j.hipM) - 2 ? back : svg;
      if (b.parentNode !== g) g.appendChild(b); seg2(b, proj(a), proj(c)); };
  }
  if (w.t === 'cables') {
    /* One cable from each pulley to its own hand: a: [x, y, z], the near
       pulley; the far one mirrors it at -z. */
    const parts = [['fh', -1], ['nh', 1]].map(([h, sg]) => ({ h, sg, c: lin('cable', 1.6), k: circ('iron', 2.4) }));
    return j => { for (const p of parts) { seg2(p.c, proj([w.a[0], w.a[1], p.sg * w.a[2]]), proj(j[p.h])); put(p.k, j[p.h]); } };
  }
  if (w.t === 'db1') { const a = circ('iron', 6); return j => put(a, j.nh); }
  if (w.t === 'bar') {
    const bar = flat ? lin('barline', 3.5) : null, p1 = circ('iron', w.plate || 7.2), p2 = flat ? circ('iron', w.plate || 7.2) : null;
    const hub = flat ? null : circ('iron faint', 2.2);
    const put2 = (e, c) => { e.setAttribute('cx', c[0].toFixed(1)); e.setAttribute('cy', c[1].toFixed(1)); };
    return j => {
      let a, b;
      const anchor = barAnchor(j, w);
      if (flat) {
        if (anchor) { const s = proj(anchor); a = [s[0] - 26, s[1]]; b = [s[0] + 26, s[1]]; }
        else { const n = proj(j.nh), f = proj(j.fh);
          const dx = f[0] - n[0], dy = f[1] - n[1], m = Math.hypot(dx, dy) || 1;
          const ux = dx / m * 7, uy = dy / m * 7;
          a = [n[0] - ux, n[1] - uy]; b = [f[0] + ux, f[1] + uy]; }
      } else {
        /* Side camera: the bar points straight at the viewer, so the near
           plate hides the far one. One plate, the bar end as its hub. */
        const c = anchor ? proj(anchor) : proj(j.nh);
        put2(p1, c); put2(hub, c); return;
      }
      seg2(bar, a, b);
      p1.setAttribute('cx', a[0].toFixed(1)); p1.setAttribute('cy', a[1].toFixed(1));
      p2.setAttribute('cx', b[0].toFixed(1)); p2.setAttribute('cy', b[1].toFixed(1));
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
      const { c, u } = sledPlate(j), m = proj(c);
      if (mode === 'over') seg2(s, [m[0], 76 - 16], [m[0], 76 + 16]);
      else if (mode === 'front') seg2(s, [m[0] - 18, m[1]], [m[0] + 18, m[1]]);
      else seg2(s, [c[0] - u[0] * 15, c[1] - u[1] * 15], [c[0] + u[0] * 15, c[1] + u[1] * 15]);
    };
  }
  if (w.t === 'pad') { const a = circ('iron', 3.5); return j => put(a, j.na); }
  return null;
}

/* gym-plan-artifact motion layer v4 — makes the ANIMS key poses move like a
   person instead of a puppet. Same inputs as v3 (an ANIMS entry), same output
   (a pose object for setPose), so the pose library is untouched.

   What it adds, and why:
   1. Smooth path through the key poses (Catmull-Rom spline), so a movement
      never brakes at an in-between pose. In v3 the walk stopped dead at each
      of its 4 keys; reps had a kink at every middle key.
   2. Rep rhythm. A rep is: pause at the start pose, forward pass, short
      turnaround, return pass. The slower pass (the lowering phase) cruises at
      a steady speed; the faster pass uses a minimum-jerk curve, the profile
      measured in real human reaching (Flash & Hogan 1985).
   3. Overlap and follow-through. Torso, head and arms follow their target
      through a spring (second-order system: f = speed in Hz, z = damping).
      Forearms are looser than upper arms, so the hand settles last. Legs and
      hips stay exact: they carry the body and keep the feet planted.
   4. Breathing. The shoulder girdle rises on the inhale and settles on the
      exhale, timed to the lift: inhale on the lowering pass, exhale on effort.
   5. Planted feet. When every key pose agrees on where the ankle is, the hips
      are nudged each frame so the ankle stays exactly there (spline blending
      of joint angles otherwise lets feet skate a little). */

const MOTION = {
  springs: [
    { keys: ['t'], f: 3.2, z: 0.8 },                    // torso trails the hips
    { keys: ['ht'], f: 2.4, z: 0.62 },                  // head trails the torso
    { keys: ['na1', 'fa1', 'naA', 'faA'], f: 3.0, z: 0.72 },  // upper arms
    { keys: ['na2', 'fa2'], f: 2.5, z: 0.62 } ],        // forearms: loosest
  holdStart: 0.14,   // fraction of a rep paused at the start pose
  holdEnd: 0.05,     // fraction spent turning around at the far pose
  slowdown: 1.4,     // reps gain pauses, so stretch the cycle to keep the speed
  cruiseRamp: 0.3,   // slow pass: fraction of time spent speeding up / slowing
  breath: 0.9,       // shoulder rise on a full breath, canvas units
  plantTol: 1.5,     // key-pose ankle spread under which feet count as planted
  step: 1 / 240 };   // spring sub-step, seconds

/* Second-order spring (t3ssel8r, "Giving Personality to Procedural
   Animations using Math"). Stable for any frame time via the k2 clamp. */
function makeSpring(f, z, x0) {
  const k1 = z / (Math.PI * f), k2 = 1 / ((2 * Math.PI * f) ** 2);
  let y = x0, yd = 0;
  return (T, x) => {
    const k2s = Math.max(k2, T * T / 2 + T * k1 / 2, T * k1);
    y += T * yd; yd += T * (x - y - k1 * yd) / k2s; return y;
  };
}

const minJerk = t => t * t * t * (10 - 15 * t + 6 * t * t);
/* Speed ramps up smoothly, cruises, ramps down: a controlled lowering. */
function cruise(t) {
  const a = MOTION.cruiseRamp, v = 1 / (1 - a), k = a / Math.PI;
  if (t < a) return v * (t / 2 - k / 2 * Math.sin(Math.PI * t / a));
  if (t > 1 - a) return 1 - cruise(1 - t);
  return v * (a / 2 + (t - a));
}
const catmull = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t
  + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);

function makeMotion(ex) {
  const poses = ex.poses, n = poses.length, keys = Object.keys(poses[0]);
  const cyc = !!ex.cyclic;
  const cycleMs = cyc ? ex.dur : ex.dur * MOTION.slowdown;
  const h0 = MOTION.holdStart, h1 = MOTION.holdEnd, move = 1 - h0 - h1;
  const asym = ex.asym == null ? 0.5 : ex.asym;
  const fwd = asym * move, back = move - fwd;
  /* The slower pass is the lowering (eccentric) one whichever way the key
     poses run, so it gets the cruise profile and the faster one min-jerk. */
  const easeF = fwd > back ? cruise : minJerk, easeB = back > fwd ? cruise : minJerk;
  const inhaleOnFwd = fwd >= back;
  const at = i => poses[cyc ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))];

  function path(q) {                      // q in pose-index units
    const i = Math.floor(q), t = q - i, o = {};
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (const k of keys) o[k] = catmull(a[k], b[k], c[k], d[k], t);
    return o;
  }
  function progress(u) {                  // 0..1 along the pose list
    if (u < h0) return 0;
    if (u < h0 + fwd) return easeF((u - h0) / fwd);
    if (u < h0 + fwd + h1) return 1;
    return 1 - easeB((u - h0 - fwd - h1) / back);
  }
  /* 0 = empty lungs, 1 = full. Walking breathes every two strides. */
  function breath(u) {
    if (cyc) return 0.5 - 0.5 * Math.cos(Math.PI * u);
    const sm = t => t * t * (3 - 2 * t);
    const endFwd = h0 + fwd, endTurn = endFwd + h1;
    if (inhaleOnFwd) return u < endFwd ? sm(u / endFwd)
      : u < endTurn ? 1 : 1 - sm((u - endTurn) / (1 - endTurn));
    return u < h0 ? 1 : u < endFwd ? 1 - sm((u - h0) / fwd)
      : u < endTurn ? 0 : sm((u - endTurn) / (1 - endTurn));
  }
  function raw(u, withBreath) {
    const p = cyc ? path(u * n) : path(progress(u) * (n - 1));
    if (withBreath) p.sh = (p.sh || 0) + MOTION.breath * breath(u);
    return p;
  }

  /* Planted feet: do all key poses put the near ankle in the same spot? */
  let anchor = null;
  if (!cyc) {
    const ank = poses.map(p => fk3(p).na);
    const spread = Math.max(...ank.map(a => Math.hypot(a[0] - ank[0][0], a[1] - ank[0][1])));
    /* `plant: true` on an ANIMS entry forces it for exercises whose key
       poses disagree slightly but whose balance survives the hip nudge
       (checked by eye). Never force it where the nudge would move the body's
       weight past the toes (rdl, kbswing): fix those poses instead. */
    if (ex.plant || spread < MOTION.plantTol) anchor = ank[0];
  }
  function plant(p) {
    if (!anchor) return p;
    const a = fk3(p).na;
    p.x += anchor[0] - a[0]; p.y += anchor[1] - a[1];
    return p;
  }

  /* Live state: springs per channel group, created fresh by reset(). */
  let sp = null;
  function reset() {
    const p0 = raw(0, true);
    sp = [];
    for (const g of MOTION.springs) for (const k of g.keys)
      if (k in p0) sp.push([k, makeSpring(g.f, g.z, p0[k])]);
    /* Pre-roll one full cycle so the first visible frame is already in the
       steady rhythm, with no start-up wobble. */
    const steps = Math.ceil(cycleMs / 1000 / MOTION.step);
    for (let i = 1; i <= steps; i++) advance(i / steps % 1, MOTION.step);
  }
  function advance(u, dt) {
    const p = raw(u, true);
    let left = Math.min(dt, 0.25);
    const vals = {};
    do {                                  // T = 0 just reads the spring
      const T = Math.min(MOTION.step, left); left -= T;
      for (const [k, s] of sp) vals[k] = s(T, p[k]);
    } while (left > 1e-9);
    for (const [k] of sp) p[k] = vals[k];
    return plant(p);
  }
  return {
    cycleMs,
    reset,
    frame: (u, dt) => advance(u, dt),
    /* Reduced-motion still: mid-way through the forward pass, no springs. */
    still: () => plant(raw(cyc ? 0.1 : h0 + fwd * 0.6, false)),
  };
}

/* ---- Coaching overlay (optional): live joint angle + motion arrow ---------
   Degree readout (corner of the stage) + an arc on the joint: the true 3D angle of the joint that works hardest in the
   lift (auto-picked as the one whose angle changes most across the key poses;
   `focus: 'hip'` etc. on an ANIMS entry overrides). The arc is drawn only in
   the side view, where a projected angle is honest; other views show the
   readout alone. Motion arrow: which way the bar (or the hips, when there is
   no weight) is travelling right now. It fades out during pauses, so the
   rhythm of the rep is visible too. Cyclic gaits get no arrow. */
const OVERLAY_JOINTS = {
  knee: j => [j.hipN, j.nk, j.na],
  elbow: j => [j.shN, j.ne, j.nwr],
  wrist: j => [j.ne, j.nwr, j.nh],
  hip: j => [j.shM, j.hipM, [j.nk[0], j.nk[1], 0]],
  shoulder: j => [j.hipM, j.shM, [j.ne[0], j.ne[1], 0]] };
function angle3(a, b, c) {
  const u = [0, 1, 2].map(i => a[i] - b[i]), v = [0, 1, 2].map(i => c[i] - b[i]);
  const d = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
  return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI;
}
function pickFocus(ex) {
  if (ex.focus !== undefined) return ex.focus;
  const js = ex.poses.map(fk3);
  let best = null, range = 25;             // under 25° of change: no label
  for (const n in OVERLAY_JOINTS) {
    const v = js.map(j => angle3(...OVERLAY_JOINTS[n](j)));
    const r = Math.max(...v) - Math.min(...v);
    if (r > range) { range = r; best = n; }
  }
  return best;
}
function makeOverlay(svg, ex, mode) {
  const proj = projFor(mode), focus = pickFocus(ex);
  const g = svgEl(svg, 'g', { class: 'ovl' });
  const arc = focus && mode === 'side' ? svgEl(g, 'path', { class: 'ovl-arc' }) : null;
  const txt = focus ? svgEl(g, 'text', { class: 'ovl-txt', x: 8, y: 14 }) : null;
  /* No arrow from overhead: there the bar travels toward the camera and the
     arrow would only show a misleading sideways drift. */
  const pick = ex.cyclic || mode === 'over' ? null
    : ex.weight ? (ex.weight.at ? j => barAnchor(j, ex.weight) : j => j.nh)
    : (() => { const h = ex.poses.map(p => fk3(p).hipM);
        const span = Math.max(...h.map(q => Math.hypot(q[0] - h[0][0], q[1] - h[0][1])));
        return span > 5 ? j => j.hipM : j => j.nh; })();
  const arrow = pick ? svgEl(g, 'polygon', { class: 'ovl-arrow' }) : null;
  let prev = null, vx = 0, vy = 0, peak = 1e-6;
  const f1 = v => v.toFixed(1);
  return function update(j, dt) {
    if (focus) {
      const [A, B, C] = OVERLAY_JOINTS[focus](j);
      const deg = Math.round(angle3(A, B, C));
      const a = proj(A), b = proj(B), c = proj(C);
      const ua = Math.atan2(a[1] - b[1], a[0] - b[0]), uc = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let d = uc - ua; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      if (arc) arc.setAttribute('opacity', deg > 165 ? 0 : 1);  // no arc on a straight limb
      if (arc && deg <= 165) { const r = 10, e0 = [b[0] + r * Math.cos(ua), b[1] + r * Math.sin(ua)],
          e1 = [b[0] + r * Math.cos(ua + d), b[1] + r * Math.sin(ua + d)];
        arc.setAttribute('d', `M${f1(e0[0])},${f1(e0[1])}A${r},${r} 0 0 ${d > 0 ? 1 : 0} ${f1(e1[0])},${f1(e1[1])}`); }
      /* Number lives in a fixed corner readout: a label chasing the joint
         collides with benches, bars and the body somewhere in the library. */
      txt.textContent = `${focus} ${deg}°`;
    }
    if (arrow) {
      const p = proj(pick(j));
      if (prev && dt > 0) {                 // smoothed screen velocity
        const k = Math.min(1, dt / 0.08);
        vx += ((p[0] - prev[0]) / dt - vx) * k; vy += ((p[1] - prev[1]) / dt - vy) * k;
      }
      prev = p;
      const sp = Math.hypot(vx, vy); peak = Math.max(sp, peak * 0.999);
      const op = sp < 6 ? 0 : Math.max(0, Math.min(1, (sp / peak - 0.12) / 0.3));
      if (op < 0.02) { arrow.setAttribute('opacity', 0); return; }
      const ux = vx / sp, uy = vy / sp, nx = -uy, ny = ux;
      /* Park the arrow beside the body, never on it: sideways from the
         tracked point, on the side away from the trunk (the hips themselves
         get theirs behind the seat in side view, to the right in front). */
      const ctr = proj(j.hipM), cs = proj(j.shM), mx = (ctr[0] + cs[0]) / 2;
      const trunk = pick(j) === j.hipM || Math.abs(p[0] - mx) < 6;
      const side = trunk ? (mode === 'side' ? -1 : 1) : Math.sign(p[0] - mx);
      const gap = 22 + (ex.weight && ex.weight.t === 'bar' && mode === 'side' ? 6 : 0);
      const sd = (p[0] + side * gap < 12 || p[0] + side * gap > 188) ? -side : side;
      const ox = p[0] + sd * gap, oy = p[1], L = 8, H = 4.5, W = 1.4, HW = 4;
      const pt = (a, b) => [ox + ux * a + nx * b, oy + uy * a + ny * b];
      const P = [pt(-L, W), pt(L - H, W), pt(L - H, HW), pt(L, 0), pt(L - H, -HW), pt(L - H, -W), pt(-L, -W)];
      arrow.setAttribute('points', P.map(q => f1(q[0]) + ',' + f1(q[1])).join(' '));
      arrow.setAttribute('opacity', op.toFixed(2));
    }
  };
}

/* ---- Pose library. dur = ms for one full cycle. `lying` marks exercises
   performed horizontally, whose front view renders from overhead. `plant`
   forces planted feet (see the motion layer). walk, benchpress and dbbench
   were re-solved in v4 from measured data (dev/pose-solvers/solve-poses.js):
   gait angles (Perry), bench bottom elbow and touch point (van den Tillaar &
   Ettema; Starting Strength). v5 re-solved rdl and kbswing (planted feet,
   balance over mid-foot, bar or bell path; dev/pose-solvers/solve-rdl.js,
   solve-kbswing.js). Every other entry was then re-solved from research
   targets plus balance physics, one solver per family in dev/pose-solvers/
   (solve-legs-standing, solve-leg-machines, solve-presses, solve-pulls,
   solve-arms, solve-core, solve-extras); each file lists its sources. ---- */
const ANIMS = {
  walk: { dur: 1200, cyclic: true, props: [{ t: 'tread' }], poses: [
    P({ x: 88, y: 92.7, t: 5, ht: -2, nl1: 21.4, nl2: 17.4, nf: 104, fl1: -16.1, fl2: -48.1, ff: 48, na1: -13, na2: 1, fa1: 17, fa2: 51 }),
    P({ x: 88, y: 90.8, t: 5, ht: -2, nl1: 13.8, nl2: -1.2, nf: 90, fl1: -4, fl2: -60, ff: 40, na1: -8.6, na2: 8.3, fa1: 12.6, fa2: 43.7 }),
    P({ x: 88, y: 90.3, t: 5, ht: -2, nl1: -2.5, nl2: -9.5, nf: 90, fl1: 18, fl2: -44, ff: 62, na1: 2, na2: 26, fa1: 2, fa2: 26 }),
    P({ x: 88, y: 90.1, t: 5, ht: -2, nl1: -15.5, nl2: -21.5, nf: 74, fl1: 25, fl2: 5, ff: 98, na1: 12.6, na2: 43.7, fa1: -8.6, fa2: 8.3 }),
    P({ x: 88, y: 92.7, t: 5, ht: -2, nl1: -16.1, nl2: -48.1, nf: 48, fl1: 21.4, fl2: 17.4, ff: 104, na1: 17, na2: 51, fa1: -13, fa2: 1 }),
    P({ x: 88, y: 90.8, t: 5, ht: -2, nl1: -4, nl2: -60, nf: 40, fl1: 13.8, fl2: -1.2, ff: 90, na1: 12.6, na2: 43.7, fa1: -8.6, fa2: 8.3 }),
    P({ x: 88, y: 90.3, t: 5, ht: -2, nl1: 18, nl2: -44, nf: 62, fl1: -2.5, fl2: -9.5, ff: 90, na1: 2, na2: 26, fa1: 2, fa2: 26 }),
    P({ x: 88, y: 90.1, t: 5, ht: -2, nl1: 25, nl2: 5, nf: 98, fl1: -15.5, fl2: -21.5, ff: 74, na1: -8.6, na2: 8.3, fa1: 12.6, fa2: 43.7 }) ] },

  squat: { focus: 'knee', dur: 2100, asym: 0.58, plant: true, poses: [
    P({ x: 89.5, y: 90.3, t: 6.5, ht: -1.9, na1: 85, na2: 88, naA: 6, fa1: 85, fa2: 88, faA: -6, nl1: 4, nl2: -2, nlA: 15, fl1: 4, fl2: -2, flA: -15, nf: 90, ff: 90 }),
    P({ x: 78.9, y: 98.7, t: 39, ht: -11.7, na1: 85, na2: 88, naA: 6, fa1: 85, fa2: 88, faA: -6, nl1: 45, nl2: -16, nlA: 15, fl1: 45, fl2: -16, flA: -15, nf: 90, ff: 90 }),
    P({ x: 76.5, y: 119.3, t: 45.5, ht: -13.7, na1: 85, na2: 88, naA: 6, fa1: 85, fa2: 88, faA: -6, nl1: 90, nl2: -30, nlA: 15, fl1: 90, fl2: -30, flA: -15, nf: 90, ff: 90 }) ] },

  backsquat: { focus: 'knee', dur: 2300, asym: 0.58, plant: true, weight: { t: 'bar', at: 'back' }, poses: [
    P({ x: 89.5, y: 90.3, t: 13, ht: -3.9, na1: -37.1, na2: 173.8, naA: -52.1, fa1: -37.1, fa2: 173.8, faA: 52.1, nl1: 4, nl2: -2, nlA: 15, fl1: 4, fl2: -2, flA: -15, nf: 90, ff: 90 }),
    P({ x: 78.9, y: 98.7, t: 37.5, ht: -11.3, na1: -51.2, na2: 159.8, naA: -58.8, fa1: -51.2, fa2: 159.8, faA: 58.8, nl1: 45, nl2: -16, nlA: 15, fl1: 45, fl2: -16, flA: -15, nf: 90, ff: 90 }),
    P({ x: 76.5, y: 119.3, t: 42.5, ht: -12.8, na1: -53.7, na2: 157.2, naA: -60.9, fa1: -53.7, fa2: 157.2, faA: 60.9, nl1: 90, nl2: -30, nlA: 15, fl1: 90, fl2: -30, flA: -15, nf: 90, ff: 90 }) ] },

  benchpress: { dur: 1900, asym: 0.6, lying: true, props: [{ t: 'bench', x: 50, w: 80, y: 116 }],
    weight: { t: 'bar' }, poses: [
    P({ x: 96, y: 112, t: -88, ht: 8,
        na1: -160, na2: -160, naA: -90, fa1: -160, fa2: -160, faA: 90, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8,
        na1: -107, na2: -194, naA: -111, fa1: -107, fa2: -194, faA: 111, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8,
        na1: -68, na2: -186, naA: -125, fa1: -68, fa2: -186, faA: 125, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }) ] },

  dbbench: { dur: 1900, asym: 0.6, lying: true, props: [{ t: 'bench', x: 50, w: 80, y: 116 }],
    weight: { t: 'db' }, poses: [
    P({ x: 96, y: 112, t: -88, ht: 8,
        na1: -160, na2: -160, naA: -90, fa1: -160, fa2: -160, faA: 90, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8,
        na1: -107, na2: -194, naA: -111, fa1: -107, fa2: -194, faA: 111, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 112, t: -88, ht: 8,
        na1: -68, na2: -186, naA: -125, fa1: -68, fa2: -186, faA: 125, nl1: 74, nl2: 14, fl1: 70, fl2: 17, nlA: 10, flA: -10, nf: 100, ff: 100 }) ] },

  inclinepress: { focus: 'elbow', dur: 1800, asym: 0.45, props: [{ t: 'seat', x: 96, y: 108, back: -60 }],
    weight: { t: 'db' }, poses: [
    P({ x: 96, y: 104, t: -60, ht: 10, na1: 62.2, na2: -180, naA: 71, fa1: 62.2, fa2: -180, faA: -71, nl1: 70, nl2: 25, nlA: 10, fl1: 66, fl2: 28, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 104, t: -60, ht: 10, na1: 114.4, na2: -145.8, naA: 65.3, fa1: 114.4, fa2: -145.8, faA: -65.3, nl1: 70, nl2: 25, nlA: 10, fl1: 66, fl2: 28, flA: -10, nf: 100, ff: 100 }),
    P({ x: 96, y: 104, t: -60, ht: 10, na1: 190.2, na2: -184.2, naA: 116.6, fa1: 190.2, fa2: -184.2, faA: -116.6, nl1: 70, nl2: 25, nlA: 10, fl1: 66, fl2: 28, flA: -10, nf: 100, ff: 100 }) ] },

  chestpress: { focus: 'elbow', dur: 1600, asym: 0.42, props: [{ t: 'seat', x: 86, y: 108, back: -6 }, { t: 'frame', x: 134 }],
    weight: { t: 'db' }, poses: [
    P({ x: 86, y: 104, t: -8, ht: 2, na1: 2.7, na2: 136.1, naA: 48.2, fa1: 2.7, fa2: 136.1, faA: -48.2, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }),
    P({ x: 86, y: 104, t: -8, ht: 2, na1: 28.9, na2: 125.7, naA: 19.2, fa1: 28.9, fa2: 125.7, faA: -19.2, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }),
    P({ x: 86, y: 104, t: -8, ht: 2, na1: 72.5, na2: 86.9, naA: 3.1, fa1: 72.5, fa2: 86.9, faA: -3.1, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }) ] },

  latpulldown: { focus: 'elbow', dur: 1800, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108 }],
    weight: { t: 'cable', a: [86.4, 4] }, poses: [
    P({ x: 86, y: 104, t: -8, ht: -4, na1: 156.6, na2: 171, naA: 68.2, fa1: 156.6, fa2: 171, faA: -68.2, nl1: 75, nl2: 10, nlA: 10, fl1: 71, fl2: 13, flA: -10, nf: 100, ff: 100 }),
    P({ x: 86, y: 104, t: -13, ht: 0, na1: 98.6, na2: 208.3, naA: 62.9, fa1: 98.6, fa2: 208.3, faA: -62.9, nl1: 75, nl2: 10, nlA: 10, fl1: 71, fl2: 13, flA: -10, nf: 100, ff: 100 }),
    P({ x: 86, y: 104, t: -18, ht: 4, na1: 36, na2: 180, naA: 58.3, fa1: 36, fa2: 180, faA: -58.3, nl1: 75, nl2: 10, nlA: 10, fl1: 71, fl2: 13, flA: -10, nf: 100, ff: 100 }) ] },

  shoulderpress: { plant: true, focus: 'elbow', dur: 1600, asym: 0.45, weight: { t: 'db' }, poses: [
    P({ x: 91.3, y: 90.2, t: 0.5, ht: 0, na1: 81.4, na2: 180, naA: 59.6, fa1: 81.4, fa2: 180, faA: -59.6, nl1: 0, nl2: -2, nlA: 4, fl1: 0, fl2: -2, flA: -4, nf: 90, ff: 90 }),
    P({ x: 91.9, y: 90.2, t: 0.5, ht: 0, na1: 120.5, na2: 206.5, naA: 49.9, fa1: 120.5, fa2: 206.5, faA: -49.9, nl1: -0.8, nl2: -2.8, nlA: 4, fl1: -0.8, fl2: -2.8, flA: -4, nf: 90, ff: 90 }),
    P({ x: 93, y: 90.3, t: 1.3, ht: 0, na1: 191.6, na2: 177.2, naA: 108.4, fa1: 191.6, fa2: 177.2, faA: -108.4, nl1: -2, nl2: -4, nlA: 4, fl1: -2, fl2: -4, flA: -4, nf: 90, ff: 90 }) ] },

  ohp: { plant: true, focus: 'elbow', dur: 1700, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ x: 93.2, y: 90.3, t: -7.8, ht: 0, na1: 33.2, na2: -165.2, naA: 38.9, fa1: 33.2, fa2: -165.2, faA: -38.9, nl1: -2.3, nl2: -4.3, nlA: 4, fl1: -2.3, fl2: -4.3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 93.9, y: 90.3, t: -8.5, ht: -8, na1: 96.7, na2: -129.8, naA: 41.5, fa1: 96.7, fa2: -129.8, faA: -41.5, nl1: -3, nl2: -5, nlA: 4, fl1: -3, fl2: -5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 93.2, y: 90.3, t: 1, ht: 0, na1: 168.3, na2: -179.9, naA: 94.2, fa1: 168.3, fa2: -179.9, faA: -94.2, nl1: -2.3, nl2: -4.3, nlA: 4, fl1: -2.3, fl2: -4.3, flA: -4, nf: 90, ff: 90 }) ] },

  row: { focus: 'elbow', dur: 1500, asym: 0.45, props: [{ t: 'bench', x: 58, w: 44, y: 124 }],
    weight: { t: 'cable', a: [188, 110.4] }, poses: [
    P({ x: 78, y: 120, t: 12, ht: -4, na1: 46.2, na2: 60.6, naA: -17.4, fa1: 46.2, fa2: 60.6, faA: 17.4, nl1: 70, nl2: 55, nlA: 10, fl1: 66, fl2: 51, flA: -10, nf: 100, ff: 100 }),
    P({ x: 78, y: 120, t: 4, ht: -2, na1: 11.6, na2: 78.1, naA: -24.6, fa1: 11.6, fa2: 78.1, faA: 24.6, nl1: 70, nl2: 55, nlA: 10, fl1: 66, fl2: 51, flA: -10, nf: 100, ff: 100 }),
    P({ x: 78, y: 120, t: -4, ht: 0, na1: -10.6, na2: 78.3, naA: -40.2, fa1: -10.6, fa2: 78.3, faA: 40.2, nl1: 70, nl2: 55, nlA: 10, fl1: 66, fl2: 51, flA: -10, nf: 100, ff: 100 }) ] },

  legpress: { focus: 'knee', dur: 1700, asym: 0.42, props: [{ t: 'seat', x: 76, y: 116, back: -56 }],
    weight: { t: 'sled' }, poses: [
    P({ x: 76, y: 112, t: -56, ht: 6, na1: 51.3, na2: 63.8, naA: 9.1, fa1: 51.3, fa2: 63.8, faA: -9.1, nl1: 193.7, nl2: 103.7, nlA: 10, fl1: 193.7, fl2: 103.7, flA: -10, nf: 225, ff: 225 }),
    P({ x: 76, y: 112, t: -56, ht: 6, na1: 51.3, na2: 63.8, naA: 9.1, fa1: 51.3, fa2: 63.8, faA: -9.1, nl1: 171.7, nl2: 121.7, nlA: 10, fl1: 171.7, fl2: 121.7, flA: -10, nf: 225, ff: 225 }),
    P({ x: 76, y: 112, t: -56, ht: 6, na1: 51.3, na2: 63.8, naA: 9.1, fa1: 51.3, fa2: 63.8, faA: -9.1, nl1: 151.8, nl2: 141.8, nlA: 10, fl1: 151.8, fl2: 141.8, flA: -10, nf: 225, ff: 225 }) ] },

  legext: { focus: 'knee', dur: 1500, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108, back: -10 }],
    weight: { t: 'pad' }, poses: [
    P({ x: 86, y: 104, t: -10, ht: 4, na1: 25, na2: 40, naA: 6, fa1: 20, fa2: 35, faA: -6, nl1: 86, nl2: -4, nlA: 8, fl1: 86, fl2: -4, flA: -8, nf: 86, ff: 86 }),
    P({ x: 86, y: 104, t: -10, ht: 4, na1: 25, na2: 40, naA: 6, fa1: 20, fa2: 35, faA: -6, nl1: 86, nl2: 86, nlA: 8, fl1: 86, fl2: 86, flA: -8, nf: 176, ff: 176 }) ] },

  legcurl: { focus: 'knee', dur: 1500, asym: 0.45, lying: true, props: [{ t: 'curlbench', pts: [[57, 115.8], [77.7, 110.3], [113.4, 120.4]] }],
    weight: { t: 'pad' }, poses: [
    P({ x: 78, y: 104, t: 108, ht: -22, na1: -29.9, na2: 106.6, naA: 73.9, fa1: -29.9, fa2: 106.6, faA: -73.9, nl1: -78, nl2: -78, nlA: 4, fl1: -78, fl2: -78, flA: -4, nf: 12, ff: 12 }),
    P({ x: 78, y: 104, t: 108, ht: -22, na1: -29.9, na2: 106.6, naA: 73.9, fa1: -29.9, fa2: 106.6, faA: -73.9, nl1: -78, nl2: -168, nlA: 4, fl1: -78, fl2: -168, flA: -4, nf: -78, ff: -78 }) ] },

  calfraise: { dur: 1300, asym: 0.45, weight: { t: 'db', q: 90 }, poses: [
    P({ x: 93.4, y: 90.3, t: 1, ht: 0, na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78, nl1: -2.5, nl2: -4.5, nlA: 4, fl1: -2.5, fl2: -4.5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 97.2, y: 85.3, t: 1, ht: 0, na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78, nl1: -5, nl2: -7, nlA: 4, fl1: -5, fl2: -7, flA: -4, nf: 55, ff: 55 }) ] },

  curl: { plant: true, focus: 'elbow', dur: 1400, asym: 0.42, weight: { t: 'db' }, poses: [
    P({ x: 93, y: 90.3, t: 0.8, ht: -0.2, na1: 0, na2: 5, naA: 0, fa1: 0, fa2: 5, faA: 0, gz: 17, nl1: -2, nl2: -4, nlA: 4, fl1: -2, fl2: -4, flA: -4, nf: 90, ff: 90 }),
    P({ x: 89.8, y: 90.2, t: -0.3, ht: 0.1, na1: 4, na2: 74, naA: 0, fa1: 4, fa2: 74, faA: 0, gz: 17, nl1: 1.8, nl2: -0.3, nlA: 4, fl1: 1.8, fl2: -0.3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 90.7, y: 90.2, t: 0.3, ht: -0.1, na1: 12, na2: 147, naA: 0, fa1: 12, fa2: 147, faA: 0, gz: 17, nl1: 0.8, nl2: -1.3, nlA: 4, fl1: 0.8, fl2: -1.3, flA: -4, nf: 90, ff: 90 }) ] },

  barbellcurl: { plant: true, focus: 'elbow', dur: 1500, asym: 0.42, weight: { t: 'bar' }, poses: [
    P({ x: 91.3, y: 90.2, t: 0.3, ht: -0.1, na1: 9, na2: 14, naA: 0, fa1: 9, fa2: 14, faA: 0, gz: 14, nl1: 0, nl2: -2, nlA: 4, fl1: 0, fl2: -2, flA: -4, nf: 90, ff: 90 }),
    P({ x: 88.5, y: 90.2, t: -0.3, ht: 0.1, na1: 4, na2: 74, naA: 0, fa1: 4, fa2: 74, faA: 0, gz: 14, nl1: 3.3, nl2: 1.3, nlA: 4, fl1: 3.3, fl2: 1.3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 89.8, y: 90.2, t: -0.3, ht: 0.1, na1: 12, na2: 147, naA: 0, fa1: 12, fa2: 147, faA: 0, gz: 14, nl1: 1.8, nl2: -0.3, nlA: 4, fl1: 1.8, fl2: -0.3, flA: -4, nf: 90, ff: 90 }) ] },

  hammercurl: { plant: true, focus: 'elbow', dur: 1400, asym: 0.42, weight: { t: 'db', q: 90 }, poses: [
    P({ x: 93, y: 90.3, t: 0.8, ht: -0.2, na1: 0, na2: 5, naA: 0, fa1: 0, fa2: 5, faA: 0, gz: 17, nl1: -2, nl2: -4, nlA: 4, fl1: -2, fl2: -4, flA: -4, nf: 90, ff: 90 }),
    P({ x: 89.8, y: 90.2, t: -0.3, ht: 0.1, na1: 4, na2: 74, naA: 0, fa1: 4, fa2: 74, faA: 0, gz: 17, nl1: 1.8, nl2: -0.3, nlA: 4, fl1: 1.8, fl2: -0.3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 90.7, y: 90.2, t: 0.3, ht: -0.1, na1: 12, na2: 147, naA: 0, fa1: 12, fa2: 147, faA: 0, gz: 17, nl1: 0.8, nl2: -1.3, nlA: 4, fl1: 0.8, fl2: -1.3, flA: -4, nf: 90, ff: 90 }) ] },

  pushdown: { plant: true, focus: 'elbow', dur: 1300, asym: 0.42, weight: { t: 'cable', a: [117.3, 4] }, poses: [
    P({ x: 89.8, y: 90.2, t: 12, ht: -3.6, na1: -4, na2: 91, naA: 0, fa1: -4, fa2: 91, faA: 0, gz: 11, nl1: 1.8, nl2: -0.3, nlA: 4, fl1: 1.8, fl2: -0.3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 90, y: 90.2, t: 12, ht: -3.6, na1: -4, na2: 41, naA: 0, fa1: -4, fa2: 41, faA: 0, gz: 13, nl1: 1.5, nl2: -0.5, nlA: 4, fl1: 1.5, fl2: -0.5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 90.2, y: 90.2, t: 12, ht: -3.6, na1: -4, na2: -2, naA: 0, fa1: -4, fa2: -2, faA: 0, gz: 15, nl1: 1.3, nl2: -0.8, nlA: 4, fl1: 1.3, fl2: -0.8, flA: -4, nf: 90, ff: 90 }) ] },

  overheadext: { plant: true, focus: 'elbow', dur: 1500, asym: 0.45, weight: { t: 'db1' }, poses: [
    P({ x: 93.9, y: 90.3, t: 2.5, ht: 0, na1: 168, na2: 288, naA: 0, fa1: 168, fa2: 288, faA: 0, gz: 2, nl1: -3, nl2: -5, nlA: 4, fl1: -3, fl2: -5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 93.9, y: 90.3, t: 2, ht: 0, na1: 168, na2: 228, naA: 0, fa1: 168, fa2: 228, faA: 0, gz: 2, nl1: -3, nl2: -5, nlA: 4, fl1: -3, fl2: -5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 92.4, y: 90.2, t: 0.5, ht: 0, na1: 168, na2: 173, naA: 0, fa1: 168, fa2: 173, faA: 0, gz: 2, nl1: -1.3, nl2: -3.3, nlA: 4, fl1: -1.3, fl2: -3.3, flA: -4, nf: 90, ff: 90 }) ] },

  lateralraise: { plant: true, focus: 'shoulder', dur: 1500, asym: 0.45, weight: { t: 'db', q: 90 }, poses: [
    P({ x: 91.7, y: 90.2, t: 4.3, ht: -1.3, na1: 16, na2: 4, naA: 60, fa1: 16, fa2: 4, faA: -60, nl1: -0.5, nl2: -2.5, nlA: 4, fl1: -0.5, fl2: -2.5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 90.2, y: 90.2, t: 4, ht: -1.2, na1: 52, na2: 40, naA: 60, fa1: 52, fa2: 40, faA: -60, nl1: 1.3, nl2: -0.8, nlA: 4, fl1: 1.3, fl2: -0.8, flA: -4, nf: 90, ff: 90 }),
    P({ x: 89.6, y: 90.2, t: 3.8, ht: -1.1, na1: 88, na2: 76, naA: 60, fa1: 88, fa2: 76, faA: -60, nl1: 2, nl2: 0, nlA: 4, fl1: 2, fl2: 0, flA: -4, nf: 90, ff: 90 }) ] },

  fly: { dur: 1700, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108, back: -6 }],
    weight: { t: 'db' }, poses: [
    P({ x: 86, y: 104, t: -6, ht: 0, na1: 84, na2: 96, naA: 95, fa1: 84, fa2: 96, faA: -95, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }),
    P({ x: 86, y: 104, t: -6, ht: 0, na1: 84, na2: 96, naA: -13.8, fa1: 84, fa2: 96, faA: 13.8, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }) ] },

  onearmrow: { focus: 'elbow', dur: 1400, asym: 0.45, lying: true, props: [{ t: 'bench', x: 75, w: 70.8, y: 118, z: -11 }],
    weight: { t: 'db1' }, poses: [
    P({ x: 88, y: 92, t: 75, ht: -10, na1: -2.6, na2: 10.1, naA: 26.6, fa1: 30, fa2: 30, faA: -4, nl1: 5.7, nl2: -21.9, nlA: 8, fl1: 30, fl2: -90, flA: -4, nf: 90, ff: 0 }),
    P({ x: 88, y: 92, t: 75, ht: -10, na1: -55.2, na2: 24.1, naA: -6.3, fa1: 30, fa2: 30, faA: -4, nl1: 5.7, nl2: -21.9, nlA: 8, fl1: 30, fl2: -90, flA: -4, nf: 90, ff: 0 }),
    P({ x: 88, y: 92, t: 75, ht: -10, na1: -90, na2: -0.1, naA: -2.9, fa1: 30, fa2: 30, faA: -4, nl1: 5.7, nl2: -21.9, nlA: 8, fl1: 30, fl2: -90, flA: -4, nf: 90, ff: 0 }) ] },

  /* RDL, solved (dev/pose-solvers/solve-rdl.js): feet planted, soft knees
     (5° → 22°), shins near vertical, hips travel back, bar rides down the
     legs over mid-foot to just below the knees. Double overhand grip, hands
     just outside the thighs (gz 17), arms angled slightly back (lats on). */
  rdl: { dur: 1900, asym: 0.62, plant: true, weight: { t: 'bar' }, poses: [
    P({ x: 85.3, y: 90.5, t: 6, ht: 0, na1: 8, na2: 8, naA: 0, fa1: 8, fa2: 8, faA: 0, gz: 17, nl1: 8.5, nl2: 3.5, fl1: 8.5, fl2: 3.5, nlA: 3, flA: -3, nf: 90, ff: 90 }),
    P({ x: 79.6, y: 91.7, t: 52, ht: -6, na1: -18.7, na2: -18.7, naA: 0, fa1: -18.7, fa2: -18.7, faA: 0, gz: 17, nl1: 19, nl2: 6, fl1: 19, fl2: 6, nlA: 3, flA: -3, nf: 90, ff: 90 }),
    P({ x: 75.5, y: 93.5, t: 76, ht: -12, na1: -18.7, na2: -18.7, naA: 0, fa1: -18.7, fa2: -18.7, faA: 0, gz: 17, nl1: 28.5, nl2: 6.5, fl1: 28.5, fl2: 6.5, nlA: 3, flA: -3, nf: 90, ff: 90 }) ] },

  lunge: { focus: 'knee', dur: 2600, asym: 0.55, weight: { t: 'db', q: 90 }, poses: [
    P({ x: 93, y: 90.3, t: 2, ht: 0, na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74, fl1: -1.5, fl2: -4.5, flA: 0, nl1: -1.5, nl2: -4.5, nlA: 0, ff: 90, nf: 90 }),
    P({ x: 90.6, y: 90.2, t: 3, ht: -1, na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74, fl1: 1.3, fl2: -1.8, flA: 0, nl1: 42, nl2: 4, nlA: 0, ff: 90, nf: 95 }),
    P({ x: 119.5, y: 96, t: 4, ht: -2, na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74, fl1: -39, fl2: -31.4, flA: 0, nl1: 33.3, nl2: 21, nlA: 0, ff: 68.1, nf: 90 }),
    P({ x: 123, y: 99.5, t: 4, ht: -2, na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74, fl1: -19, fl2: -67.9, flA: 0, nl1: 50, nl2: -2.2, nlA: 0, ff: 44.2, nf: 90 }),
    P({ x: 123.5, y: 111, t: 4, ht: -2, na1: 8, na2: 8, naA: 74, fa1: 8, fa2: 8, faA: -74, fl1: -14, fl2: -101.6, flA: 0, nl1: 76.2, nl2: -17, nlA: 0, ff: 32.4, nf: 90 }) ] },

  kneeraise: { focus: 'hip', dur: 1600, asym: 0.45, props: [{ t: 'pullbar', y: 10 }], poses: [
    P({ x: 90, y: 82.8, t: 0.3, ht: 0, na1: 180.3, na2: 180.3, naA: 0, fa1: 180.3, fa2: 180.3, faA: 0, gz: 16, nl1: -0.3, nl2: -5.3, nlA: 6, fl1: -0.3, fl2: -5.3, flA: -6, nf: 54.8, ff: 54.8 }),
    P({ x: 84.8, y: 82.6, t: 4.3, ht: 0, na1: 175.8, na2: 175.8, naA: 0, fa1: 175.8, fa2: 175.8, faA: 0, gz: 16, nl1: 45.8, nl2: 0.8, nlA: 6, fl1: 45.8, fl2: 0.8, flA: -6, nf: 60.8, ff: 60.8 }),
    P({ x: 82.6, y: 82.4, t: 6, ht: 0, na1: 174, na2: 174, naA: 0, fa1: 174, fa2: 174, faA: 0, gz: 16, nl1: 94, nl2: 4, nlA: 6, fl1: 94, fl2: 4, flA: -6, nf: 64, ff: 64 }) ] },

  crunch: { focus: 'hip', dur: 1500, asym: 0.45, lying: true, props: [{ t: 'mat', x: 30, w: 110 }], poses: [
    P({ x: 92, y: 132, t: -88, ht: 4, na1: 163.8, na2: 41.6, naA: -65.8, fa1: 163.8, fa2: 41.6, faA: 65.8, nl1: 119.6, nl2: 29.4, nlA: 8, fl1: 119.6, fl2: 29.4, flA: -8, nf: 90, ff: 90 }),
    P({ x: 92, y: 132, t: -60, ht: 14, na1: 150.9, na2: 28.8, naA: -60.5, fa1: 150.9, fa2: 28.8, faA: 60.5, nl1: 119.6, nl2: 29.4, nlA: 8, fl1: 119.6, fl2: 29.4, flA: -8, nf: 90, ff: 90 }) ] },


  pushup: { focus: 'elbow', dur: 1900, asym: 0.55, lying: true, props: [{ t: 'mat', x: 30, w: 110 }], poses: [
    P({ x: 86, y: 114, t: 68.5, ht: -10, na1: 9.5, na2: 9.5, naA: 52.5, fa1: 9.5, fa2: 9.5, faA: -52.5, nl1: -68.5, nl2: -68.5, nlA: 6, fl1: -68.5, fl2: -68.5, flA: -6, nf: 21.5, ff: 21.5 }),
    P({ x: 90.1, y: 122.2, t: 79, ht: -10, na1: 59.6, na2: -41.3, naA: 111.2, fa1: 59.6, fa2: -41.3, faA: -111.2, nl1: -79, nl2: -79, nlA: 6, fl1: -79, fl2: -79, flA: -6, nf: 11, ff: 11 }),
    P({ x: 92.6, y: 130.5, t: 89, ht: -10, na1: 99.4, na2: -44.7, naA: 135, fa1: 99.4, fa2: -44.7, faA: -135, nl1: -89, nl2: -89, nlA: 6, fl1: -89, fl2: -89, flA: -6, nf: 1, ff: 1 }) ] },

  pullup: { focus: 'elbow', dur: 2100, asym: 0.45, props: [{ t: 'pullbar', y: 10 }], poses: [
    P({ x: 92.9, y: 82.2, t: -2, ht: 0, na1: -164, na2: 179.3, naA: -70.7, fa1: -164, fa2: 179.3, faA: 70.7, nl1: -13, nl2: -43, nlA: 6, fl1: -13, fl2: -43, flA: -6, nf: 12, ff: 12 }),
    P({ x: 93.5, y: 65.5, t: -6, ht: -8, na1: -114.9, na2: 133.1, naA: -90.1, fa1: -114.9, fa2: 133.1, faA: 90.1, nl1: -9, nl2: -39, nlA: 6, fl1: -9, fl2: -39, flA: -6, nf: 16, ff: 16 }),
    P({ x: 93.8, y: 48.9, t: -10, ht: -8, na1: -65.8, na2: 134.5, naA: -111.9, fa1: -65.8, fa2: 134.5, faA: 111.9, nl1: -5, nl2: -35, nlA: 6, fl1: -5, fl2: -35, flA: -6, nf: 20, ff: 20 }) ] },

  dip: { focus: 'elbow', dur: 1800, asym: 0.55, props: [{ t: 'dipbar', y: 81.5 }], poses: [
    P({ x: 95.3, y: 75.4, t: 6, ht: -6, na1: -12.6, na2: -6.1, naA: -53, fa1: -12.6, fa2: -6.1, faA: 53, nl1: -1, nl2: -76, nlA: 6, fl1: -1, fl2: -76, flA: -6, nf: 14, ff: 14 }),
    P({ x: 94.5, y: 78.8, t: 14, ht: -6, na1: -38.8, na2: 11.4, naA: -33.9, fa1: -38.8, fa2: 11.4, faA: 33.9, nl1: -9, nl2: -84, nlA: 6, fl1: -9, fl2: -84, flA: -6, nf: 6, ff: 6 }),
    P({ x: 93.6, y: 86.5, t: 22, ht: -6, na1: -68.5, na2: 21.4, naA: -24.5, fa1: -68.5, fa2: 21.4, faA: 24.5, nl1: -17, nl2: -92, nlA: 6, fl1: -17, fl2: -92, flA: -6, nf: -2, ff: -2 }) ] },

  /* A real shrug: `sh` lifts the shoulder girdle while the hips stay put. */
  shrug: { plant: true, dur: 1300, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ x: 91.7, y: 90.2, t: 0.3, ht: -0.1, na1: 9, na2: 9, naA: 0, fa1: 9, fa2: 9, faA: 0, gz: 15, nl1: -0.5, nl2: -2.5, nlA: 4, fl1: -0.5, fl2: -2.5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 91.7, y: 90.2, t: 0.3, ht: -0.1, sh: 5, na1: 9, na2: 9, naA: 0, fa1: 9, fa2: 9, faA: 0, gz: 15, nl1: -0.5, nl2: -2.5, nlA: 4, fl1: -0.5, fl2: -2.5, flA: -4, nf: 90, ff: 90 }) ] },

  hipthrust: { focus: 'hip', dur: 1900, asym: 0.45, lying: true, props: [{ t: 'bench', x: 27, w: 46, y: 121.2 }],
    weight: { t: 'bar', at: 'hip', dy: -6 }, poses: [
    P({ x: 98.9, y: 130.4, t: -60, ht: 8, na1: 37.1, na2: 107.7, naA: 11.9, fa1: 37.1, fa2: 107.7, faA: -11.9, nl1: 121.7, nl2: 11.9, nlA: 8, fl1: 121.7, fl2: 11.9, flA: -8, nf: 95, ff: 95 }),
    P({ x: 100, y: 116.2, t: -90, ht: 8, na1: 75.3, na2: 127.9, naA: 10.3, fa1: 75.3, fa2: 127.9, faA: -10.3, nl1: 90, nl2: 0, nlA: 8, fl1: 90, fl2: 0, flA: -8, nf: 95, ff: 95 }) ] },

  facepull: { plant: true, focus: 'elbow', dur: 1500, asym: 0.45, weight: { t: 'cable', a: [168, 45.2] }, poses: [
    P({ x: 92.6, y: 90.3, t: -2.8, ht: 0, na1: 108.6, na2: 108.6, naA: -6, fa1: 108.6, fa2: 108.6, faA: 6, nl1: -1.5, nl2: -3.5, nlA: 4, fl1: -1.5, fl2: -3.5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 93.4, y: 90.3, t: -2.5, ht: 0, na1: 100, na2: 150, naA: 55, fa1: 100, fa2: 150, faA: -55, nl1: -2.5, nl2: -4.5, nlA: 4, fl1: -2.5, fl2: -4.5, flA: -4, nf: 90, ff: 90 }),
    P({ x: 93.9, y: 90.3, t: -1.5, ht: 0, na1: 92, na2: 180, naA: 90, fa1: 92, fa2: 180, faA: -90, nl1: -3, nl2: -5, nlA: 4, fl1: -3, fl2: -5, flA: -4, nf: 90, ff: 90 }) ] },

  /* Kettlebell swing (hardstyle, two hands), solved
     (dev/pose-solvers/solve-kbswing.js): feet planted, straight arms, both
     hands on the handle (gz 2), whole body balanced over mid-foot in every
     key. Hike: hips back, soft knees, vertical shins, forearms on the inner
     thighs. Connect: upright, arms on the body. Float: tall, bell at chest. */
  kbswing: { dur: 1700, asym: 0.45, plant: true, weight: { t: 'db1' }, poses: [
    P({ x: 80.4, y: 92, t: 63, ht: -14, na1: -42, na2: -42, naA: 0, fa1: -42, fa2: -42, faA: 0, gz: 2, nl1: 21.5, nl2: 1.5, fl1: 21.5, fl2: 1.5, nlA: 6, flA: -6, nf: 90, ff: 90 }),
    P({ x: 89.4, y: 90.3, t: 16, ht: -4, na1: -9, na2: -9, naA: 0, fa1: -9, fa2: -9, faA: 0, gz: 2, nl1: 5, nl2: -3, fl1: 5, fl2: -3, nlA: 6, flA: -6, nf: 90, ff: 90 }),
    P({ x: 87.9, y: 90.3, t: -4, ht: 0, na1: 87, na2: 87, naA: 0, fa1: 87, fa2: 87, faA: 0, gz: 2, nl1: 4, nl2: 2, fl1: 4, fl2: 2, nlA: 6, flA: -6, nf: 90, ff: 90 }) ] },

  lyinglegraise: { focus: 'hip', dur: 1600, asym: 0.45, lying: true, props: [{ t: 'mat', x: 30, w: 110 }], poses: [
    P({ x: 92, y: 132, t: -88, ht: 4, na1: 84, na2: 86, naA: 22, fa1: 84, fa2: 86, faA: -22, nl1: 98, nl2: 98, nlA: 6, fl1: 98, fl2: 98, flA: -6, nf: 128, ff: 128 }),
    P({ x: 92, y: 132, t: -88, ht: 4, na1: 84, na2: 86, naA: 22, fa1: 84, fa2: 86, faA: -22, nl1: 180, nl2: 180, nlA: 6, fl1: 180, fl2: 180, flA: -6, nf: 210, ff: 210 }) ] },

  bentrow: { plant: true, focus: 'elbow', dur: 1600, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ x: 74, y: 94, t: 43.5, ht: -25, na1: 0.7, na2: 12.1, naA: 90, fa1: 0.7, fa2: 12.1, faA: -90, nl1: 30, nl2: 9, nlA: 6, fl1: 30, fl2: 9, flA: -6, nf: 90, ff: 90 }),
    P({ x: 76, y: 93.3, t: 43.5, ht: -25, na1: 44.4, na2: -25, naA: 141.3, fa1: 44.4, fa2: -25, faA: -141.3, nl1: 27.5, nl2: 6.5, nlA: 6, fl1: 27.5, fl2: 6.5, flA: -6, nf: 90, ff: 90 }),
    P({ x: 77.6, y: 92.8, t: 43.5, ht: -25, na1: 68.3, na2: -25.8, naA: 158.2, fa1: 68.3, fa2: -25.8, faA: -158.2, nl1: 25.5, nl2: 4.5, nlA: 6, fl1: 25.5, fl2: 4.5, flA: -6, nf: 90, ff: 90 }) ] },

  uprightrow: { plant: true, focus: 'shoulder', dur: 1400, asym: 0.45, weight: { t: 'bar' }, poses: [
    P({ x: 92.2, y: 90.2, t: 0.3, ht: -0.1, na1: 9, na2: 9, naA: 30.5, fa1: 9, fa2: 9, faA: -30.5, nl1: -1, nl2: -3, nlA: 4, fl1: -1, fl2: -3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 91.5, y: 90.2, t: 0.3, ht: -0.1, na1: 62.1, na2: -35.6, naA: 33.7, fa1: 62.1, fa2: -35.6, faA: -33.7, nl1: -0.3, nl2: -2.3, nlA: 4, fl1: -0.3, fl2: -2.3, flA: -4, nf: 90, ff: 90 }),
    P({ x: 91.7, y: 90.2, t: 0.5, ht: -0.1, na1: 91.5, na2: -45.9, naA: 45, fa1: 91.5, fa2: -45.9, faA: -45, nl1: -0.5, nl2: -2.5, nlA: 4, fl1: -0.5, fl2: -2.5, flA: -4, nf: 90, ff: 90 }) ] },

  plank: { focus: 'hip', dur: 2600, asym: 0.5, lying: true, props: [{ t: 'mat', x: 26, w: 130 }], poses: [
    P({ x: 88, y: 123.7, t: 80.8, ht: 0, na1: 0, na2: 90, naA: 0, fa1: 0, fa2: 90, faA: 0, nl1: -80.8, nl2: -80.8, nlA: 4, fl1: -80.8, fl2: -80.8, flA: -4, nf: 9.2, ff: 9.2 }),
    P({ x: 87.5, y: 124.9, t: 78.8, ht: 0, na1: 2, na2: 90, naA: 0, fa1: 2, fa2: 90, faA: 0, nl1: -78.8, nl2: -80.8, nlA: 4, fl1: -78.8, fl2: -80.8, flA: -4, nf: 9.2, ff: 9.2 }) ] },

  /* Arnold press, seated. Starts with the dumbbells at chin height in front,
     palms facing you, elbows forward; the elbows swing out to the shoulder
     press position as the palms turn (nq/fq 0 -> 90), then the press finishes
     palms forward (180). Upper half reuses the solved shoulderpress arms. */
  arnold: { focus: 'shoulder', dur: 2000, asym: 0.45, props: [{ t: 'seat', x: 86, y: 108, back: -4 }],
    weight: { t: 'db' }, poses: [
    P({ x: 86, y: 104, t: -4, ht: 0, na1: 50, na2: 168, naA: 12, fa1: 50, fa2: 168, faA: -12, nq: 0, fq: 0, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }),
    P({ x: 86, y: 104, t: -4, ht: 0, na1: 81.4, na2: 180, naA: 59.6, fa1: 81.4, fa2: 180, faA: -59.6, nq: 90, fq: 90, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }),
    P({ x: 86, y: 104, t: -4, ht: 0, na1: 120.5, na2: 206.5, naA: 49.9, fa1: 120.5, fa2: 206.5, faA: -49.9, nq: 135, fq: 135, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }),
    P({ x: 86, y: 104, t: -4, ht: 0, na1: 191.6, na2: 177.2, naA: 108.4, fa1: 191.6, fa2: 177.2, faA: -108.4, nq: 180, fq: 180, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98 }) ] },

  /* Cable crossover from the high pulleys: one step forward, slight lean,
     soft fixed elbows, hands sweep down and in to meet below the chest. The
     two towers stand level with the hips, out to each side. */
  cablecross: { plant: true, focus: 'shoulder', dur: 1700, asym: 0.42,
    props: [{ t: 'post', x: 84, y: 26, z: 62 }, { t: 'post', x: 84, y: 26, z: -62 }],
    weight: { t: 'cables', a: [84, 30, 60] }, poses: [
    P({ x: 88, y: 90.6, t: 14, ht: -4, nl1: 9, nl2: 1, nlA: 6, fl1: -9, fl2: -12, flA: -6, nf: 90, ff: 90, na1: 100, na2: 118, naA: 96, fa1: 100, fa2: 118, faA: -96 }),
    P({ x: 88, y: 90.6, t: 14, ht: -4, nl1: 9, nl2: 1, nlA: 6, fl1: -9, fl2: -12, flA: -6, nf: 90, ff: 90, na1: 76, na2: 94, naA: 40, fa1: 76, fa2: 94, faA: -40 }),
    P({ x: 88, y: 90.6, t: 14, ht: -4, nl1: 9, nl2: 1, nlA: 6, fl1: -9, fl2: -12, flA: -6, nf: 90, ff: 90, na1: 52, na2: 70, naA: -10, fa1: 52, fa2: 70, faA: 10 }) ] },

  /* Terminal knee extension: a band from a post in front loops behind the
     near knee; the knee goes from a small bend to fully straight against
     it. The far leg stands a little behind for balance. */
  tke: { focus: 'knee', dur: 1800, asym: 0.42, props: [{ t: 'post', x: 128, y: 100, z: 8 }],
    weight: { t: 'band', from: [128, 114, 8], to: 'nk' }, poses: [
    P({ x: 95, y: 91.9, t: 2, ht: 0, na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78, nl1: 20, nl2: -9.7, nlA: 5, fl1: -11.6, fl2: -19.8, flA: -5, nf: 90, ff: 90 }),
    P({ x: 90.8, y: 90.9, t: 2, ht: 0, na1: 9, na2: 8, naA: 78, fa1: 9, fa2: 8, faA: -78, nl1: 12.5, nl2: 9.1, nlA: 5, fl1: -7, fl2: -14.2, flA: -5, nf: 90, ff: 90 }) ] },

  /* Wrist curls, seated at the end of a bench, leaning forward with the
     forearms along the thighs and the wrists just past the knees. Only the
     wrists move (nw/fw). Palms up: the bar rolls down, then curls up.
     Reverse (palms down): a shorter range, as the wrist extensors are weaker. */
  wristcurl: { focus: 'wrist', dur: 1400, asym: 0.45, props: [{ t: 'bench', x: 40, w: 50, y: 108 }],
    weight: { t: 'bar', plate: 3.6 }, poses: [
    P({ x: 86, y: 104, t: 49, ht: -12, na1: -30, na2: 76, naA: 10, fa1: -30, fa2: 76, faA: -10, nq: 0, fq: 0, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98, nw: -50, fw: -50 }),
    P({ x: 86, y: 104, t: 49, ht: -12, na1: -30, na2: 76, naA: 10, fa1: -30, fa2: 76, faA: -10, nq: 0, fq: 0, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98, nw: 35, fw: 35 }) ] },
  revwristcurl: { focus: 'wrist', dur: 1400, asym: 0.45, props: [{ t: 'bench', x: 40, w: 50, y: 108 }],
    weight: { t: 'bar', plate: 3.6 }, poses: [
    P({ x: 86, y: 104, t: 49, ht: -12, na1: -30, na2: 76, naA: 10, fa1: -30, fa2: 76, faA: -10, nq: 0, fq: 0, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98, nw: -40, fw: -40 }),
    P({ x: 86, y: 104, t: 49, ht: -12, na1: -30, na2: 76, naA: 10, fa1: -30, fa2: 76, faA: -10, nq: 0, fq: 0, nl1: 80, nl2: 8, nlA: 10, fl1: 80, fl2: 8, flA: -10, nf: 98, ff: 98, nw: 30, fw: 30 }) ] },

  /* Clamshell: lying on the far side (roll 90; the pose is written face up),
     head on the straight lower arm, top hand on the hip, hips bent about
     45° and knees 90° with the knees stacked. The top knee opens 45° about
     the hip-to-ankle line, so the feet stay together (nlB, the shin's own
     azimuth, makes that possible). A band loops round both knees. */
  clamshell: { focus: null, dur: 1800, asym: 0.42, lying: true, props: [{ t: 'mat', x: 30, w: 110, zc: -10, d: 24 }],
    weight: { t: 'band', from: 'nk', to: 'fkn' }, poses: [
    P({ x: 92, y: 124, t: -88, ht: 4, roll: 90, na1: 92, na2: 95, naA: 0, fa1: 90, fa2: 90, faA: 180, fl1: 135, flA: 12.6, fl2: 45, flB: 3.5, nf: 140, ff: 140, nl1: 135, nlA: -12.6, nl2: 45, nlB: -3.5 }),
    P({ x: 92, y: 124, t: -88, ht: 4, roll: 90, na1: 92, na2: 95, naA: 0, fa1: 90, fa2: 90, faA: 180, fl1: 135, flA: 12.6, fl2: 45, flB: 3.5, nf: 140, ff: 140, nl1: 123.4, nlA: 22.8, nl2: 58, nlB: -43.4 }) ] },
};

/* ---- Figure v5: a more human body with worked-muscle colours. -------------
   Curved limb
   profiles (real muscle bulges), shades every part as a 3D form (light edge,
   shadow side), cuts a thin gap where parts overlap, sorts parts by depth in
   the front and overhead cameras, and paints the muscles an exercise works.

   Muscle data: main = target muscles, help = synergists, after ExRx.net's
   exercise analyses, cross-checked against exercise-library.json. */

const MUSCLE_NAMES = { chest: 'Chest', delts: 'Shoulders', triceps: 'Triceps',
  biceps: 'Biceps', forearms: 'Forearms', abs: 'Abs', lats: 'Lats',
  upperBack: 'Upper back', traps: 'Traps', lowerBack: 'Lower back',
  glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves' };
const MUSCLES = {
  squat: [['quads', 'glutes'], ['hamstrings', 'lowerBack', 'calves']],
  backsquat: [['quads', 'glutes'], ['hamstrings', 'lowerBack', 'calves']],
  benchpress: [['chest'], ['delts', 'triceps']],
  dbbench: [['chest'], ['delts', 'triceps']],
  inclinepress: [['chest', 'delts'], ['triceps']],
  chestpress: [['chest'], ['delts', 'triceps']],
  latpulldown: [['lats'], ['biceps', 'upperBack', 'forearms']],
  shoulderpress: [['delts'], ['triceps', 'traps']],
  ohp: [['delts'], ['triceps', 'traps', 'abs']],
  row: [['lats', 'upperBack'], ['biceps', 'forearms', 'delts']],
  legpress: [['quads', 'glutes'], ['hamstrings', 'calves']],
  legext: [['quads'], []],
  legcurl: [['hamstrings'], ['calves']],
  calfraise: [['calves'], []],
  curl: [['biceps'], ['forearms']],
  barbellcurl: [['biceps'], ['forearms']],
  hammercurl: [['biceps', 'forearms'], []],
  pushdown: [['triceps'], []],
  overheadext: [['triceps'], []],
  lateralraise: [['delts'], ['traps']],
  fly: [['chest'], ['delts']],
  onearmrow: [['lats', 'upperBack'], ['biceps', 'delts', 'forearms']],
  rdl: [['hamstrings', 'glutes'], ['lowerBack', 'forearms']],
  lunge: [['quads', 'glutes'], ['hamstrings', 'calves']],
  kneeraise: [['abs'], ['forearms', 'lats']],
  crunch: [['abs'], []],
  pushup: [['chest'], ['triceps', 'delts', 'abs']],
  pullup: [['lats'], ['biceps', 'upperBack', 'forearms']],
  dip: [['triceps', 'chest'], ['delts']],
  shrug: [['traps'], ['forearms']],
  hipthrust: [['glutes'], ['hamstrings', 'quads']],
  facepull: [['delts', 'upperBack'], ['traps', 'biceps']],
  arnold: [['delts'], ['triceps', 'traps']],
  cablecross: [['chest'], ['delts']],
  tke: [['quads'], []],
  wristcurl: [['forearms'], []],
  revwristcurl: [['forearms'], []],
  clamshell: [['glutes'], []],
  kbswing: [['glutes', 'hamstrings'], ['lowerBack', 'abs']],
  lyinglegraise: [['abs'], []],
  bentrow: [['lats', 'upperBack'], ['biceps', 'lowerBack', 'forearms']],
  uprightrow: [['delts', 'traps'], ['biceps']],
  plank: [['abs'], ['delts', 'glutes']],
  walk: [['glutes', 'quads', 'calves'], ['hamstrings', 'abs']] };
for (const k in MUSCLES) if (ANIMS[k]) ANIMS[k].muscles = { main: MUSCLES[k][0], help: MUSCLES[k][1] };
const muscleLegend = ex => ex.muscles
  ? { main: ex.muscles.main.map(m => MUSCLE_NAMES[m]), help: ex.muscles.help.map(m => MUSCLE_NAMES[m]) } : null;

/* Limb profiles: half-widths at stations along the bone, separately for the
   front (anterior) and back (posterior) side, so a calf bulges behind the
   shin and a quad in front of the thigh. */
const PROF = {
  /* v7: leaner than v5 (about 15% slimmer, the back of the thigh kept
     close to v5 so seated lifts still sit on the seat). */
  uarm:  { at: [0, .22, .55, .85, 1], ant: [4.4, 3.9, 4.3, 3.6, 3.4], post: [4.4, 4.5, 4.2, 3.6, 3.4] },
  farm:  { at: [0, .25, .6, .9, 1],   ant: [3.4, 3.8, 3.1, 2.6, 2.5], post: [3.4, 3.5, 3.0, 2.6, 2.5] },
  thigh: { at: [0, .25, .6, .88, 1],  ant: [6.4, 6.8, 6.1, 5.1, 4.7], post: [7.0, 7.1, 6.2, 5.2, 4.7],
           flat: [5.2, 6.0, 5.7, 4.9, 4.6] },   // front cameras: slimmer at the hip, so the waist-to-hip line stays straight
  shin:  { at: [0, .28, .55, .85, 1], ant: [4.4, 4.0, 3.6, 3.1, 3.1], post: [4.4, 5.2, 4.2, 3.2, 3.1] } };
/* Torso, hip (0) to shoulder (1). Side camera: depth profile, front and back.
   Front cameras: half-width, symmetric (hips, waist, lat flare, shoulders). */
const TORSO = { at: [0, .14, .36, .58, .78, .92, 1],
  ant: [6.0, 5.2, 4.7, 5.6, 7.8, 7.4, 6.2], post: [8.7, 8.0, 6.4, 7.0, 8.2, 7.8, 6.4],
  /* front cams: pelvis wider than the tops of the thighs (hips at z ±8.5 plus
     thigh radius 7.4), waist in, lats and chest out, shoulders under the delts */
  wide: [12.4, 11.2, 10.2, 11.6, 13.8, 14.8, 13.4] };
/* Where each muscle sits. seg: body part. side: 'ant'/'post' in the side
   camera; faces: which face shows it in front/overhead cameras ('front' or
   'back'). s: stations along the part. lat: torso width band, front cams. */
const REGIONS = {
  chest: [{ seg: 'torso', side: 'ant', face: 'front', s: [.6, .93], lat: [.1, .95], pair: true }],
  abs: [{ seg: 'torso', side: 'ant', face: 'front', s: [.1, .58], lat: [0, .42] }],
  lats: [{ seg: 'torso', side: 'post', face: 'both', s: [.4, .8], lat: [.66, 1], pair: true }],
  upperBack: [{ seg: 'torso', side: 'post', face: 'back', s: [.68, .97], lat: [0, .62] }],
  traps: [{ seg: 'torso', side: 'post', face: 'both', s: [.9, 1.04], lat: [.12, .58], pair: true }],
  lowerBack: [{ seg: 'torso', side: 'post', face: 'back', s: [.1, .42], lat: [0, .4] }],
  glutes: [{ seg: 'torso', side: 'post', face: 'back', s: [-.04, .16], lat: [.05, 1], pair: true },
           { seg: 'thigh', side: 'post', face: 'back', s: [0, .22] }],
  quads: [{ seg: 'thigh', side: 'ant', face: 'front', s: [.1, .9] }],
  hamstrings: [{ seg: 'thigh', side: 'post', face: 'back', s: [.18, .9] }],
  calves: [{ seg: 'shin', side: 'post', face: 'back', s: [.08, .62] }],
  biceps: [{ seg: 'uarm', side: 'ant', face: 'front', s: [.25, .85] }],
  triceps: [{ seg: 'uarm', side: 'post', face: 'back', s: [.15, .85] }],
  forearms: [{ seg: 'farm', side: 'both', face: 'both', s: [.04, .7] }],
  delts: [{ seg: 'delt', side: 'both', face: 'both', s: [.05, .8] }] };

const DELT = { at: [0, .3, .65, 1], ant: [4.2, 5.0, 4.7, 3.9], post: [4.2, 5.0, 4.7, 3.9] };
const lerpProf = (at, vals, s) => { s = Math.max(0, Math.min(1, s));
  for (let i = 1; i < at.length; i++) if (s <= at[i]) {
    const t = (s - at[i - 1]) / (at[i] - at[i - 1]); return vals[i - 1] + (vals[i] - vals[i - 1]) * t; }
  return vals[vals.length - 1]; };
const f1 = v => v.toFixed(1);
/* Smooth closed path through points (Catmull-Rom as cubic Béziers). */
function smoothPath(pts) {
  const n = pts.length; let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ` +
         `${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])},${f1(p2[1])}`;
  }
  return d + 'Z';
}
const polyPath = pts => 'M' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join('L') + 'Z';
/* Smooth open path (Catmull-Rom), for definition lines. */
function openPath(pts) {
  const n = pts.length; let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ` +
         `${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])},${f1(p2[1])}`;
  }
  return d;
}
/* Figure v7 detail: muscle definition lines, drawn thin over each part.
   Limbs: [s, f] points, s along the bone (0 = upper joint), f a fraction of
   the half-width, + = front of the limb in profile. `side` is used by the
   side and diagonal cameras, `flat` by the front and overhead ones. */
const DEF = {
  /* Few, short, curved lines on the legs: long straight ones read as trouser creases. */
  thigh: { side: [[[.24, -.05], [.5, .06], [.8, .26]], [[.86, .55], [.94, .8], [1, .55]], [[.34, .55], [.5, .4], [.66, .48]]],
           flat: [[[.52, .05], [.74, -.22], [.9, -.5]], [[.9, .38], [.99, 0], [.9, -.38]], [[.22, .5], [.42, .62], [.62, .52]]] },
  shin: { side: [[[.12, -.2], [.3, -.6], [.56, -.3]], [[.18, .5], [.42, .46]]],
          flat: [[[.12, -.4], [.3, -.62], [.54, -.4]], [[.16, .3], [.42, .14]]] },
  uarm: { side: [[[.45, 0], [.66, -.06], [.88, .04]]], flat: [[[.45, .1], [.66, 0], [.88, .05]]] },
  farm: { side: [[[.08, .3], [.45, -.1], [.85, -.1]]], flat: [[[.08, .3], [.45, -.1], [.85, -.1]]] },
  neck: { side: [[[.05, .55], [.95, -.45]]], flat: [] } };
/* Torso: [s, k] points, s from hip (0) to shoulder (1), k a fraction of the
   half-width. pair: drawn on both sides. Profile cameras: k > 0 is the chest
   side, k < 0 the back. Front cameras: by the face the camera sees. */
const TDEF = {
  side: [{ p: [[.64, .2], [.63, .62], [.71, .98]] },                    // lower edge of the chest
         { p: [[.48, .98], [.47, .74]] }, { p: [[.37, .98], [.36, .74]] }, { p: [[.26, .98], [.25, .76]] },  // abs
         { p: [[.93, -.35], [.8, -.72], [.64, -.45]] },                 // shoulder blade
         { p: [[.08, -.55], [.28, -.66], [.46, -.5]] },                 // lower back
         { p: [[.6, .5], [.56, .4]] }, { p: [[.53, .55], [.49, .44]] },  // serratus
         { p: [[.44, .55], [.3, .5], [.16, .58]] }],                    // oblique
  front: [{ p: [[.13, 0], [.62, 0]] },                                  // centre line of the abs
          { pair: true, p: [[.83, .03], [.67, .3], [.69, .74], [.8, .95]] },   // chest
          { pair: true, p: [[.45, .05], [.46, .2], [.44, .3]] }, { pair: true, p: [[.34, .05], [.35, .2], [.33, .3]] },  // abs
          { pair: true, p: [[.22, .34], [.38, .37], [.54, .36]] },       // sides of the abs
          { pair: true, p: [[.24, .05], [.25, .2], [.23, .28]] },
          { pair: true, p: [[.2, .62], [.04, .24]] },                    // hip lines
          { pair: true, p: [[.56, .34], [.42, .38], [.24, .33]] },      // edges of the abs
          { pair: true, p: [[.63, .8], [.59, .68]] }, { pair: true, p: [[.56, .82], [.52, .7]] }, { pair: true, p: [[.49, .82], [.45, .7]] }],  // serratus
  back: [{ p: [[.06, 0], [.96, 0]] },                                   // spine
         { pair: true, p: [[.93, .18], [.82, .56], [.64, .4]] },        // shoulder blades
         { pair: true, p: [[.3, .5], [.5, .62], [.72, .66]] },          // lats
         { pair: true, p: [[.02, .04], [-.03, .6]] }] };                // glutes
/* Torso form shadows (closed shapes, same coordinates as TDEF): under the
   chest muscles and beside the abs, so the chest reads as muscle, not cloth. */
const TSH = {
  side: [{ p: [[.64, .22], [.63, .62], [.71, .98], [.665, .99], [.595, .6], [.605, .22]] },
         { p: [[.9, -.3], [.8, -.7], [.64, -.45], [.68, -.38], [.79, -.58], [.88, -.28]] }],
  front: [{ pair: true, p: [[.82, .04], [.665, .3], [.685, .76], [.8, .96], [.755, .93], [.625, .74], [.605, .32], [.77, .06]] }],
  back: [{ pair: true, p: [[.93, .18], [.82, .56], [.64, .4], [.68, .32], [.8, .46], [.9, .16]] },
         { p: [[.1, .06], [.5, .08], [.5, -.08], [.1, -.06]] }] };
/* A worked-muscle patch is fullest mid-belly and narrows toward its ends. */
const belly = t => .42 + .58 * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, t))), .6);

let FIG_UID = 0;
function makeFigure(svg, mode, ex) {
  const proj = projFor(mode), diag = isDiag(mode), uid = 'f' + (++FIG_UID);
  let flat = mode === 'front' || mode === 'over';
  /* A rolled (side-lying) body: draw it square-on (like the front camera)
     in whichever view looks at its chest or back, and in profile in the
     others. `mir` flips front and back when the profile is mirrored. */
  const CAM = { side: [0, 0, 1], front: [1, 0, 0], over: [0, -1, 0] }[mode];
  const rolled = !!(ex && ex.poses && ex.poses[0].roll);
  if (rolled) flat = !!CAM && Math.abs(fk3(ex.poses[0]).fr.reduce((a, v, i) => a + v * CAM[i], 0)) > 0.7;
  let mir = 1, cur = null;
  const defs = svgEl(svg, 'defs', {});
  const root = svgEl(svg, 'g', { class: 'body5' });
  /* One outline for the whole body: every part's shape stroked thick in a
     layer under all of them, so only the outer edge of the figure shows it
     and the parts read as one body. Where a limb crosses in front of the
     body, its own soft line (.gap) separates it. */
  const sil = svgEl(root, 'g', { class: 'sil' });
  const setDet = (p, d) => { p.det.setAttribute('d', d); p.grv.setAttribute('d', d); };
  const shape = (p, d) => { p.base.setAttribute('d', d); p.gap.setAttribute('d', d); p.out.setAttribute('d', d); };
  const musc = ex && ex.muscles ? ex.muscles : { main: [], help: [] };
  const tier = m => musc.main.includes(m) ? 'main' : musc.help.includes(m) ? 'help' : null;
  /* One shading gradient per part, re-aimed every frame across its width. */
  function grad(id, cls) {
    const g = svgEl(defs, 'linearGradient', { id: uid + id, gradientUnits: 'userSpaceOnUse' });
    svgEl(g, 'stop', { offset: '0', class: 'sh-lit ' + cls });
    svgEl(g, 'stop', { offset: '.45', class: 'sh-mid ' + cls });
    svgEl(g, 'stop', { offset: '1', class: 'sh-dark ' + cls });
    return g;
  }
  const aim = (g, c, n, r) => { g.setAttribute('x1', f1(c[0] + n[0] * r)); g.setAttribute('y1', f1(c[1] + n[1] * r));
    g.setAttribute('x2', f1(c[0] - n[0] * r)); g.setAttribute('y2', f1(c[1] - n[1] * r)); };
  /* A body part: gap outline underneath, shaded base, muscle patches. */
  function part(group, id, cls) {
    const g = grad(id, cls);
    return { g, gap: svgEl(group.under, 'path', { class: 'gap' }), out: svgEl(sil, 'path', { class: 'outl', fill: 'none' }),
      base: svgEl(group.body, 'path', { class: 'skin ' + cls, fill: `url(#${uid + id})` }),
      mus: svgEl(group.body, 'g', { class: 'musg ' + cls }),
      grv: svgEl(group.body, 'path', { class: 'grv ' + cls, fill: 'none', stroke: '#000', 'stroke-opacity': .1, 'stroke-width': 1.6 }),
      det: svgEl(group.body, 'path', { class: 'det ' + cls, fill: 'none', stroke: '#000', 'stroke-opacity': .3, 'stroke-width': .5 }), cls };
  }
  function group(name) {
    const g = svgEl(root, 'g', { 'data-part': name });
    return { el: g, under: svgEl(g, 'g', {}), body: svgEl(g, 'g', {}), name };
  }
  const side = cls => flat ? 'near' : cls;
  const G = { fLeg: group('fLeg'), fArm: group('fArm'), torso: group('torso'), nLeg: group('nLeg'), nArm: group('nArm') };
  const P5 = {
    /* Lower limb parts first, so the thigh and upper arm end over them like
       a real knee and elbow instead of the lower part capping the joint. */
    fShin: part(G.fLeg, 'fs', side('far')), fFoot: part(G.fLeg, 'ff', side('far')), fThigh: part(G.fLeg, 'ft', side('far')),
    fFarm: part(G.fArm, 'fa', side('far')), fHand: part(G.fArm, 'fh', side('far')), fUarm: part(G.fArm, 'fu', side('far')),
    torso: part(G.torso, 'to', 'near'), neck: part(G.torso, 'ne', 'near'), head: part(G.torso, 'hd', 'near'),
    nShin: part(G.nLeg, 'ns', 'near'), nFoot: part(G.nLeg, 'nf', 'near'), nThigh: part(G.nLeg, 'nt', 'near'),
    nFarm: part(G.nArm, 'na', 'near'), nHand: part(G.nArm, 'nh', 'near'), nUarm: part(G.nArm, 'nu', 'near'),
    nDelt: part(G.nArm, 'nd', 'near'), fDelt: part(G.fArm, 'fd', side('far')) };
  /* Head outline, local units: x toward the face, y up. Profile (with jaw
     and chin) and front (an egg, narrower at the jaw), blended by how far
     the face is turned from the camera. */
  const HEAD_P = [[0, 8.2], [4.2, 7], [6.6, 3.6], [7.1, .4], [7.5, -2.2], [6, -5.2], [3, -7.2], [-.8, -6.2], [-4.6, -4.4], [-6.9, -.8], [-6.6, 3.8], [-3.8, 7.1]];
  const HEAD_F = [[0, 8.4], [4.6, 7.1], [6.6, 3.8], [6.8, .4], [6.2, -2.8], [4.6, -5.8], [1.8, -7.7], [-1.8, -7.7], [-4.6, -5.8], [-6.2, -2.8], [-6.8, .4], [-4.6, 7.1]];
  const LIGHT = [-0.55, -0.83];

  /* Which face of the body the camera sees: side sees both halves; front
     sees the front; overhead sees the front if lying face up, else the back. */
  let face = 'front';
  const showOn = (reg, flatFace) => !flat ? true : reg.face === 'both' || reg.face === flatFace;

  function paintPatches(p, list) {
    while (p.mus.firstChild) p.mus.removeChild(p.mus.firstChild);
    for (const [pts, t] of list) svgEl(p.mus, 'path', { d: smoothPath(pts), class: 'mus ' + t });
  }
  /* Limb segment from joint A to joint B (projected), profile pr. */
  function limb(p, A, B, pr, segName, rEnd) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-6;
    const u = [dx / L, dy / L], nA = [u[1] * mir, -u[0] * mir];          // anterior normal (side cam)
    const pt = (s, sgn, r) => [A[0] + dx * s + nA[0] * sgn * r, A[1] + dy * s + nA[1] * sgn * r];
    const ant = [], post = [];
    const fw = s => pr.flat ? lerpProf(pr.at, pr.flat, s) : (lerpProf(pr.at, pr.ant, s) + lerpProf(pr.at, pr.post, s)) / 2;
    for (const s of pr.at) { ant.push(pt(s, 1, flat ? fw(s) : lerpProf(pr.at, pr.ant, s)));
      post.push(pt(s, -1, flat ? fw(s) : lerpProf(pr.at, pr.post, s))); }
    const r0 = flat && pr.flat ? pr.flat[0] : pr.ant[0], r1 = rEnd != null ? rEnd : pr.ant[pr.ant.length - 1];
    const angN = Math.atan2(nA[1], nA[0]);
    /* Round caps: around B from the front edge to the back edge, then
       around A back to the front, so joints stay round as limbs bend. */
    const endCap = [0.25, 0.5, 0.75].map(f => { const a = angN + Math.PI * f; return [B[0] + Math.cos(a) * r1, B[1] + Math.sin(a) * r1]; });
    const startCap = [0.25, 0.5, 0.75].map(f => { const a = angN + Math.PI + Math.PI * f; return [A[0] + Math.cos(a) * r0, A[1] + Math.sin(a) * r0]; });
    const outline = [...ant, ...endCap, ...post.reverse(), ...startCap];
    const d = smoothPath(outline);
    shape(p, d);
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], rMid = lerpProf(pr.at, pr.ant, .4);
    const lit = nA[0] * LIGHT[0] + nA[1] * LIGHT[1] >= 0 ? nA : [-nA[0], -nA[1]];
    aim(p.g, mid, lit, rMid);
    /* muscle patches */
    const list = [];
    for (const m of [...musc.main, ...musc.help]) for (const reg of REGIONS[m] || []) {
      if (reg.seg !== segName || !showOn(reg, face)) continue;
      const [s0, s1] = reg.s, steps = 8, A1 = [], B1 = [];
      for (let i = 0; i <= steps; i++) { const s = s0 + (s1 - s0) * i / steps, b = belly(i / steps);
        const ra = lerpProf(pr.at, pr.ant, s), rp = lerpProf(pr.at, pr.post, s);
        if (flat || reg.side === 'both') { A1.push(pt(s, 1, (flat ? fw(s) : ra) * .86 * b)); B1.push(pt(s, -1, (flat ? fw(s) : rp) * .86 * b)); }
        else if (reg.side === 'ant') { A1.push(pt(s, 1, ra * .92 * b)); B1.push(pt(s, 1, ra * .05)); }
        else { A1.push(pt(s, -1, rp * .92 * b)); B1.push(pt(s, -1, rp * .05)); } }
      list.push([[...A1, ...B1.reverse()], tier(m)]);
    }
    paintPatches(p, list);
    const defs = DEF[segName] ? DEF[segName][flat ? 'flat' : 'side'] : [];
    const hw = (s, f) => flat ? fw(s) : lerpProf(pr.at, f >= 0 ? pr.ant : pr.post, s);
    if (segName !== 'delt') { p.det.classList.add('lim'); p.grv.classList.add('lim'); }
    setDet(p, defs.map(l => openPath(l.map(([s, f]) => pt(s, 1, f * hw(s, f))))).join(''));
    return u;
  }
  function torso(p, hip, sh, jHipN, jHipF) {
    const dx = sh[0] - hip[0], dy = sh[1] - hip[1], L = Math.hypot(dx, dy) || 1e-6;
    const u = [dx / L, dy / L], nA = [-u[1] * mir, u[0] * mir];          // anterior normal for an upward bone
    const at = TORSO.at, A = [], B = [];
    /* Front cams: keep the torso's lateral axis on the hips' screen line so
       a turned or lying body narrows correctly. */
    let lat = nA;
    if (flat) { const hx = jHipN[0] - jHipF[0], hy = jHipN[1] - jHipF[1], hl = Math.hypot(hx, hy);
      if (hl > 2) lat = [hx / hl, hy / hl]; }
    /* Diagonal camera: the torso is roughly an ellipse in cross-section, so
       its screen width mixes body depth and shoulder width by the yaw. */
    const cY = Math.cos(RAD(DIAG.yaw)), sY = Math.sin(RAD(DIAG.yaw));
    /* Rolled body in the diagonal: the true outline of the chest's ellipse
       (width along the shoulders, depth along `fr`) seen square to the spine. */
    let rk = null;
    if (rolled && diag) { const o = proj(cur.hipM), sc = v => { const q = proj([cur.hipM[0] + v[0], cur.hipM[1] + v[1], cur.hipM[2] + v[2]]); return [q[0] - o[0], q[1] - o[1]]; };
      const Lw = unit3(cur.shF, cur.shN), PL = sc(Lw), PF = sc(cur.fr);
      rk = [Math.abs(PL[0] * nA[0] + PL[1] * nA[1]), Math.abs(PF[0] * nA[0] + PF[1] * nA[1])]; }
    const wAt = (s, sgn) => rk ? Math.hypot(lerpProf(at, TORSO.wide, s) * rk[0], (lerpProf(at, TORSO.ant, s) + lerpProf(at, TORSO.post, s)) / 2 * rk[1])
      : flat ? lerpProf(at, TORSO.wide, s)
      : diag ? Math.hypot(lerpProf(at, sgn > 0 ? TORSO.ant : TORSO.post, s) * cY, lerpProf(at, TORSO.wide, s) * sY * .92)
      : lerpProf(at, sgn > 0 ? TORSO.ant : TORSO.post, s);
    const pt = (s, sgn, k = 1) => [hip[0] + dx * s + lat[0] * sgn * wAt(s, sgn) * k, hip[1] + dy * s + lat[1] * sgn * wAt(s, sgn) * k];
    for (const s of at) { A.push(pt(s, 1)); B.push(pt(s, -1)); }
    /* Top: the trapezius slopes from the shoulders to the neck. Bottom: the
       pelvis curves in to the groin (front cameras) or under the seat
       (profile), so there is no straight hem across the hips. */
    const outline = flat
      ? [...A, pt(1.04, 1, .7), pt(1.08, 1, .36), pt(1.08, -1, .36), pt(1.04, -1, .7), ...B.reverse(), pt(-.05, -1, .82), pt(-.13, -1, .42), pt(-.17, 1, 0), pt(-.13, 1, .42), pt(-.05, 1, .82)]
      : [...A, pt(1.03, 1, .55), pt(1.03, -1, .55), ...B.reverse(), pt(-.06, -1, .82), pt(-.14, -1, .3), pt(-.14, 1, .3), pt(-.06, 1, .82)];
    const d = smoothPath(outline);
    shape(p, d);
    const mid = [hip[0] + dx * .55, hip[1] + dy * .55];
    const ln = flat ? lat : nA, lit = ln[0] * LIGHT[0] + ln[1] * LIGHT[1] >= 0 ? ln : [-ln[0], -ln[1]];
    aim(p.g, mid, lit, flat ? 11 : 8);
    const list = [];
    for (const m of [...musc.main, ...musc.help]) for (const reg of REGIONS[m] || []) {
      if (reg.seg !== 'torso' || !showOn(reg, face)) continue;
      const [s0, s1] = reg.s, steps = 6;
      const build = sgn => { const P1 = [], P2 = [];
        for (let i = 0; i <= steps; i++) { const s = s0 + (s1 - s0) * i / steps;
          if (flat) { P1.push(pt(s, sgn, reg.lat[1] * .94)); P2.push(pt(s, sgn, reg.lat[0])); }
          else { const sg = reg.side === 'ant' ? 1 : -1; P1.push(pt(s, sg, .9)); P2.push(pt(s, sg, .08)); } }
        return [...P1, ...P2.reverse()]; };
      if (!flat) list.push([build(1), tier(m)]);
      else if (reg.pair) { list.push([build(1), tier(m)]); list.push([build(-1), tier(m)]); }
      else { const P1 = [], P2 = [];        // one band across the centre line
        for (let i = 0; i <= steps; i++) { const s = s0 + (s1 - s0) * i / steps;
          P1.push(pt(s, 1, reg.lat[1])); P2.push(pt(s, -1, reg.lat[1])); }
        list.push([[...P1, ...P2.reverse()], tier(m)]); }
    }
    paintPatches(p, list);
    if (!p.sh) { p.sh = svgEl(p.base.parentNode, 'path', { class: 'shade', fill: '#000', 'fill-opacity': .12 }); p.base.parentNode.insertBefore(p.sh, p.mus); }
    const tp = (s, k, sg) => flat ? pt(s, sg, k) : pt(s, k >= 0 ? 1 : -1, Math.abs(k)), sl = [];
    for (const l of (flat ? TSH[face] : TSH.side)) for (const sg of l.pair ? [1, -1] : [1]) sl.push(smoothPath(l.p.map(([s, k]) => tp(s, k, sg))));
    p.sh.setAttribute('d', sl.join(''));
    /* No soft separating line around the torso in the front and diagonal
       cameras: there the hips must blend into the thighs. */
    if (flat || diag) p.gap.setAttribute('d', '');
    const set = flat ? TDEF[face] : TDEF.side, tl = [];
    for (const l of set) for (const sg of l.pair ? [1, -1] : [1])
      tl.push(openPath(l.p.map(([s, k]) => flat ? pt(s, sg, k) : pt(s, k >= 0 ? 1 : -1, Math.abs(k)))));
    setDet(p, tl.join(''));
    return { u, nA };
  }
  function blob(p, C, rx, ry, rot, deltTier) {
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2;
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      pts.push([C[0] + x * Math.cos(rot) - y * Math.sin(rot), C[1] + x * Math.sin(rot) + y * Math.cos(rot)]); }
    const d = smoothPath(pts);
    shape(p, d);
    aim(p.g, C, LIGHT, Math.max(rx, ry));
    if (deltTier !== undefined) paintPatches(p, deltTier ? [[pts.map(q => [C[0] + (q[0] - C[0]) * .86, C[1] + (q[1] - C[1]) * .86]), deltTier]] : []);
  }
  function shoe(p, ank, toe) {
    const dx = toe[0] - ank[0], dy = toe[1] - ank[1], L = Math.hypot(dx, dy);
    if (!p.sole) p.sole = svgEl(p.base.parentNode, 'path', { class: 'sole ' + p.cls, fill: '#444', 'fill-opacity': .7 });
    if (L < 2.5) { blob(p, [ank[0], ank[1] + 1.5], 3.6, 2.6, 0);             // foot toward camera
      p.sole.setAttribute('d', openPath([[ank[0] - 3.4, ank[1] + 2.4], [ank[0], ank[1] + 4.1], [ank[0] + 3.4, ank[1] + 2.4]]) + 'Z');
      setDet(p, ''); return; }
    const u = [dx / L, dy / L], n = [u[1], -u[0]];                    // n: top of foot (side cam)
    const up = n[1] < 0 ? n : [-n[0], -n[1]];
    const q = (a, b) => [ank[0] + u[0] * a + up[0] * b, ank[1] + u[1] * a + up[1] * b];
    const pts = [q(-3.2, 1.2), q(-3.4, -1.6), q(-1, -2.6), q(L * .55, -2.5), q(L + 1.6, -1.6), q(L + 2, .2), q(L * .6, 1.6), q(1, 2.6)];
    const d = smoothPath(pts); shape(p, d);
    aim(p.g, ank, up, 3);
    p.sole.setAttribute('d', smoothPath([q(-3.4, -1.5), q(-1, -2.6), q(L * .55, -2.5), q(L + 1.6, -1.6), q(L + 1.8, -.7),
      q(L * .55, -1.4), q(-1, -1.5), q(-3.3, -.6)]));
    const top = a => 2.6 + (1.6 - 2.6) * (a - 1) / (L * .6 - 1);
    setDet(p, [.22, .4, .58].map(t => { const a = L * t; return openPath([q(a - .5, top(a) - 1.3), q(a + .6, top(a) - .1)]); }).join('')
      + openPath([q(L * .72, 1.3), q(L + 1.2, .1)]));
  }
  const deltT = tier('delts');
  const setPose = function (pz) {
    const j = fk3(pz), P2 = q => proj(q);
    face = mode === 'over' && pz.t > 0 ? 'back' : 'front';
    cur = j;
    const hip = P2(j.hipM), sh = P2(j.shM), hd = P2(j.hd);
    if (rolled) {
      if (flat) face = j.fr.reduce((a, v, i) => a + v * CAM[i], 0) > 0 ? 'front' : 'back';
      else if (!diag) { const f = P2([j.hipM[0] + j.fr[0], j.hipM[1] + j.fr[1], j.hipM[2] + j.fr[2]]);
        mir = (f[0] - hip[0]) * -(sh[1] - hip[1]) + (f[1] - hip[1]) * (sh[0] - hip[0]) >= 0 ? 1 : -1; } }
    const tor = torso(P5.torso, hip, sh, P2(j.hipN), P2(j.hipF));
    /* neck + head (head a touch taller than wide), nose shows facing */
    const neckBase = [sh[0] + (hd[0] - sh[0]) * .05, sh[1] + (hd[1] - sh[1]) * .05];
    limb(P5.neck, neckBase, [sh[0] + (hd[0] - sh[0]) * .55, sh[1] + (hd[1] - sh[1]) * .55],
      { at: [0, 1], ant: [3.8, 3.2], post: [3.8, 3.2] }, 'neck');
    const hRot = Math.atan2(hd[1] - sh[1], hd[0] - sh[0]) + Math.PI / 2;
    { const ax = [Math.cos(hRot), Math.sin(hRot)], upv = [ax[1], -ax[0]];      // ax: across the head; upv: toward the crown
      const fp = P2([j.hd[0] + j.fr[0] * 6, j.hd[1] + j.fr[1] * 6, j.hd[2] + j.fr[2] * 6]);
      const m = ((fp[0] - hd[0]) * ax[0] + (fp[1] - hd[1]) * ax[1]) / 6, w = Math.min(1, Math.abs(m)), sg = (m < 0 ? -1 : 1) * mir;
      const L2 = ([x, y]) => [hd[0] + ax[0] * x * sg + upv[0] * y, hd[1] + ax[1] * x * sg + upv[1] * y];
      const pts = HEAD_P.map((q, i) => L2([HEAD_F[i][0] + (q[0] - HEAD_F[i][0]) * w, HEAD_F[i][1] + (q[1] - HEAD_F[i][1]) * w]));
      const d = smoothPath(pts); shape(P5.head, d);
      aim(P5.head.g, hd, LIGHT, 7.5);
      const ear = w > .45 ? smoothPath([[-1.9, -.4], [-1.1, 1.8], [.2, 1.2], [.1, -1.6], [-1, -2.6]].map(L2)) : '';
      setDet(P5.head, ear + (w > .45 ? openPath([[4.4, -5.2], [1.2, -4.6], [-1.4, -2.4]].map(L2)) : '')); }
    limb(P5.fThigh, P2(j.hipF), P2(j.fkn), PROF.thigh, 'thigh');
    limb(P5.fShin, P2(j.fkn), P2(j.fan), PROF.shin, 'shin');
    shoe(P5.fFoot, P2(j.fan), P2(j.ff));
    limb(P5.nThigh, P2(j.hipN), P2(j.nk), PROF.thigh, 'thigh');
    limb(P5.nShin, P2(j.nk), P2(j.na), PROF.shin, 'shin');
    shoe(P5.nFoot, P2(j.na), P2(j.nf));
    limb(P5.fUarm, P2(j.shF), P2(j.fe), PROF.uarm, 'uarm');
    limb(P5.fFarm, P2(j.fe), P2(j.fwr), PROF.farm, 'farm');
    limb(P5.nUarm, P2(j.shN), P2(j.ne), PROF.uarm, 'uarm');
    limb(P5.nFarm, P2(j.ne), P2(j.nwr), PROF.farm, 'farm');
    /* The hand points from b toward h and starts at w (the forearm end). */
    const hand = (p, b, h, w) => { const r = Math.atan2(h[1] - b[1], h[0] - b[0]), u = [Math.cos(r), Math.sin(r)], n = [-u[1], u[0]];
      const q = (a, c) => [w[0] + u[0] * (a + .5) + n[0] * c, w[1] + u[1] * (a + .5) + n[1] * c];
      const d = smoothPath([q(-.7, -2.4), q(2.4, -2.9), q(4.5, -1.9), q(5, .5), q(3.9, 2.6), q(.9, 2.7), q(-.8, 1.4)]);
      shape(p, d); aim(p.g, q(2, 0), LIGHT, 3);
      setDet(p, openPath([q(.3, -2.1), q(2.3, -1.1), q(3.5, -.3)]) +
        [-1.2, .1, 1.4].map(c => openPath([q(3.5, c - .3), q(4.6, c)])).join('')); };
    hand(P5.fHand, P2(j.fhb), P2(j.fh), P2(j.fwr)); hand(P5.nHand, P2(j.nhb), P2(j.nh), P2(j.nwr));
    /* Deltoid: a cap over the top of the upper arm, from just above the
       shoulder joint to about 40% down the arm, tapering into it. */
    const delt = (p, sh, el) => { const dx = el[0] - sh[0], dy = el[1] - sh[1], L = Math.hypot(dx, dy) || 1e-6;
      limb(p, [sh[0] - dx / L * 2.2, sh[1] - dy / L * 2.2], [sh[0] + dx * .4, sh[1] + dy * .4], DELT, 'delt'); };
    delt(P5.nDelt, P2(j.shN), P2(j.ne)); delt(P5.fDelt, P2(j.shF), P2(j.fe));
    /* Depth order. Side: fixed far → near. Front: toward the viewer (+x)
       last. Overhead: toward the ceiling (−y) last. */
    if (flat || diag) {
      const depth = depthFor(mode);
      const dz = { fLeg: [j.hipF, j.fkn, j.fan], nLeg: [j.hipN, j.nk, j.na], fArm: [j.shF, j.fe, j.fh], nArm: [j.shN, j.ne, j.nh], torso: [j.hipM, j.shM] };
      const order = Object.keys(dz).map(k => [k, dz[k].reduce((a, q) => a + depth(q), 0) / dz[k].length + (k === 'torso' ? 0.01 : 0)])
        .sort((a, b) => a[1] - b[1]).map(x => x[0]);
      for (const k of order) root.appendChild(G[k].el);
    }
    return j;
  };
  setPose.arms = { nArm: G.nArm.body, fArm: G.fArm.body };   // weights ride with the hands
  return setPose;
}

/* Fit the camera to the movement: zoom so the figure, its equipment and the
   floor fill the stage (capped so small movements are not blown up). */
function frameFor(ex, mode) {
  const proj = projFor(mode);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (x, y, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  for (const p of ex.poses) { const j = fk3(p);
    for (const k of ['hd', 'shN', 'shF', 'ne', 'nh', 'fe', 'fh', 'hipN', 'hipF', 'nk', 'na', 'fkn', 'fan', 'nf', 'ff']) {
      const q = proj(j[k]); add(q[0], q[1], k === 'hd' ? 9 : 8); }
    if (ex.weight && ex.weight.t === 'bar') {
      const an = barAnchor(j, ex.weight);
      if (mode === 'side') { const q = an ? proj(an) : proj(j.nh); add(q[0], q[1], 9); }
      else if (isDiag(mode)) { const ps = an ? [[an[0], an[1], 26], [an[0], an[1], -26]] : [[j.nh[0], j.nh[1], j.nh[2] + 8], [j.fh[0], j.fh[1], j.fh[2] - 8]];
        for (const q of ps.map(proj)) add(q[0], q[1], 8); }
      else { const q = proj(j.nh); add(q[0] - 26, q[1], 8); add(q[0] + 26, q[1], 8); } } }
  if (isDiag(mode)) for (const pr of ex.props || []) for (const sh of propShapes(pr)) {
    if (sh.fit === false) continue;
    const ps = sh.box ? boxCorners(sh.box) : sh.quad ? sh.quad : sh.line.slice(0, 2);
    for (const q of ps.map(proj)) add(q[0], q[1], 1);
  }
  else for (const pr of ex.props || []) {
    if (pr.t === 'bench' && mode === 'side') { add(pr.x, pr.y); add(pr.x + pr.w, FLOOR); }
    if (pr.t === 'tread' && mode !== 'over') { add(mode === 'side' ? 48 : 70, FLOOR + 6); add(mode === 'side' ? 143 : 130, 111); }
    if (pr.t === 'pullbar' && mode !== 'over') add(100, pr.y - 4);
    if (pr.t === 'seat' && mode === 'side') { add(pr.x - 16, pr.y); add(pr.x + 16, FLOOR); }
    if (pr.t === 'post' && mode !== 'over') add(mode === 'side' ? pr.x : 100 + (pr.z || 0), FLOOR);
    if (pr.t === 'curlbench' && mode === 'side') for (const v of pr.pts) { add(v[0], v[1]); add(v[0], FLOOR); }
  }
  if (mode === 'side' || mode === 'front') add(x0, FLOOR + 3);
  const pad = 6, AR = 200 / 152;
  let w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
  if (w / h > AR) h = w / AR; else w = h * AR;
  if (w < 118) { w = 118; h = w / AR; }                 // zoom cap ≈ 1.7×
  if (w > 200) { w = 200; h = 152; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let vx = cx - w / 2, vy = cy - h / 2;
  if (mode === 'side' || mode === 'front') vy = Math.min(vy, FLOOR + 6 - h);   // keep the floor near the bottom edge
  return [vx, vy, w, h];
}

/* Animator: start/stop/still handles. `view` is 'side', 'front' or 'diag'.
   A `lying` exercise renders 'front' from overhead and 'diag' from the head
   end. Pass { overlay: true } for the degree readout and motion arrow. */
function makeAnimator(svg, ex, view, opts) {
  /* Diagonal: lying lifts are seen from the head end (the spotter's view),
     everything else from the lifter's front corner. */
  const j0 = fk3(ex.poses[0]);
  const mode = view === 'front' ? (ex.lying ? 'over' : 'front')
    : view === 'diag' ? (ex.lying && j0.hd[0] < j0.hipM[0] ? 'diagb' : 'diagf') : 'side';
  const vb = frameFor(ex, mode);
  svg.setAttribute('viewBox', vb.map(f1).join(' '));
  const xs = ['hd', 'hipM', 'na', 'nh'].map(k => j0[k][0]), cxF = (Math.min(...xs) + Math.max(...xs)) / 2;
  const front = drawProps(svg, [{ t: 'floor' }].concat(ex.props || []), mode, depthFor(mode)(j0.hipM), cxF) || [];
  const back = svgEl(svg, 'g', { class: 'behind' });
  const setPose = makeFigure(svg, mode, ex);
  const weight = makeWeight(svg, ex.weight, mode, back, setPose.arms);
  for (const e of front) svg.appendChild(e);
  const mo = makeMotion(ex);
  const ovl = opts && opts.overlay ? makeOverlay(svg, ex, mode) : null;
  if (ovl) { const t = svg.querySelector('.ovl-txt'), k = vb[2] / 200;
    if (t) { t.setAttribute('x', f1(vb[0] + 7 * k)); t.setAttribute('y', f1(vb[1] + 13 * k)); t.style.fontSize = (8 * k) + 'px'; } }
  let raf = null, t0 = null, last = null;
  const show = (p, dt = 0) => { const j = setPose(p); if (weight) weight(j); if (ovl) ovl(j, dt); };
  function frame(ts) {
    if (t0 === null) { t0 = ts; last = ts; mo.reset(); }
    const dt = (ts - last) / 1000;
    show(mo.frame(((ts - t0) % mo.cycleMs) / mo.cycleMs, dt), dt);
    last = ts;
    raf = requestAnimationFrame(frame);
  }
  return {
    start() { if (!raf) raf = requestAnimationFrame(frame); },
    stop() { if (raf) { cancelAnimationFrame(raf); raf = null; t0 = null; } },
    still() { show(mo.still()); }
  };
}
