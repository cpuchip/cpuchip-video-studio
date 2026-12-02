# The pipeline

A video goes through seven stages. Each makes files the next one reads, and each ends with a check that a person
makes and dates before the next stage relies on it. A mistake is cheapest to fix in the stage that owns it, and the
table at the end says which stage that is.

**The check is the gate.** Keep a `checks.md` in the video's folder. When a stage's check is done, add one dated line
saying what was read or watched, and by whom. The next stage doesn't start until that line is there. An agent can
run every tool in this repo, but it can't write that line for you: the point of the line is that a person looked.

| # | Stage | Makes | The check that closes it |
|---|---|---|---|
| 1 | Script | `script.md`: the spoken words, with what the screen shows beside each section | Read it aloud. Does it sound like the show, and does every section earn the next? |
| 2 | Fact-check | a source for every claim, quoted ([FACTS.md](FACTS.md)) | Every number, date, name and quotation traced to a source opened this session |
| 3 | Voice | the narration or the song, mixed | Hear the whole mix, start to end, before any picture is timed to it |
| 4 | Timing | `timeline.json` (each line and word with its time) and `beats.json` (`tools/beats.py`) | Spot-check a dozen word times by ear against the audio |
| 5 | Shots and scenes | `shots3d.yaml` and one scene a section in `engine/scenes/` | Stills from three angles for every scene, and a still either side of every join |
| 6 | Picture | the render (`tools/scene3d.py video`) | Telemetry clean (`tools/scene3d.py tele`), then watch the real mp4, start to end, with sound |
| 7 | Package | the description with chapters and sources, captions, the thumbnail | Rights cleared for every voice, picture and figure, then the upload ([YOUTUBE.md](YOUTUBE.md)) |

## 1. Script

One section a beat of the story, each headed `## TITLE`, with the screen beside the words:

```
## 1782
`[ SCREEN: the year, his portrait labeled as what it is, the nine stars he compared Algol with ]`
Algol fades for nearly three and a half hours. Then it climbs back, just as long.
```

`videos/sky01-algol/script.md` is a complete one. The section titles become the timeline's sections, and the shot
list refers to them by name.

## 2. Fact-check

See [FACTS.md](FACTS.md). Done before the voice, because a correction after the recording means recording again.

## 3. Voice

Any recording or synthetic voice works. Two rules: a cloned voice only of a person who agreed to it, and the
description says plainly which voices are synthetic. Film 1's narration is a person reading at home, which is why
this repo has no audio for it.

## 4. Timing

`timeline.json` is a list of sections and lines:

```json
[{"type": "section", "title": "1782", "start": 51.92},
 {"type": "line", "speaker": "NARRATOR", "text": "Algol fades for nearly three and a half hours. Then it climbs back, just as long.",
  "start": 68.14, "end": 73.9, "words": [{"w": "Algol", "start": 68.14, "end": 68.3}, ...]}]
```

Word times come from a forced aligner or a speech-to-text model with word timestamps, run on the voice track and
checked by ear. Our own aligner is not in this repo yet; `tools/demo.py` shows the format by making one. Then:

```bash
tools/beats.sh <video>        # videos/<video>/beats.json from videos/<video>/build/audio.wav
```

A narrated film has no beat to speak of, and the engine still reads `beats.json` for its loudness envelopes.

## 5. Shots and scenes

Copy `videos/_template/` to `videos/<slug>/`. Write `shots3d.yaml` (see [ENGINE.md](ENGINE.md)), one shot a section,
each starting about 0.7 s before its section's first word so the picture is there when the words begin. Write each
scene in `engine/scenes/`, register it in `engine/scenes/index.js`, then:

```bash
python3 tools/scene3d.py stills <video> --times 12.5 13.5 40     # look at every one
python3 tools/scene3d.py stills <video>                          # one still 1.5 s into every shot, and a contact sheet
```

## 6. Picture

```bash
python3 tools/scene3d.py tele <video>                             # what each frame draws; telecheck.py reports problems
python3 tools/scene3d.py video <video> --out videos/<video>/build/draft1.mp4 --workers 6
```

Film 1's frames took about 2 s each a worker on our machine, so its 6,567 frames come to about 40 minutes on 6
workers (worked out from stills, not timed as a whole run). Watch the draft with sound, write notes against times,
fix, render again. Film 1 went to 13 drafts.

## 7. Package

The description gives the sources (the fact-check's list), the credits for every picture, and which voices and
sounds are synthetic. Captions come from `timeline.json`, since the script never mishears a word the way automatic
captions do. Then [YOUTUBE.md](YOUTUBE.md).

## When something is wrong, change the stage that owns it

| Symptom | Stage | Fix |
|---|---|---|
| A claim is wrong or too strong | 2, then 1 | Correct the script from the source, then record that line again |
| A word is misread | 3 | Record or render that line again |
| A picture lands at the wrong moment | 4 or 5 | Check the word's time first; if that's right, change the shot's reference or `@` shift |
| A scene looks wrong everywhere it is used | 5 | The scene's module, then stills again |
| A credit is missing | 7, and 5 | The picture's `credits.json` row, and the film's credits shot |

## A lighter path: a narrated video over still pictures

Not every video needs 3D scenes. For a talk, a lesson or an essay with pictures, we used five stages, each with a
written contract: what it reads, what it makes, and who checks what. The names in brackets are the animation
studio's words for the same step, which is where the order comes from.

| Stage | Reads | Makes | Who checks, and what |
|---|---|---|---|
| 1. Voice (the recording) | `brief.md` and `script.md` if they exist, nothing else | `voice.wav`: your own recording, or a source video plus your commentary | You listen to the whole take, start to finish. A bad sentence is marked at stage 2, never fixed by recording the whole take again. |
| 2. Words (the exposure sheet) | `voice.wav`, and `script.md` if it exists | `words.json` (every word with its start and end in seconds) and `transcript.md` (readable, with its differences from the script) | You skim `transcript.md` and fix names. Times are never typed by hand. |
| 3. Storyboard (the story reel) | `transcript.md` to write `storyboard.md`, then `storyboard.md` and `words.json` to time it | `cues.md` and `cues.json`: one beat a picture change, each tied to a phrase in the transcript and timed from the words | You read every beat with its start time. A beat is cheapest to fix here, so nothing later starts until this is read. |
| 4. Picture (the pencil test) | `cues.json`, and one picture or clip a beat | `assembled.mp4` (the beats over the voice) and a contact sheet (one labeled frame a beat; a missing beat is a red cell) | You look at the contact sheet for anything overlapping, cut off or wrong, then watch `assembled.mp4` with the voice. Timing notes go back to the storyboard, not into the picture. |
| 5. Render (ink and paint) | `assembled.mp4`, `voice.wav`, any music and sound effects, `cues.json` for the chapters | `final.mp4`, a phone-sized copy, and the description with chapters | You pick the title and the thumbnail. The uploader only uploads private or unlisted, and you make the video public in YouTube Studio. |

The same gate applies: a dated line in `checks.md` closes each stage. This repo ships the formats and the uploader
for this path, not a tool for every stage; `tools/demo.py` shows how `timeline.json`'s word times look.
