---
name: gym-plan-artifact
description: Turn a workout or gym plan into a phone friendly interactive guide, with one card per exercise carrying trainer style form cues, sets, reps, rest, common mistakes, breathing and tempo, plus a looping animation of the movement in side, front and diagonal views with the worked muscles coloured on the body, tappable set ticks and an automatic rest timer. Use this whenever someone shares a training plan in any form (a PDF from a trainer, a photo of a printout or gym whiteboard, a WhatsApp screenshot, a spreadsheet, notes app text, or a routine pasted into chat) and wants to know how to actually perform the exercises, wants a visual guide, exercise demos, form instructions, or something they can pull up between sets at the gym, even when they never say the words artifact or animation. It also fits physio and rehab exercise sheets. Do not use it to write a brand new training program from scratch, for nutrition or calorie questions, to build a workout logging spreadsheet, or to answer a single quick question comparing two exercises.
---

# Gym Plan to Animated Workout Guide

Turn a workout plan into a phone-friendly guide the user can follow inside the gym.
The output is one published Artifact: tabs per training day, one card per exercise
with coaching content and a looping vector animation.

`SKILL_DIR` below means the folder that holds this SKILL.md. If the skill's files
reached you as text instead of files on disk (some skill marketplaces hand them
over that way), first write `assets/page/head.html`, `assets/page/app.js`,
`assets/rig.js`, `assets/cue-data.js` and the files in `scripts/` into one working
folder, keeping their relative paths and their exact contents, and use that
folder as `SKILL_DIR`. The scripts need Node 22 or newer.

## Why this design

The hard part is the animations. Do NOT hand-author ad-hoc SVG per exercise — that
is slow and produces janky stick figures. This skill bundles a 3D forward-kinematics
rig (`assets/rig.js`): a **lean, shredded mannequin** (curved limb profiles
with real bulges, a V-shaped torso, muscle definition lines, fists, shoes and a
head with a jaw; each part lit like a 3D form, one dark outline around the whole body),
the **muscles the exercise works painted on it** (main muscles strong, helpers
lighter, from the `MUSCLES` table), plus drawn equipment and an animator that
moves between named pose keyframes. It renders from three cameras: **side**,
**front** and **diagonal** (3D, from the head end for lying lifts), each auto
zoomed to the movement. The v4 motion layer makes it move like a person: a
smooth path through the keys, a real rep rhythm (pause, steady lowering, quicker
drive), torso, head and arms trailing the hips on springs, breathing timed to the
lift, and planted feet. An optional coaching overlay shows the live angle of the
working joint and an arrow for the direction of travel. 44 common movements already have
tuned poses in the `ANIMS` library, including Arnold press, cable crossover,
banded terminal knee extension, wrist curls and the side-lying clamshell. The rig
can turn the palms, bend the wrists, draw bands and two-pulley cables, and lie
the body on its side, so draw those for real instead of noting that the figure
cannot. Reuse them; only author new poses for
exercises the library lacks (see `references/animation-guide.md`).

**Do not swap this for stock exercise media.** The widely circulated exercise-GIF
datasets (`hasaneyldrm/exercises-dataset`, BodyIQ / FitnessDB and their Kaggle and
HuggingFace mirrors) all trace their animations to Gym Visual, which requires a
paid per-use license; the repos say so in their own NOTICE files. Their *text*
layers are usable — `hasaneyldrm/exercises-dataset` releases instruction text,
structure, and muscle-group data under MIT (attribution required), so it is a fair
source for cue wording when an exercise is missing from `cue-data.js`. Take the
text, never the media. And do not "simplify" the rig into CSS transforms on a
silhouette (`scaleY` squash and the like) — that is a downgrade, not a shortcut:
it fakes a squat by squashing the whole body instead of hinging hips and knees.

## Workflow

1. **Ingest the plan.** Read the PDF / image with the Read tool, or take pasted
   text. Extract: program structure (weeks, days, split type), and per exercise:
   name, sets, reps, rest, any notes. If sets/reps are missing for an exercise,
   use a sensible default and say so in the final message. If the plan is
   unreadable or ambiguous (e.g. two conflicting day labels), ask the user
   before building.

   **Not a flat list of straight sets?** If the plan shows paired letters
   (A1/A2), rounds, circuits, drop sets, RPE, or `% 1RM`, read
   `references/plan-formats.md` before modelling it. Flattening a superset into
   separate cards silently changes the workout, so that file defines the group
   model and the ingest checklist for spotting these. A tempo column
   (`3-1-1-0`) goes into each item's `tempo`, so the coach's tempo replaces the
   library default.

   **Physio or rehab sheet?** Keep the prescription exactly as written: reps,
   holds, sets, sides, step height and rest. Do not add rests the sheet does not
   give (set `defRest: ''`), and do not add exercises, progressions, technique
   for the uncarded lines (stretches, ice), or medical advice. The page carries
   one fixed safety line, as `PLAN.foot`, and nothing else beyond the sheet:
   "If anything here differs from what your physio showed you, do it their
   way. Stop and contact them if pain or swelling gets worse." The user is
   recovering from an injury on someone else's instructions, so an extra
   "helpful" rest or tip can contradict their physio. "Do this 2x a day" is
   `sessions: 2` on the day, which adds session ticks to the header; do not
   duplicate the cards into two tabs.

2. **Drop movements with no form to coach.** Cardio machine time (treadmill,
   bike, elliptical, stair/stepmill, rowing-for-time), stretches, mobility
   drills and warm-up walks get no card — there is nothing to demonstrate and a
   card implies technique that doesn't exist. Keep them visible as a line in the
   day's subtitle instead ("Start with 10 min treadmill warm-up"), so nothing in
   the user's plan silently disappears. `assets/library/exercise-library.json` marks
   these with `"no_form": true` — trust that flag, and apply the same judgement
   to anything not in the library.

3. **Map exercises to the libraries.** For each exercise pick:
   - an animation from `ANIMS` in `assets/rig.js` (e.g. "DB Bench" → `dbbench`,
     "Pulldown wide grip" → `latpulldown`). Close variants can share an
     animation — say which ones did in your final message. A shared animation
     must move the same joints in the same direction and body position as the
     real exercise; otherwise it teaches the wrong movement. Hip abduction is
     not a squat, a skullcrusher (lying) is not a standing overhead extension,
     a seated calf raise is not a standing one. When no entry passes that test,
     author a new pose (animation guide) rather than borrow a wrong one.
   - coaching content from `assets/cue-data.js` (`EX` map: 3–4 trainer cues,
     2 common mistakes, breathing, tempo). Adapt wording to the plan's variant.
   - **Not in `cue-data.js`?** Look it up in `assets/library/exercise-library.json` —
     1,324 exercises with `name`, `target`, `secondary_muscles`, `equipment`,
     English `steps`, and a pre-computed `anim` (the closest `ANIMS` family, a
     starting point only: apply the same-movement test above). Find
     the entry by fuzzy-matching the plan's wording against `name`, e.g.:

     ```bash
     python3 -c "import json; L=json.load(open('$SKILL_DIR/assets/library/exercise-library.json')); \
       q='lat pulldown'; q=L['aliases'].get(q,q); \
       [print(e['name'],'|',e['anim'],'|',e['target']) for e in L['exercises'] if q in e['name']]"
     ```

     The file is `{aliases, exercises}`. Upstream uses formal naming, so run the
     plan's wording through `aliases` first (gym slang like "face pull",
     "bulgarian split squat", "skullcrusher", "RDL" resolves there). Still no
     hit? Search on the distinctive word plus `equipment`/`target` rather than
     the whole phrase — "seated cable row" may be listed as "cable seated row".

     Then **rewrite** its `steps` into the skill's cue voice — those steps are
     full prose sentences ("Lower the barbell slowly towards your chest, keeping
     your elbows tucked in"), not trainer commands. Compress each to ≤8 words
     imperative ("Lower to your chest, elbows tucked"). Use `target` +
     `secondary_muscles` for the muscles chip. Never paste the prose verbatim.
   - In neither library: write cues in the same voice from scratch, and author a
     new pose entry per the animation guide.

4. **Keep the page design.** `assets/page/head.html` already carries an
   athletic, utilitarian design made for use mid-workout on a phone: big touch
   targets, high contrast, light and dark themes, sticky day tabs. If the user
   asks for a different look, change only the CSS variables at the top of
   `head.html`. Keep the button sizes and the rig's CSS hooks (listed in the
   animation guide's app-code sketch).

5. **Build the page from `assets/page/`.** The page shell (`head.html`) and
   the app (`app.js`) are tested on desktop, phone widths and a real phone.
   Never rewrite them per plan. Write only a plan file, `plan.js`, using
   `references/example-plan.js` as the worked example:

   ```js
   const PLAN = { title, eyebrow, intro, foot, defRest: '60-90 s', storeKey: '<plan-name>-progress-v1' };
   const DAYS = [{ id, tab, title, sub, warmup, items: [...] }];
   ```

   - `PLAN.title` is the plan name, `eyebrow` a short label ("Trainer plan ·
     4 days a week"), `intro` the one-line schedule summary (which day runs
     what, the default rest), `foot` a closing line. Add the library credit
     to `foot` when cues came from `exercise-library.json`.
   - `defRest` is the plan's "rest X unless written". Items without their own
     rest use it. `defRest: ''` when the plan gives no default (rehab sheets). The timer reads `90 s`, `2 min` and ranges like `60-90 s`
     (it counts the top of the range).
   - An item is `{ ex, sets, rest, load, note, name, cues, mistakes, breath,
     tempo, target }`. `ex` is the `EX` key; the fields from `name` on override
     it for this plan (cable fly on the `fly` entry, the coach's tempo column).
     `rest: ''` means no rest for that item. Groups, loads, drop sets and AMRAP
     follow `references/plan-formats.md`.
   - A day may set `sessions: 2` for "do this twice a day".
   - Exercises missing from `cue-data.js`: add `EX.<key> = { name, anim,
     target, cues, mistakes, breath, tempo }` at the top of `plan.js`.
   - Use a new `storeKey` per plan so two guides never share ticks.

   What the app already does, so do not rebuild it: one tab per day, one card
   per exercise with the animation, a Side/Front/Diagonal switch in its own
   row above the drawing (never overlaid: it hid bars and cables), the
   muscle legend, chips for sets, rest, load and target muscles, numbered
   cues, mistakes, breathing and tempo, set ticks that start the rest timer
   and survive a reload, session ticks for twice-a-day plans, a Clear ticks button per day, a still frame under
   `prefers-reduced-motion`, and off-screen animations paused.

   Build the page with the bundled script, so nothing is retyped
   (SKILL_DIR is this skill's directory). It inlines the shell, rig, cues,
   your plan and the app unchanged, and stops if the script would not parse:

   ```bash
   node "$SKILL_DIR/scripts/build-guide.js" plan.js guide.html
   ```

6. **Verify before publishing.** Use the bundled checkers rather than
   writing your own:

   ```bash
   node "$SKILL_DIR/scripts/motion-check.js" "$SKILL_DIR" plan.js   # every pose, incl. new ones
   node "$SKILL_DIR/scripts/check-guide.js" guide.html              # the built page in Chrome
   ```

   `motion-check.js` fails on NaN joints, joints through the floor, frame jumps
   and skating planted feet. `check-guide.js` (headless Chrome; it also runs the
   script, so no separate `node --check`) fails on console errors, broken or
   cut-off drawings in any view, phone layout problems, missing card content,
   and lost ticks. It then prints every day and card with its chips, note and
   the rest clock its first tick starts. Read that table against the plan:
   names, sets, loads, rests, supersets and circuits are for you to judge.
   Then screenshot each new or borrowed animation in all three views and look
   at it: confirm the figure looks human and does the real movement. Fix pose
   values, not the renderer, when a movement looks wrong.

   `check-guide.js` needs Google Chrome or Chromium. It finds the usual
   install on macOS, Windows and Linux; set `CHROME` to the browser's path
   if it lives elsewhere. With no browser at all it exits with code 2 and
   says so: then still run `motion-check.js` (`build-guide.js` has already
   confirmed the script parses), and tell the user in the final message that
   the in-browser check was skipped.

7. **Publish with the Artifact tool** (favicon 🏋️, keep it stable across
   updates). In the final message list any exercises that got approximated or
   share an animation, so the user can ask for corrections.

   No Artifact or page-publishing tool in this environment? Save
   `guide.html` where the user can reach it and give them its full path. It
   is one self-contained file that works offline: open it in a web browser.
   To use it on a phone it has to open in the phone's browser; a file
   preview may not run the page's script, so the simplest route is any web
   hosting the user already has. Ticks are saved
   by the browser on that device.

## Voice for coaching content

Cues are what a trainer says mid-set: imperative, concrete, ≤8 words each
("Chest up, back straight", "Drive through your heels"). Never anatomy-lecture
prose. Mistakes name the error a beginner actually makes. Tempo uses the
"2 s down · 1 s up" shape.

## Files

What goes into every guide (inline unchanged; all plan content goes in `plan.js`):

- `assets/page/head.html`, `assets/page/app.js`: the tested page shell and app (tabs, cards, camera switch, set ticks, rest timer, supersets and circuits).
- `assets/rig.js`: the body, cameras, equipment, animator and the `ANIMS` pose library.
- `assets/cue-data.js`: the `EX` coaching text for the same movements. Extend it for plan-specific exercises in `plan.js`.

Look-up data (never inline it into the page):

- `assets/library/exercise-library.json`: `{aliases, exercises}`, 1,324 exercises with name, target, secondary_muscles, equipment, English `steps`, a pre-computed `anim`, and `no_form`. About 850 KB. Derived from `hasaneyldrm/exercises-dataset` (MIT, `exercise-library.LICENSE.txt` beside it); every media field was stripped because those GIFs are paid Gym Visual assets. When cues come from it, credit it in the guide footer: "Exercise reference data from hasaneyldrm/exercises-dataset (MIT)."

Scripts to run (Node 22+, no packages; check-guide.js also needs Google Chrome):

- `scripts/build-guide.js`: builds `guide.html` from `plan.js` (step 5).
- `scripts/motion-check.js`: checks every pose, a plan's new ones included (step 6).
- `scripts/check-guide.js`: checks a built guide in headless Chrome and prints its card table (step 6).
- `scripts/pose-tools/solve-lib.js`: arm IK, centre of mass and grid search helpers for authoring a new pose (see the animation guide).

References to read when needed:

- `references/plan-formats.md`: supersets, circuits, drop sets, percentage and RPE loading, AMRAP, and the ingest checklist. Read whenever the plan is not plain straight sets.
- `references/animation-guide.md`: pose fields, equipment, the recipe for a new exercise. Read when an exercise is missing from `ANIMS` or a pose needs fixing.
- `references/example-plan.js`: a worked `plan.js` using every plan feature.

The source repository also holds `tests/` (the page regression fixture), `evals/` (four realistic test plans) and `dev/` (the pose solvers, the library builder and the README image tools). They are for maintaining the skill and are not needed to use it.
