/* Checks the expected behaviour in README.md on the built fixture page, in
   headless Chrome at a desktop width and two phone widths.
   node tests/fixture/check-fixture.js /tmp/t.html
   Needs Google Chrome and Node 22+ (built-in WebSocket); no packages. */
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const file = path.resolve(process.argv[2] || '/tmp/t.html');
const CHROME = process.env.CHROME || (() => {
  /* Google Chrome or Chromium; set CHROME to its path if it lives elsewhere. */
  const fs0 = require('fs'), c = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : process.platform === 'win32' ? [process.env.PROGRAMFILES + '\\Google\\Chrome\\Application\\chrome.exe', process.env['PROGRAMFILES(X86)'] + '\\Google\\Chrome\\Application\\chrome.exe', process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe']
    : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  return c.find(p => { try { return fs0.statSync(p).isFile(); } catch (e) { return false; } }) || c[0]; })();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fixture-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir,
  '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
ch.on('error', () => { console.error('Google Chrome was not found at ' + CHROME + '. Install Chrome or Chromium, or set CHROME to its path. This check needs it; skip it and say so if no browser is available.'); process.exit(2); });
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, what, got) => { console.log((cond ? '  pass  ' : '  FAIL  ') + what + (cond ? '' : '  (got ' + JSON.stringify(got) + ')')); if (!cond) fails++; };

(async () => {
  let port; for (let i = 0; i < 100 && !port; i++) { await wait(100);
    try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pend = {}, errors = [];
  ws.onmessage = m => { const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value).join(' ')); };
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const js = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(expr + ': ' + r.result.exceptionDetails.text); return r.result.result.value; };
  const load = async () => { await cmd('Page.navigate', { url: 'file://' + file });
    for (let i = 0; i < 200; i++) { await wait(100); if (await js('document.readyState') === 'complete') break; } await wait(400); };
  await cmd('Page.enable'); await cmd('Runtime.enable');

  /* helpers that run in the page */
  const H = `var cards = [...document.querySelectorAll('#panel-t1 .card')];
    var byNum = n => cards.find(c => c.querySelector('.num').textContent === n);
    var pill = (el, s) => el.querySelectorAll('.setpill')[s];
    var tap = (el, s) => pill(el, s).click();
    var head = () => document.querySelectorAll('#panel-t1 .group');`;

  for (const [W, Hh, mobile] of [[1280, 900, false], [375, 667, true], [430, 932, true]]) {
    console.log(`\n${W} x ${Hh}${mobile ? ' (phone)' : ''}`);
    await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: Hh, deviceScaleFactor: 2, mobile });
    await load();
    await js('localStorage.clear()'); await load();

    ok(await js(`${H} cards.map(c => c.querySelector('.num').textContent).join(',')`) === '1,2.1,2.2,3,4.1,4.2,4.3,5',
      'card numbers 1, 2.1, 2.2, 3, 4.1, 4.2, 4.3, 5', await js(`[...document.querySelectorAll('#panel-t1 .num')].map(n => n.textContent).join(',')`));
    ok(await js(`${H} [...head()].every(g => g.querySelectorAll('.grouphead .chip.rest').length === 1 && g.querySelectorAll('.card .chip.rest').length === 0)`),
      'each group has one rest chip, on its header, none on members');
    ok(await js(`${H} byNum('5').querySelector('.chip.strong').textContent`) === '3 × AMRAP', '3 × AMRAP shown verbatim');
    ok(await js(`${H} [4.1, 4.2, 4.3].every(n => byNum(String(n)).querySelectorAll('.setpill').length === 0) && head()[1].querySelectorAll('.grouphead .setpill').length === 3`),
      'circuit: no member pills, 3 round pills on the header');

    const restText = `document.querySelector('.chip.rest.running') ? document.querySelector('.chip.rest.running').textContent : 'none'`;
    await js(`${H} tap(byNum('1'), 0)`); ok(await js(restText) === 'Rest 3:00', 'back squat set 1 starts Rest 3:00', await js(restText));
    await js(`${H} tap(byNum('5'), 0)`); ok(await js(restText) === 'Rest 2:00', 'pull-up starts Rest 2:00 and replaces the other clock', await js(restText));
    ok(await js(`document.querySelectorAll('.chip.rest.running').length`) === 1, 'only one clock runs');
    await js(`${H} tap(byNum('3'), 0)`); ok(await js(restText) === 'Rest 1:30', 'curl (no rest given) starts Rest 1:30 from the 60-90 s default', await js(restText));
    await js(`${H} tap(byNum('2.1'), 0)`); ok(await js(restText) === 'Rest 1:30' && await js(`!!document.querySelector('.card .chip.rest.running')`),
      'superset A1 tick starts no new rest (curl clock still running)', await js(restText));
    await js(`${H} tap(byNum('2.2'), 0)`); ok(await js(`!!head()[0].querySelector('.grouphead .chip.rest.running')`) && await js(restText) === 'Rest 1:30',
      'superset A2 tick starts Rest 1:30 on the group header', await js(restText));
    await js(`${H} pill(head()[1].querySelector('.grouphead'), 0).click()`);
    ok(await js(`!!head()[1].querySelector('.grouphead .chip.rest.running')`) && await js(restText) === 'Rest 1:00', 'circuit round 1 starts Rest 1:00', await js(restText));
    await js(`${H} pill(head()[1].querySelector('.grouphead'), 0).click()`);
    ok(await js(restText) === 'none', 'un-ticking the round stops its clock', await js(restText));

    await load();
    ok(await js(`document.querySelectorAll('.setpill.on').length`) === 5, 'ticks survive a reload (5 ticked)', await js(`document.querySelectorAll('.setpill.on').length`));
    await js(`document.querySelector('.reset').click()`);
    ok(await js(`document.querySelectorAll('.setpill.on').length`) === 0 && await js(`localStorage.getItem('format-stress-test-progress-v1')`) === '{}', 'Clear ticks empties the day');

    /* plan overrides, no-rest items and session ticks (day 2) */
    ok((await js(`${H} byNum('1').querySelectorAll('.meta > div')[1].textContent`)).includes('3-1-1-0'), 'tempo override shows on the back squat card');
    await js(`document.getElementById('tab-t2').click()`);
    const D2 = `var c2 = [...document.querySelectorAll('#panel-t2 .card')];`;
    ok(await js(`${D2} c2.length === 2 && document.querySelectorAll('#panel-t2 .sessrow .setpill').length === 2`), 'day 2: 2 cards, 2 session pills');
    ok(await js(`${D2} !c2[0].querySelector('.chip.rest')`), "rest: '' shows no rest chip");
    await js(`${D2} c2[0].querySelector('.setpill').click()`); ok(await js(restText) === 'none', "rest: '' tick starts no clock", await js(restText));
    await js(`${D2} c2[1].querySelector('.setpill').click()`); ok(await js(restText) === 'Rest 0:30', 'wall sit tick starts Rest 0:30', await js(restText));
    await js(`document.querySelector('#panel-t2 .sessrow .setpill').click()`);
    ok(await js(restText) === 'Rest 0:30', 'a session tick starts no clock (wall sit clock still running)', await js(restText));
    await js(`document.querySelector('#panel-t2 .reset').click()`);
    ok(await js(`document.querySelectorAll('#panel-t2 .setpill.on').length`) === 0, 'Clear ticks empties day 2, session ticks included');
    await js(`document.getElementById('tab-t1').click()`);

    const btn = await js(`(() => { const out = []; document.querySelectorAll('section.day.show .stage').forEach(st => {
        const v = st.querySelector('.views').getBoundingClientRect(), s = st.querySelector('svg').getBoundingClientRect();
        st.querySelectorAll('.vbtn').forEach(b => out.push({ h: b.getBoundingClientRect().height, above: v.bottom <= s.top + 0.5 })); });
        return out; })()`);
    ok(btn.every(b => b.h >= 36 && b.above), 'camera buttons at least 36 px tall and above the drawing', btn.find(b => b.h < 36 || !b.above));
    ok(await js(`document.documentElement.scrollWidth <= innerWidth`), 'no sideways scroll', await js('[document.documentElement.scrollWidth, innerWidth]'));

    const nan = await js(`(async () => { let bad = 0, n = 0; for (const st of document.querySelectorAll('.stage'))
        for (const b of st.querySelectorAll('.vbtn')) { b.click(); n++; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          if (st.querySelector('svg').innerHTML.includes('NaN') || !st.querySelector('svg').childElementCount) bad++; }
        return [n, bad]; })()`);
    ok(nan[1] === 0, `all ${nan[0]} camera switches draw without NaN`, nan);
    ok(errors.length === 0, 'no console errors', errors);
  }
  console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
  ws.close(); ch.kill(); await wait(500);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may still be flushing */ }
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e.message); ch.kill(); process.exit(1); });
