# Sema in 3D

A layer of the Sema library that draws Sema as a real 3D figure and gives it a library of moves: arriving, waking, looking, talking, travelling, reacting, and the big finish of a course. It is a leaf part: only the trial page uses it today. It is not a replacement for the pixel Sema, which stays the Sema of the site frame, Home and Profile, and which this layer falls back to.

Decision: N86.

## What a person sees

At `#/dev/sema-3d` (dev builds and pull request previews only):

- **Meet Sema.** Sema pops in and waves with its comma: "Hi, I'm Sema." Continue asks "What would you like to get better at?" over three cards. Sema looks at the card under the pointer or keyboard focus, hops over to the one picked, nods, hops back, thinks while "Making your first lesson", then celebrates: "Ready when you are." Start Over runs it again.
- **Moves.** Every move as a button with its length in seconds, the three loops, Hop Left and Hop Right, and Follow the Pointer.
- **Finish a Course.** Sema sinks into a glowing pad with its eyes shut and trembles, launches up a beam of light, turns once in the air (Spin, Flip, Twirl or Surprise Me), lands with a squash and beams, while sparks, confetti, light rays and twinkles go off around it. "Course Complete" arrives at the launch, and "12 lessons done" counts up when Sema lands.
- Light or dark, and light from the left, above or the right: the shading, the shine, the rim and the shadow all follow.

## Files

All new, in `src/site/sema/three/` unless named.

| File | Why it exists | Exports |
|---|---|---|
| `moves.ts` | Moves as data, and the maths to sample them. No three.js, no DOM, so it is tested in Node. | `Channel`, `CHANNELS`, `Pose`, `restPose()`, `Curve`, `Key`, `Move`, `EASE`, `bezier(curve, x)`, `sampleTrack(keys, t)`, `addMove(pose, move, t)`, `MOVES`, `MoveName`, `turnMove(axis)`, `hopMove(dx)`, `finishMove(axis)` |
| `player.ts` | Plays moves over time into one pose a frame: a base loop, one-off moves on top, the look on springs, the comma on a spring. No three.js. | `SemaPlayer` with `setBase`, `baseName`, `play`, `stop`, `isPlaying`, `lookAt`, `reset`, `step(dt)`, `onCue`; `CueListener` |
| `scene.ts` | Builds Sema in three.js and turns a pose into the picture. Loaded only by a dynamic import. | `SemaScene` with `player`, `finish`, `setLight`, `setDark`, `resize`, `pxPerUnit`, `frame(dt)`, `dispose`; `LightSide`, `SemaSceneOptions`, `SEMA_WORLD_HEIGHT` |
| `finishProps.ts` | The light show around the course finish, kept apart so the scene stays about Sema. | `FinishProps` with `group`, `setDark`, `start`, `stop`, `running`, `update(dt)` |
| `Sema3D.tsx` | The one React component a page uses. Decides 3D or the pixel stand-in, loads `scene.ts`, runs frames only while seen. | `Sema3D`, `Sema3DHandle` (`play`, `hop`, `finish`, `reset`), `Sema3DProps`, `Sema3DOneOff`, `Sema3DLoop`, `SemaTurnAxis` |
| `src/site/pages/DevSema3DPage.tsx`, `devSema3D.css` | The trial page above. | `DevSema3DPage` |
| `src/site/__tests__/sema-3d-moves.test.ts`, `sema-3d-fallback.test.tsx` | The tests below. | |

Changed: `SiteApp.tsx` (the lazy page and its route; dev pages also open on pull request previews, found by the `/pr-N/` base address), `frame/routeState.ts` (the route), `core/dev/reports/reportVocabulary.ts` and `server/test/report-survey.mjs` (the new page name), `vitest.config.ts` (the moves test runs in Node), `package.json` (three 0.187.0 and its types).

## The key lines

**A move** is a name, a length in ms, and tracks: per channel, keys of `[ms, value, curve?]`. A key's curve shapes the way to the next key: a cubic bezier like CSS, or `'hold'` for a step. Values add to the rest pose, so moves stack. Channels: `x`, `y`, `scale`, `stretch` (taller and thinner when positive, keeping volume), `yaw`, `pitch`, `roll`, `lookX`, `lookY`, `lid`, `squint`, `mouth`, `blush`, `tail`, `tailDrop`, `glow`. Options: `loop`; `persist` (channels whose end value is kept, so a hop leaves Sema where it landed); `hold` (stays on its last frame until reset, for the finish); `cues` (named moments, so the page can time words to the body).

**The player**, each frame: start from what finished moves kept; add the base loop; add each one-off, firing any cue it passed, dropping it when done; add the look (eyes on a stiff spring, the head turns a third of the way on a slow one); swing the comma against sideways acceleration and behind a roll on a soft spring, so it trails every movement. A step is never longer than 50 ms, so a stalled tab does not jump.

**The scene.** The head is a sphere; the comma is the pixel Sema's own spine (`pixel/tail.ts`) swept as a round tube, a full dot flowing into a tapering hook, hanging where the pixel Sema's hangs. Squash scales about the ground; turns happen about the middle of the semicolon. One toon shader cuts a key light into the blueberry skin's six steps with the same thresholds as `pixel/shade.ts`, plus its hard shine and rim, so the tones stay few and hard. An outline shell in the eye colour matches the pixel outline. Face parts sit on the head and turn with it. The contact shadow has a dark core and a soft edge; it fades and widens as Sema rises, widens when Sema squashes, and slides away from the light. It faces the camera, because the camera is nearly level and a flat shadow would shrink to a line.

**The component.** 3D only when WebGL exists, reduced motion is off, and loading has not failed. Otherwise the pixel Sema stands in at the same size and every handle call does nothing. Each fallback is logged once with its reason (`sema3d-fallback`, `sema3d-load-failed`, `sema3d-context-lost`). Calls made before the scene loads are queued. Frames run only while the stage is on screen and the tab is visible; time stands still while paused. The theme is read from `data-theme` as it changes.

## Moves and their timings

| Move | Length | What happens |
|---|---|---|
| idle (loop) | 6,000 ms | Breath every 2,000 ms (rise 0.045 head radii), sway, the comma trailing by 200 ms, blinks at 2,400 and 5,150 (shut in 70, held to 160, open by 320), a glance from 3,300 to 5,200 |
| think (loop) | 3,200 ms | Looks up and away with heavy lids, sways |
| sleepy (loop) | 4,400 ms | Heavy lids, slow breaths, a nod off at 2,900 and a jerk awake at 3,150 |
| appear | 1,100 ms | From nothing to full size by 280 with a tall squash, overshoot, eyes open at 330 to 460 |
| wake | 600 ms | Eyes shut, open by 240, one small hop landing at 500 |
| leave | 420 ms | A little hop, then shrinks away (stays gone) |
| wave | 1,600 ms | Waves with the comma, happy eyes |
| talk | 400 ms | Narrows, lifts its face, settles |
| nod | 1,000 ms | Two quick nods with happy eyes |
| curious | 600 ms | A quick head tilt and back |
| unsure | 1,600 ms | Eyes drop and look aside, the comma droops |
| bounce | 900 ms | A hop on the spot |
| celebrate | 1,600 ms | Squash, jump, a full roll in 690 ms overshooting by 0.26 rad, land squashed by 930, happy until 1,350 |
| spin, flip, twirl | 1,900 ms | Wind-up drop at 400, one turn about that axis by 1,100, overshoot, settled by 1,550 |
| hop(dx) | 140 ms crouch + 300 ms of flight per head radius (420 to 900) + 400 ms settle | Leans and turns towards where it goes, lands squashed, the comma swings |
| finish(axis) | 3,600 ms, holds its last frame | Charge 0 to 1,000 (sinks, eyes shut, trembles every 67 ms from 467); launch at 1,000 (cue `reveal`); up 1.7 head radii by 1,500; the turn 1,500 to 2,250; land at 2,850 (cue `landed`); beaming by 3,400 |

Around the finish: the pad and ring appear in the charge; at the launch a shockwave, two beams growing from the pad, two sets of rays turning opposite ways; 22 sparks from 1,450 over 1,600 ms; 44 pieces of confetti from 1,500 under gravity, gone by 4,600; 12 twinkles from 2,000, each growing over 467 ms and vanishing over 200 ms, every 1,800 ms. The page reveals the title on `reveal` and counts the lessons in 12 steps over 800 ms on `landed`, with a 3,000 ms safety in case the cue never comes.

## Tests

`sema-3d-moves.test.ts` (Node): curves start at 0, end at 1 and never go back; a track holds its ends and steps on a hold; every one-off starts at rest (appear starts unseen, wake with its eyes shut) and ends at rest, a full turn or a kept landing; the loops meet themselves; the welcome's timings; a hop keeps where it landed and a hop back returns to 0; the finish calls `reveal` then `landed` once each and holds; a 30 s frame does not make Sema jump; reset leaves nothing behind. `sema-3d-fallback.test.tsx` (jsdom, no WebGL): the pixel Sema shows, no 3D canvas, and the reason is reported.

By hand, with Playwright in Chromium and Firefox: the trial page at 1440 by 900 and 390 by 844, light and dark, 0 page errors, the meet flow, three moves and the finish caught at five moments.

## Other ways it could have been written

- **The pixel renderer's own turn** (`turnRaster.ts`, blueprint `sema-turn.md`), extended. It keeps one look everywhere, but a jump, a full flip, lighting from any side and a light show around Sema would each be new rasteriser work; three.js already does them.
- **react-three-fiber.** A second way to write React around the same three.js, more to load and learn, for one scene.
- **Animation files from an animation tool.** Fast to author, but a runtime of its own, files nobody can review line by line, and the moves could not be generated (a hop of any length, a turn about any axis).
- **CSS 3D.** No lighting, no real roundness.

Moves as plain data in one file is the simplest: one idea (keys that add), readable, testable without a browser, and a small AI can add a move by copying one.

## What it must match

Nothing in the original does this. The pixel Sema is untouched, and is still what reduced motion and missing WebGL show.

## From the product study

Timing, choreography and the shape of the finish follow measurements of the product study's onboarding and course finish, written in the private planning folder. No code, file, picture, sound or word of it is in this part; every line was written for Sema's own body.

## Cost

three.js loads only with the 3D scene: one lazy chunk of 569 KB, 146 KB gzipped. The trial page itself is 21 KB (7 KB gzipped). Nothing else got bigger.
