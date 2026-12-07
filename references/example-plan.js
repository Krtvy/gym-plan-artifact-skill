/* Synthetic plan file exercising every structure in references/plan-formats.md.
   It is also the worked example of a plan file for assets/page/app.js. */
const PLAN = {
  title: 'Format Stress Test',
  eyebrow: 'Fixture · 1 day',
  intro: 'Superset, circuit, drop set, percentage loading, AMRAP and every rest format.',
  foot: 'Form first. If a rep breaks form, the set is over.',
  defRest: '60-90 s',
  storeKey: 'format-stress-test-progress-v1',
};
const DAYS = [
  { id: 't1', tab: 'Test Day', title: 'Format Stress Test',
    sub: 'Rest 60 to 90 s unless a card says otherwise.',
    warmup: 'Start with 5 min on the bike.',
    items: [
      { ex: 'backsquat', sets: '5 × 5', rest: '3 min', load: '75% 1RM', tempo: '3-1-1-0: 3 s down · 1 s pause · 1 s up' },
      { group: 'superset', label: 'A', rest: '90 s',
        note: 'Alternate A1 and A2, rest only after the pair.',
        items: [ { ex: 'benchpress', sets: '4 × 8' }, { ex: 'bentrow', sets: '4 × 8', name: 'Barbell Row' } ] },
      { ex: 'curl', sets: '3 × 10', note: 'Drop set on the final set.' },
      { group: 'circuit', label: 'Finisher', rounds: 3, rest: '60 s between rounds',
        items: [ { ex: 'pushup', sets: '15 reps' }, { ex: 'kbswing', sets: '20 reps' },
                 { ex: 'plank', sets: '45 s' } ] },
      { ex: 'pullup', sets: '3 × AMRAP', rest: '2 min' },
    ] },
  { id: 't2', tab: 'Home', title: 'Home Sessions',
    sub: 'Twice a day. Rest only where a card says so.',
    sessions: 2,
    items: [
      { ex: 'lyinglegraise', sets: '3 × 10', rest: '', name: 'Straight Leg Raise' },
      { ex: 'squat', sets: '3 × 30 s hold', rest: '30 s', name: 'Wall Sit' },
    ] },
];
