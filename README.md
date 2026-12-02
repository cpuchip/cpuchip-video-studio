# cpuchip-video-studio

A workshop for making science videos with a coding agent: three.js scenes rendered frame by frame in headless
Chromium on the CPU, timed to a narration or a song, with every fact on screen traced to a source. No graphics card
is needed: Docker does the rendering.

The worked example is film 1 of our sky films, **"Why Does That Star Wink?"** (4:34, on YouTube:
https://youtu.be/2HrWNP4aksM). It tells how people worked out why the star Algol goes dim every two days and 21 hours, from 1669 to
2012. Its scenes, shot list, timing and pictures are all here. Its narration is a real reading by its maker, so it
stays out of the repo; a render from here is the picture alone, and every cue still lands on the words it was timed to.

![1880: Pickering's model of Algol, a dark ball crossing a bright one, with his light curve](docs/img/film1_1880.jpg)

| | |
|---|---|
| ![2012: the model of the Algol pair from measured masses and sizes, beside the real CHARA images](docs/img/film1_2012.jpg) | ![The demo: a planet and its moon](docs/img/demo.jpg) |

## What you get

- **The engine** (`engine/`): a shot list of three.js scenes, a bloom and finish pass, captions, and cross-fades.
  Every frame is a pure function of time, so a render can be split across workers that each start mid-shot. A
  telemetry mode records what every frame draws (no WebGL, about 2 ms a frame) for checks a person would miss.
- **Tools** (`tools/`): the renderer (`scene3d.py`: stills, contact sheets, video, telemetry), a beat finder
  (`beats.py`), the telemetry checks (`telecheck.py`), a demo maker, and a scanner for things that must not be
  published (`leakscan.py`), and in `tools/youtube/` an uploader that can't make a video public and a captions tool
  (you make your own Google app for them; [docs/YOUTUBE.md](docs/YOUTUBE.md) walks you through it).
- **Film 1** (`videos/sky01-algol/`) and **a 24-second demo** made in code (`videos/demo/`).
- **Docs for people and agents**: the [pipeline](docs/PIPELINE.md), [how a fact gets on screen](docs/FACTS.md),
  [the engine](docs/ENGINE.md), [uploading to YouTube](docs/YOUTUBE.md), [how we made it](docs/HOW-WE-MADE-IT.md), and
  the [agent rules](CLAUDE.md).

## Requirements

- Linux (or anything that runs Docker; only Linux has been tested), with Docker.
- Python 3.10 or later with PyYAML, and ffmpeg, on the host.
- About 5 GB of disk for the two images, and 2-3 GB of memory a render worker.
- A coding agent that can look at images, if you want it to build scenes: it has to look at its own renders.

## Quick start

```bash
git clone <this repo> cpuchip-video-studio && cd cpuchip-video-studio
tools/setup.sh                                   # the tools image, and three.js for the engine (needs the network once)
python3 tools/demo.py                            # the demo's audio, made in code
python3 tools/scene3d.py stills demo --times 3 10 16 --workers 3
# -> videos/demo/build/stills/*.png and videos/demo/build/contact.png: open them and look
python3 tools/scene3d.py video demo --out videos/demo/build/demo.mp4 --workers 4
# -> a 24-second 1280x720 mp4 with sound (69 s on 4 workers on a 16-core desktop CPU)
tools/test.sh                                    # every test
```

Containers are named `cvs-<step>-<pid>`. Set `CVS_OWNER` to put your own name on them on a shared machine.

Film 1, the picture alone:

```bash
python3 tools/scene3d.py stills sky01-algol --times 60 110 215
python3 tools/scene3d.py video sky01-algol --out videos/sky01-algol/build/film1.mp4 --workers 6
```

## Make your own video

The steps, with the checks between them, are in [docs/PIPELINE.md](docs/PIPELINE.md). In short: write the script
with its sources, record or synthesize the voice, time the words, write one scene per section of the script, look at
your stills from three angles, render, then watch the whole thing before anyone else does.

## Layout

```
CLAUDE.md          rules for coding agents (AGENTS.md links to it)
docs/              PIPELINE, FACTS, ENGINE, YOUTUBE, HOW-WE-MADE-IT, img/
engine/            the renderer: engine.js, hud.js, render.mjs, tele.*, scenes/, assets/
tools/             scene3d.py, beats.py, telecheck.py, demo.py, leakscan.py, setup.sh, test.sh, Dockerfile, youtube/
tests/             one test file a tool; tests/README.md records each test failing on a broken copy
videos/            _template/, demo/, sky01-algol/
```

## License

Code: MIT. Data we made: CC0. Files from other sources keep their own terms ([LICENSE](LICENSE), [NOTICE.md](NOTICE.md)). Film 1's pictures
are credited one by one in `engine/assets/algol/credits.json`, and two of them are CC BY-SA 3.0.
