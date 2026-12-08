# Sema idle cycle cache

SP3 lowers Sema's main-thread cost at rest on Home and when Home resumes after a tab switch, while keeping every frame pixel identical to the existing `LitRenderer` output.

## Baseline measurements

Measured on the Stable channel build of `next` (`st-next`) at 1440x900 with 4x CPU throttling:

- At rest on desktop Home (`idleprof.mjs`, 3 s window): top self-time functions are all Sema (`raster` 119 ms, `drawTail` 60 ms, `BotEngine.sample` and helpers 54 ms + 25 ms, `show`/`put`/`putImageData` 43 ms, plus cleanup and shading). Total Sema main-thread time is ~500 to 600 ms per 3 s.
- Warm Profile to Home (`swtest.mjs`, 6 runs, longest task): `58 68 68 69 83 93` ms (only 1 of 6 runs under 60 ms). Two factors stack on the switch: `PixelSema` synchronously invokes `tick(lastTs)` inside `useLayoutEffect` during the React commit when `pageVisible` flips from `false` to `true`, so both `HomeSema` (88 px) and `LeadSema` (52 px) rasterize live inside the tab-switch task.
- Scroll trace Paint (`devtools.timeline`, 4x CPU): 1440x900 Home 3.58 ms/s (9.88 ms over 2.76 s), 390x844 Home 5.35 ms/s (13.17 ms over 2.46 s).

## Approaches compared

We measured three approaches on `HomeSema` (88 px, `restFrameMs = 32`) and `LeadSema` (52 px, `restFrameMs = 42`) over a 4.654 s idle window (one full tail sway period, 145 frames at 88 px and 111 frames at 52 px):

1. **Periodic idle cycle cache with deduplicated layer bitmaps (chosen)**
   - Capture one periodic idle cycle (`4.654 s`, one full tail sway period including a natural blink) per `(size, variant, showTail, expression, shape, tail, skin, dark, lookAt)` lazily, one frame per rest tick, using the untouched `LitRenderer.draw`.
   - Deduplicate identical layer bitmaps within each cycle. Measured unique bitmaps per cycle:
     - 88 px (`HomeSema`): 10 unique head bitmaps, 67 unique hook bitmaps, 1 unique ground bitmap out of 145 frames. Memory drops from 1,679 KB raw to **261 KB** deduplicated (6.4x smaller).
     - 52 px (`LeadSema`): 14 unique head bitmaps, 89 unique hook bitmaps, 1 unique ground bitmap out of 111 frames. Memory drops from 1,807 KB raw to **462 KB** deduplicated (3.9x smaller).
   - Once a cycle is filled, playback skips `BotEngine.sample`, `HeadSurface.raster`, `drawTail`, `drawHead`, `drawGround`, and `putImageData` completely. If a layer's bitmap reference matches the previous displayed frame (82% of head frames and 99% of ground frames at 88 px), even `drawImage` is skipped and only `style.transform` updates when its snapped pixel coordinate changes.
   - Temporary capture engines and dedup byte buffers are released as soon as the cycle completes. A module-level LRU cache bounds total memory to 8 cycles and 6 MB, releasing canvas backing stores on eviction.
   - Deferring the initial live tick out of `useLayoutEffect` into `requestAnimationFrame` when no cached frame is ready keeps the Profile to Home commit task free of Sema rasterization, while cached resumes blit immediately with `drawImage`.

2. **Live rendering with change detection (skipping raster when pixel output does not change)**
   - Measured frame-to-frame changes over 4.654 s: head pixels change on 18% of frames at 88 px (30% at 52 px), and hook pixels change on **50% of frames at 88 px (80% at 52 px)**.
   - Even with perfect change prediction, `BotEngine.sample` still runs every tick and `drawTail` still runs on 50% to 80% of frames. That yields less than a 2x reduction at rest (missing the 3x gate) and zero reduction on resume.

3. **Lower idle frame rate (e.g. 10 fps instead of 30 fps)**
   - Cutting 30 fps to 10 fps gives at most a 3x reduction at rest (borderline on the gate), visibly reduces tail smoothness on larger Semas, and does nothing to reduce the first-frame resume cost on Profile to Home.

The periodic idle cycle cache is the only approach that clears both the 3x rest gate (by more than an order of magnitude) and the 60 ms resume gate while keeping every displayed frame pixel identical to `LitRenderer.draw` at the existing frame rate.

## Architecture and contracts

- `src/site/sema/pixel/renderer.ts`:
  - `LitRenderer.draw` and `Layer.show` keep their exact raster and placement output (`src/site/__tests__/sema-renderer.test.ts` and its snapshot stay unchanged).
  - `Layer` exposes its last unsnapped top-left placement (`tx`, `ty`) and dimensions so the idle cache can replay `snap(tx, left)` / `snap(ty, top)` for any element position and `dpr` without including `left`, `top`, or `dpr` in the cache key.
- `src/site/sema/pixel/idleCache.ts`:
  - Defines the periodic idle cycle cache (`SemaIdleCache`), cache key, lazy per-frame capture via `LitRenderer.draw`, FNV-1a + exact-byte layer bitmap deduplication, LRU eviction (max 8 cycles, max 6 MB), and `drawImage` playback helper.
  - Also stores one representative rest `balls` array per cycle so tail hit-testing (`isOverTail`) works immediately when the user clicks or drags a cached Sema.
- `src/site/sema/pixel/PixelSema.tsx`:
  - Uses the idle cache only when Sema is settled at rest: `state === 'idle'`, no drag/tail-grab/reaction/extraFace/cursor-follow/attention/speak/stretch-preset/lidOverride/rotation/move, `!reducedMotion`, and all physics/look/face springs settled.
  - Any interaction or prop change transitions cleanly back to live rendering from the last displayed cycle clock with no visual jump.
  - On resume (`pageVisible` becoming `true` while `!still`), blits from cache immediately if frame 0 is cached, or schedules `requestAnimationFrame` instead of synchronously rasterizing inside `useLayoutEffect`.
  - Reduced motion, hidden tabs, off-screen Semas (`IntersectionObserver`), course loader turns (`move`), onboarding, and `#/dev/sema` keep their existing behavior.

## Verification

- `src/site/__tests__/sema-renderer.test.ts` and its snapshot remain unchanged.
- New test `src/site/__tests__/sema-idle-cache.test.ts` verifies that cached playback produces bit-for-bit identical RGBA pixels, canvas sizes, and CSS transforms to live `LitRenderer.draw` for sampled frames across sizes, variants, looks, expressions, and light/dark themes, and tests LRU eviction.
- Measure on a Stable build (`VITE_SYNTAX_CHANNEL=stable`) and a samples Dev build (`VITE_SYNTAX_SAMPLES=1 VITE_SYNTAX_CHANNEL=dev`):
  - `idleprof.mjs` at 1440x900, 4x CPU: at least 3x lower Sema main-thread time.
  - `swtest.mjs` at 1440x900, 4x CPU, 6 runs: longest task under 60 ms in at least 5 of 6 runs.
  - Scroll Paint trace at 1440x900 and 390x844, 4x CPU: Paint stays near 0 ms/s.
  - Check phone, course loader turn (SM3a), onboarding (SM3b), and `#/dev/sema`.
