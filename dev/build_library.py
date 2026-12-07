"""Build the skill's exercise text library from hasaneyldrm/exercises-dataset.

Keeps only the MIT-licensed text layer (names, muscle data, English instruction
steps). Every media field is dropped on purpose: the GIFs/images in that repo
are (c) Gym Visual and require a separate paid licence.

Adds two derived fields the skill needs:
  anim    - best-matching animation id in ANIMS (assets/rig.js), or null
  no_form - true for cardio/machine-time work with no technique to coach
            (treadmill, bike, stepmill, stretches), which the skill skips
"""
import json, os, re, collections

# Run from a checkout of the upstream repo (it reads exercises.json there);
# writes straight into the skill's assets/library/.
SRC = 'exercises.json'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'library', 'exercise-library.json')
# muscle_group is unreliable upstream (bench press is tagged "triceps"), so it is
# dropped too; target + secondary_muscles are the trustworthy fields.
DROP = {'image', 'gif_url', 'media_id', 'instructions', 'created_at', 'attribution',
        'category', 'muscle_group'}

# name-keyword -> animation id, most specific first
RULES = [
    # Dedicated poses first — these used to fall through to poor stand-ins
    # (shrug played a calf raise, dips played a cable pushdown).
    (r'shrug', 'shrug'),
    (r'upright row', 'uprightrow'),
    (r'face pull|rear delt|reverse (fly|flye)|rear lateral', 'facepull'),
    (r'hip thrust|glute bridge|frog press', 'hipthrust'),
    (r'kettlebell swing|\bswing\b(?!.*360)', 'kbswing'),
    (r'bent[- ]?over row|barbell row|pendlay|yates row|\brow\b.*bent', 'bentrow'),
    (r'lying.*(leg|straight leg) raise|flat bench leg raise|reverse hyper', 'lyinglegraise'),
    (r'\bdips?\b|bench dip|triceps dip|chest dip', 'dip'),
    (r'pull-?up|chin-?up|muscle-?up', 'pullup'),
    (r'push[- ]?up|press[- ]?up', 'pushup'),
    (r'lat pulldown|pulldown|pull-down', 'latpulldown'),
    (r'incline.*(press|bench)', 'inclinepress'),
    (r'(dumbbell|db).*bench press|bench press.*dumbbell', 'dbbench'),
    (r'bench press|floor press', 'benchpress'),
    (r'chest press|lever.*press.*chest', 'chestpress'),
    (r'fly|flye|pec deck|butterfly', 'fly'),
    (r'(one|single).?arm.*row|row.*(one|single).?arm', 'onearmrow'),
    (r'row', 'row'),
    (r'lateral raise|side raise|side lateral', 'lateralraise'),
    (r'(shoulder|military).*press.*(dumbbell|db)|dumbbell.*shoulder press', 'shoulderpress'),
    (r'overhead press|military press|shoulder press', 'ohp'),
    (r'(romanian|stiff.?leg|straight.?leg).*deadlift|rdl|good morning', 'rdl'),
    (r'deadlift', 'rdl'),
    (r'hack squat|front squat|back squat|barbell.*squat|smith.*squat', 'backsquat'),
    (r'squat', 'squat'),
    (r'leg press', 'legpress'),
    (r'leg extension|knee extension', 'legext'),
    (r'leg curl|hamstring curl', 'legcurl'),
    (r'calf raise|calf press|toe raise', 'calfraise'),
    (r'lunge|split squat|step-?up', 'lunge'),
    (r'hammer curl', 'hammercurl'),
    (r'(barbell|ez.?bar|ez barbell).*curl', 'barbellcurl'),
    (r'curl', 'curl'),
    (r'pushdown|press-?down|triceps? extension.*cable|kickback', 'pushdown'),
    (r'overhead.*(triceps|extension)|skull ?crusher|french press', 'overheadext'),
    (r'triceps', 'pushdown'),
    (r'back extension|hyperextension|pull-?through', 'rdl'),
    (r'hanging|captain.?s chair', 'kneeraise'),
    (r'(knee|leg) raise|reverse crunch', 'kneeraise'),
    (r'crunch|sit-?up|v-?up|jackknife|twist', 'crunch'),
    (r'plank|hold|bridge', 'plank'),
    # Loaded carries are walking under load — the gait cycle is the right match.
    (r'farmer|suitcase carry|\bcarry\b|monster walk|waiter walk', 'walk'),
    # Floor-based calisthenics: the plank pose is the honest nearest neighbour.
    (r'burpee|crawl|mountain climber|knee against wall', 'plank'),
    (r'jump|hop|knee bend|swing', 'squat'),
]

# Applied only when no rule above matched: route the vague verbs by body part
# instead of guessing one animation for all of them.
BY_PART = {
    'raise':     {'waist': 'kneeraise', 'shoulders': 'lateralraise',
                  'lower legs': 'calfraise', 'chest': 'fly', 'back': 'row'},
    'press':     {'chest': 'chestpress', 'shoulders': 'shoulderpress',
                  'upper legs': 'legpress', 'lower legs': 'calfraise',
                  'upper arms': 'pushdown'},
    'extension': {'upper legs': 'legext', 'back': 'rdl', 'waist': 'rdl',
                  'upper arms': 'overheadext', 'shoulders': 'lateralraise'},
    'pull':      {'back': 'latpulldown', 'upper arms': 'curl'},
}

# Work with no coachable form: machine cardio, stretches, mobility drills.
# Careful here — a naive "contains walk/run/stretch" test wrongly kills real
# lifts (farmers walk, walking lunge, weighted stretch lunge), so each branch
# has its own escape list of movement words that mean "this is a real lift".
NO_FORM_EQUIP = {'stationary bike', 'elliptical machine', 'stepmill machine',
                 'skierg machine', 'upper body ergometer'}
STRETCH_RE = re.compile(r'\bstretch(es|ing)?\b|foam roll|\broller\b', re.I)
CARDIO_RE = re.compile(
    r'\b(run|running|jog|jogging|treadmill|stepmill|elliptical|cross trainer|'
    r'ergometer|jump rope|skipping rope|bike|cycle)\b|\bstep\b', re.I)
# A stretch name is only spared by an unmistakably loaded movement.
LOADED_RE = re.compile(r'\b(lunge|squat|deadlift|curl|row|press)\b', re.I)
# Cardio-ish names are spared by any real movement pattern.
MOVEMENT_RE = re.compile(
    r'\b(lunge|squat|deadlift|curl|row|press|raise|carry|farmer|thrust|shrug|'
    r'fly|flye|dip|crunch|plank|pulldown|pushdown|step-?up|sled)\b', re.I)

# Gym slang → the formal naming this dataset actually uses, so a lookup for
# what people say in the gym still finds the entry.
ALIASES = {
    'face pull': 'rear delt row', 'rear delt fly': 'rear delt raise',
    'bulgarian split squat': 'split squat', 'rdl': 'romanian deadlift',
    'lat raise': 'lateral raise', 'side raise': 'lateral raise',
    'skullcrusher': 'skull crusher', 'skull crusher': 'lying triceps extension',
    'pec deck': 'fly', 'pull up': 'pull-up', 'pullup': 'pull-up',
    'chinup': 'chin-up', 'chin up': 'chin-up', 'db': 'dumbbell',
    'bb': 'barbell', 'ohp': 'overhead press', 'good morning': 'good morning',
    'hip thrust': 'hip thrust', 'calf raises': 'calf raise',
    'tricep pushdown': 'pushdown', 'bicep curl': 'biceps curl',
}


def pick_anim(name, body_part):
    n = name.lower()
    for pattern, anim in RULES:
        if re.search(pattern, n):
            return anim
    for verb, table in BY_PART.items():
        if verb in n and body_part in table:
            return table[body_part]
    return {'waist': 'crunch', 'chest': 'chestpress', 'back': 'row',
            'shoulders': 'shoulderpress', 'upper arms': 'curl',
            'upper legs': 'squat', 'lower legs': 'calfraise',
            'lower arms': 'curl', 'neck': 'crunch', 'cardio': 'plank'}.get(body_part)


src = json.load(open(SRC))
out, stats = [], collections.Counter()
for ex in src:
    name = ex['name']
    steps = (ex.get('instruction_steps') or {}).get('en') or []
    no_form = (ex.get('equipment') in NO_FORM_EQUIP
               or (STRETCH_RE.search(name) and not LOADED_RE.search(name))
               or (CARDIO_RE.search(name) and not MOVEMENT_RE.search(name)))
    rec = {k: v for k, v in ex.items() if k not in DROP}
    rec['steps'] = [s.strip() for s in steps if s.strip()]
    rec.pop('instruction_steps', None)
    rec['anim'] = None if no_form else pick_anim(name, ex.get('body_part', ''))
    if no_form:
        rec['no_form'] = True
    out.append(rec)
    stats['no_form' if no_form else (rec['anim'] or 'UNMAPPED')] += 1

json.dump({'aliases': ALIASES, 'exercises': out}, open(OUT, 'w'),
          ensure_ascii=False, separators=(',', ':'))
print(f'{len(out)} exercises written')
print('unmapped:', stats['UNMAPPED'], '| no_form:', stats['no_form'])
print('top anims:', dict(stats.most_common(12)))
