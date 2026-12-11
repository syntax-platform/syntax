# Sema Smoothness, Bug Fixes, and Parity Blueprint (SM4)

Branch: `fix/web-sema-smooth` (from `origin/next`)
Preview: `sm4-sema`

## Goal

Keep the approved pixel art faces and lit pixel silhouette while fixing two visible bugs and restoring the smooth, lively, tactile feel of the original Sema (`baseline-original`, `src/mpm2d/mascot/`). Then optimize CPU cost only if real Chromium screenshots match live rendering byte for byte.

## Part A: Root causes of the two bugs

### 1. Faces flicker 1 pixel back and forth at rest

Baseline reproduction on `web-next` (`79d8c81`) using `semafast.mjs`:
- Home hero Sema face region (90 frames): 3 A-B-A flips.
- Home hero Sema full bounding box (300 frames): 5 A-B-A flips.

Root causes confirmed in code:
1. **Half-pixel centroid knife-edge (`src/site/sema/pixel/faceStamps.ts`)**: `HeadSurface.raster` centers the head on `(span, span)` between pixel `span - 1` and pixel `span`. Any symmetric head has discrete pixel centroid `sumX / count = span - 0.5`. Calling `Math.round(sumX / count)` sits directly on the `.5` rounding boundary, so any tiny floating-point or silhouette asymmetry toggles `bodyCx` (and `bodyCy`) by 1 art pixel and straight back.
2. **Sub-art-pixel breathing shimmering the rasterized head (`src/site/sema/pixel/renderer.ts`, `bloub/face.ts`)**: During idle, `BotEngine` breathes `sy` by `+-0.005` (`0.5%`, about `0.06` art pixels on a 12-art-pixel radius). Re-rasterizing the head on the coarse art-pixel grid for a `0.06`-pixel radius change cannot show smooth breathing; it only toggles edge pixels and the specular highlight cutoff (`Math.pow(clamp(shine), 70) > 0.52`) between two shapes.
3. **Device-pixel snap without hysteresis (`src/site/sema/pixel/renderer.ts`, `Layer.show`)**: `snap(n, origin) = Math.round((n + origin) * dpr) / dpr - origin` has no hysteresis. When `driftX` / `driftY` from `BotEngine` meanders near a half-device-pixel boundary (or turns around), the whole head canvas jumps 1 device pixel sideways and back.

Fix for Part A.1:
- Quantize `Layer.show` device-pixel translation with small hysteresis (`0.18` device pixels) per layer so continuous motion glides smoothly on every device pixel while values hovering near a `.5` edge never ping-pong A-B-A.
- Anchor `bodyCx` / `bodyCy` in `placeAndStampFace` using a stable integer center (using hysteresis against the previous frame's anchor in `LitRenderer`, biased off the `.5` seam with `Math.floor(sum / count + 0.5)` only when moving past a deadzone) so the face never jumps 1 art pixel back and forth at rest.
- Stabilize idle head rasterization when deformation `M` is near identity and the body shape is a resting idle breath (quantize tiny sub-art-pixel radius jitter out of the raster while applying subtle breathing smoothly via device-pixel sprite glide), so the silhouette and specular shine stay completely stable at rest.

### 2. Broken stretch squint face

Baseline reproduction on `web-next` (`79d8c81`) using `semastretch.mjs`:
- During pull-up, the eyes switch to angry brows with half-blink squint lines, and on diagonal/sideways pulls the two eyes mismatch (one squint line, one open eye with brow) and swap between frames.
- The `><` extreme squint face never appears during interactive dragging.

Root causes confirmed in code:
1. **`><` threshold unreachable (`src/site/sema/pixel/PixelSema.tsx` vs `faceStamps.ts`)**: `PixelSema` caps `stretch` at `1 + 0.24 = 1.24`, while `placeAndStampFace` only enters `extreme` (`><`) at `stretch >= 1.26`.
2. **Asymmetric auto-blink during stretch (`src/site/sema/pixel/renderer.ts`)**: `stepFace` sets `mood` to `'gasp'`, `'scared'`, or `'strain'` while dragging. None of those three are in `skipAutoBlink`. Because `BotEngine` applies 3D yaw/pitch perspective to `f.eyes`, `eyeH0` and `eyeH1` have slightly different heights when pulled. One eye crosses the `5.2` / `9.5` blink threshold while the other does not, causing mismatched eyes that swap as the head wobbles.
3. **No hysteresis on stretch face transitions**: `isExtremeSquash` and `isTightSquash` use raw thresholds with no enter/exit hysteresis, so holding a drag near a threshold flickers between moods.

Fix for Part A.2:
- Add `'gasp'`, `'scared'`, and `'strain'` to `skipAutoBlink` (and suppress auto-blink while actively dragging/stretching) so both eyes always stay symmetric during stretch.
- Add enter/exit hysteresis for stretch squint stages so the `><` face triggers cleanly on strong stretch (e.g. enter `extreme` at `stretch >= 1.18` or `pokeY <= 0.74`, exit at `stretch < 1.14` and `pokeY > 0.78`), stays rock-solid symmetric while held, and exits cleanly on release.

## Part B: Original Sema vs Pixel Sema Inventory

Reference: `baseline-original` (`src/mpm2d/mascot/Sema.tsx`, `TopBarSema.tsx`, `bloub/`) captured from `https://syntax-platform.github.io/syntax/` vs current `src/site/sema/pixel/`.

| Behaviour | Original Sema (`baseline-original`) | Pixel Sema today (`web-next`) | Status | Plan for Part B |
| --- | --- | --- | --- | --- |
| Frame rate while visible | Runs at full display rAF (60+ fps) | Throttled at rest to `restFrameMs` (32 to 66 ms, 15 to 30 fps) | Present but stiff | Draw at full display frame rate whenever visible and moving (breathing, gazing, tail wave, spring settling); keep pause when off-screen, hidden tab, keep-alive hidden, or reduced motion. |
| Sprite gliding | Smooth continuous SVG sub-pixel motion | Moves on device pixels (`Layer.show`), but throttled cadence and quantized art-pixel head tilt (`tiltX * v.px`) cause visible stepping | Present but stiff | Glide head, tail, and ground shadow continuously on device pixels (including continuous spring-eased head tilt and idle breathing/bob) while keeping the pixel art crisp. |
| Idle breathing and bob | Continuous `breath` (`+-0.5%`), `driftX/Y`, gentle 3D gaze wander (`dYaw/dPitch/dRoll`) | Throttled to 15-30 fps; `breath` causes 1-art-pixel shimmer | Present but stiff | Keep idle bob and breathing alive at display frame rate via smooth device-pixel vertical float/bob and tail sway without shimmering the head raster. |
| Periodic blink | Natural single and occasional double blink (`BLINKS` schedule, 180 ms) | Present via `BotEngine`, but 32-66 ms rest throttle can skip the half-blink frame | Present but stiff | Full display frame rate makes every half-blink -> closed -> half-blink -> open transition crisp and smooth. |
| Gaze and cursor follow | Tracks pointer smoothly across the window (`window` `pointermove`, `span = 260`), plus `lookAt` and `nodPitchAmp` | Home Sema only follows cursor when directly hovered (`followCursor={hovered}`), otherwise locked to fixed `lookAt`; `LookController` quantizes tilt to integer art pixels | Present but stiff / limited on Home | Allow Home Sema to follow the cursor smoothly when the pointer is nearby (within rest radius, not only when directly hovered) while returning smoothly to its resting `lookAt` when the cursor leaves; ease head tilt smoothly in device pixels. |
| Pointer-down tactile squish | Immediate squash impulse `p.pokeVy -= 3.4` on `pointerDown` | Missing on `pointerDown` | Missing | Restore `p.pokeVy -= 3.4` on `pointerDown` so pressing Sema feels immediately squishy and responsive. |
| Poke / click reaction | 10 cycling reactions (`POKE_REACTIONS`), `pokeScaleY = 0.78`, `pokeVy = 5.6`, squash-and-stretch spring | Present, plus tail flick (`p.flick.v += 160`) | Fine | Keep and ensure full 60fps spring settling. |
| Drag stretch physics | `maxPull = 54` (76 with launch), `tanh(rawMag / 90)` with full 1.0 unitScale; responsive elastic tether | `maxPull = 50`, `pullGain = 0.56` feels stiff and short; `stretch` capped at `1.24` | Present but stiff | Restore responsive pull feel (`pullGain = 0.82`, `maxPull = 54`, `stretch` up to `1.28`) with the original's elastic spring (`kPos = 240/195`, `dPos = 20/12.5`) so pulling feels lively and stretchy. |
| Dynamic face during stretch | Eyes deform, widen, narrow, and shift continuously with 3D gaze and stretch | Static bitmap stamps ignore `FaceRig` pull drag (`dragX`, `dragY`), mouth open/width, and stretch stages; broken asymmetric eyes | Broken / static | Keep the hand-authored pixel faces, and make them react dynamically as you stretch: smooth progression (surprised -> wide gasp -> tense strain -> symmetric `><` tight squint), face shifts smoothly toward pull direction within safe interior, mouth opens/widens during stretch, and squint holds symmetrically without flickering. |
| Release wobble and reaction | Elastic snap-back spring (`kPos = 195, dPos = 12.5`), `pokeVy += 3.1`, mood reaction (`angry`, `sad`/`unimpressed`, `shy`) | Present, but release wobble is cut short when `handled` turns false and throttles back to `restFrameMs` | Present but stiff | Keep full display frame rate until all springs (drag, poke, tail, flick, grab, look) settle; restore bouncy release wobble. |
| Tail physics | 3D comma follow-through (`k = 190, d = 15`), attitude springs (`k = 125/135`), choreography | Present, plus interactive tail grab and flick | Fine (stiff at rest cadence) | Runs at full display frame rate while moving; smooth continuous glide. |
| Hover reaction | Home Sema switches to `curious` on hover; Profile avatar switches to `happy` on hover | Present, with no gentle hover spring pop | Present | Add a subtle tactile hover perk (gentle spring nudge) when hovered so Sema feels aware of the cursor. |
| State changes | `pokeScaleY = 0.91`, `pokeVy = 3.3` pop on expression/state/shape/tail change; all 16 bloub states (`wink`, `checkbox`, `notify`, `thinking`, etc.) | Present | Fine | Keep as is at full display frame rate. |
| Off-screen / hidden / reduced motion | Original only checked `document.hidden` | Pauses via `IntersectionObserver`, `usePageVisible()`, `document.hidden`, and `prefers-reduced-motion` | Fine (must preserve) | Strictly preserve all pause rules from `_perf-rules.md`. |

## Part C: Speed without compromise

After Parts A and B are complete and verified:
1. Measure Sema's CPU cost at 60 fps on Home at 4x CPU throttling (and via `vitest bench`).
2. Optimize only pure redundant work (for example: skipping `HeadSurface.raster` and `HeadSurface.paint` when the raster inputs are unchanged; reusing `Int16Array` / `Art` buffers in `drawTail` and `drawGround` instead of allocating per frame; caching `rgba` / avoiding per-pixel string hashing; skipping `putImageData` when the bitmap did not change and only updating CSS `transform` for pure device-pixel glide).
3. Proof gate: capture at least 200 frames in real Chromium across idle, gaze, and stretch comparing the live unoptimized path against the optimized path **byte for byte**. If any pixel differs, do not ship that optimization.

## Verification Gates

1. Zero A-B-A flips over 300 frames for every Sema at rest on Home (hero and lead), Library, Profile, Onboarding, and `#/dev/sema`.
2. Symmetric, stable `><` stretch squint strip (pull, hold, release).
3. Side-by-side frame strips (16 ms grid) of original Sema vs new pixel Sema for idle, cursor follow, poke, and stretch/release at 390x844 and 1440x900.
4. Scroll trace before and after on Home and Profile at 390x844 and 1440x900 with 4x CPU throttling: Paint stays near 0 ms/s while scrolling.
5. `npx tsc -b`, `npx vitest run`, and samples build (`VITE_SYNTAX_SAMPLES=1 VITE_SYNTAX_CHANNEL=dev VITE_BASE=./ npm run build`) all pass cleanly.

## S11. Smooth looks and whole faces

On Home, Chromium delivered 60 animation callbacks per second both before E1 (`0fe7fe7`) and after E1. On the same hover circle the eyes changed 3.8 times a second before E1 and 2.1 times a second after it, with a larger average step. Keep each animation callback and restore finer steps for gaze and blinks. Use a pointer dead zone and a coarser turn for the mouth and cheeks so small movements on Home can move the eyes by themselves.

Anchor face cells to the resting head centre. Use its silhouette for close-to-centre placement, with the same edge cleanup as the live head and a one-cell margin around the features. A whole mouth can shift, narrow, or turn back toward the front to fit. At the smallest full sizes, give the head enough area for the face while keeping two CSS pixels per art cell. Use a compact stroke or smaller lashes where space is tight. Check for both eyes and a visible, whole mouth during the blink and look sweep, including the smooth rim in the profile button.

Document the component at `Sema` and use the same size list for the margin sweep and the developer gallery. The gallery shows settled samples so neighbouring sizes and expressions can be compared at once. The stage remains the live place to try motion.
