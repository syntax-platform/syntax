# Blueprint: Sema's face

**For:** laying out Sema's face (two eyes, a mouth, two cheeks) in whole pixels and seating it on any head shape, so that no expression, glance, blink, squash or head shape can make a part touch another part, fall off the head or be cut. **Not for:** the body's light (`shade.ts`), the motion engine (`bloub/`), or choosing which mood to show (`face.ts`, `faceState.ts`).

Design and reasons: `plan/design/sema.md`, section 6. Decision N112.

## Files

| File | Why it exists |
|---|---|
| `src/site/sema/pixel/faceSprites.ts` | The drawings: each part as a list of pixels round its own corner, knowing nothing of where it goes, and the colouring of eyes and mouth. |
| `src/site/sema/pixel/faceLayout.ts` | Where the parts go: the stencil, and the seat on the head. |
| `src/site/__tests__/sema-face-layout.test.ts` | The proof over thousands of poses. |

`renderer.ts` calls `seatFace` once per face state (`drawFace`) and caches the result by `faceKey`. Nothing else may import `faceLayout.ts`.

## Exports

`faceSprites.ts`, in this order: `Cell`, `Ink`, `InkCell`; `eyeSprite(w, h, slope, shut, flick): Cell[]`; `lashSprite(w, arch): Cell[]`; `closedMouth(w, rise, step): Cell[]`; `openMouth(w, h, smiling): Cell[]`; `inkEyes(eyes: Cell[][]): InkCell[][]`; `inkMouth(cells, tongue): InkCell[]`.

`faceLayout.ts`, in this order: `FacePose` (across, eyes `{w, h, tilt, shut}[]`, spread, roll, happy, mouth `{width, curve, open, skew}`, blush, scaleX, scaleY); `Face` (eyes, mouth, cheeks as pairs best first); `composeFace(pose, size): Face`; `Room` (the head's pixels and how deep inside its edge each one is); `SeatedFace`; `seatFace(pose, want, room): SeatedFace | null`.

## Key lines

`composeFace`, around (0, 0), the middle of the eyes:
1. Each eye's width and height in whole pixels, at least 3. Its tilt becomes a lid slope in whole rows.
2. Across: eye, gap, eye. The gap is at least 2. The run's middle is the face's middle. A roll lifts one eye.
3. Each eye is an open eye with its lid down by quarters, or a lash when too little is left open. Both eyes shut together. Lashes reach one pixel past the eye as a pair: in when both lids frown, out when both are lowered, otherwise none.
4. `inkEyes` puts one shine at the same place in both eyes measured from under each lid, only where dark wraps it on all four sides, and a violet iris at the foot. No shine fits in both, then none in either.
5. The mouth has the run's parity, so it sits exactly in the middle, one row under the open eyes' foot (it tucks between them only if it is 2 narrower than the gap). The foot of the OPEN eyes is used, so a blink never moves the mouth.
6. Cheeks: 3 by 2, then 2 by 2, under each outer corner, stepping inward, each a clear pixel from the mouth. Always a pair.

`seatFace`:
1. For each size from 1 down to .36, the pixels the face may ever use are the mouth plus the eyes at every pair of lid positions (5 by 5).
2. The nearest whole-pixel move (reach 20) where all of them are at least one pixel inside the edge, preferring two where it costs at most 1.5 pixels more.
3. The largest size that also has room to look a pixel each way wins; otherwise the largest that fits at all. None: no face.
4. Cheeks: the first pair whose both cheeks fit, or none.

Edge cases: a tiny head returns null and draws no face; an eye of width 3 has square corners; a mouth under 3 wide is never made.

## Depends on

`math.ts` (`clamp`). May be used by `renderer.ts` only.

## Tests

`sema-face-layout.test.ts`: thousands of seeded random poses (heads 12 to 40 pixels across, every eye size, tilt, lid, roll, mouth, squash and stretch) on round and pointed heads; no two parts touch, the mouth stays in the middle and still through a blink, no part is on or off the head's edge, a blink never moves the mouth or the cheeks, and a glance never changes the size. `sema-eye-paint` checks the one shine. Also `sema-face-expressions`, `sema-stretch-face`, `sema-face-glitch`, and the 16 saved pictures in `sema-renderer`.

## Other ways, and why not

1. **Draw each part where the engine's 3D gaze puts it, then repair** (the code this replaces): every repair (cut a column, push an eye, drop a cheek) made a new case, and each case found a new way to fail on some head. Placing one whole stencil has no cases.
2. **Hand drawn face sprites per mood and size**: perfect pictures, but a table of hundreds that must be redrawn for each new mood or head, and nothing moves between them.

## Must match

The owner's tuned motion: the blink timing, the glance and the moods' names and order are unchanged. Proved by the film strips and the real screens beside the version before (`plan/design/sema.md`).

## From the product study

Nothing.
