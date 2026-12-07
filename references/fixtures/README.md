# Regression fixtures

`format-stress-test.js` is a synthetic one-day plan file that exercises every
structure in `../plan-formats.md`: percentage loading, a superset, a drop-set
note, a three-movement circuit with rounds, an AMRAP prescription, a name
override, a tempo override, a warm-up line, a twice-a-day session day, an item
with no rest, and the rest formats `3 min`, `2 min`, `90 s`,
`60 s between rounds` and the plan default `60-90 s`.

Rebuild it with the real page after any change to `assets/page/` or the plan
model, then open `/tmp/t.html` in a browser:

```bash
cat assets/page/head.html <(echo '<script>') assets/rig.js assets/cue-data.js \
    references/fixtures/format-stress-test.js assets/page/app.js <(echo '</script>') > /tmp/t.html
sed -n '/<script>/,/<\/script>/p' /tmp/t.html | sed '1d;$d' > /tmp/t.js && node --check /tmp/t.js
```

Then run the automatic check, which tests everything below at 1280, 375 and
430 px wide in headless Chrome (needs Google Chrome and Node 22+):

```bash
node references/fixtures/check-fixture.js /tmp/t.html
```

Expected when rendered:

- Card numbers run `1, 2.1, 2.2, 3, 4.1, 4.2, 4.3, 5`.
- The superset and circuit each carry exactly one rest chip, on the group
  header, and none on their member cards. `3 × AMRAP` shows verbatim.
- Ticking back squat set 1 starts `Rest 3:00`; pull-up starts `Rest 2:00`;
  curl (no rest given) starts `Rest 1:30`, the top of the `60-90 s` default.
- Ticking bench press (A1) starts no rest. Ticking barbell row (A2) starts
  `Rest 1:30` on the superset header and cancels any other running clock.
- The circuit members have no set pills. The header has 3 round pills, and
  each round tick starts `Rest 1:00`.
- Ticks survive a reload; **Clear ticks** empties the day and stops the clock.
- The back squat card's tempo reads the plan's `3-1-1-0` override.
- Day 2 (`sessions: 2`) has 2 session pills in its header and no duplicated
  cards. The leg raise (`rest: ''`) has no rest chip and starts no clock; the
  wall sit starts `Rest 0:30`; a session tick starts no clock; Clear ticks
  empties the day, session ticks included.
- The Side / Front / Diagonal buttons sit in a row above the drawing, at least
  36 px tall, and never cover the figure or equipment. No sideways scroll at
  375 px wide.
