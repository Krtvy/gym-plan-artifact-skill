# Notice and attribution

## Bundled exercise data

`assets/library/exercise-library.json` is derived from
[hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset).

That project is dual licensed. Its own NOTICE states:

> Code, tooling, dataset structure, and instruction text are released under the MIT License.
> Exercise media (images & GIFs) is (c) Gym visual and redistributed here with permission.

Only the MIT licensed text layer is included here. The upstream MIT licence text is preserved at
`assets/library/exercise-library.LICENSE.txt`.

### What was removed and why

`dev/build_library.py` drops every media field at build time: `image`, `gif_url`, `media_id`,
and `attribution`. This is deliberate. Those animations are copyright Gym Visual and require a
separate paid licence, so they are not redistributable here.

The same caution applies to the other widely circulated exercise animation datasets. The BodyIQ
dataset on Hugging Face is gated, and its Kaggle counterpart is a sample preview whose full version
requires a commercial licence. Their media traces back to the same source.

If you want licensed exercise animations, buy them from Gym Visual. Every figure in this repository
is drawn from scratch in code specifically so that no licensed media is needed.

### Other changes made to the upstream data

* Reduced to English only. The upstream file carries ten languages and is 17 MB.
* Dropped `muscle_group`, which is unreliable upstream. Barbell bench press is tagged as triceps
  there. Use `target` and `secondary_muscles` instead.
* Added `anim`, mapping each exercise to the closest bundled animation.
* Added `no_form`, marking cardio machine work, stretches and mobility drills that have no
  technique worth coaching.
* Added an `aliases` map so gym slang such as "face pull" or "bulgarian split squat" resolves to
  the formal naming the dataset uses.

None of this is legal advice. If you are shipping something commercial, check the upstream licences
yourself.
