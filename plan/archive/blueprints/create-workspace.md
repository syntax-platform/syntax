# The Create workspace

Where an author goes into one course to work on it: every lesson and every page at full size on a plain canvas, and the words changed on the page itself. Create holds no way to talk to an AI: the AI lives in the person's own chat (owner, 2026-12-21), and what it changes simply appears here when the course is opened again. It replaces Create's Edit Words screen (`space/CreateEdit.tsx`), which the owner called "a small, poor version". Built on Doop's canvas craft, under AGPL-3.0, as a separate piece (DECISIONS N169).

## What the person sees

**Desk, 1440x900.**
- **One quiet head**, 48px: Back (to the course in Create), the course's name (press it to rename, in place), and at the right Undo, Redo and Play. No second header.
- **The outline**, a 248px column at the left, on the page's own ground with no box: the lessons, each a row with its number and name, and under the open lesson its pages, each a row with a small mark of its kind and its first words. Drag a page to reorder it; double-press a lesson's name to rename it. The selected page's row is filled.
- **The canvas** fills the rest: plain ground with a faint dot grid. Each lesson is one row of its pages at full size (the page as the chat card draws it, 460px wide, by `CourseArtboard`), 48px apart, with the lesson's name above the row. Lessons stand 96px under one another. It opens fitted to the lesson in progress, or the first.
- **One selection.** Pressing a page selects it: a 2px accent ring, and the outline follows. Esc clears it. A page's Edit opens `PageWordsEditor` on the page itself; Save keeps it, Esc drops it.
- **The floating bar** at the bottom centre, 44px: zoom out, the zoom in %, zoom in, and Fit. Nothing else: no field, no AI. It never covers a page the camera fits: fitting leaves its height free.
- **Camera.** Two fingers or the wheel pan; a pinch, Ctrl or Cmd with the wheel zooms about the pointer; a drag on the ground pans; Shift 1 fits all, Shift 0 is 100%, Shift 2 fits the selection. 10% to 400%. Choosing a page in the outline glides the camera to it.
- **Motion.** Named easings: `glide` (camera, 0.35 a frame toward its target, Doop's follow step), `settle` (selection ring, 160ms). Only transform and opacity. Reduced motion: jumps, no glide.

**Phone, 390x844.** The head as on a desk. The canvas fills the screen, showing one lesson's row; a swipe moves between pages, a pinch zooms. The outline is a `Sheet` from the head's Pages button, swiped down to close. The floating bar holds only Fit and the zoom.

**States.** Loading (the canvas's ground and "Opening the course"), a course that cannot be read (the reason and Back), a change the course refuses (a notice in plain words, nothing changed), a save that failed (a notice with Try Again, the change kept on the page), a page whose kind cannot be drawn (its card says so; the rest draws).

## The licence boundary

- The workspace is one folder, `src/site/create/workspace/`, with its own `LICENSE` (the AGPL-3.0 text) and a `README.md` of three lines saying so and where the code came from.
- Every file in it starts with `// SPDX-License-Identifier: AGPL-3.0-or-later`. A file adapted from Doop keeps `Copyright (C) Kevin Goedecke and the Doop contributors` under it, and says which Doop file it came from.
- Nothing outside the folder imports from it except `SiteApp.tsx`, which mounts `index.ts`'s one export as a lazy page on `/create/edit/<id>`, with no frame around it (like a lesson). The folder may import Syntax's own code (the course core, `ui/`, `CourseArtboard`, `createClient`).
- `workspace-boundary.test.ts` fails if a file in the folder lacks the header, or if any file outside it imports from it other than through `workspace/index.ts`.
- `THIRD-PARTY-NOTICES.md` gets a Doop section: the source commit (`1707dd1f`, kept in this repository at `4df9f921:canvas/`), the files adapted and into which, and the licence.

## Files

| File | What it is | From Doop |
|---|---|---|
| `index.ts` | `CreateWorkspace`, the one way in. | |
| `Workspace.tsx` | Loads the course, holds the selection, the undo list and saving; lays out head, outline, canvas, bar. | |
| `camera.ts` | The camera: `zoomAtPoint`, `fitBox`, wheel and pinch to a camera, limits, the glide step. | `lib/zoomTool.ts`, `lib/viewFit.ts`, the wheel and pinch handlers of `components/Stage.tsx` |
| `Canvas.tsx` | The stage: one world transform written outside React, the rows of pages, pinch by touch events, Space-drag. | `components/Stage.tsx` (wheel batching to one frame, touch pinch, the world transform) |
| `layout.ts` | Where every page stands: lessons as rows. Pure. | |
| `Outline.tsx` | Lessons and pages, pages reordered by `@dnd-kit/core`, a lesson renamed in place. | The row sizes and the drag feel of `components/LayersPanel.tsx`, written anew for two levels |
| `PageOnCanvas.tsx` | One page: `CourseArtboard`, the selection ring, editing words in place. | |
| `FloatingBar.tsx` | Zoom and Fit. | `components/ZoomControls.tsx` (the zoom steps) |
| `history.ts` | Undo and redo of the course core's ops (`applyOp` returns each op's undo). | Only the idea of `lib/history.ts`: one step per change, redo cleared by a new change |
| `workspace.css` | Its look and the named easings. | |

Cut from Doop: the server, its database, frames as HTML in iframes, elements, layers of a design, styles, tokens, components, comments, cursors and presence, prototypes, rulers and guides, snapping (pages are laid out, never placed), marquee (one selection), drawing, image tools, imports and exports, i18n.

## Exports

- `CreateWorkspace({ courseId, onNavigate }): JSX.Element` from `index.ts`, and `workspacePath(courseId)` for the address.
- `camera.ts`: `type Camera = { x, y, zoom }`, `ZOOM = { min: 0.1, max: 4 }`, `zoomAtPoint(cam, at, factor)`, `fitBox(box, stage, insets)`, `wheelToCamera(cam, event, stageRect)`, `glide(from, to)`.
- `layout.ts`: `layoutOf(doc): { pages: PlacedPage[]; lessons: PlacedLesson[]; bounds }`, with `PlacedPage = { lessonId, pageId, x, y, width, height }`.
- `history.ts`: `History` (`{ done, undone }` of op calls), `record`, `takeUndo`, `takeRedo`: pure, so the workspace keeps it in React state.

## Key lines

- The camera never renders React: `Canvas` writes the world's `transform` and a `--zoom` variable on the stage in a frame callback (Doop's pattern), and the zoom % is written into its label the same way.
- Wheel turns are summed and applied once a frame; a zoom is `exp(-deltaY * 0.01)` about the pointer, each turn clamped to 40 (Doop's mapping).
- A pinch on touch uses touch events, so a pinch that starts on a page still zooms.
- Every change is a course core op applied with `applyOp`; the op's `undo` goes on the history. Saving sends the whole document with `saveCourseWords` 600ms after the last change, one at a time; a failed save keeps the page as edited and shows the notice.
- Pages draw at full size only near the view: rows out of sight by more than one screen draw their frame and name only (`@tanstack/react-virtual` is not needed for one axis of tens of rows; a simple visible-rect test is).

## Other ways, and why not

- **Grow the chat card's `CanvasStage`** (`aiWindow/`): it is shaped for one row in a narrow frame, carries the card's protocol, and is MIT; mixing Doop's code into it would make the card AGPL.
- **Write the camera ourselves from Paper's look:** not ours to copy (rejected in N169).
- **tldraw or React Flow for the canvas:** their licences or their size are wrong for one row-based board, and both bring their own selection and shapes.

## Against the original

The original has no Create workspace. The owner's measure is Paper's craft; the pictures are judged against Paper's six checkpoints (spacing, typography, contrast, alignment, clipping, repetition) before they are posted.

## Tests

- `workspace-boundary.test.ts`: the header on every file; no import into the folder except through `index.ts`.
- `camera.test.ts`: zooming about a point keeps that point still; fit centres the box in the uncovered area; limits hold.
- `layout.test.ts`: lessons are rows in order; a lesson with no pages keeps its row.
- `history.test.ts`: undo of a move puts it back; a new change clears redo.
- `workspace.test.tsx`: opens a saved course, selects a page from the outline, renames a lesson, reorders a page, undoes it.
