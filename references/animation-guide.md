# Animation guide — authoring and fixing poses (rig v3)

Read this when an exercise is missing from `ANIMS` in `assets/rig.js`, or a
movement looks wrong in the preview.

## How the body is drawn

The figure is a **filled silhouette, never stroked lines** — that single choice
is the difference between "stick figure" and "fitness app". Each bone is a
trapezoid between two joint half-widths, with a disc at every joint so knees and
elbows stay round while the limb tapers toward wrist and ankle; overlapping
pieces share one fill, so the union reads as a continuous body. The torso is
sampled at hip / waist / chest / shoulder so it narrows at the waist and flares
at the chest instead of being a uniform bar — and because the side camera sees
body *depth* while the front camera sees shoulder *span*, `TORSO_W` carries a
different width set per camera.

Radii live in `R` (shoulder 5.4 → wrist 3.3, hip 7.6 → ankle 3.9). If a figure
ever looks stick-like again, the cause is almost always a regression to stroked
polylines or shrunken radii — not the poses.

## The model

Joints live in 3D: x forward, y down, z toward the near side. Cameras project
them; `makeAnimator(svg, animDef, 'side' | 'front')` picks one.

| Camera | Projection | Notes |
|---|---|---|
| `side` | x, y | Floor y = 141, standing hip y = 90 |
| `front` | z→x, y | Viewer stands where the lifter faces; centerline z = 0 maps to canvas x = 100 |
| `over` | x, z | Chosen automatically as the *front* camera for entries flagged `lying` |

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
`bench {x,w,y}`, `seat {x,y,back}`, `tread`, `pullbar {y}`, `mat {x,w}`,
`frame {x}`. Moving equipment tracks joints in front: `db`, `db1`, `bar`
(hand-to-hand; `at:'sh'` puts it across the shoulders), `cable {a:[x,y]}`,
`sled`, `pad`.

## App-code sketch

- `DAYS`: `[{ id, tab, title, sub, items: [[exKey, sets, rest], ...] }, ...]`
- Per card: one `<svg viewBox="0 0 200 152">` in a `.stage` with a Side/Front
  segmented toggle. On toggle: stop the old animator, empty the svg,
  `makeAnimator(svg, def, view, { overlay: true })`, `still()`, then `start()`
  unless `prefers-reduced-motion`. IntersectionObserver stops off-screen
  animators.
- Overlay (v4): a corner readout of the working joint's true 3D angle (auto
  picked, or set `focus: 'knee' | 'elbow' | 'hip' | 'shoulder'` on the entry),
  an arc on that joint in side view, and an arrow for the bar or hips that fades
  in pauses. Style hooks `.ovl-txt`, `.ovl-arc` (stroke, no fill), `.ovl-arrow`.
- Style hooks: `.fig.near`, `.fig.far`, `.fig.head` (all **filled**, set
  `.fig { stroke: none }`), plus `.iron` (+`.faint`), `.barline`, `.cable`,
  `.prop`, `.floor` for equipment. Side view fills far limbs in a muted tint
  for depth; the symmetric cameras use one fill for both sides.

## Motion layer (v4)

`makeMotion(ex)` turns the key poses into motion; the pose library is unchanged
by it. Tuning lives in `MOTION` at the top of that section: spring speed and
damping per joint group, the pause lengths, the cruise ramp of the slow pass,
breathing depth. Feet are planted automatically when every key pose agrees on
the ankle; `plant: true` forces it, but only where nudging the hips keeps the
body balanced over the feet (fine for squats, wrong for rdl and kbswing, whose
key poses skate the feet and need re-solving instead).

When a pose needs fixing, solve it rather than eyeballing it:
`references/tools/solve-poses-step1.js` and `step2.js` show the pattern (fixed
grip or planted feet as constraints, measured joint angles as targets).

## Verifying

`node references/tools/motion-check.js .` runs every animation through the
motion layer and fails on NaN joints, floor sinking, frame jumps or skating
planted feet. Then, in the browser:

`node --check` the assembled script, then run this in the preview console — it
catches floor clipping, off-canvas limbs, and collapsed projections across the
whole library before you ever look at a card:

```js
for (const [k, a] of Object.entries(ANIMS))
  for (const mode of [a.lying ? 'over' : 'front', 'side']) {
    const proj = projFor(mode);
    // bounding box of every joint of every pose; flag y > 146, x outside
    // 6..194, or width/height under ~24 (a collapsed or flat figure)
  }
```

Standing exercises legitimately flag as narrow in the **side** camera (a curl
seen from the side *is* a thin figure) — only treat narrowness as a bug in the
front/over cameras. Tune pose numbers, not the renderer.
