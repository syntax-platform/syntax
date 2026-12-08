# Sema renderer speed

SP1 reduces the work to draw each visible frame while preserving the existing pixel art and rig. It covers the private raster work in `src/site/sema/pixel/`. The canvas layers, renderer API, pose sampling and frame scheduling keep their existing contracts.

- `src/site/__tests__/sema-renderer-frames.ts` supplies fixed rig frames and detached canvas sinks to both checks. `makeSemaFrames(size, variant)` builds inputs without timing the rig. `makeSemaCanvasSink()` provides the canvas and records its last image.
- `src/site/__tests__/sema-renderer.test.ts` hashes the dimensions, position and RGBA pixels of each layer through `LitRenderer.draw` and snapshots the hashes before changes to the renderer.
- `src/site/sema/pixel/sema-renderer.bench.ts` times warmed draws per size and variant using the same sequence. The sink takes the place of the browser canvas upload.

Parse the current head outline once and measure its center and radii. `HeadSurface` in `renderer.ts` keeps the last shade grid and matching body paint. It compares the outline, grid scale, inverse deformation, notch shape, body visibility and tail shading inputs before sharing a shade grid. Palette, alpha and outline settings determine when to paint it again. Cheeks, decorations and the current pose of the face are painted on a fresh art grid. The offscreen API returns independently owned masks.

Keep the center and four offset samples at their existing coordinates. Reject cells outside the head's projected bounds. `tail.ts` precomputes the fixed spine samples, and the renderer culls the tail's projected bounds and rows. `tubeAt` receives reusable index and depth buffers so the second pass visits only balls hit in the first pass, in the same order.

`faceStamps.ts` reuses the erosion mask and tests integer translations of one face layout. `shade.ts` and `art.ts` replace per-cell allocations in outline and cleanup. Each renderer layer keeps one canvas-sized RGBA buffer. `Art.put` accepts that buffer and its previous art as optional arguments so it can skip an upload when all pixels match. Other callers can still pass the context alone.

Taking slopes from neighboring art cells changes their distance and direction under deformation. Using a coarse angle lookup changes radius interpolation near silhouette and tone boundaries. Exact sampling keeps the existing pixels and supports the same unbounded combination of pose and look.

Check both body and face at 24, 32, 48, 64, 96 and 128 px and include larger frames. Check mood changes, deformation, asymmetric look, tint, faded pixels and blinks. The comparison point is the renderer on `next` before SP1. Measure full draws in Node and Home and Profile scroll traces in Chromium at both requested sizes. This uses Syntax's existing Sema art and code.
