# Trial: Sema, lit pixel art

Throwaway code (plan/PROCESS.md, section 5). This branch is never merged into `next`, and nothing is copied from it into kept code. It exists so the owner can open a reworked Sema and compare it with the earlier one.

It reads the original's Sema unchanged, in place, from `src/mpm2d/mascot/`. That engine is adapted from jeremy-prt/bloub, MIT licence: see `LICENSE.bloub` in this folder. Everything drawn on top of it here is our own work.

## What is here

| Path | What it is |
|---|---|
| `lit/` | The rework. `study.tsx` is the preview page, `renderer.ts`, `art.ts`, `shade.ts`, `tail.ts`, `face.ts`, `fit.ts` and `math.ts` draw Sema, and `build.mjs` makes `sema-lit.html`, one self-contained page. |
| `lit-before/` | The version before the rework, kept so every test can be run on both. |
| `lit/NOTES.md` | The builder's working log, as it was written. Its paths are from before the move to this branch. |
| `sheets/` | Before and after contact sheets, and the saved output of each test. |

## Build and test

From the root of this checkout, after `npm ci`:

```
node trial/sema/lit/build.mjs
node trial/sema/lit-before/build.mjs
```

The tests need Playwright and `pngjs`, which the original does not install. Point `SEMA_TOOLS` at the `package.json` of any folder that has both:

```
SEMA_TOOLS=/path/to/tools/package.json node trial/sema/lit/jitter.mjs            # eyes steady at rest, 60 Hz
SEMA_TOOLS=... node trial/sema/lit/jitter.mjs --hz 144
SEMA_TOOLS=... node trial/sema/lit/jitter.mjs --dir trial/sema/lit-before        # must fail
SEMA_TOOLS=... node trial/sema/lit/fit.mjs                                       # faces stay on every head shape
SEMA_TOOLS=... node trial/sema/lit/verify.mjs                                    # interactions, both browsers
SEMA_TOOLS=... node trial/sema/lit/realtime.mjs                                  # steady at the browser's own frame rate
SEMA_TOOLS=... node trial/sema/lit/sheet.mjs --set tail --out out.png            # a contact sheet
```

## What is not finished

- When a glance starts or stops, an eye can step back one pixel for a single frame, about twice in 40 seconds.
- Heads with flat sides (squircle, hexagon) are lit as if they were round. On the triangle the eyes are drawn smaller.
- Petting needs a mouse. Nothing was tried on a real phone.
- No agent other than the builder has judged how it looks.
