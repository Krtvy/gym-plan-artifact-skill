/* Sample plan file for the README screenshots (made up, not a real user's plan).
   Built with assets/page/ by assemble.py. */
const PLAN = {
  title: 'Sample Workout Guide',
  eyebrow: 'Sample plan · 3 day split',
  intro: 'Push, pull and legs, each once a week. Every exercise shows the coaching cues a trainer would give you, plus the movement itself. Tap a set number as you finish it and the rest clock starts on its own.',
  foot: 'Form first. If a rep breaks form, the set is over. Sip water between sets.',
  defRest: '90 s',
  storeKey: 'sample-workout-progress-v1',
};
const DAYS = [
  { id: 'push', tab: 'Push', title: 'Push Day',
    sub: 'Chest, shoulders and triceps.',
    warmup: 'Start with 5 min easy cardio and two light warm-up sets of the first lift.',
    items: [ { ex: 'benchpress', sets: '4 × 8', rest: '120 s' }, { ex: 'ohp', sets: '3 × 8', rest: '120 s' }, { ex: 'inclinepress', sets: '3 × 10', rest: '90 s' },
      { ex: 'lateralraise', sets: '3 × 15', rest: '45 s' }, { ex: 'dip', sets: '3 × 10', rest: '90 s' }, { ex: 'pushdown', sets: '3 × 12', rest: '60 s' } ] },
  { id: 'pull', tab: 'Pull', title: 'Pull Day',
    sub: 'Back and biceps.',
    items: [ { ex: 'pullup', sets: '4 × 6', rest: '120 s' }, { ex: 'bentrow', sets: '4 × 8', rest: '120 s' }, { ex: 'latpulldown', sets: '3 × 10', rest: '90 s' },
      { ex: 'facepull', sets: '3 × 15', rest: '60 s' }, { ex: 'barbellcurl', sets: '3 × 10', rest: '60 s' }, { ex: 'hammercurl', sets: '3 × 12', rest: '60 s' } ] },
  { id: 'legs', tab: 'Legs', title: 'Leg Day',
    sub: 'Quads, hamstrings, glutes and core.',
    items: [ { ex: 'backsquat', sets: '4 × 6', rest: '180 s' }, { ex: 'rdl', sets: '3 × 8', rest: '120 s' }, { ex: 'lunge', sets: '3 × 10 / leg', rest: '90 s' },
      { ex: 'hipthrust', sets: '3 × 10', rest: '90 s' }, { ex: 'calfraise', sets: '4 × 15', rest: '45 s' }, { ex: 'plank', sets: '3 × 45 s', rest: '45 s' } ] },
];
