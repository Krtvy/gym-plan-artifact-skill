/* gym-plan-artifact page app: tabs, cards, camera switch, set ticks and the
   rest timer. Tested on desktop Chrome, phone widths (375 and 430 px) and a
   real phone. Do not edit per plan: write a plan file instead and build the
   page with the command in SKILL.md step 5 (head.html, rig.js, cue-data.js,
   plan.js, then this file, inside one script tag).

   The plan file defines (see references/fixtures/format-stress-test.js):
     const PLAN = { title, eyebrow, intro, foot, defRest: '60-90 s', storeKey: '<name>-progress-v1' };
     const DAYS = [{ id, tab, title, sub, warmup?, sessions?, items: [...] }];
   defRest: '' means the plan gives no default rest: cards without their own
   rest show no rest chip and start no clock (rest: '' does the same for one item). sessions: 2 (for "do this twice
   a day") adds session ticks to the day header instead of duplicating cards.
   An item is { ex, sets, rest?, load?, note?, name?, cues?, mistakes?,
   breath?, tempo?, target? } (name onward override the EX entry for this
   plan, e.g. the coach's tempo column) or a group
   { group: 'superset' | 'circuit', label, rest, rounds?, note?, items: [...] }.
   Exercises missing from cue-data.js: add EX.<key> = {...} in the plan file.

   Rest rules (references/plan-formats.md): a plain card's set tick starts its
   own rest (the plan's rest, else PLAN.defRest). In a superset only the LAST
   member's ticks start the shared group rest. A circuit has no member ticks:
   its round pills sit on the group header and each round starts the rest. */
const DEF_REST = PLAN.defRest === undefined ? '60-90 s' : PLAN.defRest;
const STORE_KEY = PLAN.storeKey || 'workout-progress-v1';
for (const [id, v] of [['p-title', PLAN.title], ['p-eyebrow', PLAN.eyebrow], ['p-intro', PLAN.intro], ['p-foot', PLAN.foot]]) {
  const e = document.getElementById(id); if (e && v) e.textContent = v; else if (e && !v && id !== 'p-title') e.remove();
}
if (PLAN.title) document.title = PLAN.title;

const appEl = document.getElementById('app');
const tabbar = document.getElementById('tabs');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const io = new IntersectionObserver(entries => entries.forEach(e => {
  const an = e.target._anim; if (!an) return;
  if (e.isIntersecting && !reduced) an.start(); else an.stop();
}), { rootMargin: '80px' });

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const setCount = s => { const m = /^(\d+)\s*×/.exec(s); return m ? +m[1] : 0; };
/* Rest text to seconds: '2 min' 120, '1.5 min' 90, '90 s' / '90 sec' 90,
   '1:30' 90, '60-90 s' 90 (the top of a range). No number: 0, no clock. */
const restSecs = s => { s = String(s || '');
  const c = /(\d+):(\d\d)/.exec(s); if (c) return 60 * c[1] + +c[2];
  const m = /(\d+(?:\.\d+)?)\s*(min|m\b|s)/i.exec(s);
  return m ? Math.round(m[1] * (m[2][0].toLowerCase() === 'm' ? 60 : 1)) : 0; };
const VIEWS = [['side', 'Side'], ['front', 'Front'], ['diag', 'Diagonal']];

/* ---- Progress store. Survives locking the phone between sets. ---- */
let done = {};
try { done = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { done = {}; }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(done)); } catch (e) { /* memory only */ } }

/* ---- Rest timer. One at a time: starting a set cancels any running clock. ---- */
let timer = null;
function stopTimer() {
  if (!timer) return;
  clearInterval(timer.tick);
  timer.chip.classList.remove('running', 'done');
  timer.chip.textContent = timer.label;
  timer = null;
}
function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ac = new Ctx(), o = ac.createOscillator(), g = ac.createGain();
    o.connect(g); g.connect(ac.destination);
    o.frequency.value = 880; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.5);
    o.start(); o.stop(ac.currentTime + 0.55);
    setTimeout(() => ac.close(), 900);
  } catch (e) { /* audio blocked, the visual cue still fires */ }
}
function startRest(chip, secs, label) {
  stopTimer();
  let left = secs;
  const paint = () => { chip.textContent = 'Rest ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); };
  chip.classList.add('running');
  paint();
  timer = { chip, label, tick: setInterval(() => {
    left -= 1;
    if (left > 0) return paint();
    clearInterval(timer.tick);
    chip.classList.remove('running'); chip.classList.add('done');
    chip.textContent = 'Go';
    beep();
    const t = timer; timer = null;
    setTimeout(() => { if (t.chip.classList.contains('done')) { t.chip.classList.remove('done'); t.chip.textContent = t.label; } }, 6000);
  }, 1000) };
}

/* Set pills for one tracked thing (an exercise or a circuit's rounds).
   `restOf()` returns { chip, secs, label } or null when this pill starts no rest. */
function pillsFor(host, key, n, restOf, onPaint) {
  const pills = host.querySelectorAll('.setpill');
  function paint() {
    const st = done[key] || [];
    pills.forEach((p, s) => { const on = !!st[s]; p.classList.toggle('on', on); p.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (onPaint) onPaint(n > 0 && st.filter(Boolean).length === n);
  }
  pills.forEach((p, s) => p.addEventListener('click', () => {
    const st = done[key] || (done[key] = []);
    st[s] = !st[s];
    if (!st.some(Boolean)) delete done[key];
    save(); paint();
    const r = restOf();
    if (r && st[s] && r.secs) startRest(r.chip, r.secs, r.label);
    else if (r && !st[s] && timer && timer.chip === r.chip) stopTimer();
  }));
  paint();
  return paint;
}
const pillRow = (n, label) => n ? '<div class="sets" role="group" aria-label="' + esc(label) + '">' +
  Array.from({ length: n }, (_, s) => '<button class="setpill" type="button" aria-pressed="false">' + (s + 1) + '</button>').join('') + '</div>' : '';

const painters = {};                                   // day id -> [paint fns]
function card(it, grid, num, key, dayId, groupRest) {
  const base = EX[it.ex];
  if (!base || !ANIMS[base.anim]) { console.error('No cue data or animation for', it.ex); return; }
  const anim = ANIMS[base.anim], mus = muscleLegend(anim);
  const ex = Object.assign({}, base);
  for (const f of ['name', 'cues', 'mistakes', 'breath', 'tempo', 'target']) if (it[f]) ex[f] = it[f];
  const inCircuit = groupRest && groupRest.circuit;
  const nSets = inCircuit ? 0 : setCount(it.sets);
  const restTxt = it.rest !== undefined ? it.rest : DEF_REST;
  const el = document.createElement('article'); el.className = 'card';
  el.innerHTML =
    '<div class="stage"><svg viewBox="0 0 200 152" role="img" aria-label="Animation: ' + esc(ex.name) + '"></svg>' +
    '<div class="views">' + VIEWS.map(([v, label], vi) =>
      '<button class="vbtn' + (vi ? '' : ' on') + '" type="button" aria-pressed="' + (vi ? 'false' : 'true') + '">' + label + '</button>').join('') +
    '</div>' +
    (mus ? '<div class="legend"><span class="m"><i></i>Main: <b>' + esc(mus.main.join(', ')) + '</b></span>' +
      (mus.help.length ? '<span class="h"><i></i>Helpers: <b>' + esc(mus.help.join(', ')) + '</b></span>' : '') + '</div>' : '') +
    '</div>' +
    '<div class="cbody">' +
    '<div class="titlerow"><span class="num">' + num + '</span><h3>' + esc(ex.name) + '</h3></div>' +
    '<div class="chips"><span class="chip strong">' + esc(it.sets) + '</span>' +
    (it.load ? '<span class="chip load">' + esc(it.load) + '</span>' : '') +
    (groupRest || !restTxt ? '' : '<span class="chip rest">Rest ' + esc(restTxt) + '</span>') +
    '<span class="chip target">' + esc(ex.target) + '</span></div>' +
    (it.note ? '<p class="note">' + esc(it.note) + '</p>' : '') +
    pillRow(nSets, 'Sets completed for ' + ex.name) +
    '<p class="label">Coach says</p><ol class="cues">' + ex.cues.map(c => '<li>' + esc(c) + '</li>').join('') + '</ol>' +
    '<p class="label warn">Watch out</p><ul class="mistakes">' + ex.mistakes.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>' +
    '<div class="meta"><div><p class="label">Breathing</p><p>' + esc(ex.breath) + '</p></div>' +
    '<div><p class="label">Tempo</p><p>' + esc(ex.tempo) + '</p></div></div>' +
    '</div>';
  grid.appendChild(el);

  if (nSets) {
    /* Superset: only the last member's ticks start the shared rest. */
    const restOf = groupRest ? () => (groupRest.last === key ? groupRest : null)
      : () => { const c = el.querySelector('.chip.rest'); return { chip: c, secs: restSecs(restTxt), label: 'Rest ' + restTxt }; };
    (painters[dayId] = painters[dayId] || []).push(pillsFor(el, key, nSets, restOf, full => el.classList.toggle('complete', full)));
  }

  const stage = el.querySelector('.stage'), svg = stage.querySelector('svg');
  function mount(view) {
    if (stage._anim) stage._anim.stop();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const an = makeAnimator(svg, anim, view, { overlay: true });
    stage._anim = an; an.still(); if (!reduced) an.start();
  }
  const vbtns = stage.querySelectorAll('.vbtn');
  vbtns.forEach((btn, vi) => btn.addEventListener('click', () => {
    vbtns.forEach((x, xj) => { x.classList.toggle('on', xj === vi); x.setAttribute('aria-pressed', xj === vi ? 'true' : 'false'); });
    mount(VIEWS[vi][0]);
  }));
  mount('side');
  io.observe(stage);
}

function renderItem(it, grid, n, dayId) {
  if (!it.group) return card(it, grid, n, dayId + ':' + n, dayId);
  const circuit = it.group === 'circuit';
  const gRest = it.rest !== undefined ? it.rest : DEF_REST;
  const box = document.createElement('div'); box.className = 'group ' + it.group;
  box.innerHTML = '<div class="grouphead"><span class="gtag">' + (circuit ? 'Circuit' : 'Superset') + ' ' + esc(it.label) + '</span>' +
    (it.rounds ? '<span class="chip strong">' + it.rounds + ' rounds</span>' : '') +
    (gRest ? '<span class="chip rest">Rest ' + esc(gRest) + '</span>' : '') +
    (circuit ? pillRow(it.rounds, 'Rounds completed') : '') +
    (it.note ? '<p class="gnote">' + esc(it.note) + '</p>' : '') + '</div>';
  const inner = document.createElement('div'); inner.className = 'grid'; box.appendChild(inner);
  grid.appendChild(box);
  const chip = box.querySelector('.grouphead .chip.rest');
  const gr = { chip, secs: restSecs(gRest), label: 'Rest ' + gRest, circuit,
    last: dayId + ':' + n + '.' + it.items.length };
  if (circuit) (painters[dayId] = painters[dayId] || []).push(
    pillsFor(box.querySelector('.grouphead'), dayId + ':' + n + ':rounds', it.rounds, () => gr));
  it.items.forEach((m, k) => card(m, inner, n + '.' + (k + 1), dayId + ':' + n + '.' + (k + 1), dayId, gr));
}

DAYS.forEach((d, di) => {
  const b = document.createElement('button');
  b.className = 'tab'; b.textContent = d.tab; b.id = 'tab-' + d.id;
  b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel-' + d.id);
  b.addEventListener('click', () => select(di, true));
  b.addEventListener('keydown', ev => {
    const n = DAYS.length; let to = null;
    if (ev.key === 'ArrowRight') to = (di + 1) % n; else if (ev.key === 'ArrowLeft') to = (di - 1 + n) % n;
    else if (ev.key === 'Home') to = 0; else if (ev.key === 'End') to = n - 1;
    if (to === null) return;
    ev.preventDefault(); select(to, true); tabbar.children[to].focus();
  });
  tabbar.appendChild(b);

  const sec = document.createElement('section');
  sec.className = 'day'; sec.id = 'panel-' + d.id;
  sec.setAttribute('role', 'tabpanel'); sec.setAttribute('aria-labelledby', 'tab-' + d.id); sec.setAttribute('tabindex', '0');
  sec.innerHTML = '<div class="dayhead"><div class="dayrow"><h2>' + esc(d.title) + '</h2>' +
    '<button class="reset" type="button">Clear ticks</button></div>' +
    '<p>' + esc(d.sub) + '</p>' + (d.warmup ? '<p class="warmup">' + esc(d.warmup) + '</p>' : '') +
    (d.sessions > 1 ? '<div class="sessrow"><p class="label">Sessions done today</p>' + pillRow(d.sessions, 'Sessions done today') + '</div>' : '') + '</div>';
  const grid = document.createElement('div'); grid.className = 'grid'; sec.appendChild(grid);
  d.items.forEach((it, i) => renderItem(it, grid, i + 1, d.id));
  if (d.sessions > 1) (painters[d.id] = painters[d.id] || []).push(
    pillsFor(sec.querySelector('.sessrow'), d.id + ':sessions', d.sessions, () => null));
  sec.querySelector('.reset').addEventListener('click', () => {
    for (const k of Object.keys(done)) if (k.startsWith(d.id + ':')) delete done[k];
    save(); stopTimer();
    (painters[d.id] || []).forEach(p => p());
  });
  appEl.appendChild(sec);
});

function select(i, focusPanel) {
  Array.prototype.forEach.call(tabbar.children, (b, j) => {
    const on = i === j;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.setAttribute('tabindex', on ? '0' : '-1');
  });
  Array.prototype.forEach.call(appEl.children, (s, j) => s.classList.toggle('show', i === j));
  if (focusPanel) window.scrollTo({ top: 0 });
}
select(0);
