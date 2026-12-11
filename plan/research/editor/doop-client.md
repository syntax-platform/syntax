# Doop's client, feature by feature

Research for the course editor rewrite (N60 to N62, plus the newer ruling that the editor is built inside the Syntax website's `src/` and `canvas/` leaves the repo). Source read: `canvas/src/` at `origin/next` (commit 2f047e36 and its parent `4df9f921`, which moved Canvas in). Every path below is under `canvas/`.

Verdicts use three words:

- **Keep as is**: the idea and nearly the code carry over.
- **Rebuild simpler**: the course editor needs this, but a much smaller version, written inside `src/`.
- **Drop**: no use for a course author or learner.

## 0. Size at a glance

| Area | Files | Lines |
|---|---|---|
| `src/components/` (screens and panels) | 126 | 38,037 |
| `src/components/ui/` (design system) | 56 | 5,964 |
| `src/lib/` (state, maths, API, bridges) | 145 | 23,930 |
| `src/lib/actions/` (command registry) | 5 | 2,617 |
| `src/pages/` (routes) | 21 | 8,111 |
| `src/frame-runtime/` (script inside every frame iframe) | 29 | 5,365 |
| `src/stories/` (Storybook) | 16 | 2,367 |
| `src/course*`, `src/syntax/` (Syntax's own additions) | 13 | 1,942 |
| **All of `src/`** | **540** | **106,363** |
| `shared/` (types and rules shared with the server) | 66 files | not counted here |

Largest single files: `components/FrameView.tsx` 3,065; `components/ElementPanel.tsx` 1,567; `components/Stage.tsx` 1,550; `pages/CanvasPage.tsx` 1,497; `components/LayersPanel.tsx` 1,441; `pages/AutomationEditor.tsx` 1,388; `lib/actions/registry.ts` 1,251; `lib/api.ts` 1,293.

## 1. Features and screens, with verdicts

### 1.1 App shell and routing

- **What**: one SPA. `src/App.tsx` (about 450 lines with `main.tsx`) matches `location.pathname` by hand with regexes (`/c/<id>`, `/c/<id>/proto`, `/course/<id>/<lesson>`, `/admin`, `/settings`, desktop and CLI hand-offs) and `navigate()` in `lib/navigate.ts` (5 lines) pushes history. Auth is Better Auth (`lib/auth.ts`) with Clerk on top (`lib/clerkSignIn.tsx`, N59). PostHog is wired at the root (`lib/posthog.ts`, 204).
- **Build**: no router library, no code splitting. The only dynamic imports in all of `src/` are `mupdf` (`lib/pdfImport.ts:630`), `jszip` (`lib/claudeConnection.ts:26`) and `lib/localSignIn` (`main.tsx:36`). Admin, Automations, Integrations, Workspace billing and the desktop pages all ship in the main chunk.
- **Verdict**: **Drop**. The website already has routing (`wouter`), Clerk and preferences in `src/shell/` and `src/core/`. The editor becomes one lazy route there.

### 1.2 Home, workspaces, folders, community, settings, admin

- **What**: `pages/Home.tsx` 1,103 (canvas grid, folders, sort), `components/FolderModals.tsx` 492, `pages/Workspace.tsx` 981 (members, seats, billing), `pages/Community.tsx` 310, `pages/Settings.tsx` 125 with `AccountSettings` 430, `ModelAccount` 1,143, `CustomProviderForm` 516, `ConnectionTable` 334, `AgentKeys` 170, `Webhooks` 318, `Skills` 269, `pages/Admin.tsx` 646, plans and upgrade (`PlanCards`, `SeatStepper`, `UpgradeHost`, `lib/planFeatures.ts`). Syntax added `syntax/home/CourseHome.tsx` 160 and `CourseCover.tsx` 502 (copied from the website).
- **Verdict**: **Drop** all of Doop's; the website's Library and Profile own "my courses". The `CourseCover` copy goes back to the website's own component.

### 1.3 Desktop shell, CLI and editor hand-offs, integrations, automations

- **What**: `lib/desktop.ts` 486, `DesktopTabs.tsx` 349, `WindowControls`, `lib/appMenu.ts` 265, `lib/viewMenu.ts`, `lib/windowFrame.ts`, `pages/Desktop*.tsx`, `pages/CliConnect.tsx`, `CliDevice.tsx`, `EditorConnect.tsx`, `ConnectModal.tsx` 602, `LocalClaude.tsx` 591, `pages/Automations.tsx` 365, `AutomationEditor.tsx` 1,388, `pages/Integrations.tsx`, `src/integrations/` (Linear, Slack, Storybook), import tools (`components/import/`, `lib/pdfImport.ts` 697, `lib/sfnt.ts` 515, `lib/svgImport.ts` 896, `lib/webCapture.ts`, `lib/github.ts`, `lib/sync.ts`).
- **Verdict**: **Drop** (N61 item 3 already removes them). Connecting an AI comes back with the MCP, which is a separate system.

### 1.4 The canvas viewport (Stage)

- **What**: `components/Stage.tsx` 1,550. An infinite world of frames on a "paper" background, with pan, zoom, marquee, tools, rulers, pixel grid, snap guides, cursors, follow mode and fly-to animations.
- **How**:
  - Camera is `{ x, y, zoom }` in the zustand store (`lib/store.ts:32`), limits `MIN_ZOOM = 0.08` and `MAX_ZOOM = 16` (`Stage.tsx:70-76`).
  - Wheel handling (`Stage.tsx:720-783`): deltas accumulate and flush once per animation frame (one store write per painted frame); ctrl or meta plus wheel zooms around the pointer with `factor = exp(-delta * 0.01)` and each event clamped to plus or minus 40, which matches the browser's pinch mapping; shift plus wheel pans sideways; `lib/wheelScroll.ts` (58) lets an overlay with its own scrollbar keep the wheel.
  - Touch pinch has its own listener on touch events (`Stage.tsx:785-830`) because frames swallow pointerdown.
  - Space held pans (`Stage.tsx:885-945`, with `lib/spaceScroll.ts` deciding when space should scroll instead); the Hand tool and middle drag use pointer capture (`startPan`, `Stage.tsx:1063`); the Zoom tool (`startZoom`, `Stage.tsx:1105`, maths in `lib/zoomTool.ts` 53) clicks to double, alt-click to halve, drags to box.
  - Rendering trick: the world is laid out at CSS `zoom: k` (the settled zoom, rounded) and only the camera's change since then is a transform (`worldTransform`, `Stage.tsx:101`). `lib/layoutZoom.ts` (69) picks a `k` whose float32 inverse is exact so iframes can undo it without re-layout, and Chromium takes `k` as pixel density instead. This keeps frames sharp at 16x.
  - Fitting: `lib/viewFit.ts` (73) fits a box into the part of the stage not covered by panels (`fitBox`, `fitColumnStart` for long columns).
  - Per-page cameras are remembered (`MAX_PAGE_CAMERAS = 64`).
- **Verdict**: **Rebuild simpler**. A course is a strip or graph of lesson pages, so the author does need a zoomable overview. Keep the camera model, the rAF-batched wheel, pinch, space-pan and fit-to-uncovered-area. Drop the Zoom tool, pixel grid, rulers and follow mode. The `zoom: k` trick matters only while pages are iframes (see section 3).

### 1.5 Frames (the windows on the canvas)

- **What**: `components/FrameView.tsx` 3,065, the biggest file. Each frame is a positioned box with a name badge, resize grips (`FrameResizeHandles.tsx` 117, maths in `lib/frameResize.ts` 124), rotation (`lib/frameRotate.ts` 80), a "shield" layer that catches pointer events above the iframe, streaming state while an agent writes, failure and hidden states (`FrameFailed`, `HiddenFrameView`, `FrameView.tsx:233-280`), comment pins and deep-linked threads.
- **How**: one `<iframe sandbox="allow-scripts" srcDoc={FRAME_BOOTSTRAP}>` per frame (`FrameView.tsx:2665-2672`). `lib/frameRuntime.ts` (12) inlines the whole frame runtime into the srcdoc. The parent posts HTML in; the runtime morphs the live DOM (`frame-runtime/morph.ts` 103) so updates do not flash. Frames load per page (`lib/pages.ts`, `lib/ws.ts:191-204` `showFrames`, `loadFramePages`).
- **Course frames**: Syntax's addition. `shared/coursePages.ts` (88) wraps a page's JSON in `<script id="syntax-page-data">`; every course frame then loads `/course-render.js` (`COURSE_RENDER_SRC`, `shared/coursePages.ts:11`), which draws the page with React into a shadow root (`src/course-render/main.tsx` 93) and watches the JSON with a MutationObserver.
- **Verdict**: **Rebuild simpler**. A lesson page should be a React component of the website's own player rendered directly in the editor, not an iframe running a second copy of React. Keep the idea of a page box with a name, a selected state and a live update that never flashes. Drop rotation, free resize (a lesson page has the learner's phone or desktop sizes), bleed (`lib/frameBleed.ts`, `frame-runtime/bleed.ts`) and shields.

### 1.6 Selection, hit testing and element editing

- **What**: frames are selected in the store (`selectedIds`, primary selection, `store.ts:51+`); elements inside a frame are selected by CSS path selectors (`pickedSelectors`, `store.ts:1040`). Hit testing runs inside the iframe (`frame-runtime/hit.ts` 340-odd lines: `probe`, `hoverProbe`, `moveHit`, `contextHit`, `measure`), answered over `postMessage` (`lib/frameBridge.ts` 573: `requestFrame`, `inspectElement`, `editElementGeometry`, `styleElement`). Moving, resizing and rotating elements: `components/ElementMove.tsx` 1,115, `ElementResizeHandles.tsx` 502, `lib/elementResize.ts` 118, `lib/elementRotate.ts` 45, `frame-runtime/move.ts` 181, `styles.ts` 454. Keyboard walk of the tree: `lib/selectionKeys.ts` 170 (Enter goes in, shift-Enter goes out, Tab moves along).
- **Verdict**: **Rebuild simpler**. Course pages are structured JSON (blocks of a known kind), not free HTML, so selection is "which page, which block", hit testing is the DOM's own (`event.target.closest('[data-block-id]')`), and there is no cross-frame protocol at all. Keep `selectionKeys.ts` as the idea for keyboard navigation through blocks. Drop free-form element move, resize and rotate.

### 1.7 Snapping, guides, measuring, rulers

- **What**: `lib/snap.ts` 143 (edges and centres of other frames and ruler guides, `SNAP_PX = 8` screen px, pure maths), `components/SnapGuides.tsx` 29, `lib/measure.ts` 98 plus `MeasureOverlay.tsx` 183 (alt-held distances, as Figma), `lib/rulers.ts` 95 plus `Rulers.tsx` 493, `lib/guides.ts` 79.
- **Verdict**: **Drop** for lessons (pages are laid out by the course order, not by hand). If the author can arrange lesson nodes on a course map, `snap.ts` is the one to port (section 4).

### 1.8 Drawing tools and vector editing

- **What**: `lib/tools.ts` 75 (select, hand, frame, box, ellipse, text, pen, comment, zoom), `components/CanvasDrawing.tsx` 514, `lib/drawing.ts` 317, `lib/drawingMove.ts` 328, `PathEditor.tsx` 497, `lib/pathEditing.ts` 281, `lib/svgPath.ts` 775, `frame-runtime/paths.ts`, `vector.ts`, `ImageCropEditor.tsx` 700, `lib/imageCrop.ts` 761, `ImageFill.tsx` 358, `lib/canvasGroups.ts` 594, `lib/groupLayout.ts` 172.
- **Verdict**: **Drop**. Authors fill in course blocks; diagrams come from the course's own interactive kinds (graphs, Pen Studio extension). Image crop may return later as a small block option, written fresh.

### 1.9 Inspector and Design panel

- **What**: `components/Inspector.tsx` 602 (frame position and size, export), `ElementPanel.tsx` 1,567 (Design, Prototype and HTML tabs: fill, stroke, type, layout, tokens), `FlexLayoutControls.tsx` 311, `TextFormatToolbar.tsx` 42 with `frame-runtime/text.ts` 711, `ui/property-field.tsx` 629, `hooks/use-value-scrub.ts` and `use-value-slide.ts` (drag a label to change a number), `lib/cssValues.ts` 106.
- **Verdict**: **Rebuild simpler**: a "block settings" panel generated from each page kind's schema in `packages/course/` (fields for prompt, answers, hints, feedback). Keep `use-value-scrub` as an idea for number fields. Drop CSS-level styling; a course's look comes from its theme.

### 1.10 Layers and Pages panels

- **What**: `components/LayersPanel.tsx` 1,441 (the tree is parsed from saved HTML on the parent side, `lib/layers.ts` 1,186, drag to reorder, rename, hide, lock, search), `PagesPanel.tsx` 448, `lib/pagesSplit.ts` 88, `lib/pageEdits.ts` 169, `lib/layerEdits.ts` 1,159.
- **Verdict**: **Rebuild simpler** as one "Outline": course, then lessons, then pages, then blocks, drag to reorder, rename inline. That maps one to one onto core operations. Drop layer lock, hide and the HTML parse.

### 1.11 Undo and redo

- **What**: `lib/history.ts` 964. Local stacks (`MAX = 100`), edits within `COALESCE_MS = 1500` merge into one step, entry types `update`, `create`, `delete`, `pages`, `stack`, `guide`, `layer-name`, `transfer`, `group` (`history.ts:13-56`). Undo re-issues the inverse through the normal API so collaborators see it (`step`, `history.ts:908-956`); waits for in-flight saves first (`trackSave`); `PrerequisiteFailed` keeps a step that could not land.
- **Verdict**: **Keep the idea, rebuild simpler**. With one course document and an ordered change log (N62 item 4), undo becomes "apply the inverse operation of my last own operation", one entry type instead of nine. Copy: own-edits-only undo, coalescing by time and field, waiting for in-flight saves, never undoing someone else's work.

### 1.12 Keyboard and command system

- **What**: `lib/actions/registry.ts` 1,251 lists 105 entries (98 commands plus 7 menus) with id, label key, chords, `enabled()` and `run()`; the menu bar (`MainMenu.tsx` 98), context menus (`ActionMenuItem.tsx`), the command palette (`CommandPalette.tsx` 92, `cmdk`), the shortcuts sheet (`ShortcutsSheet.tsx` 74) and the key handler all read the same list (`dispatchActionKey`, `registry.ts:1222`). `lib/actions/chords.ts` (101) matches chords by `key` or `code`, mod is meta on Mac and ctrl elsewhere. `lib/keys.ts` (203) has `isTypingTarget`, `pressedKey` (Latin label on non-Latin layouts). `frame-runtime/keyRelay.ts` relays trusted key events out of iframes.
- **Verdict**: **Keep as is (the pattern)**. One registry feeding menus, palette, hints and keys is the right design. The course editor needs perhaps 25 commands (undo, redo, duplicate, delete, move up and down, add page, add block, find, zoom in, out, fit, preview, publish, palette, shortcuts). The key relay is not needed without iframes.

### 1.13 Comments

- **What**: `CommentPopovers.tsx` 570 (pins, composer, threads), `CommentsPanel.tsx` 280, `CanvasComments.tsx` 217, `MentionPicker.tsx` 291, `lib/comments.ts` 70, `lib/commentMove.ts` 116, `lib/commentLink.ts` 30, `lib/composerPlacement.ts` 37. Comments anchor to a frame, an element selector, or a canvas point.
- **Verdict**: **Rebuild simpler**: comments anchored to a page or block id (stable through edits, unlike CSS selectors), with replies, resolve and a link. Useful for co-authors and for learner feedback later. Drop canvas-point pins and drag-to-move.

### 1.14 Presence, cursors, follow

- **What**: `lib/ws.ts` 423 (one WebSocket per canvas, about 30 message types: `presence:*`, `cursor`, `viewport`, `editing`, `frame:*`, `comment`, `task`, `activity`; `ws.ts:276-419`), `Cursors.tsx` 53 (cursors counter-scaled by `--zoom`), `PeerAvatars.tsx` 95, `LivePresence.tsx` 79, `FollowFrame.tsx` 56, `lib/follow.ts` 87. Peers' cameras live outside `presences` on purpose so camera moves do not re-render every frame (`store.ts` comment on `peerViewports`).
- **Verdict**: **Rebuild simpler**: avatars of who is in the course and which page each is on. Drop live cursors and follow; a course is edited page by page, not a shared whiteboard. Keep the lesson about keeping high-rate data out of widely read state.

### 1.15 Sharing and roles

- **What**: `ShareModal.tsx` 572 (invite people with roles, link access levels), `shared/canvasRole.ts` (`roleAllows`), `AccessBanner.tsx` 58, `FrameApproval.tsx` 114 (sign-off).
- **Verdict**: **Rebuild simpler**: owner, editor, viewer on a course, using Syntax's Clerk users. Drop approvals and link levels until publishing needs them.

### 1.16 Version history

- **What**: `FrameHistoryModal.tsx` 195: per-frame list of earlier HTML states, shown scaled, restorable. `lib/theirSaves.ts` tracks others' saves.
- **Verdict**: **Rebuild simpler** on the core's numbered releases and change log: "versions of this course" with restore, not per-frame HTML.

### 1.17 AI agent panel

- **What**: `PromptBar.tsx` 613 (composer), `AgentChat.tsx` 100, `ActivityPanel.tsx` 570 (tasks, feedback), `MemoryPanel.tsx` 561 (design decisions, rule proposals), `GhostFrames.tsx` 68 (placeholders while an agent starts), `WorkingNow.tsx` 49, `ModelPicker.tsx` 213, `SkillMenu.tsx` 253, `lib/runnerPick.ts` 78, `lib/markdown.ts` 203 with `Markdown.tsx` 90, `TeamAllowance.tsx` 144.
- **Verdict**: **Rebuild simpler**, interface only (N60 item 4): the AI button and its window. Keep the idea of showing an agent's edit live and attributing it ("Claude edited page 3"). `lib/markdown.ts` is a small, dependency-free parser worth reading. Drop memory, proposals, allowance metering and model picking until the MCP.

### 1.18 Components, libraries, tokens, fonts, themes

- **What**: `ComponentsPanel.tsx` 361, `ComponentSection.tsx` 263, `LibrarySection.tsx` 525, `lib/components.ts` 398, `lib/library.ts`, `lib/libraryResume.ts` (Stripe return), `TokensPanel.tsx` 1,056, `FontLibrary.tsx` 371, `lib/customFonts.ts`, `ThemePicker.tsx`.
- **Verdict**: **Drop** now (N62 item 2 narrows N61). A course theme comes back later as a small set of named values in the course document.

### 1.19 Prototypes and presenting

- **What**: `PrototypePlayer.tsx` 1,187, `PrototypeOverlay.tsx` 505, `InteractionsPanel.tsx` 417, `PrototypeComments.tsx` 306, `PrototypeAnchorPreview.tsx` 160, `lib/prototypePlayer.ts` 308, `frame-runtime/proto.ts` 325, `pages/PrototypePage.tsx`, `PresentMode.tsx`.
- **Verdict**: **Rebuild simpler** as "Preview as learner": the website's real lesson player opened on the current page. That is the course's prototype; no hotspot system is needed.

### 1.20 Find, export, clipboard

- **What**: `FindBar.tsx` 232 with `lib/actions/findText.ts` 117 (find and replace over text, never markup), `ExportModal.tsx`, `FrameExportModal.tsx`, `lib/frameExport.ts` 440, `lib/frameRaster.ts` 532 (frame to SVG to PNG in the browser), `lib/frameClipboard.ts` 532, `lib/elementClipboard.ts`, `lib/styleCarry.ts` 1,006.
- **Verdict**: find and replace **rebuild simpler** (over block text in the JSON, trivially); export **drop** (printable lessons can come later from the player); clipboard **rebuild simpler** (copy and paste pages and blocks as JSON).

### 1.21 Onboarding

- **What**: there is no tour. First-run is the empty Home with a composer (`HomeHero.tsx` 453, `lib/homePrompt.ts` 55) and `shared/firstCanvas.ts` creating a starter canvas; Syntax's `CourseHome.tsx` makes "a small course to start from: one lesson with one text page".
- **Verdict**: **Keep the idea**: a new course starts with one lesson and one page, never an empty screen.

### 1.22 Design system and Storybook

- **What**: `components/ui/` 56 files (Radix based buttons, menus, dialogs, tooltips, fields), `stories/` 16 files, `styles.css`.
- **Verdict**: **Drop**. The editor must look like Syntax and use the website's components. A few behaviours are worth copying as ideas: `ui/pressable`, tooltips with chord hints.

### 1.23 Internationalisation, analytics

- **What**: `lib/i18n/` (all labels are message keys), PostHog everywhere, including session replay inside frames (`frame-runtime/replay.ts` 104, `lib/frameReplay.ts` 128).
- **Verdict**: **Drop** for now; use the website's structured logger (N60 item 4).

## 2. Architecture lessons

### What Doop does well (copy the idea)

1. **One command registry** (`lib/actions/registry.ts`) behind menus, palette, shortcuts sheet and keys. Every command has `enabled()`, so the UI never offers something that will fail.
2. **Undo as inverse operations through the normal save path** (`lib/history.ts`), own edits only, coalesced by time, ordered after in-flight saves.
3. **Pure maths modules** with no React: `snap.ts`, `zoomTool.ts`, `viewFit.ts`, `rulers.ts`, `measure.ts`, `arrange.ts`, `follow.ts`, `frameResize.ts`. Easy to test and to port.
4. **rAF batching** of wheel input into one store write per painted frame (`Stage.tsx:720-783`).
5. **High-rate data out of shared state**: peers' cameras and cursors are kept apart from the roster (`store.ts` `peerViewports`), and the stage's `--zoom` CSS variable lets handles stay a fixed screen size without re-rendering (`layoutZoom.ts:screenPx`).
6. **Live updates without flashes**: diff the new document into the old one (`frame-runtime/morph.ts`). In React this comes free from keyed rendering of the course JSON.
7. **Careful comments in every file** that say why, which made this reading possible.

### What makes it heavy or slow (measured)

Measured with `vite build` on this checkout (Vite 8.4.2, rolldown):

| Output | Raw | gzip | brotli |
|---|---|---|---|
| `assets/index-*.js` (the one app chunk) | 3,213,164 B | 973,165 B | 752,548 B |
| `assets/index-*.css` | 229,703 B | 45,665 B | |
| `course-render.js` (loaded by every course frame) | 1,579,714 B | | |
| `mupdf-wasm` (lazy, PDF import) | 10,416,688 B | | |
| `recorder-*.js` (PostHog replay, lazy) | 163,781 B | 50,111 B | |

- 3,019 modules transformed; 853 source modules end up in the main chunk.
- Share of the main chunk by source size (from its sourcemap, unminified so indicative): `src/components` 1,738 KB, `src/lib` 1,411 KB, `posthog-js` 820 KB, `react-dom` 620 KB, `src/pages` 329 KB, `shared` 303 KB, `@clerk/shared` 259 KB, `@radix-ui/react-select` 149 KB, `@tanstack/query-core` 147 KB (pulled by Clerk), `@clerk/react` 131 KB, `tailwind-merge` 111 KB, `src/course` 105 KB, `lucide-react` 81 KB, `better-auth` 45 KB.

Causes, worst first:

1. **No code splitting**: every route (Admin, Automations, Workspace billing, desktop flows) is in the first download; only `mupdf`, `jszip` and one sign-in helper are lazy.
2. **An iframe per frame**, each with the 5,365-line frame runtime inlined into its `srcdoc` (`lib/frameRuntime.ts`), and for course frames a second React plus Syntax's player CSS (`course-render.js`, 1.58 MB) parsed per iframe. A course of 40 pages means 40 documents, 40 runtimes, 40 React roots.
3. **Everything crosses `postMessage`**: hit tests, measurements, style reads (`lib/frameBridge.ts`), so even a hover is an async round trip, and the parent re-parses saved HTML to show layers (`lib/layers.ts`).
4. **Two sources of truth for a page**: the saved HTML (server) and the live DOM (iframe), reconciled by `frameShows`, `settleFrames`, `theirSaves`. N62 already names this as "the data layer between is bad".
5. **Analytics and auth weight**: PostHog (820 KB source) in the main chunk; Better Auth plus Clerk both shipped.
6. **Huge components**: `FrameView.tsx` (3,065 lines) mixes rendering, gestures, comments, streaming and links; the store (`store.ts` 1,093) holds tasks, comments, memory, tokens, selection and camera together, so many components subscribe to one large object.

### Shape for the rewrite inside `src/`

- One lazy route (for example `src/editor/`) so learners never download it.
- The course document in memory, changed only through `packages/course/` operations; the canvas renders lesson pages with the website's own player components in "author" mode, no iframes. Isolation, if a page kind ever needs to run author code, goes to the Extensions v1 iframe runtime that already exists (`src/extensions/ExtensionViewFrame.tsx`).
- Small stores: camera; selection; document plus log; presence. Each in its own file.

## 3. Code worth porting almost as is

All under `canvas/src/`. Each is pure TypeScript with no React or at most one hook.

| File | Lines | What it gives | Changes needed |
|---|---|---|---|
| `lib/zoomTool.ts` | 53 | `zoomAtPoint`, `zoomToBox` camera maths | none |
| `lib/viewFit.ts` | 73 | fit a box into the stage minus panel insets; `fitColumnStart` for long columns | none |
| `Stage.tsx:720-783` (wheel effect) and `785-830` (pinch) | about 110 | rAF-batched wheel pan and zoom, pinch | lift into a `useCanvasCamera` hook |
| `lib/wheelScroll.ts` | 58 | let scrollable overlays keep the wheel | none |
| `lib/snap.ts` | 143 | edge and centre snapping with guides | drop ruler guide types if unused |
| `lib/actions/chords.ts` | 101 | chord matching by key or code, Mac or not, hints | none |
| `lib/actions/registry.ts:1178-1251` | about 75 | `isEnabled`, `runAction`, `takesKey`, `dispatchActionKey` | write the course's own `ACTIONS` list |
| `lib/keys.ts` (parts) | about 80 | `isTypingTarget`, `isMenuTarget`, `pressedKey`, `isComposingEnter` | drop canvas chord list |
| `lib/selectionKeys.ts` | 170 | keyboard walk of a tree (in, out, next, previous) | point it at the outline tree |
| `lib/history.ts:56-100, 908-964` | about 110 | stack, coalescing, in-flight wait, step loop | replace the nine entry types with one "operation" type |
| `lib/actions/arrange.ts` | 175 | align, distribute, tidy, pack boxes | only if a course map is laid out by hand |
| `lib/throttle.ts` | 25 | throttle | none |
| `lib/linkify.ts` | 41 | safe bare-URL detection in comments | none |
| `lib/markdown.ts` | 203 | tiny markdown parser for AI answers | none |
| `lib/safeTarget.ts` | 18 | same-origin redirect check | none |
| `lib/layoutZoom.ts` | 69 | sharp iframes under zoom | only if iframes remain |

Not worth porting: `FrameView.tsx`, `Stage.tsx` as a whole, `ElementPanel.tsx`, `LayersPanel.tsx`, `frameBridge.ts`, the whole `frame-runtime/` (it exists to edit free HTML inside a sandbox, which course pages do not need).

### Licence status

- `canvas/LICENSE` is the **GNU AGPL v3**. The files carry no per-file headers; `canvas/CLA.md` shows upstream Doop (maintained by Kevin Goedecke) takes contributions under a CLA, so copyright in these files stays with Doop's authors, not with Syntax. The squashed history in this repo (`4df9f921`) does not show the original authors per file.
- The Syntax repository root has no `LICENSE` file and no `license` field in `package.json`.
- What that means: copying any of the files above into `src/`, even "almost as is", makes that part of the website a work based on AGPL code. The website would then have to be offered under AGPL v3 as a whole, including its source to every user who uses it over the network (AGPL section 13), with Doop's copyright notices kept. Keeping `canvas/` in the repo as a separate program was fine; pulling its code into the website is not, unless the owner chooses AGPL for Syntax.
- Ways forward, for the owner to choose:
  1. **Reimplement from the ideas** (recommended): the maths above is short and standard (zoom about a point, fit a box, snap to nearest edge within a tolerance, chord matching). A clean rewrite in Syntax's own style, by someone working from this document's descriptions rather than the code open beside them, carries no AGPL obligation. Ideas, algorithms and behaviour are not covered by copyright.
  2. **License Syntax under AGPL v3** and port freely, keeping notices.
  3. **Ask upstream** for a separate licence on the specific files (the CLA gives the maintainer the right to relicense).
- Syntax's own additions inside `canvas/` (`src/course-render/`, `src/syntax/`, `src/course/`, `shared/coursePages.ts`, `lib/syntaxBridge.ts`, `lib/syntaxIntent.ts`) were written for Syntax, but they live in the AGPL fork and some were copied from the website (`syntax/home/CourseCover.tsx` says so). Those copied from the website can be taken back from the website's own originals; check authorship of the rest before reuse.

## 4. Summary table

| Feature | Verdict |
|---|---|
| Shell, routing, home, workspaces, settings, admin | Drop (website owns them) |
| Desktop, CLI hand-offs, integrations, automations, imports | Drop |
| Canvas viewport (pan, zoom, fit) | Rebuild simpler |
| Frames as iframes | Rebuild simpler: React pages, no iframes |
| Element selection, hit testing, free move and resize | Rebuild simpler: block selection by id |
| Snapping, rulers, measuring | Drop (snap only if a course map is hand-laid) |
| Drawing and vector tools, image crop | Drop |
| Inspector and Design panel | Rebuild simpler: schema-driven block settings |
| Layers and Pages panels | Rebuild simpler: one Outline |
| Undo and redo | Keep the idea, one operation type |
| Command registry, palette, shortcuts | Keep as is (the pattern), about 25 commands |
| Comments | Rebuild simpler: anchored to page or block id |
| Presence, cursors, follow | Rebuild simpler: avatars and page only |
| Sharing and roles | Rebuild simpler: owner, editor, viewer |
| Version history | Rebuild simpler on releases and the change log |
| AI agent panel | Rebuild simpler, interface only |
| Components, tokens, fonts, libraries | Drop for now |
| Prototypes and present | Rebuild simpler: Preview as learner |
| Find and replace | Rebuild simpler over JSON text |
| Export, raster | Drop |
| Onboarding (starter course) | Keep the idea |
| Design system, Storybook, i18n, PostHog | Drop |
