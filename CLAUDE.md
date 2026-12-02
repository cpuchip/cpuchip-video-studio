# Notes for coding agents

This repo makes science videos as three.js scenes rendered headless on the CPU, one scene per section of a script,
timed to a narration or a song. `AGENTS.md` links to this file.

Read before you change anything:

- [docs/PIPELINE.md](docs/PIPELINE.md): the stages, and the check that closes each one.
- [docs/ENGINE.md](docs/ENGINE.md): the scene contract. **Read it before writing or editing a scene.**
- [docs/FACTS.md](docs/FACTS.md): how a fact gets on screen.

## Map

- `engine/`: the renderer. `engine.js` (the shot clock, the music, the post chain, the kit), `hud.js` (captions),
  `render.mjs` (frames to stdout), `tele.*` (telemetry), `scenes/` (one module a scene, registered in
  `scenes/index.js`), `assets/` (pictures and data, each with its credit). Changes to `engine.js` or `hud.js` touch
  every video: keep them backwards compatible, and check film 1 still renders the same.
- `tools/`: `scene3d.py` (stills, video, telemetry), `beats.py`, `telecheck.py`, `demo.py`, `leakscan.py`, and
  `youtube/` (`auth.py`, `upload.py`, `captions.py`). Each says its usage in its first lines. Never add "public" to
  the uploader's allowed list, and never run `auth.py` for the user: signing in is theirs, at a browser.
- `videos/<slug>/`: `video.yaml`, `shots3d.yaml`, `timeline.json`, `beats.json`, and `build/` (made by the tools,
  not committed).

## Rules

**Time**

- A frame is a pure function of t. Workers render chunks of a film in separate browsers that start mid-shot, so a
  scene never carries state from one frame to the next: no `Math.random()`, no `Date.now()`, no counters bumped in
  `update`, no integrating velocities. Compute from the shot's clock `u` and the film's clock `t`; use `rand(seed)`
  for fixed randomness at build time. A simulation is fine if it is analytic in time or precomputed when the scene is
  built.
- Never hard-code a line's or a word's time. Reference the words in `shots3d.yaml` (`line:`, `word:<line>|<word>`,
  `section:`) or find the line in `data.timeline` by its words. When the reading changes, everything moves with it.
- Text never shows early: a word lights up at its start, not before.

**Look**

- Render stills and look at them (open the PNG files) before calling anything done. Ask what is wrong with the
  frame.
- Anything with depth gets stills from at least three camera angles, one of them across the angle you built it
  toward. A model that looks right from the front can be missing its back.
- Check every seam: a cross-fade must not cut an animation off halfway, and a shot must not start before the moment
  it was built for. Render a still a second either side of each join.
- Keep the caption band clear (the bottom 130 px) unless the scene sets `fx.hud = 0`.

**Facts**

- Science on screen is drawn from the real thing, and every number, date, name and quotation has a source you opened
  this session. A picture of a model says it is a model. See [docs/FACTS.md](docs/FACTS.md).
- Every picture carries its credit and license in its assets folder's `credits.json`, and its credit is shown in the
  film.

**Working in parallel**

- One agent a scene. Each owns its `scenes/<scene>.js` and its own helpers, and nothing else. Shared kits,
  `scenes/index.js`, `engine.js` and the shot list belong to the lead: a builder who needs a change there asks.

**Long jobs**

- A full render takes hours on a CPU. Run it detached with its output in a log, and poll the log.
- Every container gets a name, a memory cap and `--network none` (the tools already do this).

## Checks

```bash
tools/test.sh                                        # every test
python3 tools/scene3d.py stills <video> --times ...  # then open the stills
python3 tools/scene3d.py tele <video>                # what each frame draws, then telecheck.py on it
python3 tools/leakscan.py --history                  # before any push
```

## Publishing

- Only publish what you have the rights to: the voice, every picture, every figure, the music.
- Run `tools/leakscan.py --history` before every push. A secret, a home folder path or a private address that
  reached a commit has to come out of the history, not only out of the tree.
