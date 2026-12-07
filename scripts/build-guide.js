/* Builds one self-contained guide page from a plan file.
   node scripts/build-guide.js plan.js [guide.html]

   The page is: assets/page/head.html, then one <script> holding
   assets/rig.js, assets/cue-data.js, the plan file and assets/page/app.js,
   in that order, all inlined unchanged. The result works offline as a single
   file. Needs Node 18+; no packages. Fails (exit 1) if the plan would break
   the page script, or if the joined script does not parse. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const [planArg, outArg = 'guide.html'] = process.argv.slice(2);
if (!planArg) { console.error('usage: node build-guide.js plan.js [guide.html]'); process.exit(1); }
const skill = path.resolve(__dirname, '..');
const rd = f => fs.readFileSync(f, 'utf8');
const plan = rd(path.resolve(planArg));
if (/<\/script/i.test(plan)) { console.error('plan.js contains "</script", which would end the page script early. Remove it (a comment counts).'); process.exit(1); }
if (!/\bconst\s+PLAN\b/.test(plan) || !/\bconst\s+DAYS\b/.test(plan)) { console.error('plan.js must define const PLAN and const DAYS (see references/example-plan.js).'); process.exit(1); }
const js = [rd(path.join(skill, 'assets/rig.js')), rd(path.join(skill, 'assets/cue-data.js')), plan, rd(path.join(skill, 'assets/page/app.js'))].join('\n');
try { new vm.Script(js, { filename: 'guide-script.js' }); }
catch (e) { console.error('The page script does not parse: ' + e.message); process.exit(1); }
fs.writeFileSync(path.resolve(outArg), rd(path.join(skill, 'assets/page/head.html')) + '<script>\n' + js + '\n</script>\n');
console.log('built ' + path.resolve(outArg));
