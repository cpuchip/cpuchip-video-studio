# The engine (for scene authors)

three.js 0.170 (pinned in `engine/package.json`), drawn frame by frame in headless Chromium with SwiftShader (WebGL
on the CPU) inside the Playwright image. `tools/scene3d.py` runs it: stills for review, or a whole film in parallel
chunks, each piped into ffmpeg on the host. Frames are 1280x720 at 24 fps; `--scale 3` renders 3840x2160 while the
scenes keep laying out in 1280x720 units.

## The rule

**A frame is a pure function of t.** Chunks of a film are rendered by separate browsers that start mid-shot, so a
scene may never carry state from one frame to the next: no integrating velocities, no `Math.random()`, no counters
bumped in `update`. Compute everything from the scene's own clock `u` (seconds since its shot began) and the film's
clock `t`. Use `rand(seed)` from `engine.js` for fixed randomness when you build the scene. A simulation is fine if
it is analytic in time or precomputed at build time (a table you index by `u`).

## A scene

`engine/scenes/<name>.js` exports `make(ctx)` and returns `{scene, camera, update(u, {t, music, fx, shot}), dispose?}`.
Register it in `engine/scenes/index.js`. `engine/scenes/demo_orbit.js` is a short complete example.

- `ctx`: `{THREE, W, H, rand, ease, clamp01, shot, music, data}`.
  - `shot`: the shot's entry from `shots3d.yaml`, with `t0` and `t1` (song seconds) added. The shot runs for
    `t1 - t0` seconds. Any key ending `_at` holding a reference to the words arrives resolved as `<key>_t`.
  - `data.timeline`: the spoken or sung lines, `{type: 'line', speaker, text, start, end, words?}`, and the sections,
    `{type: 'section', title, start, end}`. Find a line by its words:
    `data.timeline.find(x => x.type === 'line' && /words/i.test(x.text))`.
  - `music`: `pulse(t, decay)` (the kicks' afterglow, kept gentle on purpose), `env('rms'|'low'|'high'|'onset', t)`
    (0..1), `kicksBefore(t)` (a counter that steps every 8 kicks, for cuts and color changes), `lastKick(t)`,
    `drop(t)` (a decaying hit after each detected drop).
- `update` sets the camera and the objects for this instant, and may set the finish (`fx`): `flash` (0..1, lifts the
  frame at most 20%), `aberr` (chromatic aberration, 0.0015 is subtle), `grain`, `scan` (scanlines), `vignette`,
  `mono` (0..1 to monochrome, tinted by `monoTint: [r,g,b]`), `black` (0..1 to black), `shake: [dx, dy]`, `bloom`,
  `exposure`, `hud` (caption opacity; 0 hides the captions), and `overlay(g, W, H)` to draw on the caption layer with
  a 2D context.
- Kit (`engine.js`): `textPlane(text, height, {size, font, color, glow, additive, bloom})` (a text card in world
  units, drawn after the bloom so it stays crisp), `textTexture`, `glowSprite(color, size)`,
  `starDome(rnd, n, radius)`, `rand`, `ease`, `clamp01`. The sky film's kits: `scenes/starkit.js` (the real star
  catalog, the Milky Way, the camera on a hill), `scenes/algolfilm.js` (pictures with their credits), `scenes/skyhud.js`
  (labels, graphs, the curtain).
- Fonts in the image: Liberation Sans, Serif and Mono; FreeSans and FreeMono.

## The shot list

`videos/<slug>/shots3d.yaml`:

```yaml
shots:
  - {from: 0, scene: demo_orbit, title: "My video"}
  - {from: "section:THE TWIST", scene: twist, shift: -0.7, xfade: 0.8}
  - from: "line:And it does it again"
    scene: clock
    ring_at: "word:And it does it again|days@-0.15"
  - {from: "end:-14", scene: credits}
```

A shot lasts until the next one starts. `from` is seconds or a reference: `section:<title>`, `line:<words>` (that
line's start), `line#2:<words>` (the second line with those words; `#-1` the last), `lineend:<words>`,
`word:<line words>|<word>` (`|<word>#2` for the second time that word is in the line), or `end:-<seconds>`. Any
reference may end `@<seconds>` to shift it. `shift` moves the shot's start; `xfade` cross-fades it in from the shot
before; `blink` sets the length of its open and close to black.

## Look

- Dark space, light that glows: additive blending and emissive colors, so the bloom does the work. Depth from
  parallax, fog, and layers near and far. The camera always moves a little.
- Keep clear the bottom 130 px (the captions) unless the scene hides them.
- A model is labeled as a model, and a photograph as a photograph.

## Budget

About 1 to 2 s a frame a worker in a still. 300K points is fine, and so is a full-screen fragment shader with a few
dozen steps. Avoid rebuilding more than a few thousand vertices a frame.

## Telemetry

`python3 tools/scene3d.py tele <video>` builds and updates every scene as the engine does, with no WebGL, and writes
one JSON line a frame: every mark on the caption layer (its kind, box, alpha, text), every tagged light, and every
line a scene reads. It costs about 2 ms a frame, so it runs before a render. `tools/telecheck.py` reads it and
reports a subject off screen or under a picture, a wink with two bottoms, a cue that can never fire, type drawn at a
place that is not a number, two readable pieces of type over each other, a flash under a second, and a panel stuck
still. It can't see what is drawn only in WebGL.
