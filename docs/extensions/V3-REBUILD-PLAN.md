# Syntax Ecosystem & Libraries Rebuild Plan (V3)

This document records the architecture and versioned phase plan for rebuilding Syntax's extension platform, official UI/Math/Draw libraries, authoring CLI, Storybook, and documentation around real multi-file codebases rather than single-file toy demos.

## Core Design Principles

1. **Deep Modules, Simple Low-Level Foundations**: Hide hard engineering (pointer physics, label layout, stroke rendering, video playback state, service worker byte-range streaming, lifecycle disposal) inside clean, focused packages so course and tool authors compose small, obvious primitives.
2. **Real Codebases, Zero Security Theater**: Mods and courses are real Vite + React + TypeScript projects packed into self-contained `.syntax` ZIP archives (JS, real CSS with `@keyframes`/`@font-face`/`@layer`, images, SVGs, fonts, videos, audio). Core protects against **bugs and data corruption** (error boundaries, tracked automatic cleanup on disable/reload, namespaced storage, Safe Mode recovery), not artificial sandbox locks or hardcoded GitHub commit pin allowlists.
3. **Direct Upload Without GitHub**: Anyone can drag-and-drop a `.syntax` file straight into Syntax (stored locally in scope-isolated IndexedDB), install from any HTTPS URL (redirects supported), or connect a live `syntax dev` local server with instant reload.
4. **Generic, Extensible Official Libraries**: Extract and massively overhaul the real Brilliant-grade UI, physics graphing engine, video walkthrough player, and drawing canvas into a separate monorepo (`syntax-platform/syntax-sdks`) with zero course-specific coupling, zero `localStorage` leaks, and full light (`#FFFFFF`) + warm-charcoal dark (`#141414`/`#1C1C1C`) accessibility.
5. **Real Proof, Not Toy Demos**: The real, full MPM2D Analytic Geometry course (CoursePath, GeoLessonPlayer, BrilliantGraph, CompactExploration, MathInput, SequenceBuilder, WorkedSteps, ExplanationModal, WalkthroughPlayer, and optional `@syntax/draw` scratchpad) is the acceptance proof for the entire system.

## Repository Boundaries

| Repository | Responsibility |
| --- | --- |
| `syntax-platform/syntax-sdks` | Official library monorepo (`@syntax/sdk`, `@syntax/ui`, `@syntax/ui/math`, `@syntax/draw`, `@syntax/vite-plugin`, `@syntax/cli`, and flagship Storybook 10 deployed on GitHub Pages). Distributed as immutable pre-built `.tgz` tarballs on public GitHub Releases so `npm ci` works on Windows and CI without auth. |
| `syntax-platform/syntax` | Core web platform shell, Clerk auth/sync, Library, unified Mods & Courses manager (`.syntax` upload, URL install, `syntax dev` SSE connect), Mod Runtime v3 (Import Map + Host Bridge + Service Worker VFS + Blob fallback), and Fumadocs site (`docs-site/`). |
| `syntax-platform/syntax-official-extensions` | First-party courses and mods built with `syntax-sdks` and packed into `.syntax` bundles, starting with the original MPM2D Analytic Geometry course. |

### Explicit Scope Exclusions
- **`@syntax/ui/code`**: Deferred until a dedicated code-learning system is designed.
- **Formula Playbook**: Excluded.
- **Premature theming system (`Warm Paper Theme`)**: Excluded.
- **"Pen Studio"**: Retired and replaced by the completely rethought, generic, zero-tldraw `@syntax/draw` library.

## Versioned Phase Plan

| Phase | Target | Deliverables and verification | Status |
| --- | --- | --- | --- |
| 0 | SDK foundation | npm workspaces, release packer, API v3 manifest, mod context, slots, and services. | Local build and unit tests pass. |
| 1 | `@syntax/ui` | Generic learning components, Sema, and the native video walkthrough. Verify theme changes during play and pause, and playback after viewing the text summary. | Local package and Chromium tests pass. |
| 2 | `@syntax/ui/math`, `@syntax/draw` | Coordinate graph, math rendering and grading, drawing engine, drawing workspace, split pane, and SVG and PNG export. Gate includes a 15 KiB gzip draw target. | Local tests pass. Full draw entry remains above target. |
| 3 | Storybook 10 | Build and deploy the SDK stories with the real graph, Manim walkthrough, and drawing fixtures. | Static build and browser tests pass. [Storybook](https://syntax-platform.github.io/syntax-sdks/) serves the public story index. |
| 4 | SDK release `v0.3.0` | Vite plugin and CLI with `create`, `dev`, `pack`, and `check`. Publish immutable package tarballs. | Clean project, lazy chunk and assets, ZIP validation, and live rebuild pass. Five tarballs published in the [immutable SDK release](https://github.com/syntax-platform/syntax-sdks/releases/tag/v0.3.0). |
| 5 | Core runtime | Base-aware import map, shared React and UI, lazy math and draw styles, scoped IndexedDB assets, service worker range streaming and Blob fallback. Migrate Sema into the SDK and preserve earlier runtime compatibility. | Both loading paths pass in Chromium. Core builds at `/syntax-dev/`. |
| 6 | Core UX | File drop, URL review and installation, local dev connection, mod inspection, preview lightbox, and course progress. Exercise quarantine and Dev reset isolation. | Local checks pass. Direct upload, URL installation, and live reload from the published CLI pass on Syntax Dev. |
| 7 | MPM2D | Port original Unit 2 lessons, checks, conference practice, and catch-up branches. Package the original Manim media and load the drawing workspace on demand. Verify the course on both loaders, on desktop and mobile, and in light and dark mode. | All eight combinations pass locally and on Syntax Dev. The [v3.0.0 archive](https://github.com/syntax-platform/syntax-official-extensions/releases/tag/analytic-geometry-mpm2d-v3.0.0) is public. |
| 8 | Fumadocs | Authoring and runtime guides, grouped sidebar, base-aware static search, and interactive Storybook embeds. | The [live docs](https://syntax-platform.github.io/syntax-dev/docs/) serve the search index and all three Storybook embeds. The published CLI creates, builds, packs, and checks the documented sample project. |

## Verification details

- Phase 1 uses the host body font with a system fallback. The UI package omits the copied CoFo fonts until redistribution rights are verified.
- At ES2022, minified draw JavaScript measures 14.43 KiB gzip for tree-shaken `DrawWorkspace` and `SplitPane`, and 16.63 KiB for every export. Both measurements exclude the 2.24 KiB gzip stylesheet and the external React and perfect-freehand packages. Run `npm run measure:draw` in the SDK workspace after building `@syntax/draw` to reproduce them. Storybook verifies HiDPI PNG output with the same stroke renderer as the live canvas.
- The course's production tests exercise the original graph interaction, answer grading, Manim video, and optional scratchpad in every loader, viewport, and theme combination. The matrix covers a representative flow through the first lesson. The desktop dark runs also reload the course, resume the lesson, complete the remaining exercises and checks, and verify progress in Library for each loader.
- Build the course from the official extensions checkout with `npm ci`, `npm run typecheck`, `npm run pack`, and `npm run check`. The package contains 30 files.
- Core and the course pass clean installs against the public SDK release URLs. Both lockfiles pin the tarball integrity hashes.
- The course release asset and [browser-install download](https://syntax-platform.github.io/syntax-official-extensions/downloads/analytic-geometry-mpm2d.syntax) have identical SHA-256 hashes. The live matrix uses upload in six cases and installs from this URL in the desktop dark case for each loader.
