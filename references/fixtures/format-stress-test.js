/* Synthetic plan exercising every structure in references/plan-formats.md */
const DAYS = [
  { id: 't1', tab: 'Test Day', title: 'Format Stress Test',
    sub: 'Superset, circuit, drop set, percentage loading, AMRAP.',
    items: [
      { ex: 'backsquat', sets: '5 × 5', rest: '180 s', load: '75% 1RM' },
      { group: 'superset', label: 'A', rest: '90 s',
        note: 'Alternate A1 and A2, rest only after the pair.',
        items: [ { ex: 'benchpress', sets: '4 × 8' }, { ex: 'bentrow', sets: '4 × 8' } ] },
      { ex: 'curl', sets: '3 × 10', rest: '60 s', note: 'Drop set on the final set.' },
      { group: 'circuit', label: 'Finisher', rounds: 3, rest: '60 s between rounds',
        items: [ { ex: 'pushup', sets: '15 reps' }, { ex: 'kbswing', sets: '20 reps' },
                 { ex: 'plank', sets: '45 s' } ] },
      { ex: 'pullup', sets: '3 × AMRAP', rest: '120 s' },
    ] },
];

const appEl=document.getElementById('app'), tabbar=document.getElementById('tabs');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const setCount=s=>{const m=/^(\d+)\s*×/.exec(s);return m?+m[1]:0};
const restSecs=s=>{const m=/(\d+)\s*s/.exec(s);return m?+m[1]:0};
let done={};

function card(entry, grid, num, hideRest){
  const ex=EX[entry.ex]; if(!ex){console.warn('no cue data for',entry.ex);return}
  const anim=ANIMS[ex.anim];
  const nSets=setCount(entry.sets||'');
  const el=document.createElement('article'); el.className='card';
  el.innerHTML='<div class="stage"><svg viewBox="0 0 200 152"></svg></div><div class="cbody">'+
    '<div class="titlerow"><span class="num">'+num+'</span><h3>'+esc(ex.name)+'</h3></div>'+
    '<div class="chips"><span class="chip strong">'+esc(entry.sets||'')+'</span>'+
    (entry.load?'<span class="chip load">'+esc(entry.load)+'</span>':'')+
    (!hideRest&&entry.rest?'<span class="chip rest">Rest '+esc(entry.rest)+'</span>':'')+
    '<span class="chip target">'+esc(ex.target)+'</span></div>'+
    (entry.note?'<p class="note">'+esc(entry.note)+'</p>':'')+
    (nSets?'<div class="sets">'+Array.from({length:nSets},(_,s)=>'<button class="setpill" type="button">'+(s+1)+'</button>').join('')+'</div>':'')+
    '<p class="label">Coach says</p><ol class="cues">'+ex.cues.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ol>'+
    '</div>';
  grid.appendChild(el);
  const svg=el.querySelector('svg');
  const an=makeAnimator(svg,anim,'side'); an.still(); if(!reduced) an.start();
}

function renderItem(entry, grid, n){
  if(!entry.group){card(entry,grid,n);return}
  const box=document.createElement('div'); box.className='group '+entry.group;
  box.innerHTML='<div class="grouphead"><span class="gtag">'+
    (entry.group==='circuit'?'Circuit':'Superset')+' '+esc(entry.label)+'</span>'+
    (entry.rounds?'<span class="chip strong">'+entry.rounds+' rounds</span>':'')+
    (entry.rest?'<span class="chip">Rest '+esc(entry.rest)+'</span>':'')+
    (entry.note?'<p class="gnote">'+esc(entry.note)+'</p>':'')+'</div>';
  const inner=document.createElement('div'); inner.className='grid'; box.appendChild(inner);
  grid.appendChild(box);
  entry.items.forEach((m,k)=>card(m,inner,n+'.'+(k+1),true));
}

DAYS.forEach(d=>{
  const sec=document.createElement('section'); sec.className='day show';
  sec.innerHTML='<div class="dayhead"><div class="dayrow"><h2>'+esc(d.title)+'</h2></div><p>'+esc(d.sub)+'</p></div>';
  const grid=document.createElement('div'); grid.className='grid'; sec.appendChild(grid);
  d.items.forEach((e,i)=>renderItem(e,grid,i+1));
  appEl.appendChild(sec);
});
