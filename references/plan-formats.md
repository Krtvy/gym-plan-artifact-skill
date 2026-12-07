# Plan formats beyond straight sets

Real programs are rarely a flat list of "3 × 12". This is the data model and
rendering for the four structures that break a naive one-card-per-exercise
build. Read this whenever the ingested plan shows paired letters (A1/A2),
rounds, "drop", or percentages.

## How each appears in a plan

| In the plan | What it means | Model as |
|---|---|---|
| `A1 Bench press 4×8` / `A2 DB row 4×8` | Superset: alternate the two, rest only after the pair | `group: 'superset'` |
| `Circuit x3: Squat 12 / Push-up 15 / Plank 30 s` | Circuit: all movements in sequence, repeat for rounds | `group: 'circuit'` |
| `Curls 3×10, drop set final set` | Strip weight and continue past failure on the named set | `drop` note on the item |
| `Squat 5×5 @ 75% 1RM` or `@ RPE 8` | Load prescription rather than a fixed weight | `load` field |
| `3×AMRAP` / `3× to failure` | Reps not fixed | keep the literal string in `sets` |

## Data model

Keep `DAYS[].items` a flat array, but let an entry be either an exercise or a
group. This keeps card numbering and the set-tracker keys simple.

```js
// plain exercise
{ ex: 'benchpress', sets: '4 × 8', rest: '90 s', load: '75% 1RM', note: 'Drop set on the last set' }

// superset or circuit: the members render as cards inside one banded block
{ group: 'superset', label: 'A', rest: '90 s',
  note: 'Alternate A1 and A2, rest only after the pair',
  items: [ { ex: 'benchpress', sets: '4 × 8' }, { ex: 'bentrow', sets: '4 × 8' } ] }

{ group: 'circuit', label: 'Finisher', rounds: 3, rest: '60 s between rounds',
  items: [ { ex: 'squat', sets: '12 reps' }, { ex: 'pushup', sets: '15 reps' },
           { ex: 'plank', sets: '30 s' } ] }
```

Rules that keep this honest:

- **Never flatten a superset into separate cards.** The pairing *is* the
  prescription; losing it changes the workout.
- Rest belongs to the group, not the members, for supersets and circuits. Show
  members with no rest chip and put one rest chip on the group header.
- A circuit's per-member `sets` is a rep target for one round, so label it
  "12 reps", not "3 × 12". Rounds live on the group.
- `load` renders as its own chip. Do not convert `% 1RM` into kilos unless the
  user gave you their 1RM; if they did, show both ("75% 1RM · 60 kg").
- Drop sets and AMRAP go in `note`, rendered under the chips, because they
  modify how a set is executed rather than how many there are.

## Rendering

`assets/page/app.js` renders all of this; a plan only supplies the data. A
group becomes one banded block (`.group.superset` or `.group.circuit`) with a
header strip carrying its tag, rounds, rest chip and note, and its members
render as normal cards inside it.

## Set ticks and the rest timer

These rules were checked on a real phone. Keep them if you ever change the app.

- A plain card has one pill per set. Ticking a set starts that card's rest:
  the item's `rest`, else `PLAN.defRest`.
- **Superset:** every member keeps its own set pills, but only the LAST
  member's ticks start the rest, on the group header. Ticking A1 starts
  nothing, because you go straight to A2.
- **Circuit:** members get no set pills. The group header has one pill per
  round, and each round tick starts the group rest.
- One clock at a time: starting a rest cancels any other running clock, and
  un-ticking a set on the card or group that owns the clock stops it.
- Rest text is parsed as minutes or seconds: `2 min` is 120 s, `1.5 min` 90,
  `90 s` or `90 sec` 90, `1:30` 90, and a range like `60-90 s` counts the top
  of the range (90). Text with no number (for example "as needed") shows the
  chip and starts no clock.

Numbering: a superset's members are `3.1`, `3.2` under group 3. The set-tracker
storage key must use that same path (`dayId:3.1`) so ticks stay stable if the
plan is later edited.

Styling: give the group block a 2 px accent left border, a tinted header strip,
and `padding: 12px`, so the pairing reads at a glance in the gym. A circuit gets
a different tint from a superset so they are not confused mid workout.

## Ingest checklist

When reading a plan, actively look for:

1. Letter prefixes (`A1/A2`, `B1/B2/B3`) or a brace/bracket spanning rows.
2. The words superset, giant set, circuit, round, complex, drop, rest-pause,
   cluster, AMRAP, EMOM, RPE, 1RM, or a bare `%`.
3. A rest column that is blank for some rows and filled on the last row of a
   block, which almost always means those rows are a superset.
4. Tempo columns like `3-1-2-0`, which is eccentric/pause/concentric/pause:
   put it in the item's `tempo` (for example
   `tempo: '3-1-2-0: 3 s down · 1 s pause · 2 s up'`), which replaces the
   library default on that card.
5. "Do this 2x a day" or "AM and PM": set `sessions: 2` on the day. The header
   gets session ticks; never duplicate the cards into two tabs.
6. No rest given (common on physio sheets): `defRest: ''` on the plan, or
   `rest: ''` on one item. No chip, no clock; do not invent one.

If the structure is ambiguous (for example two exercises share a rest cell but
carry no letters), ask the user rather than guessing, since flattening a
superset silently changes their training.
