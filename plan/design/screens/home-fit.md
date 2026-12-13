# Home at a desk: one screen, and tiles you press

Owner, 2026-12-13. Two rulings: Home should fit the desktop screen without scrolling, like a dashboard, shrinking only within limits and scrolling when it still does not fit; and a course tile under the pointer should feel like a raised key with a finger on it, with its base still. The trial is the branch `trial/home-hover`. This file is the plan the kept change follows.

## 1. The fit

From 1024px wide, everything on the Board is measured in one length, `--u`. It is 1px when the window has room. When the window is lower it shrinks so the whole Board still fits:

`--u = (window height - bar - space above - space below) / 792`, never more than 1px and never less than 0.64px.

792 is the Board's whole height at full size. The length is written in rem, so a person who asks their browser for larger words gets a larger Board, which then scrolls sooner.

| What | Rule | Full size | Least |
|---|---|---|---|
| Lead card, course tiles | Height in `--u`. The Board is at most 1320 `--u` wide, so a low window makes the Board narrower and the pieces keep their shape. At most a fifth wider for their height than at full size | lead 441, tile 208 high | lead 295, tile 137 at 1280x620 |
| Ring | in `--u`, but never smaller than its longest name needs in the middle (the shared ring grows by itself, up to 1.3 times) | 144 | 100, or 130 with "Computing" |
| List beside the ring | one line a subject, name and number. Six lines, the most there can be, are no taller than the ring | 24 a line | 21 |
| Welcome and Your Progress in a window under 800 high | 14 `--u` above and below their words, and 8 `--u` under the progress title, so the ring keeps its size | 24 and 16 | 9 and 5 |
| Gaps and the space inside a tab | in `--u` | 24 | 15 |
| Space above and below the Board | 2.6% and 3% of the window's height | 32 and 48 | 12 and 16 |
| Welcome, lead title | in `--u` | 28 and 35 | 20 and 25 |
| Section titles | in `--u` | 22 | 17 |
| Course names | in `--u` | 16 | 14 |
| Body words | in `--u` | 15 | 13 |
| Quiet lines | in `--u` | 13 | 12 |
| A tile's floor, where its words stand | 49% of the tile, never under 82px, so a name of two lines always fits. The picture takes what is left | 102 | 82 |
| Sema | two drawn sizes, never in between, because it is pixel art | 88 | 64 in a window under 800 high |
| "Lessons finished by subject" | left out in a window under 700 high. The ring says "lessons" | shown | gone |
| Corner radius, lines, the 6px side of a key, the bar | do not change | | |

Below the least length, Home scrolls like any page. It never shrinks further, hides a course or cuts a word. Under 1024px wide, and on a phone, nothing here applies.

A window wider than the Board does not make it larger: at 1920x1080 the Board is at full size and lines up with the bar.

### What was measured

No vertical or sideways scroll and no cut word, in Chromium and Firefox, light and dark: 1280x720, 1366x768, 1440x900, 1536x864, 1920x1080, and each 100px shorter. At 1280x520 it scrolls by 85px, as meant.

Two things can still make it scroll by their own height: a notice strip under the bar, and an island an extension adds.

## 2. The press

One part, `PressFace` in `src/site/ui/key/`, because no other folder draws a raised edge. The lead card, the course tiles and Add a Course use it. Course tiles elsewhere follow.

- The base never moves. It is the key's side, 6px deep, and it stands behind the whole face.
- **Two feels, chosen by the owner** on 2026-12-13 after trying three with their own mouse. The lead card leans ("as before"). The course tiles and Add a Course are ready to press. Both tip while held ("press to tilt"), which the owner asked for on top.
- **Ready to press (tiles).** A resting mouse lifts the face 0.8px and makes it glint, a quiet sign it can be pressed. Nothing leans.
- **Lean (the lead card).** A resting mouse is a finger on the face. The middle goes in 1.5px, the edge nearest the pointer more, and the edge across from it stays where it was, so nothing rises. A face wider than 260px moves less, in proportion, so the lead's near edge goes in about 1px. It follows the pointer closely and without a bounce. The owner found 2.6px "way too intense" and 0.9px reduced too much.
- **A sweep rests lighter (lean only).** A pointer moving fast across the face presses it about half as far: from 0.3 pixels a millisecond the dent gets shallower, and from 1.5 it is half. Speed is smoothed over about 80ms, the depth follows on a spring and never jumps, and 120ms after the pointer stops it sinks back to full depth.
- **Held down (both).** The face sinks 3px and tips toward the finger, its near edge up to about 1.6px further (less on a wide face) and the far edge as much less. It never rises and never goes past the side. Sliding the finger while holding moves the tip with a little weight: it trails the pointer and settles with no wobble. On the lead the lean turns into the held tip as one movement, and back on release. A link held and moved is not dragged away.
- **Light shows the tip, not a spot.** One slope of light lies over the face: up to 26% black where the face has gone in, up to 10% white where it turns to the light. Its middle is past the pointer, outside the face near an edge, so nobody sees a dark circle on the cursor. In the exact middle the face goes in level and the slope is a third as strong. The stops follow a curve and carry a fine grain, because the eye sees rings in a plain gradient this faint.
- **The glint.** A soft slanted band, 8% white, slides across the face the other way from the pointer.
- **The name** (`PressName`) is underlined under the pointer. Its letters rest at 88% white (93% on the lead), and where the glint passes they and the line are fully white. It has no glow. The underline stays inside the row of text: below it, the box that cuts a long name after two rows cut the line off, so it came and went as the tile tipped.
- The lead's words stand on the lightest part of the card, so the light on it is at 40% (`--press-lit`). Every word keeps at least 4.5 to 1 against the face behind it at nine pointer places, light and dark.
- Enter and Space press the middle, level.
- The picture moves with the face, never by itself. No light comes up behind it.
- Touch has no resting finger: the tip starts where the finger lands. With reduced motion nothing leans or tips, and the press is instant.
- The tile is measured once, when the pointer comes in, so moving the pointer or scrolling reads no layout.

## 3. Conformance

| # | What a person sees | Check |
|---|---|---|
| 1 | Home has no scrollbar at the ten sizes above | measure in both browsers, both themes |
| 2 | Every word is whole at all ten, and none is under 12px | same run |
| 3 | At 1440x900 Home looks as it did at full size | side by side |
| 4 | Under a pointer resting on the lead, the far corner stays within half a pixel of its place | nine pointer places |
| 5 | Every word on a card is at least 4.5 to 1 against what is behind it, wherever the pointer is | nine pointer places, light and dark |
| 6 | The underline is whole, wherever the pointer is | enlarged pictures at 1366x768 |
| 7 | No rings in the shade | pictures with the contrast raised nine times |
| 8 | The base does not move during hover, press or release | same run |
| 9 | On the lead, a fast sweep goes in about half as far as a slow drift, and both come back to the same depth when the pointer stops | measured, both browsers |
| 10 | Held, no corner rises or goes past the side, and on the lead no corner moves more than about 1.5px in one frame between leaning, held and released | measured, both browsers |
| 11 | With reduced motion the tiles stay flat | run with reduced motion |
| 12 | Phone and tablet layouts are unchanged | pictures at 390 and 800 |

## 4. Pull requests

In this order, each on the one before:

1. This plan and the blueprint of `PressFace` ([press-face.md](../../blueprints/press-face.md)): #402.
2. `PressFace` and `PressName`, with their test and their place in the parts gallery: #403.
3. Home: the lead, course tiles and Add a Course on `PressFace`, and the fit ([home-board.md](../../blueprints/home-board.md)).
4. The Library's tiles on `PressFace`, with their own plan.
