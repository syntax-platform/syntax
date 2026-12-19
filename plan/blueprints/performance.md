# Blueprint: speed

The owner asked for a site "over 5 times faster, way smoother, no compromises on visuals" (2026-12-19). This is the plan the speed work follows, and what each kept change does. Decision N109.

## The rules every change keeps

- N41 holds: only `transform` and `opacity` move; nothing loops off screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops.
- Nothing the person sees changes. A change that saves time by drawing less, or later, must look the same at rest.
- A page's code is fetched when the person is likely to need it, never all at the start.

## Kept so far

| Change | Where | Why |
|---|---|---|
| Create's file is fetched when its pop-up opens, not in the first quiet moment of every visit | `src/site/SiteApp.tsx`, `pagesToPreload` | It holds the maths engine, about 1.8 MB compressed, and most visits never open Create. The pop-up's own opening gives it the time to arrive. |
| Home's moving places use the lazily loaded motion engine (`m`, not `motion`) | `src/site/home/HomeBoard.tsx` | The engine is loaded after the first paint by `LazyMotion` in `src/main.tsx`; `motion` would pull it into the first screen. |
| No pixel picture paints more often than the one being looked at | `src/site/pixelCards/pixelClock.ts` | The others took one turn every frame, so one or two cards alone on screen, or a 120 Hz phone, painted at the screen's full rate. Now each gets at most one turn every 50 ms. |
| Profile's orbit stops when scrolled out of sight | `src/site/profile/ProfileOrbit.tsx` | N41: nothing loops off screen. It is drawn again the moment it returns. |

## Not done yet

The first run stopped at a usage limit before it measured anything. Still owed: a before and after table (first paint, time until a tap answers, frames while scrolling at 4x CPU slowdown, the size of the first download), and the next changes that table points to.
