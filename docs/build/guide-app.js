/* Sample plan data + card rendering (README screenshots) */
const DAYS = [
  { id: 'push', tab: 'Push', title: 'Push Day',
    sub: 'Chest, shoulders and triceps.',
    warmup: 'Start with 5 min easy cardio and two light warm-up sets of the first lift.',
    items: [ ['benchpress', '4 × 8', '120 s'], ['ohp', '3 × 8', '120 s'], ['inclinepress', '3 × 10', '90 s'],
      ['lateralraise', '3 × 15', '45 s'], ['dip', '3 × 10', '90 s'], ['pushdown', '3 × 12', '60 s'] ] },
  { id: 'pull', tab: 'Pull', title: 'Pull Day',
    sub: 'Back and biceps.',
    items: [ ['pullup', '4 × 6', '120 s'], ['bentrow', '4 × 8', '120 s'], ['latpulldown', '3 × 10', '90 s'],
      ['facepull', '3 × 15', '60 s'], ['barbellcurl', '3 × 10', '60 s'], ['hammercurl', '3 × 12', '60 s'] ] },
  { id: 'legs', tab: 'Legs', title: 'Leg Day',
    sub: 'Quads, hamstrings, glutes and core.',
    items: [ ['backsquat', '4 × 6', '180 s'], ['rdl', '3 × 8', '120 s'], ['lunge', '3 × 10 / leg', '90 s'],
      ['hipthrust', '3 × 10', '90 s'], ['calfraise', '4 × 15', '45 s'], ['plank', '3 × 45 s', '45 s'] ] },
];

const appEl = document.getElementById('app');
const tabbar = document.getElementById('tabs');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const io = new IntersectionObserver(entries => entries.forEach(e => {
  const an = e.target._anim; if (!an) return;
  if (e.isIntersecting && !reduced) an.start(); else an.stop();
}), { rootMargin: '80px' });

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const setCount = s => { const m = /^(\d+)\s*×/.exec(s); return m ? +m[1] : 0; };
const restSecs = s => { const m = /(\d+)\s*s/.exec(s); return m ? +m[1] : 0; };
const VIEWS = [['side', 'Side'], ['front', 'Front'], ['diag', 'Diagonal']];

/* ---- Progress store. Survives locking the phone between sets. Private
   browsing and sandboxed frames can throw on localStorage, so every access is
   guarded and silently degrades to in-memory for the session. ---- */
const STORE_KEY = 'sample-workout-progress-v1';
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
  const paint = () => {
    chip.textContent = 'Rest ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  };
  chip.classList.add('running');
  paint();
  timer = { chip, label, tick: setInterval(() => {
    left -= 1;
    if (left > 0) return paint();
    clearInterval(timer.tick);
    chip.classList.remove('running');
    chip.classList.add('done');
    chip.textContent = 'Go';
    beep();
    const t = timer; timer = null;
    setTimeout(() => { if (t.chip.classList.contains('done')) {
      t.chip.classList.remove('done'); t.chip.textContent = t.label; } }, 6000);
  }, 1000) };
}

DAYS.forEach((d, di) => {
  const b = document.createElement('button');
  b.className = 'tab'; b.textContent = d.tab;
  b.id = 'tab-' + d.id;
  b.setAttribute('role', 'tab');
  b.setAttribute('aria-controls', 'panel-' + d.id);
  b.addEventListener('click', () => select(di, true));
  b.addEventListener('keydown', ev => {
    const n = DAYS.length;
    let to = null;
    if (ev.key === 'ArrowRight') to = (di + 1) % n;
    else if (ev.key === 'ArrowLeft') to = (di - 1 + n) % n;
    else if (ev.key === 'Home') to = 0;
    else if (ev.key === 'End') to = n - 1;
    if (to === null) return;
    ev.preventDefault();
    select(to, true);
    tabbar.children[to].focus();
  });
  tabbar.appendChild(b);

  const sec = document.createElement('section');
  sec.className = 'day';
  sec.id = 'panel-' + d.id;
  sec.setAttribute('role', 'tabpanel');
  sec.setAttribute('aria-labelledby', 'tab-' + d.id);
  sec.setAttribute('tabindex', '0');
  sec.innerHTML = '<div class="dayhead"><div class="dayrow"><h2>' + esc(d.title) + '</h2>' +
    '<button class="reset" type="button">Clear ticks</button></div>' +
    '<p>' + esc(d.sub) + '</p>' +
    (d.warmup ? '<p class="warmup">' + esc(d.warmup) + '</p>' : '') + '</div>';
  const grid = document.createElement('div'); grid.className = 'grid'; sec.appendChild(grid);

  d.items.forEach((it, i) => {
    const ex = EX[it[0]], anim = ANIMS[ex.anim], mus = muscleLegend(anim);
    const nSets = setCount(it[1]), rest = restSecs(it[2]), key = d.id + ':' + i;
    const card = document.createElement('article'); card.className = 'card';
    card.innerHTML =
      '<div class="stage"><svg viewBox="0 0 200 152" role="img" aria-label="Animation: ' + esc(ex.name) + '"></svg>' +
      '<div class="views">' + VIEWS.map(([v, label], vi) =>
        '<button class="vbtn' + (vi ? '' : ' on') + '" type="button" aria-pressed="' + (vi ? 'false' : 'true') + '">' + label + '</button>').join('') +
      '</div>' +
      (mus ? '<div class="legend"><span class="m"><i></i>Main: <b>' + esc(mus.main.join(', ')) + '</b></span>' +
        (mus.help.length ? '<span class="h"><i></i>Helpers: <b>' + esc(mus.help.join(', ')) + '</b></span>' : '') + '</div>' : '') +
      '</div>' +
      '<div class="cbody">' +
      '<div class="titlerow"><span class="num">' + (i + 1) + '</span><h3>' + esc(ex.name) + '</h3></div>' +
      '<div class="chips"><span class="chip strong">' + esc(it[1]) + '</span>' +
      '<span class="chip rest">Rest ' + esc(it[2]) + '</span>' +
      '<span class="chip target">' + esc(ex.target) + '</span></div>' +
      (nSets ? '<div class="sets" role="group" aria-label="Sets completed for ' + esc(ex.name) + '">' +
        Array.from({ length: nSets }, (_, s) =>
          '<button class="setpill" type="button" aria-pressed="false">' + (s + 1) + '</button>').join('') +
        '</div>' : '') +
      '<p class="label">Coach says</p><ol class="cues">' +
      ex.cues.map(c => '<li>' + esc(c) + '</li>').join('') + '</ol>' +
      '<p class="label warn">Watch out</p><ul class="mistakes">' +
      ex.mistakes.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>' +
      '<div class="meta"><div><p class="label">Breathing</p><p>' + esc(ex.breath) + '</p></div>' +
      '<div><p class="label">Tempo</p><p>' + esc(ex.tempo) + '</p></div></div>' +
      '</div>';
    grid.appendChild(card);

    /* Set ticks: tapping the next set both records it and starts the rest clock. */
    const restChip = card.querySelector('.chip.rest');
    const restLabel = restChip.textContent;
    const pills = card.querySelectorAll('.setpill');
    function paintSets() {
      const state = done[key] || [];
      pills.forEach((p, s) => {
        const on = !!state[s];
        p.classList.toggle('on', on);
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      card.classList.toggle('complete', nSets > 0 && (done[key] || []).filter(Boolean).length === nSets);
    }
    pills.forEach((p, s) => p.addEventListener('click', () => {
      const state = done[key] || (done[key] = []);
      state[s] = !state[s];
      if (!state.some(Boolean)) delete done[key];
      save(); paintSets();
      if (state[s] && rest) startRest(restChip, rest, restLabel);
      else if (!state[s] && timer && timer.chip === restChip) stopTimer();
    }));
    paintSets();
    card._paintSets = paintSets;

    const stage = card.querySelector('.stage');
    const svg = stage.querySelector('svg');
    function mount(view) {
      if (stage._anim) stage._anim.stop();
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const an = makeAnimator(svg, anim, view, { overlay: true });
      stage._anim = an;
      an.still();
      if (!reduced) an.start();
    }
    const vbtns = stage.querySelectorAll('.vbtn');
    vbtns.forEach((btn, vi) => btn.addEventListener('click', () => {
      vbtns.forEach((x, xj) => { x.classList.toggle('on', xj === vi);
        x.setAttribute('aria-pressed', xj === vi ? 'true' : 'false'); });
      mount(VIEWS[vi][0]);
    }));
    mount('side');
    io.observe(stage);
  });

  sec.querySelector('.reset').addEventListener('click', () => {
    d.items.forEach((_, i) => { delete done[d.id + ':' + i]; });
    save();
    stopTimer();
    grid.querySelectorAll('.card').forEach(c => c._paintSets && c._paintSets());
  });
  appEl.appendChild(sec);
});

function select(i, focusPanel) {
  Array.prototype.forEach.call(tabbar.children, (b, j) => {
    const on = i === j;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    b.setAttribute('tabindex', on ? '0' : '-1');
  });
  Array.prototype.forEach.call(appEl.children, (s, j) => s.classList.toggle('show', i === j));
  if (focusPanel) window.scrollTo({ top: 0 });
}
select(0);
