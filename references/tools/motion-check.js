/* Regression check for the rig + motion layer. Runs every ANIMS entry for two
   cycles at 60 fps through makeMotion and flags: NaN joints, joints sinking
   past the floor, single-frame jumps, and feet skating on entries that should
   be planted.
   Usage: node references/tools/motion-check.js <skill dir> [plan.js]
   With a plan file, poses it adds to ANIMS are checked too (cue-data.js is
   loaded first so the plan's EX additions run). */
const fs = require('fs'), vm = require('vm');
const dir = process.argv[2] || '.', plan = process.argv[3];
const src = fs.readFileSync(dir + '/assets/rig.js', 'utf8') +
  (plan ? ';' + fs.readFileSync(dir + '/assets/cue-data.js', 'utf8') + ';' + fs.readFileSync(plan, 'utf8') : '') + `
const J = ['hd','shM','ne','nh','fe','fh','nk','na','fkn','fan','nf','ff','hipM'];
const out = [];
for (const [k, ex] of Object.entries(ANIMS)) {
  const mo = makeMotion(ex); mo.reset();
  const dt = 1 / 60, N = Math.round(2 * mo.cycleMs / 1000 / dt), a0 = fk3(ex.poses[0]).na;
  let nan = false, low = -1e9, jump = 0, drift = 0, prev = null;
  for (let i = 0; i < N; i++) {
    const j = fk3(mo.frame(((i * dt * 1000) % mo.cycleMs) / mo.cycleMs, dt));
    for (const n of J) { if (j[n].some(v => !isFinite(v))) nan = true; low = Math.max(low, j[n][1]); }
    drift = Math.max(drift, Math.hypot(j.na[0] - a0[0], j.na[1] - a0[1]));
    if (prev) for (const n of J) jump = Math.max(jump, Math.hypot(...[0,1,2].map(c => j[n][c] - prev[n][c])));
    prev = j;
  }
  out.push({ k, nan, low, jump, drift, planted: !!ex.plant });
}
out;`;
const res = vm.runInNewContext(src, { Math });
const bad = [];
for (const r of res) {
  const why = [];
  if (r.nan) why.push('NaN joint');
  if (r.low > 153) why.push(`joint at y ${r.low.toFixed(1)} (below floor props)`);
  if (r.jump > 4) why.push(`frame jump ${r.jump.toFixed(2)}`);
  if (r.planted && r.drift > 0.5) why.push(`planted foot drifts ${r.drift.toFixed(2)}`);
  if (why.length) bad.push(`${r.k}: ${why.join(', ')}`);
}
console.log(`${res.length} animations checked. ` + (bad.length ? 'PROBLEMS:\n' + bad.join('\n') : 'No problems.'));
process.exit(bad.length ? 1 : 0);
