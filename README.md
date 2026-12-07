# Gym Plan Artifact

Turn any workout plan into a visual guide you can follow on your phone at the gym.

Give it your plan in whatever form you already have it. A PDF from your trainer, a photo of a
printout, a screenshot from WhatsApp, a spreadsheet, or text you type out. It reads the plan and
builds you one page: every exercise gets the cues a trainer would actually say, the mistakes people
usually make, breathing and tempo, and a looping animation of the movement you can watch from the
side, the front or a diagonal, with the muscles it works coloured on the body.

![Back squat, bench press and lateral raise animating, with the working joint angle shown](docs/demo-v7.gif)

## What you get

<table><tr>
<td><img src="docs/guide-light-v7.png" alt="A generated guide in the light theme"></td>
<td><img src="docs/guide-dark-v7.png" alt="The same guide in the dark theme"></td>
</tr></table>

The screenshots use a made-up push, pull and legs plan.

Each exercise card carries:

* Three or four short coaching cues, written the way a trainer speaks. Chest up. Back straight.
  Drive through your heels.
* The two mistakes beginners actually make on that movement.
* When to breathe in and out, and how fast to move through each rep.
* A looping animation, viewable from three camera angles: side, front and a 3D diagonal.
* The muscles the exercise works, coloured on the body (main muscles red, helpers light orange), with a legend.
* Sets, reps and rest pulled straight from your plan.

Tap a set number as you finish it and a rest timer starts by itself. Supersets rest only after the
last exercise of the pair, and circuits count rounds instead of sets. Ticks survive a page reload,
so you can lock your phone between sets. The whole page is one self contained file with no network
calls, and it renders in light or dark theme.

## Camera angles

![Back squat and bench press from the side, front and diagonal cameras](docs/camera-views-v7.png)

The figure is posed in three dimensions, so the same exercise renders from any of three angles. The
front view is the one that shows whether your knees are tracking out and how wide your elbows are
flaring. The diagonal view turns the camera 40 degrees around the lifter and raises it a little, so
you see depth and both sides of the body at once.

For exercises done lying down the front view becomes an overhead view, because a camera placed in
front of someone on a bench would only see the soles of their feet, and the diagonal view looks from
the head end, where a spotter would stand.

## The animation library

![All 44 animations in the library, seen from the diagonal camera](docs/animation-library-v7.png)

All 44 animations, each one a still from the diagonal camera. The images in this README are drawn by
the skill's own code: `bash dev/readme-images/make-images.sh` rebuilds every one of them (it needs Google
Chrome, Node 22 or newer and ffmpeg).

## Install

Clone into your Claude Code skills directory:

```bash
git clone https://github.com/Krtvy/gym-plan-artifact-skill.git ~/.claude/skills/gym-plan-artifact
```

That is the whole install. Start a new Claude Code session and the skill is available.

## What is in the folder

```
SKILL.md              the workflow Claude follows
assets/               goes into every guide
  page/                 head.html, app.js: the tested page shell and app
  rig.js                the body, cameras, equipment and 44 animations
  cue-data.js           coaching cues for the same movements
  library/              1,324-exercise text library for look-up (never inlined)
scripts/              run while building a guide (Node 22+, no packages)
  build-guide.js        plan.js -> one self-contained guide.html
  motion-check.js       checks every pose
  check-guide.js        checks a built guide in headless Chrome
  pose-tools/           helpers for authoring a new pose
references/           read when needed
  plan-formats.md       supersets, circuits, drop sets, loads, AMRAP
  animation-guide.md    how poses and equipment work
  example-plan.js       a worked plan file using every feature
tests/fixture/        page regression check (maintainers)
evals/                four realistic test plans (maintainers)
dev/                  pose solvers, library builder, README images, marketplace ZIP builder (maintainers)
docs/                 the images in this README
```

Only `SKILL.md`, `assets/`, `scripts/` and `references/` are needed to use the skill.

## Use it

Just talk normally. You do not need to name the skill or type a command:

```
here is my workout plan from the trainer, can you make me a visual guide
i don't know what half these exercises are, help me understand this program
turn this into something i can pull up between sets
```

Attach your plan as a PDF or a photo, or paste it as text. Ask for a guide. Open the resulting link
on your phone and take it to the gym.

## How the animations work

There is no stock footage and no video anywhere in this project. Every figure is drawn in code.

The rig in `assets/rig.js` is a skeleton with real joint angles. Each exercise is stored as a few
key positions, and the animator moves between them. These decisions do most of the work of making
it look human rather than mechanical:

1. **A lean, shredded body (v7).** Each limb has a curved outline with real muscle shapes (the
   calf bulges behind the shin, the quad in front of the thigh), the torso is a V with a tight
   waist, and every part is shaded like a 3D form. Thin definition lines with soft grooves mark the
   chest, abs, obliques, serratus, shoulder blades, quads and calves. One dark outline runs around
   the whole body, so it reads as one body rather than separate parts, and parts are drawn in depth
   order. The camera zooms to fit each exercise.
2. **Asymmetric timing.** Real lifting is not symmetrical. You lower a weight slowly and drive it
   back up faster. Each exercise sets what fraction of the loop the lowering phase takes.
3. **Real three dimensional joints.** Every limb carries a sideways angle as well as a forward
   angle, which is what makes the front camera possible and what lets a bench press show its elbow
   flare.
4. **A motion layer (v4).** The body does not move as one block. The hips lead, the chest and
   head follow a moment later, and the hands settle last, using a spring per joint group. Each rep
   pauses at the start, lowers at a steady pace and drives back up faster. The shoulders rise with
   each breath, and the feet stay planted.
5. **Poses solved from measured data.** The walk uses real gait angles and keeps the feet on the
   treadmill belt at one steady speed. The bench press keeps a fixed grip, touches the lower chest
   and keeps the forearms near vertical. The Romanian deadlift and kettlebell swing keep the feet
   planted and the body balanced over the middle of the foot, with the bar sliding down the legs and
   the hands fixed on the bar. Since then every pose in the library has been re-solved from research
   targets: joint ranges from studies where they exist (squat depth, lunge step length, leg curl and
   leg extension ranges, bench incline, overhead triceps work), standard coaching positions where
   they do not, and physics everywhere (planted feet, balance over the foot, a hanging body settling
   under the bar). The solver scripts live in `dev/pose-solvers/`, one per exercise family.
6. **Worked muscles and a diagonal camera (v5).** Each exercise colours its main and helper muscles
   on the body. A third camera looks from a diagonal (from the head end for lying exercises), and
   the side view shows a barbell end on, with one plate, the way a real camera sees it.

An optional overlay shows the live angle of the working joint (for example "KNEE 63°") and an
arrow for which way the bar or hips are moving.

`references/animation-guide.md` documents the pose format, the geometry, the sign conventions and
the trap that catches people (angles must stay numerically continuous, so write 210 rather than
negative 150 or the limb spins the long way round).

## Adding an exercise

44 movements ship with tuned poses. If a plan names something outside that set, the skill looks it
up in `assets/library/exercise-library.json`, which holds 1,324 exercises with target muscles, equipment,
instruction steps, a mapping to the closest bundled animation, and a flag marking work that has no
form worth coaching.

To author a genuinely new movement, read `references/animation-guide.md` and add an entry to `ANIMS`
in `assets/rig.js`. Start from the closest existing family: press, pull, hinge or squat.

The page itself is fixed and tested: `assets/page/head.html` and `assets/page/app.js`. Each guide
only adds a small plan file. After changing the page, run the regression check, which builds a
sample plan with every format (supersets, circuits, drop sets, percentage loads, all rest styles) and
tests it in headless Chrome at desktop and phone widths. The commands are in
`tests/fixture/README.md`.

Any finished guide can be checked with `node scripts/check-guide.js guide.html`, which also
prints every card with its sets, rests and timers. The `evals/` folder holds four realistic test
plans (a messy WhatsApp plan, a spreadsheet with lettered supersets, exercises the library lacks,
and a physio rehab sheet), each with the checks a good guide must pass. They follow the
`claude plugin eval` layout.

To build the marketplace ZIP (`dist/gym-plan-artifact-<version>.zip`; listing fields in
`dev/package/agensi-listing.yaml`), run `python3 dev/package/package.py`. It ships only `SKILL.md`,
`LICENSE`, `NOTICE.md`, `assets/`, `scripts/` and `references/`, and checks the size and file limits.

To regenerate the exercise library, run the builder inside a checkout of the upstream repo (it
reads `exercises.json` there and writes `assets/library/exercise-library.json` here):

```bash
cd path/to/exercises-dataset && python3 ~/.claude/skills/gym-plan-artifact/dev/build_library.py
```

## What it deliberately skips

Cardio machine time, stretches and mobility drills get no card. There is nothing to demonstrate for
walking on a treadmill, and giving it a card implies a technique that does not exist. Those items
stay visible as a line in the day heading so nothing from your plan silently disappears.

## Credits and licensing

The code, the animation rig and the coaching content in this repository are MIT licensed. See
`LICENSE`.

`assets/library/exercise-library.json` is derived from
[hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), used under MIT.
Only the text layer is included. Every media field was stripped at build time, deliberately, because
the animation GIFs in that dataset are copyright Gym Visual and require a separate paid licence.
The same applies to the BodyIQ and FitnessDB datasets and their mirrors. See `NOTICE.md` for the
full picture, and `assets/library/exercise-library.LICENSE.txt` for the upstream licence text.

If you use the exercise data downstream, credit the upstream dataset. If you want the animations
those datasets ship with, buy a licence from Gym Visual. The figures in this project exist precisely
so you do not have to.
