# Regression fixtures

`format-stress-test.js` is a synthetic one-day plan that exercises every
structure in `../plan-formats.md`: percentage loading, a superset, a drop-set
note, a three-movement circuit with rounds, and an AMRAP prescription.

Rebuild and open it after any change to the renderer or the plan model:

```bash
cat assets/rig.js assets/cue-data.js references/fixtures/format-stress-test.js > /tmp/t.js
node --check /tmp/t.js
```

Expected when rendered: card numbers run `1, 2.1, 2.2, 3, 4.1, 4.2, 4.3, 5`;
the superset and circuit each carry exactly one rest chip on the group header
and none on their member cards; `3 × AMRAP` survives verbatim rather than being
parsed into a set count.
