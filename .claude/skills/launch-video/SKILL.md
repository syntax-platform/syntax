---
name: launch-video
description: Make a short launch video (1920x1080 MP4 plus an outro PNG) that demos a Syntax feature, built from the real app with added motion, for an announcement. Use when asked for a launch video, demo video, feature teaser or announcement clip. For a pull request, use record-feature-clip.
---

# Launch videos

A launch video is 20 to 30 seconds: the app goes through one story in two or three beats, the camera punches in on
each, a caption names it, and an outro card closes. Frames are rendered one by one in headless Chrome, so the
result is deterministic.

It is built from the real app. A staging script opens Syntax as Dev's own account, reaches each moment with
States, and freezes the page at each beat into `beats/<name>.html`. The story stacks those frozen pages and adds the
motion: the camera, cursor, pops, glows, typing and captions. The UI is whatever the app draws today, so re-staging
updates the video.

## Workflow

1. **Learn the feature.** Read the pull requests and the components it touches. Write down the one thing a person
   can now do that they couldn't before, in their words.
2. **Write the story** before any code: who the person is, what they want, and two or three beats that get them
   there. Show it to the owner if the angle is a guess.
3. **Create it:** `scripts/new.sh <dir>`, outside the repository. Nothing made here is committed.
4. **Stage it.** Serve the app ([test-syntax](../test-syntax/SKILL.md)). Build it with
   `VITE_SYNTAX_CHANNEL=dev`, so States is there. Write a small `drive.mjs` in `<dir>` with `openStage(url, dir)` and
   `openState(page, id, selector)` from `scripts/stage.mjs`, and call `beat(name)` at each moment the video needs.
   - Gestures: hold the mouse down, move in steps, and call `beat` mid-drag to freeze the app's own drag; animate
     between those beats with `Kit.reveal`.
   - A capped, scrolling sheet freezes at different scroll offsets per beat. Freeze at a viewport tall enough that
     nothing scrolls, and size `.app` to match.
   - The app's own animations are frozen into the beat and seeked with the story, which can leave something
     invisible. Cancel them in `setup()`:
     `iframe.contentDocument.getAnimations().forEach((a) => a.cancel())`.
5. **Add** one `<iframe data-beat>` per beat and write `setup()` and `placeCursor()` (see Anatomy).
6. **Find targets** in a beat: `scripts/find.mjs <dir>/beats/<name>.html "<text>"` prints selectors and boxes for
   the elements containing that text and their ancestors.
7. **Probe** with contact sheets at every beat, fix, repeat: `scripts/sheet.sh <dir> 1,4.5,8,12,16,21,26` then
   Read `sheet.png`. The times are video seconds (after `Kit.timeline`), not animation seconds. Read the full-size
   frames in `probe/` to check small text.
8. **Render:** `scripts/render.sh <dir> syntax-<slug>` gives `syntax-<slug>.mp4` and `outro.png`.
9. **Hand back** with the video and outro embedded (`![...](/abs/path.mp4)`), the caption copy, any `Kit.text`
   edits, and anything you assumed rather than verified.

The scripts need this repository's `node_modules` for `playwright-core`, Chrome (or `CHROME=/path`), and `ffmpeg`
and `ffprobe` (on PATH, or named in `FFMPEG` and `FFPROBE`).

## What makes a good one

- **It must look like the real app.** Stage it; never redraw it.
- **Punchier than the app.** Extra motion is welcome (pops, glows, punch-ins, typing), as long as every pixel it
  moves is the real UI.
- **Readable on a phone.** Captions are 40px; zoom the camera 1.5 to 1.9x onto whatever the beat is about. If text is
  under about 14px after zoom, zoom further or cut it.
- **Slow enough to follow.** Slow the key interactions to 0.6 to 0.8x and hold 0.8 to 1.5 s after each payoff. A
  viewer must see the result before the next beat starts.
- **A realistic example.** The demo has to be something a learner would really do.
- **Every beat does something.** Show a real action and its visible result, never a screen that only scrolls.
- **Distinct features read as distinct.** Two features get two numbered captions and two clearly separate payoffs.
- **Only announced things.** Before showing a screen, check it is on in the public site. Ask when unsure.
- **Nobody real.** Dev's own account only. No real people, emails or saved work.
- **Timing is checked, not assumed.** Typing must finish before the cursor clicks, and card text must not overflow. The
  contact sheet catches these; full-size probe frames catch the rest.

## Anatomy of a story

Everything runs on one clock in **animation seconds**. capture.mjs serves the directory over HTTP, loads the beats,
calls `setup()`, seeks to `layoutTime`, calls `placeCursor()`, then seeks every animation (in the story and inside
each beat) to each frame's time.

- **Canvas** 1600x900 CSS px, rendered at device scale 1.2 to 1920x1080. Beats were frozen at 1440x720 and `.app`
  scales them 1.0556x into the 1520x760 window, so beat point (x, y) is canvas (40 + 1.0556x, 26 + 1.0556y). Each
  beat records the viewport it was frozen at (`kit-viewport` meta); size `.app` and its iframes to match.
- **Targets** are `"<beat> >> <css>"` (or `"* >> <css>"` for every beat). Prefer the app's `data-testid` and
  `aria-label` attributes; `find.mjs` prints them. A trailing `:text(words)` keeps the matches containing those words.
- **`setup()`**: `Kit.beats([[name, at, fade?], ...])` gives each beat one visibility window. Then the motion, all at
  absolute times: `Kit.pop / rise / slide / stagger / type / press / punch / fadeIn / draw` animate elements inside a
  beat; `Kit.glow(target, at)` draws a ring on the story layer, so app overflow can't clip it; `Kit.anim` takes raw
  keyframes; `Kit.text` makes a static edit (say so at handback).
- **`placeCursor()`**: wrap in `Kit.measure` and call `Kit.camera(steps)` and `Kit.cursor("#cur", steps)` there. Both
  take `{ t, on|at: target, ... }` steps measured at `layoutTime` with the camera at rest. Pick a `layoutTime` after
  every entrance has finished. Camera steps centre `on` at screen height `y` (default 420, clear of the captions) at
  scale `s`; repeat a step to hold. Cursor clicks draw a ripple.
- **Captions** `.cap`: a numbered chip, a bold lead phrase and a muted rest. Short enough to read in two seconds. Play
  them with `Kit.captions([[selector, from, to], ...])`, which throws if two overlap.
- **Pacing**: `Kit.timeline([[realSeconds, animFrom, animTo], ...])` maps video time to animation time;
  `animFrom == animTo` holds a frame. It also sets the video length.
- **Outro** `.outro`: Syntax's name, a two-line headline and one line under it. Hold it about 3 s.

Two animations on one property of one element fight (the later one wins for its whole fill). Give an element one
animation per property, as `Kit.beats` does for visibility.

## Delivery checklist

- [ ] 1920x1080, 30 fps, 20 to 30 s (`render.sh` prints it).
- [ ] Every beat checked in a contact sheet and at full size.
- [ ] No unannounced feature and nobody real on screen.
- [ ] `outro.png` exported and embedded in the reply with the video.
