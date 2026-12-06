/* Renders the README images from the live rig. MODE is set by make-images.sh:
   'library' = every animation as a still (diagonal camera);
   'views'   = two lifts in all three cameras;
   'gif'     = a sheet of animation frames that ffmpeg cuts into docs/demo.gif. */
const NAME = {}; for (const k in EX) if (!NAME[EX[k].anim]) NAME[EX[k].anim] = EX[k].name;
NAME.walk = 'Walk (gait reference)';
const root = document.getElementById('root');
function tile(parent, id, view, label, opts) {
  const d = document.createElement('figure'); d.className = 'shot-tile';
  d.innerHTML = '<svg></svg><figcaption>' + label + '</figcaption>';
  parent.appendChild(d);
  return makeAnimator(d.querySelector('svg'), ANIMS[id], view, opts);
}
/* Step an animator by hand: capture its frame callback instead of letting
   requestAnimationFrame run it, then feed it our own clock. */
let cur = null;                                   // the run whose frame is being fed
if (MODE === 'gif') window.requestAnimationFrame = f => { cur.cb = f; return 1; };
function manual(make) {
  const run = { cb: null, step(ts) { const f = run.cb; run.cb = null; cur = run; f(ts); } };
  cur = run; make().start();
  return run;
}
if (MODE === 'library') {
  root.className = 'shot-lib';
  for (const id of Object.keys(ANIMS)) tile(root, id, 'diag', NAME[id] || id).still();
}
if (MODE === 'views') {
  root.className = 'shot-views';
  for (const [id, lab] of [['backsquat', 'Back Squat'], ['benchpress', 'Bench Press']])
    for (const [v, vl] of [['side', 'Side'], ['front', ANIMS[id].lying ? 'Overhead' : 'Front'], ['diag', 'Diagonal']])
      tile(root, id, v, lab + ' · ' + vl, { overlay: true }).still();
}
if (MODE === 'gif') {
  /* D ms of loop at FPS; each lift is time-scaled so a whole number of its
     cycles fits D exactly, which makes the GIF loop without a jump. */
  const D = 4000, FPS = 20, N = D * FPS / 1000, picks = [['backsquat', 'diag'], ['benchpress', 'side'], ['lateralraise', 'front']];
  const row = document.createElement('div'); row.className = 'shot-row'; document.body.appendChild(row);
  const runs = picks.map(([id, v]) => {
    const cyc = makeMotion(ANIMS[id]).cycleMs, n = Math.max(1, Math.round(D / cyc)), k = n * cyc / D;
    const m = manual(() => tile(row, id, v, (NAME[id] || id), { overlay: true }));
    return { m, k };
  });
  const dt = 1000 / FPS;
  for (let i = 0; i < 3 * N; i++) runs.forEach(r => r.m.step(1000 + i * dt * r.k));   // warm the springs: 3 loops
  root.className = 'shot-sheet';
  for (let f = 0; f < N; f++) {
    runs.forEach(r => r.m.step(1000 + (3 * N + f) * dt * r.k));
    const c = document.createElement('div'); c.className = 'shot-row'; c.innerHTML = row.innerHTML; root.appendChild(c);
  }
  row.remove();
}
document.title = 'ready';
