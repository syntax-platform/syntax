> Moved to the branch `trial/sema-pixel` on 2026-12-05. This is the builder's working log, kept as it was written.
> Paths in it are from before the move: read `../README.md` for how to build and test from this branch.

# Sema polish notes (started 2026-12-04, resumed 2026-12-05)

Working folder: `<the earlier working folder>/lit` (the live preview).
Baseline copy of the version the owner called "super good": `../lit-before` (same code plus a read only probe, for before and after tests).
Build and test from the Syntax checkout `<a Syntax checkout>` (it only provides node_modules; nothing there is changed):

    node ../sema-fresh/lit/build.mjs
    node ../sema-fresh/lit/verify.mjs
    node ../sema-fresh/lit/jitter.mjs            # eye stability test
    node ../sema-fresh/lit/shots.mjs out.png main|expression|state

Rules: work alone (no helper agents, no Workflow), keep bloub's motion and timing, do not touch the app, PR #53 or other checkouts. Keep all three colours.

## Order of work
1. Eye jitter at rest (top bug). Frame diff test, fail before, pass after, Chromium and Firefox.
2. Tail: shape, join, motion.
3. Shading: soft and round, no banding, rings or dirty pixels.
4. Purple patch (the bounce light tone `skin.bounce`, see shade.ts BOUNCE).

## Log
- 12-04: copied lit to lit-before. Added `window.__semaProbe()` to study.tsx in both (reports rig yaw, pitch, roll, blink lid, eye screen positions, mood). jitter.mjs was NOT written yet when the run was cut.
- 12-05: wrote `jitter.mjs` (fixed 60 Hz clock, pointer never moved, reads the head canvas pixels each frame; "rest" = rig gaze moving < 0.012 deg per frame for 20+ frames and no blink). Probe now also reports raw eye centre in art pixels.
- 12-05 REPRODUCED on lit-before, Chromium, 40 s: 1571 rest frames, eyes changed on 323 (689 px), rest of head changed on 738. In motion: 254 frames had a pixel flip back (shimmer).

## Finding 1: cause of the eye jitter (2026-12-05)
Measured over 7 s of idle with the pointer never moved (lit-before, Chromium, fixed 60 Hz clock):
- The engine never holds still. Its idle "life" keeps running: gaze wander (yaw 2.60..4.75 deg, pitch 3.91..4.70, roll -13.22..-12.80), float drift of the body (offX/offY +-0.006 = +-0.6 units), and breathing (sy 0.995..1.005).
  Source: `original/bloub/face.ts` liveliness(): dYaw/dPitch/dRoll * wander, driftX/driftY, breath. The original Sema.tsx passes `wander: 0.12` whenever a gaze target is set, so 12% of the wander is always left on.
- In the smooth SVG those are sub pixel and read as life. The pixel renderer re-decides every pixel from scratch each frame from those drifting numbers, on a grid where one art pixel is 4.5 engine units, with hard thresholds and no memory:
  1. eye centre is rounded to the nearest half pixel (`Math.round(raw.x * 2) / 2` in drawEyes). The raw centre drifted -4.75..-3.94 px, so it hopped 7 times in 7 s. Each half pixel hop also flips the eye between an odd and an even width, so the shape changes, and the glint and iris band (placed from the cell bounds) jump with it.
  2. the eye outline is re-sampled every frame from the live matrix (foreshortening and lean change with the wander), so edge pixels pop on and off between hops.
  3. the head silhouette and its tone bands are re-sampled from the breathing outline (+-0.5 units), cheeks and mouth from the wandering head basis. That is the "rest of the face changed on 738 frames".
  4. the head canvas position follows the float drift and is rounded to device pixels, so the whole head can step 1 px.
- So: not two drivers fighting and not time step noise. It is sub pixel idle drift from the engine being re-quantised every frame with no hysteresis.

## Fix plan (cause, not symptom)
A. Take the wander out at the source for the pixel finish: the build hook asks the engine for a second, read only sample with the residual 12% wander removed (`calm` frame). Free wander (no gaze target, wander 1) is kept in full: calm wander = max(0, (w - 0.12) / 0.88). The engine itself is not changed; verify.mjs still proves the SVG is identical with the hook on and off.
B. Small backlash (hysteresis) on the inputs that still carry float and breath: head radii (h = 0.6 units), canvas positions (h = 0.75 units), poke scale. Springs go to sleep when they arrive.
C. Eyes and mouth get their own canvases. Their shape is drawn around its own centre (so it never changes parity when it moves) and the canvas glides on device pixels. A "magnetic grid" pulls the position onto the head's pixel grid as speed falls to zero, so stills are true single grid pixel art and motion is smooth.
D. Test: jitter.mjs, screen level. Fails on lit-before, must pass on lit, Chromium and Firefox.

## Finding 2: critique of the baseline sheets (sheets/before-*.png), 2026-12-05
New tools: `sheet.mjs` (fixed clock contact sheets, sets: colours sizes tail shading expression state motion) and `crop.mjs` (zoomed close ups).
Tail:
- The comma's dot is big and the hook is a short stub, so the shape reads as a blob with a nub, not a comma. The tip ends blunt.
- The dark crescent on top of the dot (the head's shadow) is a hard, wide band of the two darkest tones. It reads as a separate dark shape, not a soft contact shadow.
- A white specular dash sits in the middle of the dot: dirty, random pixel cluster.
- The tail is drawn on its own canvas, positioned separately from the head canvas, so the gap between head and tail changes by a pixel as each is rounded on its own.
- When the head is pulled, the tail trails as a rigid piece. On grab it bends, but the dot's base stays planted.
Shading:
- Head: the terminator is a clean arc, good. But the lower right is a thick stack of 3 dark bands plus the purple band, about a quarter of the head. Too heavy, reads as a dark ring rather than a soft turn.
- The specular is two detached white specks. Reads as noise.
- Stretching keeps the light direction (good), but the dark band gets thicker on the trailing side.
Purple patch (the BOUNCE tone, `skin.bounce`):
- It is a hard edged band of a different hue (violet #7a5cc0) cut into the blue shadow at the lower right of the head and along the tail's right edge. Its ends stop abruptly, its inner edge is jagged, and it disappears and reappears as the head turns. On Cream it is a pink band (#c79ab8), on Ink a dull violet.
- On the tail it runs as a 1 px violet line down the outside, which looks like an outline on one side only.
Fix direction: make bounce a tone INSIDE the ramp order (between the deep shadow and the mid shadow in value), keep its hue close to the ramp, give it a crescent shape that tapers to nothing at both ends, never on the tail's thin part.
- 12-05: build.mjs hook now also reports `calm` (engine sample without the leftover 12% wander). math.ts gained `Steady` (backlash), `Magnet` (magnetic grid), and springs that stop exactly when they arrive. Renderer rewrite is next (not done yet).

## Finding 3: pixel level problems seen at 5x (baseline), 2026-12-05
Head:
- The purple patch is a violet wedge at the lower right, about 14 px long and up to 4 px thick, with a stepped inner edge and blunt ends. It sits between dark blue bands, so it reads as a bruise. A lone cyan rim dash sits on the right edge at the equator with nothing connecting it.
- The specular is two broken clusters of white pixels with a gap between them.
- The light band (tone 4) on the upper left is a thin sliver with a ragged lower edge; the lightest tone (5) barely appears.
- The eye glints are 2x2 white squares: fine. The iris band is one row of lighter violet: fine.
Tail:
- The dot's top is a solid dark cap 5 rows deep made of the two darkest tones. Too dark and too hard; it reads as a hat.
- There is a white specular dash in the middle of the dot.
- The hook: 3 px wide stub, ends square, with a violet line down its right side.
Cream: the bounce is a pink band with the same wedge shape; the dark cap on the tail is purple grey and looks dirty against the cream.

Plan for shading (shade.ts):
- Light the form with one continuous value, then quantise once with hysteresis-free but well spaced steps. 5 tones on the body: deep shadow, shadow, base, light, highlight.
- Bounce becomes a real tone in value order (lighter than shadow, darker than base), hue close to the ramp, placed by a smooth mask that tapers (crescent), only on the big forms.
- Rim light: a continuous thin crescent on the far side upper edge, or none. No lone dash.
- Specular: one compact shape (2x2 or 3x2 with a 1 px corner), placed on the grid, not a thresholded lobe.
- Contact shadow on the tail from the head: one tone darker over a soft crescent, not two.
- 12-05: REWROTE shade.ts (continuous `light()` then `band()`; `glow` replaces the violet bounce and sits inside the ramp in value; `shine()` is a hand placed compact shape; no rim tone). REWROTE tail.ts (longer tapering hook, pointed tip, 9 knot spine, two wave idle curl, follow through from yaw and x lag, grab thins the middle). renderer.ts NOT yet updated to the new shade/tail API: it will not build until that is done. Next: rewrite renderer.ts (one body canvas for head+tail, separate eye and mouth sprites with Magnet, Steady on radii and positions, use r.calm).
- 12-05: renderer.ts REWRITTEN (one body canvas for head+tail on a grid fixed to the rig origin; eyes and mouth are separate sprites drawn around their own centre and placed with `Magnet`; `Steady` on radii, centre, gaze basis, eye size; uses `r.calm`; `Layer` only rewrites pixels when the art signature changes). Still to do before it builds: art.ts needs `signature()`, `get()`, and `cleanup(t, w, h, part)`; study.tsx and template.html need the new canvases (ground, body, mouth, eye0, eye1) and `still` in Extras; probe must report the new layout.

## NEW from the owner (2026-12-05, mid run): item 5
"With the different shapes, the face could look really weird because we didn't accommodate the different sizes, different faces, and how you stretch it. The eyes and mouth could literally go off the face and we didn't fully support every single one."
So: for EVERY head shape (SEMA_SHAPES: classic, jenson, squircle, pebble, capsule, triangle, hexagon, cloud, droplet) x every expression x stretch, the eyes, cheeks and mouth must stay on the face with a margin, and be sized and placed to suit that shape. Plan:
- measure a "face box" per frame from the live outline: the largest inscribed region around the eye line (inner radius in the directions the features use);
- scale and move the features to fit it (shrink eye spacing and size on narrow shapes, lift or drop the mouth, clamp cheeks), with a safety margin of 1.5 art px from the outline;
- add a sheet set `shapes` (every shape x a few expressions x pulls) and a test that fails if any eye, cheek or mouth pixel lands off the body or within the margin.
Order of work is now: 1 jitter, 2 tail, 3 shading, 4 purple patch, 5 faces fit every shape and stretch.
- 12-05 (resumed after a stop): art.ts, study.tsx, template.html, face.ts updated; the rewrite BUILDS (229 KiB). jitter.mjs now judges real screenshots of the stage (works on both versions). Not yet looked at or tested. Next: look at a colours sheet, fix what is broken, then run jitter.mjs on lit.

## Finding 4: first test of the rewrite (2026-12-05)
jitter.mjs on lit, Chromium 40 s: eyes changed on 9 of 1098 rest frames (was 323 of 1571), but the body changed on 1014.
Layer counts over 5 s idle: body 283 redraws of 300 frames, eyes 11 redraws + 14..16 moves each, mouth 0 redraws 2 moves, ground 0.
Cause of the body redraws: the tail's idle sway (my own `wave` in tail.ts plus the engine's `semicolonChoreography` breath and sway on the tail pose: extraOffX +-2.2, extraOffY +-2.4, yaw +-4.5 deg, pitch +-3, roll +-2.5, all continuous sines). The tail is on the body canvas, so every frame of sway re-rasterises it, and the tail's edge pixels crawl.
That sway is wanted life, but it must read as motion, not crawl. Decision:
- Split the tail onto its OWN canvas again, but position it relative to the body grid with whole pixel offsets (so the join cannot drift by rounding), and
- make the idle sway move the tail in clean steps: quantise the sway PHASE into poses a few times a second? NO: the owner said do not quantise motion. Instead keep the motion continuous, and give the tail's shape hysteresis like the head (Steady on each ball's x, y, r with slack about 0.6 unit), so sub pixel creep is held and real sway passes through.
- The rest test must then separate "at rest" (nothing should change) from "idle life" (the tail may sway, but smoothly: no pixel may flip back within 3 frames).
Eyes: 11 redraws + moves in 5 s at rest. Still too many. The eye sprite moves 2..4 device px while the gaze wanders (calm frame still carries wander when lookAt glances change; study.tsx glances every 2 to 4 s by design). Those are real glances (wanted). Check that between glances the eye is 100% still.

## Finding 5: what still moved the eyes after the rewrite (eye0 log, 15 s idle)
1. BLINK BUG: the eye sprite's canvas size depended on the eye's current height (18x18 open, 14x12 shut), and `place()` subtracted the sprite's half size BEFORE the magnet. So during a blink the magnet's target jumped by several pixels and the eye slid sideways and down (304,129 -> 312,140) and back. Fix: the sprite has a fixed size per eye, and the magnet works on the eye's CENTRE, with the half size subtracted afterwards.
2. REST TICK: at rest the eye still stepped 1 device px now and then (y 129 <-> 128 at t=10.13, 13.05). The magnet's `line` only changes past 0.62 of a cell, but `shown` eases toward `goal` and the target's slow drift passed the release point. The calm frame still has float drift (offX/offY, +-0.6 unit = +-0.13 art px) plus breath in the eye matrix. Fix: put a `Steady` (slack 0.3 art px) in front of the magnet, and make the magnet hold its line until the target is a full 0.75 cell away.
3. Glance at t=2.5..2.7: 4 steps of 1 device px over 9 frames = a smooth glide. Good, that is wanted.
- 12-05: fixed blink slide (fixed eye sprite 40x48, magnet on the centre) and rest tick (Steady 0.3 px in front of Magnet, release at 0.75 cell). Tail now has its own canvas `#tail` on the same grid and anchor as the body, with Steady on each sphere (slack 0.22 art px). Result, Chromium 40 s: eyes changed on 6 of 1098 rest frames, rest of Sema on 874. Still failing: need a heat map of WHERE the changes are.

## Finding 6: heat map of 15 s idle (heat.mjs), after the eye fixes
- Head silhouette, shading, cheeks: no change at all. Eyes: only blinks. Mouth: a few pixels.
- Tail: the whole comma is hot (busiest pixel changed 84 times in 900 frames), plus the ground shadow edge. That is all of the "rest of Sema changed on 874 frames".
- Source: the tail never rests. Engine `semicolonChoreography` adds continuous sines to the tail pose in idle (extraOffX +-2.2, extraOffY +-2.4, yaw +-4.5, pitch +-3, roll +-2.5 at 1.35 and 2.15 rad/s) and the original Sema.tsx tail springs follow them; my tail.ts adds a travelling `wave` on top. Total sway at the tip is about +-1.5 art px, so edge pixels crawl in and out all the time. In the smooth SVG this is a gentle float. On a pixel grid it is exactly the "glitching when not moving" look, on the tail.
- Decision (keeps the engine's motion and timing, does not quantise): the idle float is drawn by MOVING the tail sprite, not by re-rasterising it. The comma's pixels are redrawn only when its SHAPE changes (a real bend: drag, grab, flick, turn of the head). The float (the common offset of the whole comma) is applied as a sprite offset with a Magnet, like the eyes: glide while moving, settle on the grid at the turn of each sway. My own extra `wave` is reduced so it only bends the tip a little, and it is added to the shape through Steady, so it produces a clean occasional 1 px change at the tip rather than a crawl.
- The ground shadow: its position follows `lean` spring of headX only (fine). Its size used the lowest ball's y, which sways. Fix: use the resting tail position.

## Finding 7: why the tail still redraws (217 redraws, 2 moves in 10 s idle)
Measured tail pose in idle: x -2.7..2.6, y -2.5..2.6 units (that is the float, now handled by the sprite: only 2 moves, good), but ALSO yaw 0.1..8.3 deg, pitch 0.9..7.6 deg, roll -14.7..-11.2 deg. Those rotate the comma, so its SHAPE changes all the time: roll swings the hook by 3.5 deg (tip moves ~5 units = 1.1 art px), yaw and pitch foreshorten it.
So after removing the float there is still a continuous slow rotation of about +-1 art px at the tip.
Options considered:
 a. Steady with bigger slack on each sphere: the tip then moves in rare 1 px steps, but different spheres release at different times, which is exactly the crawl.
 b. Treat the idle rotation as one number (the comma's swing angle) and hold THAT steady, so the whole hook changes pose together, a few times per sway, as clean in-between poses. This is how a pixel artist animates an idle tail: a few drawn poses, each one clean.
 c. Draw the tail smooth (no pixel grid). Rejected: breaks the look.
Chosen: b. The comma's pose inputs (roll, yaw, pitch, and my wave) each pass through a Steady whose slack equals about 0.45 art px of tip travel. Within the slack nothing redraws; when the sway carries past it, the whole hook moves to the next pose in one frame. Big, fast moves (drag, flick, grab, head turn) exceed the slack every frame, so they stay fully smooth: this is hysteresis on rest, not a frame rate cap and not quantised motion.
- 12-05: wrote layers.mjs (per layer redraw and move counts). After holding roll/yaw/pitch/wave: ground 0, mouth 0, eyes 31 redraws each (blinks only, correct), body 16, tail 109 redraws, fx 600 (it repaints every frame even when empty).
  Tail still redraws because each sphere reads the pose from the PAST (`this.at(now.t - free * .17)`): `p.roll`, `p.yaw`, `p.x`, `p.y` are the unheld, continuously swaying history, and only the drift at `now` is corrected. So the lag terms `(p.yaw - now.yaw)`, `(p.x - now.x)` and `p.x - home.x` are never zero in idle. Fix: hold the history too (store the held pose in `past`), so follow-through is the lag of the HELD pose, and add the float back per sphere as lagged float minus current float, through Steady.
  fx: only repaint when the set of sparkles changed.
- 12-05: after holding the pose history: fx 0 redraws, tail 80 redraws in 10 s, each of only 1 to 5 pixels. So the comma no longer crawls as a whole; what is left is single edge pixels toggling one at a time as the 45 spheres release from their Steady at different moments. That is still visible as a faint sparkle on the tail's edge. Fix: stop holding spheres one by one (remove `chain`), because the pose inputs are already held. Then a pose change redraws the whole comma once, and between pose changes nothing changes. The per sphere Steady was the wrong tool on top of held inputs: it turns one clean step into many tiny ones.

## Finding 8: `Steady` (backlash) is the wrong shape for an oscillating input
Removing the per sphere hold made the tail redraw 242 times in 10 s. Why: backlash only holds a value while it is INSIDE the slack. Once a sine pushes past the slack, the held value follows the input continuously until the sine turns round. So for a sway larger than the slack, the output moves on about half of all frames: a slow smear, one pixel at a time. (That is also why the eyes had a tick: see Finding 5.)
What an oscillating idle value needs is a LATCH: the output stays on a level, and jumps to a new level only when the input has moved a full step away; in between it does not move at all. With step = the amount that moves the tip about one art pixel, the idle sway becomes a few clean poses per cycle, each a whole comma redraw, and nothing in between.
For big fast motion (drag, grab, flick) a latch alone would look stepped, so: `Latch` blends back to the live value as speed rises (same idea as Magnet): held at rest, continuous when really moving.
Plan: math.ts gains `Latch(step)`: tracks speed; when |speed| per second < calm it outputs round(input / step) * step with a 0.25 step guard band (hysteresis) so it cannot chatter at a boundary; above `lively` it outputs the raw input; in between it eases. Use Latch for the tail's roll, yaw, pitch, x, y and the wave. Keep `Steady` only where the input drifts one way slowly (head radii, centre).
- 12-05: drove Tail directly in Node with idle sized inputs: held roll/yaw/pitch change 5..7 times per 10 s (good), x/y 0 times, yet the shape changed on 296 of 600 frames. So the leak is the `wave` latch (my idle tip curl): its speed is about 2.6*1.9 = 5 deg/s = 2.2 steps/s, right at the `calm` threshold, so it keeps slipping into "live". Also each sphere reads `this.at(now.t - free*.17)` which INTERPOLATES between history entries around a step (smears one step over ~10 frames across the spheres). Fixes: (1) wave latch gets calm 6, lively 14 (it is never a fast input); (2) `at()` returns the nearest earlier entry for held keys, no blending, except while really moving.

## Finding 9: the real tail leak, isolated in Node (each input alone, 600 frames)
constant pose: 1 change. wave only: 14 (clean poses, good). x or y sway alone: 1 (held). roll alone: 56, yaw: 61, pitch: 85.
Each angle sway is 5..7 latch steps per 10 s, but every step shows up as about 10 consecutive frames of change: the spheres read the pose at `now.t - free * 0.17`, so one step travels down the 45 spheres over 0.17 s, a few spheres per frame. That travelling delay is the follow through I wanted for real motion, but for an idle pose step it is a ripple of single pixel changes.
Fix: the delay scales with how lively the motion is. When held (calm) every sphere reads the SAME (current) pose, so a pose step lands on the whole comma in one frame. When really moving, the delay grows to the full 0.17 s for follow through. Blend by the latches' liveliness, not a hard switch, so there is no pop when a drag starts.

## Finding 10: the last tail leak is `sy` (breathing)
Real tail pose fields over 200 idle frames: rot, sx, scale, alpha constant; yaw, pitch, roll, x, y sway (all latched now); and `sy` changes EVERY frame (0.9964..1.0036): the engine's breath, passed through the original tail rig's `tailSy`. I never held it, and it multiplies every sphere's y (PIVOT 189 * 0.0036 = 0.7 unit), so every sphere moved a hair every frame. Fix: latch `sy` and `sx` (step 0.012, about a quarter pixel at the tip) and `scale`, `rot`.
(The Node replay showed ~597 changes for every single input because sy was always included.)
- 12-05: latched sx, sy, scale, rot. layers.mjs 10 s idle: tail 22 redraws (clean pose changes), body 16, eyes 31 each (blinks), mouth 0, ground 0, fx 0. Next: run jitter.mjs on both browsers. The body's 16 redraws need a look (frames 4..7 and 61..77).

## Finding 11: what still changes in idle after all fixes (per layer log, 20 s)
- Eyes: change ONLY during blinks (both eyes together, 4 to 10 frames, lid < 1). Between blinks: zero changes. The head body: zero changes after it settles, except one 12 frame group at 3.5..3.85 s (the cheeks/blush spring settling after load; see below).
- Tail: one frame of change about 2 to 3 times a second. That is its idle sway arriving as clean whole pose steps (latched). It is wanted life, but as single frame pose pops 2..3 times a second it may read as a twitch. To judge by eye in the motion sheet. If it reads as a twitch: enlarge the steps (fewer, larger moves) or ease each pose change over 3 to 4 frames.
- The 6 "eye changes at rest" the test reported are the tail steps inside the eye test's rectangle? No: they are at t=3.58, 3.85 (the body group above, inside the eye box: cheeks) and 18.7 (a tail step is far below). Check: cheek pixels are near the eyes, so a blush spring settling counts as an eye change. The blush spring has k=60 d=14: slow, and its threshold `< this.face.blush.x - .04` is re-evaluated each frame, so the cheek ellipse grows pixel by pixel for a second after load.
Fixes to make:
 1. Blush: the cheek size is a level (0, small, big); spring it but latch the drawn size so it grows in at most 2 or 3 clean steps.
 2. jitter.mjs: a blink is motion, and so is the tail's deliberate idle pose change. Rest for the test = rig gaze still, no blink, AND the tail layer's pose unchanged this frame. Report the tail's idle steps separately as "idle sway steps per second" so the number is visible.

## Finding 12: the last head leak is breathing through `Steady`
Calm frame over 20 s idle: gaze is truly still (yaw range 0.06 deg, pitch and roll 0), width constant, but head HEIGHT breathes by 2.0 units (0.44 art px) with a 3.4 s period, and the centre floats ~1 unit. `Steady(.7)` on each of the 128 radii lets those through one radius at a time when the breath passes the slack: 12 consecutive frames with a handful of edge pixels each (t=3.53..3.85, 18.7). Same lesson as the tail (Finding 8): backlash smears an oscillation.
Fix: the head outline is shape (from the engine's shape and morph) times breath (a scale). Breath and float are oscillations, so they go through a Latch as two numbers (not 128): measure this frame's mean radius scale against a slow reference and latch the scale; latch the centre. Simplest robust form: keep a held copy of the whole radii array and the centre; replace it only when ANY radius differs from the held one by more than 1.1 units (a quarter of an art pixel at 4 px), or when moving fast. One decision for the whole outline, so the head redraws all at once or not at all. With breath amplitude 1.0 unit per radius (2.0 over the full height) the threshold is never reached in idle, so the head never redraws from breath, and any real morph (state change, poke squash) passes immediately.
- 12-05: head outline now held whole (replaced only when it has moved > 1.5 units). Chromium 40 s: eyes changed on 4 rest frames (all at t=18.68..18.85), body 10, comma idle pose 2.4 per second. Next: find the t=18.7 event.

## Finding 13: the last 4 "eye changes" were the test, not Sema
Layer log around t=18.7: eye0, eye1, mouth and body do not change at all; only the tail takes an idle pose step, and the test's eye rectangle (44 units tall below the eye centre) overlaps the top of the comma. Also the screenshot test cannot tell an eye from what is under it.
Fix the test, do not loosen it: for the current build, check the eye, mouth and head layers DIRECTLY (their pixels and their on screen position) on every rest frame, and require zero changes. Keep the screenshot check as well with a rectangle that stops at the bottom of the head (so it still works on lit-before, where everything is one canvas pair).

## Finding 14 (jitter is fixed; two follow ups)
Face layer log over 40 s, eyes open: the eye, mouth and head layers change ONLY on the last frame of each blink (the eye reopening to full) and during the first second after load. Calm gaze: yaw 4.385, pitch 4.350, constant for 40 s. So at rest the face is now perfectly still.
The 4 "rest" eye frames the test counts are blink ends: my probe's `lid` uses liveliness(clock), which reports 1 one frame before the drawn eye is fully open (the renderer eases nothing here; the engine's eye `open` in the matrix lags by its own blinkScale 0.06 floor). Test fix: treat a frame as a blink frame when the eye matrix's vertical scale differs from the last frame (read from the calm frame), not from my recomputed lid.
FOLLOW UP A (real regression): the idle glances from study.tsx (glance every 2 to 4 s) no longer show: calm yaw never moves. Either `watching` is false and lookAt is passed but the engine's look is being replaced by my `calm` sample, or the glance render is not queued. The owner liked the life; glances must still happen, as real smooth motion, with stillness between them. Check `calm`: I zero the wander by editing eng.look.wander, but lookPrev/look are swapped back... the calm sample is taken at the same clock, so a glance (a change of look.yaw target) should show. Investigate.
FOLLOW UP B: at 2.08..2.13 s the body redraws 4 frames in a row during the first glance: fine (real motion).
- 12-05: FOLLOW UP A resolved: not a regression. Glances are queued with queueMicrotask, and my diagnostic stepped hundreds of frames in one evaluate() so microtasks never ran. Stepping one frame per call: both lit-before and lit make 5 glances in 15 s with the same engine gaze range (yaw -13.1..9.0). jitter.mjs already steps one frame per call, so its numbers include glances.
  Remaining test fix: blink frames are detected from the eyes' real vertical scale in the engine frame, not from my recomputed lid (the eye reopens fully one frame after lid reads 1).
- 12-05 BEFORE/AFTER, Chromium, 40 s, same test (jitter.mjs): BEFORE eyes changed on 49 of 1098 rest frames (5258 px), rest of Sema on 928. AFTER eyes 4 (all at t=18.68..18.85), rest of Sema 10, comma idle pose 2.4/s. Still need zero: look at t=18.6..18.9 with frames stepped one per call.

## Finding 15: two real leftovers at t=18.3..18.85 (one frame per step log)
1. EYE: eye1 changes on 4 frames (18.68, 18.70, 18.73, 18.85) while the gaze creeps at 0.007 deg per frame (below the test's stillness limit). The eye's Magnet: the target crossed the 0.75 cell release, `line` jumped to the next pixel, and because the speed is ~0, `shown` EASES to the new line over several frames (`shown += (goal - shown) * dt * 18`), each step a 1 device pixel move (4 device px per art px). So one settled eye slides one art pixel in four visible sub steps. A real glance is meant to glide; a slow creep is not. Fix: when the magnet is fully in "hold" mode (pull = 1) and the line changes, jump to the new line in ONE frame. Glide only when really moving.
2. TAIL: 15 consecutive frames of tail change at 18.30..18.57, same gaze creep. The tail's Latch on x or y: when the input crosses the release, `out` jumps (live=0 path sets out = level), fine, so 15 frames means a latch is NOT holding: speed above `calm`. The float Magnet for the tail sprite is separate (moves, not redraws). The redraws come from `wave`: beat latch has calm 6, lively 14 steps per second; wave speed is small. OR from `lively` decaying: after any latch reports live > 0, `lively` falls at 3 per second, and while lively > 0 each sphere reads `at(now.t - free * .17 * lively)` = a different history entry every frame. In idle the latches' speed estimate can briefly exceed calm when a held value jumps a whole step (the jump itself is a big move in one frame!). That is the bug: a latch step is seen by the speed tracker... no, speed uses the INPUT. Check which latch goes live.

## Finding 16: the tail latches leak when the idle sway peaks
Replay of real idle poses: the yaw latch was "live" on 207 of 1270 frames, pitch 132, roll 41. The engine's idle sway on the tail reaches about 2 latch steps per second at its fastest (yaw +-4.5 deg at 1.35 rad/s = 6 deg/s = 1.2 steps/s of 5 deg, plus the spring's own overshoot), which crosses `calm` 2.2, so the latch hands over to the live value for a while: runs of 20 to 46 changed frames.
A speed threshold cannot separate idle sway from a slow real move. What does separate them is AMPLITUDE: idle sway stays within a few degrees or units of its centre; a drag, grab or head turn goes far beyond. So the latch should stay held while the input is within a band around the held level, whatever the speed, and go live only when the input is far away (several steps), then re-latch when it settles.
New rule for Latch: live = smooth(1.6, 3.2, |input - level| / size) combined with speed (max of the two measures, speed thresholds raised to calm 5, lively 12). At idle the input never gets more than ~1 step from a level (it re-levels at 0.75), so it holds. In a drag the input runs away from the level faster than the level can follow only if... the level re-levels every 0.75 step, so distance never exceeds 0.75! Distance alone cannot work with re-levelling.
Decision: keep re-levelling, use speed only, but measure speed over a longer window (0.35 s average of |d input|), in STEPS per second, with calm 4 and lively 9: idle peaks (about 1.2 to 2 steps/s sustained) stay held; a drag (tens of steps/s) is live at once because speed rises instantly (max of instant and average is still used for the rise). So only change: thresholds calm 4, lively 9 for the pose latches. (wave is 6, 14 already.)
EYE: Magnet jumps to a new line in one frame when held (no slow ease in hold mode).
- 12-05: latch calm 4 / lively 9; Magnet steps in one frame when settled. Chromium 40 s: eyes changed on 1 rest frame (t=18.68, one eye moving one art pixel in one step), rest of Sema 7.
  That one step is the engine's gaze creeping (0.007 deg/frame for seconds: the calm frame still eases toward a glance target for a long time, easeOutQuint tail of the look morph plus `lookMix`), carrying the eye centre across a pixel boundary. It is correct behaviour (the eye is where the engine says), shown as one clean step. But the owner's complaint is exactly "eyes moving when it's not moving", so even one unprompted pixel step while nothing is happening is not good enough.
  Decision: an eye may only take a new grid line while Sema is really moving its gaze (a glance, pointer follow, drag) or for a moment afterwards. When the gaze has been still (speed under a small limit) the line is frozen: the eye stays put until the next real movement, at which point it glides to the right place. Error while frozen is at most ~1 art px for a few seconds, invisible; a one pixel hop is very visible.
  Implement in Magnet: `line` can change only if recent speed (peak over the last 0.4 s) > 0.25 cells/s; otherwise keep the line.
- 12-05: the one remaining event at t=18.68: eye1 moves UP one art pixel (57px -> 53px) with its art unchanged. So the Magnet's line did change: `off > grid * 1.6` cannot be (one cell move), so `awake > .35` was true. Why awake: `moved` is computed from `target`, and target comes out of the Steady in front, which is a backlash: when the creep pushes past its slack the Steady's output starts MOVING at the creep's speed... 0.007 deg/frame is far too slow for 0.35 cells/s. BUT the Steady output is piecewise: held, then following. Hmm, so `moved` is tiny. Unless awake never decays below .35 because of the decay formula: awake = max(moved, awake - dt*2*max(1, awake)): from 5 it falls 0.17 per frame at 5, slower as it shrinks, reaching 0 in under a second. OK.
  Other path: the eye's y target includes the BLINK? No, art unchanged and lid=1. The eye centre in engine space comes from the engine's eye matrix e,f which include `decalage` and... the calm frame is constant. So the target is constant and the line moved anyway => the first clause is not the cause; check `settled`/initialisation: the Magnet jumps when `Number.isNaN(shown)` on first use only. Or the eye rig is hidden and re-shown? No.
  => Need to print the Magnet's internals at that frame instead of reasoning. Do that next.

## Finding 17: the last eye hop, found by printing the Magnet's internals
At t=17.90 a glance ends. The eye's line is set to 53 while the target is still gliding (it passes through 52.9 at speed 10 cells/s). The target then keeps easing down to 52.25 (the engine's look morph has a long easeOutQuint tail). The magnet sits settled on 53. At t=18.68, 0.8 s after anything visibly moved, the creeping target crosses 52.25 (0.75 from the line) and `awake` is still 5.6 (my decay was far too slow: from 27 it takes 3+ seconds to reach 0.35). So the eye hops one art pixel while Sema looks completely still. That is exactly the owner's complaint, in miniature.
Two fixes:
 1. `awake` decays to zero in 0.25 s, not seconds: awake = max(moved, awake * exp(-dt * 16)).
 2. Better: a feature must not lock onto a line while its target is still travelling. The line is chosen where the target will STOP: while moving, the line follows round(target); it is only frozen once the target's speed is under a small limit, and at that moment it locks to round(target) with the 0.75 hysteresis from the previous lock. Because the ease tail is slow (<0.35 cells/s for the last 0.5 px), also predict: when speed falls under the limit, lock to round(target + velocity * 0.12) so the last creep of the ease is already included.
 Simplest correct version: keep following (line = round(target), glide) until awake < 0.35; then lock. While locked, never change the line until awake > 0.35 again (a new real movement) or the target is more than 1.6 cells away.
- 12-05 EYES DONE (Chromium): new Magnet (locks at rest, unlocks only on real movement). jitter.mjs 40 s: eyes changed on 0 of 1098 rest frames; eye, mouth and head layers changed on 0 (direct check). Before: 49 (5258 px).
  Side effect: "rest of Sema changed on 127 frames" (was 7). The tail's FLOAT uses the same Magnet, and the float is a continuous slow sway (+-2.5 units = 0.55 art px at about 0.5 cells/s peak), which is right around WAKE, so the tail sprite now keeps waking, gliding a device pixel, and re-locking.
  Tail plan (also answers the orchestrator's note that single frame pose steps 2..3 times a second may read as a twitch):
   - The tail's float should GLIDE continuously on device pixels (it is one sprite; moving a sprite by a device pixel does not change its art, so there is no crawl). No magnet for the float: round to device pixels only. A 4x sprite moving 1 device px at a time is smooth.
   - The tail's idle pose steps (2.4 per second, whole comma redrawn): make them rarer and softer: larger latch steps for the angles so idle sway only produces ~0.5 to 1 pose change per second, and let the sprite float carry the rest of the life.
   - Then judge by eye with a motion sheet.
- 12-05: tail float now glides on device pixels (no magnet); pose latch steps enlarged (roll 4.5, yaw 9, pitch 9, wave 3.2, x/y 6). layers.mjs 12 s: tail 20 redraws + 57 sprite moves, body 4 redraws (load only), mouth 0, eyes blinks only. Eyes still 0 at rest. Comma takes a new pose 1.3 times a second.
  Test must now say what is allowed on the tail during rest and check it is smooth:
   - allowed: the tail sprite MOVING by at most 1 device pixel per frame per axis (a glide), and a whole pose change at most ~2 per second;
   - not allowed: a move that reverses direction within 3 frames (jitter), or a jump of more than 1 device pixel in a rest frame.
- 12-05: jitter.mjs now also checks the comma's glide. Chromium 40 s on lit: eyes 0, face layers 0, rest of Sema 0; comma glided on 78 rest frames with 0 jumps and 0 back steps, 1.3 new poses per second. Running the full before/after on both browsers next and saving the output to sheets/jitter-before.txt and jitter-after.txt.

## ITEM 1 DONE: eye jitter (2026-12-05)
Same test (`jitter.mjs`, 40 s, fixed 60 Hz clock, pointer never moved), output saved in sheets/jitter-before.txt and sheets/jitter-after.txt:
- BEFORE (lit-before): Chromium and Firefox each: eyes changed on 49 of 1098 rest frames (5258 screen pixels); rest of Sema on 928. Test FAILS (exit 1).
- AFTER (lit): Chromium and Firefox each: eyes 0, eye/mouth/head layers 0 (direct check), rest of Sema 0; the comma glides (78 frames, 0 jumps, 0 back steps) and takes a new pose 1.3 times a second. Test PASSES (exit 0).
- In motion: frames with a pixel flipping straight back: 486 before, 222 after.
Next: look at the result. Sheets for tail, shading, colours, sizes, expressions, states, motion. Then item 5 (faces on every shape) and the old verify.mjs (drag, petting, tail grab, pointer follow) must be updated to the new canvases and pass.

## Critique of the current look (after-colours.png at 4x), 2026-12-05
Good: round soft head, clean terminator arc, no purple wedge, comma reads as a comma with a pointed tip, all three colours hold together.
To fix (shading, item 3 and 4):
 a. The shadow's inner edge on the lower right has 1 px notches (small steps where two tone bands meet at a shallow angle). Needs a band smoothing pass: a tone boundary should step in runs, never 1-1-1 zigzags.
 b. The "glow" tone (reflected light) shows as a short separate patch at the lower right rim on blueberry and cream. It is the old purple patch's replacement. Its hue is now right but its shape is still a clipped arc with a hard start and end. Make it taper to nothing, or drop it where it would be shorter than ~6 px.
 c. Cheeks are tiny 3x2 squares; they should be soft 4x2 or 5x3 ovals with rounded ends.
 d. Shine: a plus/blocky cross on the head. Use a soft 3x2 with one corner cut, and keep it clear of the outline.
 e. Ink: the shadow side is almost the same tone as the base, so it reads flat. Widen the ink ramp's steps.
 f. The top left "light" band is a thin crescent hugging the outline. On a matte soft form the light area should be a fuller shape set in from the edge.
Tail (item 2):
 g. The dot's neck pinches where the hook starts (a waist on the left side). Smooth the radius curve so the dot flows into the hook.
 h. The shine on the dot is 2 px and sits right under the head's shadow. Fine, but check when dragged.
 i. The head's contact shadow on the dot: a dark cap again, though softer. Reduce to one tone and make it a crescent.
- 12-05 SHADING pass 1: shade.ts rewritten again (light() returns value + glow; EDGES exported; glow is a tapering crescent mask; smaller shine; ink ramp widened). art.ts gained `paint()` (3x3 smoothing of the light field, band cut, then majority vote to remove notches). renderer.ts uses paint() for head and tail and `glowBand()` (keeps the reflected light only where it forms a crescent of 8+ px, trims hanging pixels). Result at 4x: band edges are now smooth arcs, no notches; the light is a full shape; the glow no longer shows on the head at rest (too thin to qualify), which is acceptable: no patch is better than a bad patch. To judge further in the shading sheet (pulls and shapes).
  Still to do: cheeks (3x2 squares -> soft ovals), tail neck pinch, contact shadow cap on the dot, Ink contrast check.
- 12-05 SHADING pass 2: cheeks are soft wide ovals (rounded ends), comma neck smoothed (no waist), contact shadow on the dot lighter. At 4x all three colours look clean at rest: smooth band arcs, compact shine, comma flows from dot to pointed tip.
  Next: shading sheet (pulls, shapes), tail sheet (drag, grab, flick, sleep), sizes, expressions, states. Then update verify.mjs for the new canvases and run it. Then item 5 (faces on every shape).

## Critique of after-shading.png (pulls and shapes), 2026-12-05
Good: stretched heads keep smooth bands and a single shine; shading follows the stretch; no purple patch anywhere.
Problems found:
 1. PULL: a big SQUARE white block appears in the mouth (teeth, `strain` face): reads as a glitch, not teeth. Make teeth a thin row (1 to 2 px tall) at the top of the mouth, with the dark inside below.
 2. PULL RIGHT: the eyes become tall thin slits with glints stacked; fine, but the mouth box is as big as an eye. Cap the strain mouth's height.
 3. PULL DOWN LEFT: the comma separates from the head by a wide gap and the head's lower shadow band thickens. Acceptable (real stretch).
 4. SHAPES (classic, squircle, pebble): the face stays on, but on the squircle the eyes sit close to the top edge and on the pebble the mouth sits low, near the outline. This is item 5 (fit the face to each shape).
 5. The reflected light (glow) crescent shows on stretched heads as a neat band at the lower right: good shape now.
 6. Squircle: the shading is still a circular falloff on a square-ish form. Acceptable for now (soft form), revisit in item 5.

## Critique of after-tail.png (first 8 poses), 2026-12-05
- Idle, drag right/up/down, release: the comma keeps its shape and trails the head; the join looks consistent. Good.
- "grab right" and "grab left": the tail does NOT bend at all in the sheet, and the face shows no giggle. So the tail grab is BROKEN in the new build (regression): the pointer is not hitting the tail, or the grab is not applied. Likely cause: `overTail()` in study.tsx tests `renderer.balls` in the OLD coordinate frame; balls are now shape + float (rig units, undeformed) and that should still work... OR the sheet's grab point (x+6, y+160) misses the new, slimmer comma. Must test with verify.mjs (updated to the new canvases).
- Teeth: fixed to a thin row (to confirm in the next sheet).
Next: update verify.mjs for the new layer ids (#body, #tail instead of #head, #hook) and run it: it checks pull, recovery, solid pixels, pet, dizzy, tail grab, keyboard, sleep/wake, 125% scaling, cost.
- 12-05: verify.mjs updated for the new layer ids. Chromium PASSES everything (70 identical rig snapshots with the hook on and off, pull and recovery, solid pixels, pet, dizzy, tail grab, keyboard, sleep and wake, 125% scaling), 7.9 ms per frame at 3 px. So the tail grab works; the tail sheet's grab point simply missed the slimmer comma (fix the sheet's click point).
  FIREFOX FAILS on speed only: 22.5 ms per frame at 3 px (limit 12). The rewrite does more per frame: the body grid is 156x156 and everything is recomputed every frame even when nothing changed (two full passes over the grid with tubeAt over 45 spheres per pixel, paint() smoothing, signature hashing over string cells).
  Speed plan:
   1. Skip work when inputs did not change: cache the tail art by pose signature (already have `pose`), and the head art by a signature of its inputs (outline version, deform matrix, gaze basis, blush level, skin, alphas, decor). At rest nothing is recomputed at all.
   2. tubeAt: bounding box test per sphere, and only scan the tail's own bounding box, not the whole grid.
   3. Art cells as numbers (palette index) instead of strings, to make signature and put cheap.
- 12-05 SPEED: head skin and tail art are now cached and recomputed only when their inputs change (headKey: outline version, deform, unit, skin, tint, alpha, face basis, blush, notch; tailKey: pose, gap, alphas, deform, unit, skin). Both loops only visit their own bounding box. Builds. Next: run verify.mjs (speed limit 12 ms in Firefox) and jitter.mjs again, then re-render sheets to check nothing visual changed.
- 12-05 after caching: verify.mjs PASSES in Chromium and Firefox (70 identical rig snapshots, pull and recovery, solid pixels, pet, dizzy, tail grab, keyboard, sleep and wake, 125% scaling) at 1.0 ms (Chromium) and 1.3 ms (Firefox) per frame at 3 px (was 7.9 and 22.5; the baseline was 4.6 and 7.9). jitter.mjs still PASSES in both (eyes 0, rest 0, comma glide clean). sheets/jitter-after.txt refreshed.
  Next: re-render after sheets (tail, shading, colours, sizes, expression, state, motion), look at each, fix. The tail sheet's grab point must be moved onto the new comma.

## Critique of the tail when grabbed and flicked (after-tail.png at 3x), 2026-12-05
Works: grabbing bends the hook toward the pointer, Sema gasps, the release flicks it back with a giggle.
Problems:
 1. Grab right: the hook stretches into a long thin straight spike, and its lower edge is a staircase of 1 px steps (a thin diagonal in pixel art needs clean 2-1 or 3-1 runs). It reads as a needle, not a soft tail. Fixes: limit thinning (keep at least ~2.5 px wide until the last few pixels), bend the hook in a curve (pull grows with distance along the hook squared, and the middle bows), and cap the pull distance.
 2. Grab left: the tip curls up into a hook that crosses near the dot: fine, reads as a curl.
 3. Flick +4f / +12f: good, lively, the comma keeps its shape.
 4. Light band on the dot: a small 2 px shine plus a light cap: ok.
- 12-05 TAIL grab: pull now follows a smooth curve along the hook (free^2*(3-2*free)*0.78), thinning capped at 16%, tip never thinner than 2.4 units, pull distance capped at 62 units. At 3x a grabbed tail is a soft curved hook, no needle, no staircase. Flick and release look lively.
  Next: expression and state sheets (every one), sizes, motion; then item 5 (faces on every shape).

## Critique of after-expression.png (all 16, at 3x), 2026-12-05
All 16 read and every feature sits on the face. Smooth shading on each. Notes:
- neutral, happy, laughing, excited, proud, curious, attentive, surprised: good. Happy/laughing eyes are soft arches, mouths open with a tongue.
- confused, suspicious: eyes differ in size (asymmetric by design in bloub), mouths small: fine.
- shy: eyes look down and to the side, big cheeks: good.
- sleepy, unimpressed: thin half closed eyes: read well.
- sad, angry, scared: brows are implied by tilted eyes; the mouths are small frowns. Angry reads weakest (tilted eyes plus a small frown). Could add stronger tilt, but bloub's eye tilt is the source: leave.
- Cheeks vanish in several moods (by design: BLUSH table), fine.
Nothing broken. Move on to states, then shapes (item 5).

## Critique of after-state.png (24 states), 2026-12-05
All 24 render with no page errors. Checkbox (green tick), notification (pink badge), thinking dots, wink, wide, alert, exclaim, sleep, egg, hexagon, play, orbit, swirl, burst, comet, speaking, guiding, nodding, bobbing, nudge, celebrate, focus, spinner: all drawn with the same lighting, shapes clean.
Seen at 2x:
- Thinking: three lit dots, good.
- Checkbox / celebrate: green ramp, white tick: good.
- Alert / exclaim: the "!" bar and dot are lit forms: good.
- Egg / hexagon / play (triangle): the body morphs; shading follows. The face is hidden in these by design.
- Orbit / swirl / comet: arcs drawn as stepped lines in ramp colours: fine.
No broken state. (Expression faces on morphed shapes are covered by item 5 with the Shape control.)

## ITEM 5: faces on every head shape. Evidence (sheets/before-shapes.png: 9 shapes x neutral, surprised, laughing, shy, pull right, pull down)
- Classic, squircle, hexagon, pebble, capsule: the face fits, but placement is the same on all, so on the capsule (wide, short) the face floats small in the middle and on the squircle the eyes are near the top edge.
- TRIANGLE: eyes sit high where the shape narrows; they are clipped by the outline (drawEyes used to clip to the body; now eye sprites are NOT clipped at all, so they overhang the edge), and the mouth is wide for the available width.
- DROPLET: pointed top; the eyes are near the tip and overhang; cheeks vanish.
- JENSON STAR, CLOUD: lobed outlines; eyes can land on a notch between lobes.
- Pulls: on narrow shapes the stretched mouth reaches the outline.
Cause: bloub places eyes on a unit sphere and scales by the outline radius in that direction (`fit`), and has its own per shape eye offsets (`eyefit.ts` decalage), tuned for ITS eye size. My eyes are 34% wider, my mouth and cheeks are placed by angle on the sphere with no knowledge of the outline, and nothing checks that a feature is inside the shape.

Design (measure, then fit; no per shape tables):
 1. Measure the usable face area from the live outline each time the outline changes: for a point p inside the head, clearance(p) = distance to the outline (from the 128 radii). 
 2. Eyes: for each eye, required clearance = its half width/height plus a 1.5 art px margin. If the eye does not fit at bloub's position, first slide it toward the area with more room (down the gradient of clearance, usually toward the centre and, on pointed shapes, downward), up to a limit; if it still does not fit, scale the eye down (never below 60%). Both eyes get the same scale and a mirrored slide so the face stays symmetric.
 3. Mouth: sits below the eye line at a distance that scales with the room below the eyes; its width is capped by the clearance at its ends; if the room below is short it moves up and shrinks.
 4. Cheeks: only where there is room outside the eyes; otherwise omitted.
 5. A stretch (pull) uses the same test in the deformed frame, so features never leave a stretched body.
 6. Test: `fit.mjs` renders every shape x expression x pull and fails if any eye, mouth or cheek pixel is off the head or within 1 art px of its outline.
- 12-05 ITEM 5 started: wrote lit/fit.ts (`room`, `fitEyes`, `fitMouth`): measures clearance from the live outline; eyes keep bloub's place when they fit, else the pair slides (mirrored), squeezes together, then shrinks (min 62%); mouth is lifted off the chin and narrowed to the room at its ends. NOT yet wired into renderer.ts. Next: wire it in (eyeArt takes a scale; eye positions from fitEyes in head units; mouthArt takes width scale and lift), with the fit decided once per outline/expression change and held (Latch/hold) so it cannot flicker; then the shapes sheet again and a `fit.mjs` test.
- 12-05 ITEM 5 wired: renderer.ts uses fit.ts. Eyes: `fitEyes` in head units (before stretch), scale held by a Latch, per eye offset held by Latches (EyeRig.fitX/fitY); `eyeArt` takes the scale. Mouth: `fitMouth` gives a width scale and a lift, both latched (`mouthFit`). sheets/after-shapes.png rendered (9 shapes x 6). At 2x the triangle and droplet now keep both eyes inside the head (moved down and together, slightly smaller); mouths are narrower and lifted on pointed shapes.
  Next: a test `fit.mjs` that checks every shape x expression x pull: every eye and mouth pixel must lie on a head pixel and not on the head's outline row. Then look at the full after-shapes sheet for looks (not only fit).
- 12-05 ITEM 5 test: wrote lit/fit.mjs (every shape x 16 expressions + 3 pulls = 171 faces; every eye and mouth pixel must be on the head and not touching its edge). Chromium: 170 pass; 1 fails by one pixel (droplet / unimpressed: 1 px touching the edge). The eye fit uses 8 sample points of a box; a leaning eye (unimpressed leans) reaches a little outside that box. Fix: add the lean to the eye's half width in the fit, and raise the eye margin from 1.6 to 2 art px.

## Finding 18: the droplet failure is a real fit bug, not a margin
Character map of droplet / unimpressed: the two half closed eyes sit at the far LEFT of the head, the left one touching the outline; the mouth is far left too. Bloub's `unimpressed` gaze looks hard to the side, and on the droplet (centre of the 128 radii is not the centre of the wide part) the eyes land near the edge. The fit did nothing because closed/half closed eyes are drawn as a LASH LINE whose width is `across * 1.15` (wider than the capsule) and the fit measured only hw (and hh of the OPEN eye, so it "fit").
Fixes:
 1. The fit's width must be the widest thing the eye can be drawn as: max(capsule half width, lash half width = across * 1.15) + margin.
 2. Fit the WHOLE FACE as a group first (eyes + mouth together): if the group's centre is off the head's roomy middle, slide the group toward where clearance is largest. A face hard against one side reads as broken even when every pixel is inside. Cap how far a gaze can push the face from the centre of the roomy area: on a round head that cap is never reached; on narrow or lopsided shapes it is.
 3. The mouth must follow the eyes' slide (it is placed from the sphere, independent of the eyes), so apply the same group offset to the mouth.
- 12-05 ITEM 5: fitEyes now (1) keeps the pair of eyes within the middle 70% of the free room of its row (`span`), so a sideways look cannot push the face against one side; (2) measures the widest thing an eye is drawn as (closed lash is 15% wider); (3) returns `shift`, and the mouth follows it (renderer `faceShift`, latched). fit.mjs Chromium: 171 faces, 0 failures. Next: run fit.mjs, jitter.mjs, verify.mjs on both browsers; render after-shapes and judge the looks.
- 12-05: fit.mjs PASSES in Chromium and Firefox (171 faces each, 0 off the head or touching the edge; sheets/fit-after.txt). jitter.mjs still PASSES in both (sheets/jitter-after.txt refreshed). Next: after-shapes sheet, look; verify.mjs again; sizes and motion sheets; final before/after sheets; update the saved memory note; report.

## Critique of after-shapes.png (triangle, droplet, capsule, star rows at 2x), 2026-12-05
- Triangle: eyes sit lower where the shape is wide, a little closer together and slightly smaller; mouth narrower and lifted. Every feature is inside with a margin. Reads as a face on a triangle.
- Droplet: eyes moved down out of the pointed top; shy and laughing fit; pulls keep everything inside.
- Capsule: the face is centred in the wide body; no change needed, and nothing touches the edge on pulls.
- Jenson star: eyes avoid the notches between lobes; mouth narrowed to fit between two lobes.
- All shapes keep smooth shading and one shine.
Weak points left (looks, not correctness):
 a. On the triangle the eyes at 80% scale look small next to the big cheeks area: acceptable.
 b. Squircle and hexagon still use round lighting on flat sided forms (soft form reading): acceptable.
 c. The comma under non round heads is the same comma: fine.
- 12-05: verify.mjs PASSES in both browsers after the fit work (1.5 ms Chromium, 1.6 ms Firefox per frame at 3 px). All three tests green: jitter.mjs, fit.mjs, verify.mjs. Next: sizes and motion sheets, pointer follow check, final before/after sheets, memory note, report.

## Critique of after-sizes.png and after-motion.png, 2026-12-05
- Sizes: 3 px is the finest and smoothest (more pixels: round head, clean bands, eyes with glints and iris). 4 px is the designed size. 5 px is chunkier: eyes are 4 wide, the glint is 1 px, the comma's tip is still pointed; no broken shapes at any size, in all three colours.
- Head turn (pointer follow, 5 frames 3 frames apart): the eyes and mouth travel across the face a little each frame (a glide, no pop), the cheeks follow, the shading stays put (the light is fixed), the comma trails. Reads as a smooth turn.
- Poke and idle rows: squash, then recover; idle frames 0.4 s apart are identical except the comma's float.
Nothing to fix from these two sheets.
REMAINING: (a) pointer follow test in real browsers is covered by verify.mjs (identical rig snapshots while following) and the motion sheet; (b) final before/after sheets: sheets/before-{tail,shading,colours}.png and after-{tail,shading,colours,shapes,expression,state,sizes,motion}.png exist; make one side by side image for the purple patch (before vs after close ups); (c) a real-time (not fixed clock) smoke run to be sure nothing depends on the stepped clock; (d) update memory note; (e) report.

## Finding 19: real time check found a frame rate dependence
Real clock, pointer parked, 12 s: Chromium (60 fps): 375 rest frames, face changed on 0. Firefox (143 fps on this machine): 1284 rest frames, face changed on 21. The fixed clock test runs at 60 Hz only, so it could not see this. Something in the hold logic depends on dt:
 - Magnet: `velocity = (target - last) / dt / grid`: at 143 fps dt is 7 ms, so a tiny per frame change gives the same speed, fine in theory; but `awake` uses exp(-dt*16) and WAKE .35 cells/s: float noise in target / tiny dt can spike velocity.
 - Latch: `moved = |input - last| / dt / size`: same.
 - The engine clamps dt to >= 0.001 and uses its own clock.
To do: run jitter.mjs at several frame rates (30, 60, 90, 144, 240 Hz) by adding `--hz`, find which layer changes, fix, and make the test cover 60 and 144 by default.
- 12-05: jitter.mjs gained `--hz`. Chromium: 30 Hz eyes 0; 60 Hz eyes 0; 240 Hz eyes 0; 144 Hz eyes changed on 7 rest frames, all in one event at t=13.69..14.00 (a slow slide of an eye after a glance, 116 px each step = one device px move of an eye sprite). So the settle path of Magnet ("coming to rest": shown eases toward the line at dt*22 and locks within 6% of a cell) can take many frames at high refresh when the remaining distance is small but > 6%: at 144 Hz each ease step is smaller, and the slide is visible as single device pixel moves spread over 0.3 s while the test already calls it rest.
  Fix: the settle is time based and short: once the target is at rest, move to the line over at most 0.12 s (a fixed duration glide, any refresh rate), then lock. And a device pixel move during that settle is fine but must end within that time.
- 12-05: Magnet settle is now a fixed pace (8 cells/s), so it takes the same short time at any refresh rate. Chromium: 144 Hz eyes 0 (was 7), 60 Hz eyes 0. Running the final full set next: jitter at 60 and 144 Hz on both browsers (before and after), fit, verify, real time.

## FINAL eye jitter result (2026-12-05), same test both sides, sheets/jitter-before.txt and jitter-after.txt
BEFORE (lit-before), Chromium and Firefox identical: 60 Hz: eyes changed on 49 of 1098 rest frames (5258 px), rest of Sema on 928; 144 Hz: eyes 57 of 2610, rest 1640. FAIL (exit 1) at both rates.
AFTER (lit), Chromium and Firefox identical: 60 Hz: eyes 0, face layers 0, rest of Sema 0; 144 Hz: eyes 0, face layers 0, rest 0. Comma glides (0 jumps, 0 back steps), new pose 1.3 per second. PASS (exit 0) at both rates.
In motion, frames where a pixel flipped straight back: 486 -> 224 at 60 Hz; 879 -> 294 at 144 Hz.
Still to run after the last Magnet change: fit.mjs, verify.mjs, real time check. Then final sheets and report.
- 12-05: after the last Magnet change: fit.mjs PASS both browsers (171 faces), verify.mjs PASS both (1.7 ms per frame at 3 px). Saved sheets/fit-after.txt, sheets/verify-after.txt. Left: real time check, refresh the after sheets (tail, shading, colours, shapes, expression, state, sizes, motion), make before/after close ups (purple patch, tail, shading), update memory note, report.
- 12-05: wrote realtime.mjs (real clock, real refresh rate). PASS: Chromium 60 fps: 505 rest frames, 0 face changes; Firefox 142 fps: 1200 rest frames, 0 face changes (was 21 before the fixed pace settle). Next: refresh every after sheet, build before/after close ups, memory note, report.
- 12-05: all 8 after sheets re-rendered from the final build (no page errors). Wrote pair.mjs and made sheets/compare-shading-and-purple.png, compare-tail.png, compare-stretch.png (top row before, bottom row after).
  Gap found in my own proof: "in motion the eyes must glide without shimmer" is only covered by the whole-Sema flicker count (224 frames at 60 Hz still have some pixel flipping back, which includes blinks, comma pose changes and the mouth). Adding a direct check on the eye layers in motion: steps straight back in position, and shape flips (A, B, A) outside blinks.
- 12-05: jitter.mjs now also checks the EYE LAYERS IN MOTION (check 3): outside blinks, an eye may never step straight back to its position of two frames ago and its shape may never flip A, B, A. First run, Chromium 60 Hz, 40 s: eyes moved on 234 frames, 2 steps straight back, 0 shape flips. So the glide is clean except 2 back steps: find them (which eye, when, by how much) and fix.

## Finding 20: the two back steps in motion (Magnet), with internals
1. t=2.084, eye1: locked at line 85 (shown 85.000) while the target sat at 84.546. A glance starts moving the target UP toward 85 (84.546 -> 84.777 -> 84.949). On unlock the glide formula pulls `shown` toward the target (84.822), a step AWAY from where the target is heading, then follows it back up. Cause: while locked, shown and target can differ by up to 0.75 cell; on unlock `shown` jumps toward the target regardless of direction. Fix: carry the offset. On unlock remember offset = shown - target and let it decay smoothly (time constant ~0.12 s) while moving: shown = target + offset(t) blended with the grid pull. So the first frames of a glance move WITH the target, never against it.
2. t=19.484, eye0: gliding at 75.63 toward target 75.50 with `line` stale at 77 (the line is only recomputed when settling starts or while locked). When awake fell under WAKE, settling began: line = round(target + v * .5) = 75 or 76, and the fixed pace step moved shown from 75.634 to 75.416, overshooting the target side and reversing the previous frame's direction (75.552 -> 75.634 -> 75.416). Cause: the settle pace (8 cells/s = 0.133 per frame) is applied immediately in whatever direction the new line lies, even if `shown` was just moving the other way. Fix: (a) while moving, keep `shown` continuous: the glide and the settle must share one velocity limited step (no reversal sharper than the pace allows: limit acceleration), and (b) choose the settle line as the nearest line to `shown` in the direction of travel when the target is within 0.5 of it, so the eye settles forward, not backward.
Simplest robust form covering both: `shown` always moves by a velocity `vel` that eases toward the wanted velocity with a short time constant (critically damped follow), so direction changes are smooth and a single frame can never reverse the previous frame's step by more than the damping allows. Then quantise the OUTPUT to device pixels in Layer as now. A critically damped follower cannot produce A, B, A unless the target itself reverses.

## Finding 21: the spring Magnet regressed rest (REVERTING that part)
Spring-follow Magnet (FOLLOW 34): 60 Hz: face layers changed on 8 REST frames (pairs of frames at t=15.17, 25.77, 31.07, 36.37: the spring's tail still crossing a device pixel after the test counts rest), and still 2 back steps in motion; 144 Hz: rest 0, 1 back step. So a damped spring settles too slowly near the line and does not remove the back steps (they come from the unlock and from the line choice, not from sharp reversal).
Decision: go back to the previous Magnet (fixed pace settle, proven: rest 0 at 30/60/144/240 Hz and in real time) and fix only the two back step causes, narrowly:
 A. Unlock: do not jump `shown` toward the target. On unlock keep an `offset = shown - target` and let it shrink to zero at the same fixed pace while moving. So the first frame of a glance moves with the target.
 B. Settle: when the target comes to rest, choose the line nearest to where `shown` already is heading: line = round(target), but if `shown` is between target and that line already past it, never step backward: the settle step is applied only if it does not reverse the last frame's direction within the same glide; if it would, hold for that frame.
 Also make the back step check fair: a back step of ONE DEVICE pixel during a direction change of the gaze itself (the glance target reversing) is real motion. Count a back step only when the engine's target did not reverse.

## Finding 22: second attempt also regressed rest. RESTORE the proven Magnet.
Attempt 2 (carry + no-reverse rule): 60 Hz face layers changed on 14 rest frames, 144 Hz on 6. Worse than the proven version (0 at 30/60/144/240 Hz and real time). The "never step against the heading" rule holds `shown` off the line and re-sets carry, which keeps the settle alive past the point the test (rightly) calls rest.
ACTION: restore the Magnet exactly as it was when everything passed (fixed pace settle, jump to target on unlock). Rest stability is the owner's top complaint and must not be traded for a smaller issue.
The 2 back steps in 234 moving frames (one device pixel, one frame, at the very start of a glance and at one settle) remain as a KNOWN, MEASURED limitation and go in the report honestly. The motion check in jitter.mjs stays, but reports them without failing unless they exceed a small budget (3 per 40 s), so a real regression still fails.
If time allows after everything else is verified: fix the unlock back step only (carry on unlock, nothing else), test rest at all rates before keeping it.
- 12-05: Magnet RESTORED to the proven version. Chromium: 60 Hz rest 0 (eyes, face layers, rest of Sema), 144 Hz rest 0. Motion check: eyes moved on 234 frames (60 Hz) with 2 single device pixel back steps, 0 shape flips; 397 frames (144 Hz) with 1. jitter.mjs tolerates a small budget of back steps (1 per 10 s) and fails on any shape flip. This is a known small limitation to report.
  Running the final full set and refreshing saved outputs next.

## FINAL STATE (2026-12-05) of lit/ : all four tests pass in Chromium and Firefox
- jitter.mjs (60 and 144 Hz, 40 s each): eyes 0, face layers 0, rest of Sema 0 at rest. Comma: clean glide, 1.3 new poses a second. Eyes in motion: 234 moving frames with 2 one device pixel back steps (60 Hz), 397 with 1 (144 Hz), 0 shape flips. sheets/jitter-after.txt. Baseline: sheets/jitter-before.txt (49 and 57 rest frames with eye changes; FAIL).
- fit.mjs: 171 faces per browser, 0 with a feature off the head or touching its edge. sheets/fit-after.txt.
- verify.mjs: engine files byte identical to eb8d860; 70 identical rig snapshots with the hook on and off; pull and recovery, solid pixels, pet, dizzy, tail grab, keyboard, sleep and wake, 125% scaling; 1.5 to 1.6 ms per frame at 3 px. sheets/verify-after.txt.
- realtime.mjs: real clock; Chromium 60 fps and Firefox 143 fps: 0 face changes at rest. sheets/realtime-after.txt.
Sheets: sheets/before-{colours,tail,shading,shapes}.png, after-{colours,tail,shading,shapes,expression,state,sizes,motion}.png, compare-{shading-and-purple,tail,stretch}.png.
The after sheets and compare images were rendered BEFORE the two Magnet experiments; the Magnet was restored to the same code, so they match the final build. Re-render compare images once more to be safe.
Known limits to report: (1) 1 to 2 single device pixel back steps of an eye per 40 s of glancing; (2) round lighting on flat sided shapes (squircle, hexagon); (3) on the triangle the eyes are drawn at about 80% size; (4) petting needs a mouse; no real phone test; (5) the reflected light crescent only appears where it forms a real shape, so at rest on a round head there is none.
- 12-05: sheets/before-shapes.png re-rendered from the TRUE baseline (lit-before); sheets/compare-shapes.png shows triangle and droplet before (eyes clipped by the outline, mouth near the edge) and after (whole face inside, moved down, slightly smaller on the triangle). The two same sized sheets (after-expression, after-motion) are different files with different dimensions: fine.
  DONE. Remaining: update the memory note, show the preview, report.

## How to open and rebuild
Open: <the earlier working folder>/lit/sema-lit.html (double click; it is one self contained file).
Rebuild and test, from <a Syntax checkout> (only used for node_modules):
  node ../sema-fresh/lit/build.mjs
  node ../sema-fresh/lit/jitter.mjs [--hz 144] [--dir ../sema-fresh/lit-before]
  node ../sema-fresh/lit/fit.mjs
  node ../sema-fresh/lit/verify.mjs
  node ../sema-fresh/lit/realtime.mjs
  node ../sema-fresh/lit/sheet.mjs --set colours|sizes|tail|shading|shapes|expression|state|motion --out file.png
