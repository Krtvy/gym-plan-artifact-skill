# Animation guide: authoring and fixing poses (rig v7)

Read this when an exercise is missing from `ANIMS` in `assets/rig.js`, or a
movement looks wrong in the preview.

## How the body is drawn

The figure (`makeFigure`, v7: a lean, shredded mannequin) is built from **filled, shaded
shapes**, with thin definition lines drawn over them:

- **Profiles, not trapezoids.** `PROF` gives each limb half-widths at stations
  along the bone, separately for the front (`ant`) and back (`post`) side, so a
  calf bulges behind the shin and a quad in front of the thigh. `TORSO` does the
  same for the trunk (depth front and back for the side camera, `wide` for the
  front cameras: hips, waist, lat flare, shoulders). Outlines are smooth
  Catmull-Rom curves with round joint caps.
- **Shading.** Every part has its own linear gradient (lit edge, mid, shadow),
  re-aimed each frame across the part toward a fixed light from the upper left.
- **One body outline.** Every part's shape is also stroked thick in one layer
  (`.outl`) under the whole figure, so only the outer edge of the body shows a
  dark outline and the parts read as one body. Where a limb crosses in front of
  the body, its group's soft line (`.gap`) separates it. The torso has no soft
  line in the front and diagonal cameras, so the hips blend into the thighs.
  Thighs and upper arms are drawn over the shin and forearm, so knees and
  elbows read as one bend.
- **Definition (v7).** `DEF` (limbs, `[s, f]` along the bone and across its
  half-width) and `TDEF` (torso, `[s, k]`) hold muscle lines: chest edge, abs,
  obliques, serratus, shoulder blades, quad sweep, kneecap, calf. Each draws as
  a thin line (`.det`) over a soft groove (`.grv`); limb lines are fainter
  (`.lim`). `TSH` adds form shadows under the chest and shoulder blades
  (`.shade`). Limb lines stay few, short and curved: long straight ones read as
  trouser creases.
- **Body details.** The deltoid is a cap over the top of the upper arm
  (`DELT` profile) that tapers into it. Fists have a thumb and knuckle lines,
  shoes a dark sole (`.sole`) and laces, and the head a jaw, chin and ear in
  profile, blended toward an egg shape as the face turns to the camera. The
  torso is a V: broad chest, tight waist, a pelvis that curves into the groin,
  and a trapezius slope up to the neck. Muscle patches swell mid-belly and
  taper at their ends (`belly`).
- **Depth order.** The side camera draws far limbs, torso, near limbs. The
  front, overhead and diagonal cameras sort the five groups (two arms, two
  legs, torso) by distance to the camera every frame.
- **Muscles.** `MUSCLES[id] = [[main...], [help...]]` per `ANIMS` key (after
  ExRx target and synergist lists). `REGIONS` places each muscle on a body
  part and side (chest on the front of the torso, lats on its flanks, quads on
  the front of the thigh...). Patches draw as `.mus.main` / `.mus.help`.
  `muscleLegend(def)` returns the names for the legend. Add a `MUSCLES` row for
  every new exercise.
- **Framing.** `frameFor` fits the viewBox to the movement (all key poses plus
  equipment), capped at about 1.7× zoom, floor kept near the bottom edge.

If a figure ever looks stick-like again, the cause is a regression in the
renderer (stroked lines, shrunken profiles), not the poses.

## The model

Joints live in 3D: x forward, y down, z toward the near side. Cameras project
them; `makeAnimator(svg, animDef, 'side' | 'front' | 'diag')` picks one.

| Camera | Projection | Notes |
|---|---|---|
| `side` | x, y | Floor y = 141, standing hip y = 90 |
| `front` | z→x, y | Viewer stands where the lifter faces; centerline z = 0 maps to canvas x = 100 |
| `over` | x, z | Chosen automatically as the *front* camera for entries flagged `lying` |
| `diagf` / `diagb` | 3D | The side camera swung 40° and raised 18° (`DIAG`). The `'diag'` view uses `diagb` (from the head end, the spotter's view) for `lying` entries, `diagf` (the lifter's front corner) otherwise |

**Why `over` exists:** a lifter on their back faces the ceiling. A literal front
camera would stare at the soles of their feet and collapse the body to a blob,
so supine and prone exercises render their "front" view from above. Flag them
with `lying: true` (bench press, DB bench, lying leg curl, crunch, plank,
one-arm row).

Scale is 1:1 in every camera — no z stretching. That only works because the body
carries real width: shoulders at z ±12, hips at z ±8.5, giving a shoulder span
of about 23% of standing height. Do not "fix" a narrow-looking front view by
scaling z; that makes forward-reaching limbs splay sideways. Widen the pose.

- Canvas `viewBox 0 0 200 152`. The figure faces +x.
- Segment lengths: torso 33, upper arm 20, forearm 18, thigh 26, shin 23, foot 9, head r 8.
- Landmarks: standing hip **y = 90**; seated-on-machine hip ≈ **y = 104** (seat
  prop at y = 108); lying on flat bench hip ≈ **y = 112** (bench at y = 116).

## Pose fields (degrees, built with `P({...})` so missing keys inherit BASE)

| Field | Meaning |
|---|---|
| `x, y` | hip position |
| `t` | torso: 0 upright, + forward lean, −90 ≈ lying on back head-left |
| `ht` | head tilt relative to torso |
| `na1, na2` / `fa1, fa2` | near/far arm elevation: shoulder→elbow, elbow→hand. ABSOLUTE: 0 down, 90 forward, 180 up, negative backward |
| `naA, faA` | near/far arm **azimuth**: 0 = sagittal plane, positive rotates toward +z. Far limbs mirror with the opposite sign |
| `nl1, nl2, nlA` / `fl1, fl2, flA` | legs, same scheme |
| `nf, ff` | foot angle (default 90 = flat forward) |
| `sh` | shoulder shrug (raises the shoulder girdle; the shrug uses 0 → 5) |
| `nq, fq` | optional palm turn of each hand, degrees: the dumbbell handle (and the wrist's bend) turns about the forearm. 0 = handle across the body (curl, press), 90 = front to back (hammer curl, neutral grip). An Arnold press runs 0 → 90 → 180. A `db` weight's `q` is the default for poses that leave these out (`{ t: 'db', q: 90 }` on hammer curls, lateral raises, lunges, calf raises) |
| `nw, fw` | optional wrist bend, degrees: + bends the hand the way the elbow bends (up when the forearm points forward), − the other way. The forearm then ends at the wrist (`nwr`) and the weight sits at the grip (`nh`), a hand's length on. Wrist curls run −50 → 35 |
| `nlB, flB` | optional shin azimuth, when it differs from the thigh's: lets a knee swing out while the foot stays put (clamshell). The foot follows the shin |
| `roll` | optional whole-body roll about the long axis through the hips, for side-lying work. Write the pose lying face up (`t` ≈ −90), then `roll: 90` lies it on its far side (near side up, back to the side camera); −90 lies it on its near side. The renderer draws a rolled body square-on in the view that faces its chest or back and in profile in the others |
| `gz` | optional grip half-width: swings both arms sideways about the shoulders (lengths kept) so the hands sit at z = ±gz. Use it for anything gripping one bar or handle while the arms swing (rdl 17 = just outside the thighs, kbswing 2 = hands together), with arm azimuth 0 and signed elevation, so the grip never slides mid-rep |

**Every key pose must carry the same optional fields.** The motion layer
blends the fields of the first key; a `gz` or `sh` present on one key and
missing on another turns into NaN. `P()` also fills a missing `x, y` with the
standing hip (90, 90), so build placements from `P(o).x`, never `o.x || 0`.

**Azimuth sign trap:** the lateral component is `sin(elevation)·sin(azimuth)`,
so with a NEGATIVE elevation you need a NEGATIVE azimuth to send the near limb
to +z (see the bench-press bottom pose).

**Azimuth is what the front camera shows.** A limb with azimuth 0 is invisible
as movement from the front — it only moves in depth. Every standing exercise
needs honest azimuths or it renders as a flat pole: arms hanging at the sides
want elevation ~7 with azimuth ~72 (that puts the hands outside the hips),
pressing wants flare that *changes* between keyframes (bench ∓75 at the chest →
∓8 at lockout), squats want knees-out (`nlA` 12 → 18), lateral raises ±65.

## Making motion look natural

1. **Asymmetric tempo.** Real reps have a slow eccentric and a faster
   concentric. `asym` = fraction of the cycle the forward pass (pose 0 → last
   pose) takes: descent-first lifts (squat, RDL, bench) ≈ 0.58–0.62;
   concentric-first lifts (curls, presses from the stretch) ≈ 0.42–0.45.
2. **Mid keyframes for curved paths.** Big lifts aren't straight lines — bench
   and squat each use 3 poses, the middle one carrying elbow flare / hip-back
   initiation. Easing spans the whole pass, so mid keyframes don't hitch.
3. **`cyclic: true` for gaits.** Walking loops forward through all poses instead
   of ping-ponging — 4 poses (contact, passing, mirrored contact, mirrored
   passing) with a slight y bob on the passing frames.

## Recipe for a new exercise

1. Copy the closest family entry: press, pull, hinge, or squat.
2. Author start and end of one rep (plus a mid pose if the path curves).
3. Sanity-check: `point = origin + len·(sin a·cos az, cos a, sin a·sin az)`,
   +y down. Standing feet end near y = 141; nothing below the floor.
4. **Continuity rule:** interpolated angles must be numerically continuous —
   write 210, not −150; the values are not normalized.
5. `dur` is one full cycle: ~1300–1500 ms isolation, ~1700–2300 ms compounds.
6. Set `lying: true` if the exercise is performed horizontally.

## Scenery and equipment

Static props, drawn behind the figure, each with a per-camera form:
`bench {x,w,y,z}` (`z` moves the pad across the body: the one-arm row uses
−11 so the dumbbell hangs clear beside it), `seat {x,y,back}`, `curlbench {pts}`
(an angled pad drawn along a polyline of top-surface points, for the prone leg
curl), `tread`, `pullbar {y}`, `mat {x,w,zc,d}` (`zc`, `d`: centre and half-width across
the body, default 0 and 18; the clamshell widens it), `frame {x}`, `dipbar {y}`,
`post {x,y,z}` (one upright from height `y` to the floor, `z` to the side: a band
anchor or a cable tower). In the diagonal camera they are 3D boxes and bars
(`propShapes`); bars nearer the camera than the lifter (the near dip bar) are
lifted above the body. Moving equipment tracks joints: `db`, `db1`, `bar`
(hand-to-hand; `at:'sh'` puts it across the shoulders, `at:'back'` on the
upper back in the high-bar position, tilting with the torso, `at:'hip'` across
the hips; `barAnchor()` is the one place these are computed; `plate` sets a
smaller plate radius, e.g. 3.6 for the light bar of wrist curls), `cable {a:[x,y]}`
(one cable to the middle of a bar or rope), `cables {a:[x,y,z]}` (one cable from
each of two pulleys at ±z to each hand: crossovers), `band {from, to}` (an elastic
band between two points, each a joint name such as `'nk'` or a fixed `[x,y,z]`;
drawn under the body when it is behind it),
`sled` (the plate lies flat against the soles), `pad`. `weight` may also be a
list, for a band plus dumbbells. A `db` is a real dumbbell, a handle with a plate
at each end, so seen end-on (a curl from the side) it is one disc. The side camera shows a bar **end-on: one plate** with the bar
end as its hub, because the near plate hides the far one. In the diagonal
camera plates are ellipses and each weight is drawn inside the arm group of the
hand that holds it, so it layers like that hand.

## App-code sketch

The working app is `assets/page/app.js` (with `assets/page/head.html`); a
plan supplies only `PLAN` and `DAYS` (see SKILL.md step 5). What it does
with the rig, for when you need to change it:

- Per card: one `<svg viewBox="0 0 200 152">` in a `.stage` with a
  Side/Front/Diagonal switch in its own row above the drawing (an overlaid
  switch covered bars and cables) and the muscle legend below it. On a switch:
  stop the old animator, empty the svg,
  `makeAnimator(svg, def, view, { overlay: true })`, `still()`, then `start()`
  unless `prefers-reduced-motion`. IntersectionObserver stops off-screen
  animators.
- Overlay (v4): a corner readout of the working joint's true 3D angle (auto
  picked, or set `focus: 'knee' | 'elbow' | 'hip' | 'shoulder'` on the entry),
  an arc on that joint in side view, and an arrow for the bar or hips that fades
  in pauses. Style hooks `.ovl-txt`, `.ovl-arc` (stroke, no fill), `.ovl-arrow`.
- Style hooks (all defined in `assets/page/head.html`; keep them if you restyle): skin `--skin`,
  `--skinfar`, shading stops `.sh-lit/.sh-mid/.sh-dark` (+`.far`), body outline `.outl`,
  soft overlap line `.gap`, definition `.det`, `.grv` (+`.lim`, `.far`), `.shade`, `.sole`,
  muscles `.mus.main`, `.mus.help`, `.musg.far`;
  equipment `.iron` (+`.faint`), `.barline`, `.cable`, `.prop`, `.prop-top`,
  `.floor`, `.floorp`. Side and diagonal views tint far limbs (`--skinfar`);
  front and overhead use one tone for both sides.

## Motion layer (v4)

`makeMotion(ex)` turns the key poses into motion; the pose library is unchanged
by it. Tuning lives in `MOTION` at the top of that section: spring speed and
damping per joint group, the pause lengths, the cruise ramp of the slow pass,
breathing depth. Feet are planted automatically when every key pose agrees on
the ankle; `plant: true` forces it. Only force it on poses whose ankles already
agree: if the key poses skate the feet, re-solve them instead of planting.

When a pose needs fixing, solve it rather than eyeballing it, with the helpers
in `scripts/pose-tools/solve-lib.js` (below):
`const L = require('<skill>/scripts/pose-tools/solve-lib')('<skill>')`. The
research solvers in the source repository's `dev/pose-solvers/` (not needed to
use the skill) show the pattern (constraints plus measured targets, grid
search, print `P({...})` lines to paste):
`solve-poses-step1.js` / `step2.js` (walk, bench), `solve-rdl.js` (ankles
fixed, soft knees, vertical shins, bar over mid-foot and touching the legs) and
`solve-kbswing.js` (same, plus whole-body centre of mass over mid-foot), and
one solver per family for the rest of the library: `solve-legs-standing.js`
(squats, lunge, calf raise), `solve-leg-machines.js` (leg press, extension,
curl), `solve-presses.js`, `solve-pulls.js`, `solve-arms.js`, `solve-core.js`
and `solve-extras.js` (push-up, pull-up, dip, shrug, hip thrust, face pull,
leg raise, bent-over row, upright row). Each file's header lists its research
targets. They share `solve-lib.js`: Winter's segment masses for the centre of
mass, `armIK` and `planeIK` (two-link arm in one vertical plane), `place`
(pin a joint to a point), `grid` (exhaustive search) and `smooth` (rewrites
arm angles so neighbouring keys never spin the long way round).
Run each from the repository root as `node dev/pose-solvers/<tool>.js .`.

**Rig limits the solvers work around:** each arm bends in one vertical
plane, so a forearm pointing forward with the elbow flared back cannot be
drawn (the machine chest press shows tucked elbows); the torso is one rigid
piece (a crunch pivots at the hips); the head only tilts; the wrist does not
turn (a hammer curl looks like a curl).

### Pose sources

Squat depth and ankle range (ECU squat review; high-bar vs low-bar review,
PubMed 28570490), lunge step length (Riemann 2013, PubMed 23584319), calf
raise range (PMC4483433), leg press depth (Escamilla 2001, PubMed 11528346),
leg extension arcs (Graves 1989, PubMed 2927306), prone leg curl 0-90° with the
hip at ~30° (Maeo 2021, PMC7969179), incline bench at 30° (Rodriguez-Ridao
2020, PMC7579505), overhead triceps position (Maeo 2023, PubMed 35819335),
front pulldown (PubMed 19855327), segment masses (Winter, Biomechanics and
Motor Control of Human Movement). The rest follow standard coaching positions
plus balance physics.

## Verifying

`node scripts/motion-check.js . [plan.js]` runs every animation
(with a plan file, its new ones too) through the motion layer and fails on NaN
joints, floor sinking, frame jumps or skating planted feet.

`node scripts/check-guide.js guide.html` then opens the built page in
headless Chrome and draws every card in every view, failing on NaN, empty
drawings, or the body or weights cut off at the frame edge. Do not judge poses
by raw joint coordinates against a fixed line: the diagonal camera draws nearer
points lower on purpose and each view is zoomed to fit, so a fixed threshold
flags correct poses. Look at screenshots of new poses in all three views, and
tune pose numbers, not the renderer.
