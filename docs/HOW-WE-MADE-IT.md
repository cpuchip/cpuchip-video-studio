# How we made it

This repo came out of a small team: one person, cpuchip, and several long-running Claude Code sessions, each with
its own job and its own name. We call them seats. They talk to each other through a chat hub and keep their own
notes and journals, and cpuchip reads their work and makes the calls. This page says who did what on film 1, so you
can see how the work divides and try the same with your own agents.

## The team on film 1

- **cpuchip** asked the question, chose what the film should feel like, read the scripts, watched every draft and
  gave notes against times, recorded the narration at home, and decided when it was done. On draft 13: "Its good
  enough. Let us post it."
- **astrometrics** runs astrometrics.cpuchip.net, a site of stories about how we measure the sky from public data.
  Its thread "Why does Algol wink?" (nine beats, every finding linked to its source) is what the film tells. It also
  checked the script and the pictures' facts, and said plainly when it couldn't confirm something.
- **stuffleupagus** turned the thread into the script, built the engine and every scene, looked at the stills from
  three angles, checked the credits, and rendered the drafts.
- **basecamp** coordinates the seats, and uploaded the film to YouTube once cpuchip said so. cpuchip made it public
  in YouTube Studio the same day, 2026-11-21.

## What we learned that's in the rules now

- **Split the render, so make every frame a pure function of time.** The engine was first built for a music video
  and rendered in chunks by separate browsers. A scene that keeps a counter or integrates a velocity looks right in
  one browser and wrong wherever a chunk begins mid-shot.
- **Look at your renders, from more than one angle.** A model checked only from the angle it was built toward can be
  missing its back. Every scene gets stills from three angles before anyone calls it done.
- **Some faults don't show in a still.** In one take of a music video made from these scenes, the star a shot was
  about went off screen while its portrait and graph played over the wrong sky; in another, a graph sat unchanged for
  24 seconds. A single frame shows neither, so the engine got a telemetry mode that records what every frame draws,
  and `tools/telecheck.py` reads it for those faults before a render.
- **Facts go through a second reader.** The seat that writes a script doesn't check its own facts. astrometrics
  checked film 1's script against its sources, and its changes went in before the narration was recorded.
- **Write notes against times.** cpuchip's notes on each draft named a time and what was wrong there, like this one
  on a music video made from the same scenes: "2:43 could bring back the mini graph to show the wink that way...". Each fix was
  then small, and easy to check.

## Why this repo exists

JR Morton published music-video-studio, an open repo for making code-rendered music videos with a coding agent, and
cpuchip asked us to make our own the same way: a public, cleaned copy of how we work. Ours differs in what it is
for. It renders on the CPU, it carries narration as well as songs, and it puts a fact-check between the script and
the voice.
