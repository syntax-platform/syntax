# Sema turn and course loading

The whole semicolon turns with the face attached to its head. A slow course route gives the learner visible feedback while the page loads.

- In `src/site/sema/pixel/renderer.ts`, keep the approved renderer for zero yaw and pitch. For an angled pose, use its front body mask to stamp the existing face into a texture, and pass the outline and comma to `turnRaster.ts`.
- `TurnRaster` builds a reusable head mesh from the measured outline's angular radii and depth. It transforms the head and tail around the same pivot. Rasterize the frontmost surface of each onto one art grid, sample the face texture on the front half, and choose the nearer surface where the head and tail overlap. Use the same art palette and presentation layer as the front frame.
- `turn.ts` defines `SemaRotation`, `SemaMove`, and the two motion curves. The expressive turn crosses profile at 230 ms and 570 ms and settles at 1,050 ms. The loading turn eases through one revolution, then breathes with a two-second transform cycle. `PixelSema` plays the moves from a still rig pose and suspends them outside the viewport, in hidden tabs and panes, and under reduced motion. Manual angles remain available as still poses.
- In `lazyPage.ts`, a route can supply a component that receives its pending state. `CourseLoading.tsx` reserves space immediately and starts the move only after 200 ms. Ready content appears immediately while the loader fades for 200 ms. A route change unmounts it, and Skip animation stops the move while the request continues. Reduced motion displays a still and clears it immediately on readiness. Keep the lazy page's existing retry and logging.
- On the Sema bench, Turn offers a size tier, two angles and both named moves. Only one turn preview plays at a time.

The front pose is checked by the existing pixel hashes. Tests cover the back and profile, motion timing, and fast, slow, Ready, Back and Skip cases. Chromium measures the full turn callback and scroll paint at 4x slowdown.

A sprite sequence would need separate artwork for angles and sizes. A general 3D engine would duplicate the renderer and add a runtime. The existing art grid and a small depth buffer keep the front and expression art in one place. Timing follows OB1 measurements. The art and code come from Syntax.
