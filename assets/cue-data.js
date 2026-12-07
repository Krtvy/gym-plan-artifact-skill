/* gym-plan-artifact coaching content. Keys match ANIMS ids in rig.js.
   Voice: short imperative trainer commands. Adapt wording to the user's plan
   (equipment variants, unilateral notes) but keep the structure. */
/* No entry for treadmill/bike/stretching on purpose: those have no coachable
   form, so the skill lists them in the day subtitle instead of giving them a
   card (see SKILL.md step 2). The `walk` gait animation stays in ANIMS as a
   reference cycle for authoring new stepping movements. */
const EX = {
  squat: { name: 'Bodyweight Squat', target: 'Quads · Glutes', anim: 'squat',
    cues: ['Feet shoulder width, toes slightly out', 'Chest up, back straight', 'Push hips back like sitting on a chair', 'Knees track over toes, heels down'],
    mistakes: ['Knees caving inward', 'Heels lifting off the floor'],
    breath: 'Inhale down, exhale as you stand', tempo: '2 s down · pause · drive up' },

  backsquat: { name: 'Barbell Back Squat', target: 'Quads · Glutes · Core', anim: 'backsquat',
    cues: ['Bar on upper back, not your neck', 'Big breath, brace before each rep', 'Sit down between your heels', 'Chest proud, knees out over toes'],
    mistakes: ['Hips shooting up first on the way up', 'Stopping high, aim for thighs parallel'],
    breath: 'Inhale and brace at top, exhale up', tempo: '2 s down · drive up' },

  benchpress: { name: 'Barbell Bench Press', target: 'Chest · Shoulders · Triceps', anim: 'benchpress',
    cues: ['Feet planted, eyes under the bar', 'Squeeze shoulder blades into the bench', 'Lower the bar to mid-chest', 'Press up, elbows about 45°'],
    mistakes: ['Bouncing the bar off the chest', 'Elbows flared straight out at 90°'],
    breath: 'Inhale down, exhale on the press', tempo: '2 s down · touch · 1 s up' },

  dbbench: { name: 'Dumbbell Bench Press', target: 'Chest · Shoulders · Triceps', anim: 'dbbench',
    cues: ['Feet planted, shoulder blades tucked', 'Lower dumbbells to chest level', 'Press up and slightly inward', 'Wrists stacked over elbows'],
    mistakes: ['Losing control out to the sides', 'Cutting the range short at the bottom'],
    breath: 'Inhale down, exhale press', tempo: '2 s down · 1 s press' },

  inclinepress: { name: 'Incline Dumbbell Press', target: 'Upper chest · Shoulders', anim: 'inclinepress',
    cues: ['Bench set at 30 to 45°', 'Start dumbbells at upper-chest level', 'Press up and slightly together', 'Lower until you feel the stretch'],
    mistakes: ['Bench too steep, it becomes a shoulder press', 'Clanging the dumbbells at the top'],
    breath: 'Exhale press, inhale lower', tempo: '1 s up · 2 s down' },

  chestpress: { name: 'Machine Chest Press', target: 'Chest · Shoulders · Triceps', anim: 'chestpress',
    cues: ['Shoulders pinned back into the pad', 'Handles at mid-chest height', 'Press to full extension, don’t lock elbows', 'Wrists straight over forearms'],
    mistakes: ['Shrugging shoulders forward at the end', 'Banging the weight stack between reps'],
    breath: 'Exhale on press, inhale on return', tempo: '1 s press · 2 s return' },

  latpulldown: { name: 'Lat Pulldown', target: 'Lats · Upper back', anim: 'latpulldown',
    cues: ['Grip slightly wider than shoulders', 'Lean back a touch, chest tall', 'Pull the bar to your upper chest', 'Drive elbows down, squeeze the back'],
    mistakes: ['Swinging the torso for momentum', 'Pulling the bar behind the neck'],
    breath: 'Exhale as you pull down', tempo: '1 s pull · 3 s slow return' },

  shoulderpress: { name: 'Dumbbell Shoulder Press', target: 'Shoulders · Triceps', anim: 'shoulderpress',
    cues: ['Dumbbells start at ear height', 'Core braced, don’t arch the back', 'Press until arms straight, not locked', 'Lower with control to ear level'],
    mistakes: ['Arching the back to move heavier weight', 'Half reps stopping above the ears'],
    breath: 'Exhale up, inhale down', tempo: '1 s up · 2 s down' },

  ohp: { name: 'Barbell Overhead Press', target: 'Shoulders · Triceps', anim: 'ohp',
    cues: ['Bar at collarbone, grip outside shoulders', 'Squeeze glutes, brace your core', 'Press straight up, head back slightly', 'Finish with the bar over mid-foot'],
    mistakes: ['Leaning back into an incline press', 'Pressing the bar out in front'],
    breath: 'Big breath, brace, exhale at the top', tempo: '1 s up · 2 s down' },

  row: { name: 'Seated Cable Row', target: 'Mid-back · Biceps', anim: 'row',
    cues: ['Sit tall, knees soft', 'Pull the handle to your belly button', 'Squeeze shoulder blades together', 'Let the arms fully lengthen each rep'],
    mistakes: ['Rounding the lower back', 'Yanking with body momentum'],
    breath: 'Exhale on the pull', tempo: '1 s pull · 2 s return' },

  legpress: { name: 'Leg Press', target: 'Quads · Glutes', anim: 'legpress',
    cues: ['Feet shoulder width, mid-platform', 'Lower until knees are near 90°', 'Press through the whole foot', 'Never lock the knees at the top'],
    mistakes: ['Going so deep the lower back rolls off', 'Slamming into lockout'],
    breath: 'Inhale down, exhale press', tempo: '2 s down · 1 s press' },

  legext: { name: 'Leg Extension', target: 'Quads', anim: 'legext',
    cues: ['Pad on the shins, above the ankles', 'Knees lined up with the machine pivot', 'Extend fully, squeeze at the top', 'Lower slowly, never drop the stack'],
    mistakes: ['Kicking the weight with momentum', 'Hips lifting off the seat'],
    breath: 'Exhale up', tempo: '1 s up · squeeze · 2 s down' },

  legcurl: { name: 'Lying Leg Curl', target: 'Hamstrings', anim: 'legcurl',
    cues: ['Hips pressed into the bench', 'Pad just above the heels', 'Curl heels toward your glutes', 'Lower under control, full stretch'],
    mistakes: ['Hips popping up as you curl', 'Using half the range'],
    breath: 'Exhale on the curl', tempo: '1 s curl · 2 s lower' },

  calfraise: { name: 'Standing Calf Raise', target: 'Calves', anim: 'calfraise',
    cues: ['Body tall, balls of feet planted', 'Rise as high as you can onto the toes', 'Pause a second at the top', 'Lower the heels for a full stretch'],
    mistakes: ['Fast bouncing with tiny range', 'Bending the knees to cheat it up'],
    breath: 'Exhale up', tempo: '1 s up · 1 s hold · 2 s down' },

  curl: { name: 'Dumbbell Biceps Curl', target: 'Biceps', anim: 'curl',
    cues: ['Elbows glued to your sides', 'Curl up without swinging', 'Squeeze at the top', 'Lower slowly to a full stretch'],
    mistakes: ['Swinging the hips to lift', 'Dropping instead of lowering'],
    breath: 'Exhale up, inhale down', tempo: '1 s up · squeeze · 2 s down' },

  barbellcurl: { name: 'Barbell Curl', target: 'Biceps', anim: 'barbellcurl',
    cues: ['Shoulder-width grip', 'Elbows at your sides the whole rep', 'Curl to shoulder height', 'Control the bar all the way down'],
    mistakes: ['Leaning back as you curl', 'Cutting the bottom range short'],
    breath: 'Exhale up', tempo: '1 s up · 2 s down' },

  hammercurl: { name: 'Hammer Curl', target: 'Biceps · Forearms', anim: 'hammercurl',
    cues: ['Palms facing each other', 'Elbows pinned to your sides', 'Curl to shoulder height', 'Lower slow, no swinging'],
    mistakes: ['Elbows drifting forward', 'Rushing the lowering half'],
    breath: 'Exhale up', tempo: '1 s up · 2 s down' },

  pushdown: { name: 'Triceps Rope Pushdown', target: 'Triceps', anim: 'pushdown',
    cues: ['Elbows pinned to your ribs', 'Push down to full lockout', 'Only the forearms move', 'Chest tall, shoulders down'],
    mistakes: ['Elbows drifting forward', 'Leaning body weight onto the cable'],
    breath: 'Exhale down', tempo: '1 s down · squeeze · 2 s up' },

  overheadext: { name: 'Overhead Triceps Extension', target: 'Triceps', anim: 'overheadext',
    cues: ['Both hands on one dumbbell overhead', 'Elbows point at the ceiling', 'Lower behind your head to a stretch', 'Extend without moving the elbows'],
    mistakes: ['Elbows flaring wide', 'Arching the lower back'],
    breath: 'Inhale lower, exhale extend', tempo: '2 s lower · 1 s up' },

  lateralraise: { name: 'Lateral Raise', target: 'Side delts', anim: 'lateralraise',
    cues: ['Slight bend in the elbows, keep it there', 'Raise to shoulder height, no higher', 'Lead with the elbows, not the hands', 'Tilt slightly, pinky a touch up'],
    mistakes: ['Shrugging the traps up', 'Swinging with momentum'],
    breath: 'Exhale up', tempo: '1 s up · 2 s down' },

  fly: { name: 'Machine Chest Fly', target: 'Chest', anim: 'fly',
    cues: ['Slight elbow bend, keep it fixed', 'Big hug, sweep the arms together', 'Squeeze the chest when handles meet', 'Open only to a comfortable stretch'],
    mistakes: ['Bending elbows into a press', 'Opening too far, straining shoulders'],
    breath: 'Exhale as arms come together', tempo: '1 s squeeze · 2 s open' },

  onearmrow: { name: 'One-Arm Dumbbell Row', target: 'Lats · Mid-back', anim: 'onearmrow',
    cues: ['Knee and hand on the bench, flat back', 'Let the dumbbell hang and stretch', 'Row to your hip, not your chest', 'Elbow stays close to the body'],
    mistakes: ['Twisting the torso to lift higher', 'Rounding the back'],
    breath: 'Exhale on the row', tempo: '1 s pull · 2 s lower' },

  rdl: { name: 'Romanian Deadlift', target: 'Hamstrings · Glutes · Back', anim: 'rdl',
    cues: ['Overhand grip, hands just outside the thighs', 'Soft knees, push the hips straight back', 'Bar slides down the legs, flat back', 'Stop just below the knees, then stand tall'],
    mistakes: ['Rounding the back to reach lower', 'Bending the knees into a squat'],
    breath: 'Inhale down, exhale stand', tempo: '3 s down · 1 s up' },

  lunge: { name: 'Walking Lunge', target: 'Quads · Glutes', anim: 'lunge',
    cues: ['Long step forward, torso tall', 'Drop the back knee toward the floor', 'Front knee tracks over the ankle', 'Push through the front heel to stand'],
    mistakes: ['Front knee shooting past the toes', 'Short choppy steps with no balance'],
    breath: 'Inhale down, exhale up', tempo: '2 s down · 1 s up per leg' },

  kneeraise: { name: 'Hanging Knee Raise', target: 'Lower abs · Grip', anim: 'kneeraise',
    cues: ['Dead hang, shoulders active', 'Raise knees to hip height or higher', 'Curl the pelvis at the top', 'Lower slow, no swinging'],
    mistakes: ['Swinging like a pendulum', 'Dropping the legs fast'],
    breath: 'Exhale as the knees rise', tempo: '1 s up · 2 s down' },

  crunch: { name: 'Crunches', target: 'Abs', anim: 'crunch',
    cues: ['Feet flat, knees bent', 'Hands across chest, chin off chest', 'Curl the ribs toward the hips', 'Lower with control, no full rest'],
    mistakes: ['Pulling on the neck', 'Sitting all the way up, it is a curl'],
    breath: 'Exhale as you curl up', tempo: '1 s up · 2 s down' },

  pushup: { name: 'Push-up', target: 'Chest · Triceps · Core', anim: 'pushup',
    cues: ['Hands under your shoulders', 'Squeeze glutes, one straight line', 'Lower until your chest nearly touches', 'Elbows about 45°, not flared wide'],
    mistakes: ['Hips sagging or piking up', 'Only going halfway down'],
    breath: 'Inhale down, exhale press', tempo: '2 s down · 1 s up' },

  pullup: { name: 'Pull-up', target: 'Lats · Biceps', anim: 'pullup',
    cues: ['Grip just outside shoulder width', 'Start from a full dead hang', 'Pull your chest to the bar', 'Drive elbows down and back'],
    mistakes: ['Kipping and swinging for reps', 'Stopping short of a full hang'],
    breath: 'Exhale as you pull up', tempo: '1 s up · 2 s down' },

  dip: { name: 'Dip', target: 'Chest · Triceps', anim: 'dip',
    cues: ['Arms locked, shoulders down', 'Lean forward slightly for chest', 'Lower until elbows hit 90°', 'Press up without shrugging'],
    mistakes: ['Dropping too deep and straining shoulders', 'Bouncing out of the bottom'],
    breath: 'Inhale down, exhale press', tempo: '2 s down · 1 s up' },

  shrug: { name: 'Shrug', target: 'Traps', anim: 'shrug',
    cues: ['Arms straight, let the bar hang', 'Lift shoulders straight up to your ears', 'Pause hard at the top', 'Lower slowly, feel the stretch'],
    mistakes: ['Rolling the shoulders in circles', 'Bending the elbows to help lift'],
    breath: 'Exhale up', tempo: '1 s up · hold · 2 s down' },

  hipthrust: { name: 'Hip Thrust', target: 'Glutes · Hamstrings', anim: 'hipthrust',
    cues: ['Shoulder blades on the bench edge', 'Feet flat, shins vertical at the top', 'Drive through your heels', 'Squeeze glutes, ribs down'],
    mistakes: ['Arching the lower back at the top', 'Pushing through the toes'],
    breath: 'Exhale as you drive up', tempo: '1 s up · squeeze · 2 s down' },

  facepull: { name: 'Face Pull', target: 'Rear delts · Upper back', anim: 'facepull',
    cues: ['Rope at eye level', 'Pull toward your forehead', 'Elbows high and wide', 'Finish with hands beside your ears'],
    mistakes: ['Pulling low into a row', 'Leaning back to move the stack'],
    breath: 'Exhale on the pull', tempo: '1 s pull · hold · 2 s return' },

  kbswing: { name: 'Kettlebell Swing', target: 'Glutes · Hamstrings · Core', anim: 'kbswing',
    cues: ['Hinge at the hips, not a squat', 'Hike the bell behind your knees', 'Snap the hips to stand tall', 'Let the arms float, glutes do the work'],
    mistakes: ['Lifting the bell with the arms', 'Squatting the weight up and down'],
    breath: 'Exhale sharply on the snap', tempo: 'Explosive up · controlled back' },

  lyinglegraise: { name: 'Lying Leg Raise', target: 'Lower abs', anim: 'lyinglegraise',
    cues: ['Flat on your back, hands by your hips', 'Press your lower back into the floor', 'Raise legs until hips start to curl', 'Lower slowly, stop before touching'],
    mistakes: ['Lower back arching off the floor', 'Dropping the legs down fast'],
    breath: 'Exhale as the legs rise', tempo: '2 s up · 3 s down' },

  bentrow: { name: 'Bent-Over Row', target: 'Mid-back · Lats · Biceps', anim: 'bentrow',
    cues: ['Hinge until your torso is about 45°', 'Flat back, chest proud', 'Pull the bar to your belly button', 'Squeeze the shoulder blades, elbows back'],
    mistakes: ['Standing up as you pull', 'Rounding the lower back'],
    breath: 'Exhale on the pull', tempo: '1 s pull · 2 s lower' },

  uprightrow: { name: 'Upright Row', target: 'Side delts · Traps', anim: 'uprightrow',
    cues: ['Grip about shoulder width, not narrow', 'Lead with the elbows', 'Pull only to chest height', 'Keep the bar close to your body'],
    mistakes: ['Pulling to the chin with a narrow grip', 'Swinging the bar up with the hips'],
    breath: 'Exhale up', tempo: '1 s up · 2 s down' },

  plank: { name: 'Plank', target: 'Core', anim: 'plank',
    cues: ['Elbows under the shoulders', 'One line: head, hips, heels', 'Squeeze glutes, brace the abs', 'Eyes on the floor, neck neutral'],
    mistakes: ['Hips sagging or piking up', 'Holding your breath'],
    breath: 'Slow, steady breathing throughout', tempo: 'Hold for time; stop when hips drop' },

  arnold: { name: 'Arnold Press', target: 'Shoulders · Triceps', anim: 'arnold',
    cues: ['Start at chin height, palms facing you', 'Swing elbows out to the sides', 'Turn palms forward as you press', 'Reverse the turn on the way down'],
    mistakes: ['Arching the lower back to press', 'Rushing the turn instead of rotating smoothly'],
    breath: 'Exhale up, inhale down', tempo: '2 s up · 2 s down' },

  cablecross: { name: 'Cable Crossover', target: 'Chest · Front shoulders', anim: 'cablecross',
    cues: ['Pulleys high, one step forward', 'Lean slightly forward, chest up', 'Soft elbows, keep the bend fixed', 'Sweep hands down to meet at waist'],
    mistakes: ['Bending the elbows into a press', 'Letting the cables yank your arms back'],
    breath: 'Exhale as your hands meet', tempo: '1 s in · squeeze · 2 s back' },

  tke: { name: 'Terminal Knee Extension', target: 'Quads', anim: 'tke',
    cues: ['Band behind the knee, anchored in front', 'Start with the knee slightly bent', 'Straighten fully against the band', 'Squeeze the thigh at the end'],
    mistakes: ['Leaning the body back instead', 'Heel lifting off the floor'],
    breath: 'Exhale as you straighten, inhale to bend', tempo: '1 s straighten · squeeze · 2 s back' },

  wristcurl: { name: 'Wrist Curl', target: 'Forearms (wrist flexors)', anim: 'wristcurl',
    cues: ['Forearms on thighs, palms up', 'Wrists just past your knees', 'Let the bar roll down slowly', 'Curl it up using only wrists'],
    mistakes: ['Lifting the forearms off the thighs', 'Bouncing the bar at the bottom'],
    breath: 'Exhale as you curl up, inhale down', tempo: '1 s up · 2 s down' },

  revwristcurl: { name: 'Reverse Wrist Curl', target: 'Forearms (wrist extensors)', anim: 'revwristcurl',
    cues: ['Forearms on thighs, palms down', 'Wrists just past your knees', 'Lift your knuckles toward the ceiling', 'Lower slowly, keep forearms still'],
    mistakes: ['Going too heavy and jerking the bar', 'Lifting the elbows to help'],
    breath: 'Exhale as you lift, inhale down', tempo: '1 s up · 2 s down' },

  clamshell: { name: 'Clamshell', target: 'Glutes (side of hip)', anim: 'clamshell',
    cues: ['Lie on your side, knees bent', 'Hips stacked, head on your arm', 'Keep your feet together', 'Lift the top knee, no hip roll'],
    mistakes: ['Rolling the hips backward to lift higher', 'Letting the feet come apart'],
    breath: 'Exhale as the knee opens, inhale to close', tempo: '1 s open · hold · 2 s close' },
};
