/* Headless Chrome screenshot of one element, at 2x, through the DevTools
   protocol (Node 22+ has WebSocket built in; no packages needed).
   node shoot.js <file.html> <out.png> [selector] [width] [height] [reduced] */
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const [file, out, sel = 'body', W = '1400', H = '1000', reduced] = process.argv.slice(2);
const CHROME = process.env.CHROME || (() => {
  /* Google Chrome or Chromium; set CHROME to its path if it lives elsewhere. */
  const fs0 = require('fs'), c = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : process.platform === 'win32' ? [process.env.PROGRAMFILES + '\\Google\\Chrome\\Application\\chrome.exe', process.env['PROGRAMFILES(X86)'] + '\\Google\\Chrome\\Application\\chrome.exe', process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe']
    : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  return c.find(p => { try { return fs0.statSync(p).isFile(); } catch (e) { return false; } }) || c[0]; })();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shoot-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
ch.on('error', () => { console.error('Google Chrome was not found at ' + CHROME + '. Install Chrome or Chromium, or set CHROME to its path. This check needs it; skip it and say so if no browser is available.'); process.exit(2); });
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let port; for (let i = 0; i < 100 && !port; i++) { await wait(100);
    try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pend = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await cmd('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: +(process.env.DPR || 2), mobile: false });
  if (reduced) await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await cmd('Page.enable');
  await cmd('Page.navigate', { url: 'file://' + path.resolve(file) });
  for (let i = 0; i < 200; i++) { await wait(100);
    const r = await cmd('Runtime.evaluate', { expression: 'document.readyState + "|" + document.title' });
    if (/^complete/.test(r.result.result.value)) break; }
  await wait(600);
  const errs = await cmd('Runtime.evaluate', { expression: '[...document.querySelectorAll("svg")].filter(s => s.innerHTML.includes("NaN")).length' });
  if (errs.result.result.value) throw new Error('NaN in ' + errs.result.result.value + ' svgs');
  const r = await cmd('Runtime.evaluate', { expression: `JSON.stringify(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect())`, returnByValue: true });
  const b = JSON.parse(r.result.result.value);
  const shot = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
    clip: { x: b.x, y: b.y, width: Math.ceil(b.width), height: Math.min(Math.ceil(b.height), +(process.env.MAXH || 1e9)), scale: 1 } });
  if (!shot.result) throw new Error('screenshot failed: ' + JSON.stringify(shot.error));
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log(out, Math.ceil(b.width) * 2 + 'x' + Math.ceil(b.height) * 2);
  ws.close(); ch.kill(); await wait(500);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may still be flushing; the OS clears tmp */ }
})().catch(e => { console.error(e.message); ch.kill(); process.exit(1); });
