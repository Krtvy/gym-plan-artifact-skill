---
name: gym-plan-artifact
description: Turn a workout or gym plan into a phone friendly interactive guide, with one card per exercise carrying trainer style form cues, sets, reps, rest, common mistakes, breathing and tempo, plus a looping animation of the movement in side, front and diagonal views with the worked muscles coloured on the body, tappable set ticks and an automatic rest timer. Use this whenever someone shares a training plan in any form (a PDF from a trainer, a photo of a printout or gym whiteboard, a WhatsApp screenshot, a spreadsheet, notes app text, or a routine pasted into chat) and wants to know how to actually perform the exercises, wants a visual guide, exercise demos, form instructions, or something they can pull up between sets at the gym, even when they never say the words artifact or animation. It also fits physio and rehab exercise sheets. Do not use it to write a brand new training program from scratch, for nutrition or calorie questions, to build a workout logging spreadsheet, or to answer a single quick question comparing two exercises.
---

# Gym Plan → Animated Workout Guide

Turn a workout plan into a phone-friendly guide the user can follow inside the gym.
The output is one published Artifact: tabs per training day, one card per exercise
with coaching content and a looping vector animation.

## Why this design

The hard part is the animations. Do NOT hand-author ad-hoc SVG per exercise — that
is slow and produces janky stick figures. This skill bundles a 3D forward-kinematics
rig (`assets/rig.js`): an anatomically proportioned human with a **shaded,
muscular body** (curved limb profiles with real bulges, waist and hips, neck,
hands, shoes; each part lit like a 3D form and outlined where parts overlap),
the **muscles the exercise works painted on it** (main muscles strong, helpers
lighter, from the `MUSCLES` table), plus drawn equipment and an animator that
moves between named pose keyframes. It renders from three cameras: **side**,
**front** and **diagonal** (3D, from the head end for lying lifts), each auto
zoomed to the movement. The v4 motion layer makes it move like a person: a
smooth path through the keys, a real rep rhythm (pause, steady lowering, quicker
drive), torso, head and arms trailing the hips on springs, breathing timed to the
lift, and planted feet. An optional coaching overlay shows the live angle of the
working joint and an arrow for the direction of travel. 28 common movements already have
tuned poses in the `ANIMS` library. Reuse them; only author new poses for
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
   model and the ingest checklist for spotting these.

2. **Drop movements with no form to coach.** Cardio machine time (treadmill,
   bike, elliptical, stair/stepmill, rowing-for-time), stretches, mobility
   drills and warm-up walks get no card — there is nothing to demonstrate and a
   card implies technique that doesn't exist. Keep them visible as a line in the
   day's subtitle instead ("Start with 10 min treadmill warm-up"), so nothing in
   the user's plan silently disappears. `assets/exercise-library.json` marks
   these with `"no_form": true` — trust that flag, and apply the same judgement
   to anything not in the library.

3. **Map exercises to the libraries.** For each exercise pick:
   - an animation from `ANIMS` in `assets/rig.js` (e.g. "DB Bench" → `dbbench`,
     "Pulldown wide grip" → `latpulldown`). Close variants can share an
     animation — say which ones did in your final message.
   - coaching content from `assets/cue-data.js` (`EX` map: 3–4 trainer cues,
     2 common mistakes, breathing, tempo). Adapt wording to the plan's variant.
   - **Not in `cue-data.js`?** Look it up in `assets/exercise-library.json` —
     1,324 exercises with `name`, `target`, `secondary_muscles`, `equipment`,
     English `steps`, and a pre-computed `anim` (the closest `ANIMS` id). Find
     the entry by fuzzy-matching the plan's wording against `name`, e.g.:

     ```bash
     python3 -c "import json; L=json.load(open('$SKILL_DIR/assets/exercise-library.json')); \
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

4. **Load the `artifact-design` skill** before writing any page code — it
   calibrates palette/typography/layout. Athletic, utilitarian treatment:
   this page is operated mid-workout on a phone, so big touch targets, high
   contrast, both themes, sticky day tabs.

5. **Build the page.** Structure:
   - Header: plan name, one-line schedule summary (which week runs what).
   - Sticky tab bar: one tab per training day.
   - Per exercise, a card: animation stage (SVG, the rig) with a
     Side/Front/Diagonal camera toggle and a muscle legend under it
     (`muscleLegend(def)` gives `{ main, help }` name lists; show a red swatch
     "Main: ..." and a light orange one "Helpers: ..."), exercise number +
     name, chips for sets × reps / rest / target muscles, "Coach says" numbered cues, "Watch out" mistakes,
     breathing + tempo row.
   - Respect `prefers-reduced-motion`: show a mid-rep still instead of looping.
   - Pause off-screen animations with IntersectionObserver (rig returns
     start/stop/still handles). Switching camera means: stop the old animator,
     empty the `<svg>`, then `makeAnimator(svg, def, view, { overlay: true })` again
     (`view` is `'side'`, `'front'` or `'diag'`).
   - The rig draws with CSS classes, so `head.html` must carry this block
     (adapt `--stage-bg`, `--fig`, `--figfar`, `--iron`, `--prop`, `--line`,
     `--accent` to the page palette):

     ```css
     :root { --body:#b9c0c6; --bodyfar:#dde1e4; --mus-main:#e0452b; --mus-help:#f5a26f; }
     @media (prefers-color-scheme: dark) { :root { --body:#9aa3ab; --bodyfar:#4f585f; --mus-main:#ff5a3c; --mus-help:#f0a070; } }
     .gap { fill:none; stroke:var(--stage-bg); stroke-width:1.6; stroke-linejoin:round; }   /* = stage background */
     .skin { stroke:none; } .nose { fill:var(--body); }
     .sh-lit { stop-color:color-mix(in srgb, var(--body) 62%, white); } .sh-mid { stop-color:var(--body); }
     .sh-dark { stop-color:color-mix(in srgb, var(--body) 70%, black); }
     .sh-lit.far { stop-color:color-mix(in srgb, var(--bodyfar) 70%, white); } .sh-mid.far { stop-color:var(--bodyfar); }
     .sh-dark.far { stop-color:color-mix(in srgb, var(--bodyfar) 82%, black); }
     .mus { opacity:.92; } .mus.main { fill:var(--mus-main); } .mus.help { fill:var(--mus-help); } .musg.far { opacity:.55; }
     .iron { fill:var(--iron); } .iron.faint { fill:var(--figfar); } .barline { stroke:var(--fig); } .cable { stroke:var(--figfar); }
     .prop { fill:var(--prop); stroke:var(--prop); } .prop-top { fill:color-mix(in srgb, var(--prop) 70%, white); stroke:none; }
     .floor { stroke:var(--line); } .floorp { fill:var(--line); opacity:.45; }
     .ovl-txt { font:700 8px system-ui,sans-serif; fill:var(--accent); text-transform:uppercase; }
     .ovl-arc { fill:none; stroke:var(--accent); stroke-width:1.1; } .ovl-arrow { fill:var(--accent); }
     ```

   Assemble by concatenation so the rig is never retyped (SKILL_DIR is this
   skill's directory):

   ```bash
   cat head.html <(echo '<script>') "$SKILL_DIR/assets/rig.js" \
       "$SKILL_DIR/assets/cue-data.js" app.js <(echo '</script>') > guide.html
   ```

   `head.html` = title/styles/header/tab-nav/main containers; `app.js` = the
   plan data (`DAYS`) + card rendering (see the guide's app-code sketch).

6. **Verify before publishing.** Extract the script and run `node --check` on
   it. If a browser preview is available, open the page and sweep every pose of
   every `ANIMS` entry through `fk3` in all three cameras from the console, flagging
   joints below the floor, off-canvas, or a bounding box so narrow the figure
   has collapsed (the guide has the exact check). Then screenshot at least one
   card per tab in all three views: confirm the figure looks human and the loop is
   smooth. Fix pose values, not the renderer, when a movement looks wrong.

7. **Publish with the Artifact tool** (favicon 🏋️, keep it stable across
   updates). In the final message list any exercises that got approximated or
   share an animation, so the user can ask for corrections.

## Voice for coaching content

Cues are what a trainer says mid-set: imperative, concrete, ≤8 words each
("Chest up, back straight", "Drive through your heels"). Never anatomy-lecture
prose. Mistakes name the error a beginner actually makes. Tempo uses the
"2 s down · 1 s up" shape.

## Files

- `assets/rig.js` — renderer, props/equipment, animator, `ANIMS` pose library. Inline into the artifact unchanged.
- `assets/cue-data.js` — `EX` coaching-content map for the same movements. Inline, then extend for plan-specific exercises.
- `assets/exercise-library.json` — `{aliases, exercises}`; 1,324 exercises with name, target, secondary_muscles, equipment, English `steps`, a pre-computed `anim`, and `no_form`. **Look-up only — never inline it into the page**, it is ~850 KB. Derived from `hasaneyldrm/exercises-dataset` (MIT, `exercise-library.LICENSE.txt`); all media fields were stripped at build time because those GIFs are paid Gym Visual assets. When cues come from it, credit it in the artifact footer: "Exercise reference data from hasaneyldrm/exercises-dataset (MIT)."
- `assets/build_library.py` — regenerates the library from the upstream repo; edit the `RULES` table here when a name maps to the wrong animation.
- `references/animation-guide.md` — pose conventions, geometry constants, recipe + worked example for authoring a new exercise, app-code sketch. Read when an exercise is missing from `ANIMS` or a pose needs fixing.
- `references/plan-formats.md` — data model and rendering for supersets, circuits, drop sets, percentage/RPE loading and AMRAP, plus the ingest checklist for spotting them. Read whenever the plan is not plain straight sets.
- `references/fixtures/` — a synthetic plan covering all of those structures, with the expected output written down. Re-render it after any renderer or model change.
