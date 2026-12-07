/* Checks a built guide (any plan) in headless Chrome. Use it in SKILL.md step 6
   instead of writing your own browser script.

     node scripts/check-guide.js guide.html [--json]

   PASS/FAIL checks that hold for every plan:
   - assets/page/app.js and assets/rig.js are inlined unchanged
   - no console errors
   - every card draws in all three views: no NaN, not empty, and the body and
     weights not cut off at the frame edge (cables and machine frames may run
     off it on purpose); drawn at the reduced-motion still frame
   - at 375 and 430 px: no sideways scroll; camera buttons at least 36 px tall
     and in their own row above the drawing
   - every card has a name, a sets chip, 3 or 4 cues, 2 mistakes, breathing
     and tempo
   - ticks survive a reload and Clear ticks empties the day
   Then it prints every day and card with its chips, note and the rest clock its
   first set tick starts ('none' = no clock). Read that table against the plan:
   names, sets, loads, rests, supersets and circuits are plan-specific, so they
   are for you to judge, not this script.
   Needs Google Chrome and Node 22+ (built-in WebSocket); no packages. */
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const args = process.argv.slice(2), asJson = args.includes('--json');
const file = path.resolve(args.find(a => !a.startsWith('--')) || 'guide.html');
const skill = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || (() => {
  /* Google Chrome or Chromium; set CHROME to its path if it lives elsewhere. */
  const fs0 = require('fs'), c = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : process.platform === 'win32' ? [process.env.PROGRAMFILES + '\\Google\\Chrome\\Application\\chrome.exe', process.env['PROGRAMFILES(X86)'] + '\\Google\\Chrome\\Application\\chrome.exe', process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe']
    : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  return c.find(p => { try { return fs0.statSync(p).isFile(); } catch (e) { return false; } }) || c[0]; })();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-guide-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir,
  '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
ch.on('error', () => { console.error('Google Chrome was not found at ' + CHROME + '. Install Chrome or Chromium, or set CHROME to its path. This check needs it; skip it and say so if no browser is available.'); process.exit(2); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const checks = [];
const check = (ok, what, detail) => checks.push({ ok: !!ok, what, detail: ok ? undefined : detail });

(async () => {
  const html = fs.readFileSync(file, 'utf8'), norm = s => s.replace(/\s+/g, ' ').trim(), H = norm(html);
  check(H.includes(norm(fs.readFileSync(path.join(skill, 'assets/page/app.js'), 'utf8'))), 'assets/page/app.js inlined unchanged', 'app.js was edited or is missing');
  check(H.includes(norm(fs.readFileSync(path.join(skill, 'assets/rig.js'), 'utf8'))), 'assets/rig.js inlined unchanged', 'rig.js was edited or is missing');

  let port; for (let i = 0; i < 100 && !port; i++) { await wait(100);
    try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pend = {}, errors = [];
  ws.onmessage = m => { const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; errors.push(x.exception ? x.exception.description : x.text); }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' ')); };
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const js = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.text); return r.result.result.value; };
  const load = async () => { await cmd('Page.navigate', { url: 'file://' + file });
    for (let i = 0; i < 200; i++) { await wait(100); if (await js('document.readyState') === 'complete') break; } await wait(400); };
  await cmd('Page.enable'); await cmd('Runtime.enable');
  await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  /* every card, every view: NaN, empty, clipped */
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await load();
  const draw = await js(`(async () => {
    const bad = []; let n = 0;
    const secs = [...document.querySelectorAll('section.day')];
    for (const sec of secs) { secs.forEach(s => s.classList.toggle('show', s === sec));
      for (const st of sec.querySelectorAll('.stage')) {
        const name = st.closest('.card').querySelector('h3').textContent;
        for (const b of st.querySelectorAll('.vbtn')) {
          b.click(); n++; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const svg = st.querySelector('svg'), R = svg.getBoundingClientRect();
          if (svg.innerHTML.includes('NaN')) bad.push(name + ' / ' + b.textContent + ': NaN');
          else if (!svg.querySelector('path, circle, ellipse, polygon')) bad.push(name + ' / ' + b.textContent + ': empty');
          else { const out = [...svg.querySelectorAll('path, circle, ellipse, polygon, line, rect')]
              .filter(e => !e.closest('defs') && /skin|mus|iron|barline/.test(e.getAttribute('class') || ''))
              .filter(e => { const r = e.getBoundingClientRect(), tol = 0.04 * R.height; return (r.width || r.height) &&
                (r.left < R.left - tol || r.right > R.right + tol || r.top < R.top - tol || r.bottom > R.bottom + tol); })
              .map(e => e.tagName + '.' + (e.getAttribute('class') || '-')).join(',');
            if (out) bad.push(name + ' / ' + b.textContent + ': clipped at the frame edge: ' + out); }
        }
        st.querySelector('.vbtn').click();
      } }
    secs.forEach((s, i) => s.classList.toggle('show', i === 0));
    return { n, bad };
  })()`);
  check(draw.bad.length === 0, `every card draws in every view (${draw.n} views)`, draw.bad);

  /* content completeness */
  const thin = await js(`[...document.querySelectorAll('.card')].filter(c => !c.querySelector('h3').textContent.trim() ||
      !c.querySelector('.chip.strong') || !(c.querySelectorAll('.cues li').length >= 3 && c.querySelectorAll('.cues li').length <= 4) ||
      c.querySelectorAll('.mistakes li').length !== 2 || c.querySelectorAll('.meta > div').length < 2)
    .map(c => c.querySelector('.num').textContent + ' ' + c.querySelector('h3').textContent)`);
  check(thin.length === 0, 'every card has a name, sets, 3-4 cues, 2 mistakes, breathing and tempo', thin);

  /* phone layout */
  for (const W of [375, 430]) {
    await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: 800, deviceScaleFactor: 2, mobile: true });
    await load();
    check(await js('document.documentElement.scrollWidth <= innerWidth'), `${W} px: no sideways scroll`, await js('[document.documentElement.scrollWidth, innerWidth]'));
    const btn = await js(`[...document.querySelectorAll('section.day.show .stage')].map(st => { const v = st.querySelector('.views').getBoundingClientRect(),
        s = st.querySelector('svg').getBoundingClientRect(); return { h: Math.min(...[...st.querySelectorAll('.vbtn')].map(b => b.getBoundingClientRect().height)), above: v.bottom <= s.top + 0.5 }; })`);
    check(btn.length && btn.every(b => b.h >= 36 && b.above), `${W} px: camera buttons >= 36 px, above the drawing`, btn.find(b => b.h < 36 || !b.above));
  }

  /* the table, plus persistence */
  await js('localStorage.clear()'); await load();
  const table = await js(`(async () => {
    const t = el => el ? el.textContent.replace(/\\s+/g, ' ').trim() : null;
    const running = () => { const c = document.querySelector('.chip.rest.running'); return c ? t(c) : null; };
    async function firstTick(host) { const p = host.querySelector('.setpill'); if (!p) return null;
      p.click(); await new Promise(r => setTimeout(r, 30)); const r = running();
      p.click(); await new Promise(r => setTimeout(r, 30)); return r || 'none'; }
    const days = [];
    for (const sec of document.querySelectorAll('section.day')) {
      const dh = sec.querySelector('.dayhead'), day = { title: t(dh.querySelector('h2')), lines: [...dh.querySelectorAll('p')].map(t),
        sessions: dh.querySelectorAll('.setpill').length, items: [] };
      for (const el of sec.querySelectorAll(':scope > .grid > .card, :scope > .grid > .group')) {
        if (el.classList.contains('group')) {
          const head = el.querySelector('.grouphead');
          day.items.push({ group: t(el.querySelector('.gtag')), kind: el.classList.contains('circuit') ? 'circuit' : 'superset',
            chips: [...head.querySelectorAll('.chip')].map(t), note: t(el.querySelector('.gnote')),
            round_pills: head.querySelectorAll('.setpill').length, round_tick_starts: await firstTick(head),
            members: await (async () => { const out = []; for (const c of el.querySelectorAll('.card')) out.push({ num: t(c.querySelector('.num')), name: t(c.querySelector('h3')),
              chips: [...c.querySelectorAll('.chip')].map(t), note: t(c.querySelector('.note')), pills: c.querySelectorAll('.setpill').length,
              tempo: t(c.querySelectorAll('.meta > div')[1]), first_tick_starts: await firstTick(c) }); return out; })() });
        } else {
          day.items.push({ num: t(el.querySelector('.num')), name: t(el.querySelector('h3')), chips: [...el.querySelectorAll('.chip')].map(t),
            note: t(el.querySelector('.note')), pills: el.querySelectorAll('.setpill').length,
            tempo: t(el.querySelectorAll('.meta > div')[1]), first_tick_starts: await firstTick(el) });
        }
      }
      days.push(day);
    }
    return { title: document.title, footer: t(document.querySelector('footer')), days };
  })()`);
  const pills = await js(`document.querySelectorAll('section.day.show .setpill').length`);
  if (pills) {
    await js(`document.querySelector('section.day.show .setpill').click()`); await load();
    check(await js(`document.querySelectorAll('section.day.show .setpill.on').length`) === 1, 'ticks survive a reload', 'tick lost');
    await js(`document.querySelector('section.day.show .reset').click()`);
    check(await js(`document.querySelectorAll('section.day.show .setpill.on').length`) === 0, 'Clear ticks empties the day', 'ticks remain');
  }
  check(errors.length === 0, 'no console errors', errors);

  const failed = checks.filter(c => !c.ok).length;
  if (asJson) console.log(JSON.stringify({ checks, failed, ...table }, null, 1));
  else {
    for (const c of checks) console.log((c.ok ? 'PASS  ' : 'FAIL  ') + c.what + (c.ok ? '' : '\n      ' + JSON.stringify(c.detail)));
    console.log('\n' + table.title + (table.footer ? '  |  footer: ' + table.footer : ''));
    const row = (c, ind) => console.log(ind + (c.num + ' ' + c.name).padEnd(34) + ' ' + c.chips.join(' | ') +
      (c.note ? '  [note: ' + c.note + ']' : '') + '  -> ' + (c.first_tick_starts || 'no set pills'));
    for (const d of table.days) {
      console.log('\n# ' + d.title + (d.sessions ? `  (${d.sessions} session pills)` : '')); d.lines.forEach(l => console.log('  ' + l));
      for (const it of d.items) {
        if (!it.group) { row(it, '  '); continue; }
        console.log('  [' + it.group + '] ' + it.chips.join(' | ') + (it.round_pills ? `  ${it.round_pills} round pills -> ${it.round_tick_starts}` : '') + (it.note ? '  [' + it.note + ']' : ''));
        it.members.forEach(m => row(m, '    '));
      }
    }
    console.log('\n' + (failed ? failed + ' check(s) failed' : 'all checks passed'));
  }
  ws.close(); ch.kill(); await wait(500);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may still be flushing */ }
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e.message); ch.kill(); process.exit(1); });
