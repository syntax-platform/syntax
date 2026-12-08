# Sema renderer speed

SP1 reduces the work to draw each visible frame while preserving the existing pixel art and rig. It covers the private raster work in `src/site/sema/pixel/`. The canvas layers, renderer API, pose sampling and frame scheduling keep their existing contracts.

- `src/site/__tests__/sema-renderer-frames.ts` supplies fixed rig frames and detached canvas sinks to both checks. `makeSemaFrames(size, variant)` builds inputs without timing the rig. `makeSemaCanvasSink()` provides the canvas and records its last image.
- `src/site/__tests__/sema-renderer.test.ts` hashes the dimensions, position and RGBA pixels of each layer through `LitRenderer.draw` and snapshots the hashes before changes to the renderer.
- `src/site/sema/pixel/sema-renderer.bench.ts` times warmed draws per size and variant using the same sequence. The sink takes the place of the browser canvas upload.

Keep the center and four offset samples at their existing coordinates. First avoid shading pixels outside a conservative body bound. Reuse exact values between operations and use scalar work and reusable scratch storage in the hot loops where measured useful. Keep the public offscreen results independently owned. A cache, if used, is bounded to the renderer and matches every input of the part it caches. Shape, size, stretch, color and alpha can change independently.

Taking slopes from neighboring art cells changes their distance and direction under deformation. Using a coarse angle lookup changes radius interpolation near silhouette and tone boundaries. Exact sampling keeps the existing pixels and supports the same unbounded combination of pose and look.

Check both body and face at 24, 32, 48, 64, 96 and 128 px and include larger frames. Check mood changes, deformation, asymmetric look, tint, faded pixels and blinks. The comparison point is the renderer on `next` before SP1. Measure full draws in Node and Home and Profile scroll traces in Chromium at both requested sizes. This uses Syntax's existing Sema art and code.
