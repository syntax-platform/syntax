# Create Once Connected, Managing Courses, and Profile

## Problem

Today, once a person connects an AI to Syntax, pressing Create still opens the first-time onboarding pop-up (`Make Your Own Lesson` and `How to Connect Your AI`). What connected screens exist (`ConnectionsSection`, `ConnectedAiPlace`) are tucked underneath onboarding, expose the raw MCP URL by default, offer no way to manage or publish courses on the server, and do not show published courses on a maker's profile. Meanwhile, `src/site/create/` still carries the removed prompt-writing and copy-paste pipeline (`message/`, `handoff.ts`, `WaitingScreen.tsx`, `HeldMessage.tsx`, and carrying a topic string into the Connect steps), even though Syntax writes no prompts (N74).

## What Changes

### 1. Remove prompt writing (its own commit)

Delete `src/site/create/message/`, `src/site/create/handoff.ts`, `src/site/create/WaitingScreen.tsx`, `src/site/create/HeldMessage.tsx`, the `MessageWriter` / `Answer` / `fixMessage` types in `contract.ts`, the `/create/waiting/:id` route, `askForChanges` in `CreateApp.tsx`, the prompt-handoff controls in `CourseFlow.tsx`, and the `topic` argument carried into `openCreate`, `CreatePopup`, and `ConnectPanel`.

Keep `src/site/create/drafts/` (`syntax.create.drafts.v1`) and `CourseFlow` intact so any draft already saved in a person's browser stays readable and editable. Keep `syntax.create.handoff` listed in `src/site/core/storage/saved.ts`. In `ConnectPanel.tsx`, replace `HeldMessage` with a minimal inline copy fallback box for the MCP link only when the browser refuses clipboard copy.

### 2. Connected Create Space (`src/site/create/space/`)

When no AI is connected (and not connecting), pressing Create opens the existing `CreatePopup` onboarding (`Make Your Own Lesson` and `How to Connect Your AI`) untouched.

Once an AI is connected (or while connecting, working, stopped partway, or disconnected after having connected), Create opens as **Create Space**: a full layer over Syntax on a desk (`>= 900px`) and a swipe-down `Sheet` (`vaul`) on a phone (`< 900px`), built from Syntax's own `src/site/ui/` controls (`Key`, `Button`, `IconButton`, `CapsuleControl`, `Island`, `MenuPanel`, `ConfirmDialog`, `Dialog`, `Sheet`, `Row`, `RowList`, `StateBlock`, `LoadingBlock`).

Module layout (one job per file):
- `CreateSpace.tsx`: thin overlay / Sheet shell and `CreateSpaceBody` coordinator (course list, deep links, tab routing).
- `YourCoursesTab.tsx`: courses grid, search when > 6 courses, empty/offline/connecting/signed-out states, and the calm `StatusLine`.
- `CourseDetailView.tsx`: course Hero `Island`, `MenuPanel` overflow (Rename, Unpublish, Remove), `Lessons and Pages` `Island`, and Publish / Unpublish / Rename / Remove dialogs.
- `CreateEdit.tsx`: two-Island direct words editor using the shared `PageWordsEditor` (`src/site/create/PageWordsEditor.tsx`).
- `YourAiTab.tsx`: centred connected AIs list, `Show Address`, Disconnect confirmation, and recent AI jobs with `Undo`.
- `ConnectTab.tsx`: Connect tab (`ConnectPanel` beside the Course Components overview).
- `createClient.ts`: typed server client for courses, publish/unpublish, rename, remove/restore, and maker profiles (dev presets live separately in `src/site/core/dev/devCreatePresets.ts`, excluded from public builds by `scripts/check-build.mjs`).
- `spaceHelpers.ts`: tiny shared helpers (`aiHrefForName`, `aiKeyForName`, `formatSince`, `formatChanged`).

The header holds Back/Close, `Syntax Create`, and three `CapsuleControl` tabs: **Your Courses**, **Your AI**, and **Connect**.

#### Calm top status line (Your Courses)

When opened on **Your Courses**, one calm line sits at the top: the primary AI's mark (`AiMark`), its status (`Claude Connected`, or `Claude Working`, `Connecting...`, `Stopped Partway`, `Offline`), a live dot only while it is truly working, and if it is currently working on a course, the course name as a button that opens that course directly. Never repeat the same status in two places.

#### Your Courses (improved UI)

- Shows all courses made by the person (from the server, plus any local drafts already saved on this device).
- Cards match the Profile and Library standard: crisp course cover (`CourseGround` + `CourseObject` or cover color), title (clamped cleanly for long names), lesson count and last-changed time, and state in plain words: **Only You** (lock icon) or **Published** (globe icon).
- Instead of the awkward blank "Make Another" grid tile from the old trial, a quiet `Open <AI>` key sits in the section header beside the title (matching Library's header layout), keeping the course grid clean and balanced at 1, 4, or 40 courses.
- When connected with 0 courses, a calm empty state tells the person in a few words to ask their connected AI, without writing a prompt sentence for them, with a single `Open <AI>` button.
- When there are more than 6 courses, a quiet search/filter row appears in the header so 40 courses stay easy to navigate.

#### Course View (inside Your Courses)

Pressing a course opens its detail view in place:
- Cover, title (with inline **Rename**), lesson and page counts, state (**Only You** or **Published**), and clear actions: **Open** (plays the course in Syntax), **Edit Words** (opens `CreateEdit` for direct text edits on pages), **Publish** / **Unpublish**, **Rename**, and **Remove** (with an Undo toast/bar).
- **Publish** is always a person's press (N81). Opening the Publish `Dialog` names the profile the course will appear on (the account's display name, read from the account and never from the course file), shows a one-press **Publish** button, and displays the result with a link to view it on Profile.
- **Unpublish** confirms briefly and returns the course to **Only You** (removing it from Profile and Community while keeping it in Your Courses).
- **Pages drawn really:** each lesson lists its pages with real miniature previews of the page's content and kind (`Read`, `Choose One`, `Choose Many`, `Keypad`, `Graph`, `Match Pairs`, `Put in Order`, `Build From Tiles`), plus a button to edit words directly.

#### Your AI (centred column)

- Centred single column (`max-width: 640px`, `margin-inline: auto`), calm and balanced on desk and phone.
- Lists every connected AI (works cleanly for 1 or 2+ AIs): mark, name, connected since date and last used time, **Open <AI>**, and **Disconnect** (uses `ConfirmDialog` explaining that everything it made stays).
- **Connect Another AI** row switches to the Connect tab.
- **Show Address** is one small quiet button below the connections. The MCP address is never visible before pressing it. Pressing it reveals the address with a **Copy** button (and a **Hide Address** toggle).
- **What <AI> Did** (or **What Your AIs Did** when 2+ are connected): one row per job in plain words, clicking opens the changed course/page, and **Undo** takes back the whole job (with `ConfirmDialog`).

#### Connect

- Reuses `ConnectPanel` (without `topic`) alongside the Course Components visual reference grid from `trial/create-space`.

### 3. Published Courses on Profile (`src/site/profile/`)

The Profile page's look and head do not change. On the **Overview** tab, an `Island` titled **Courses You Made** (or **Made by <Name>** when viewing another maker's profile) sits right alongside `Lessons You Finished`, using the exact same `Island`, `IslandHeader`, `Lane`, and `LessonTile` components and `profile.css` tokens.
- Shows every course published by the account, with the maker name read from the account (and official check only when the account is official).
- Empty state for the owner: "Publish a course from Create and it appears here." with a quiet link to open Create.
- Empty state for a visitor viewing another maker's profile: "<Name> has not published any courses yet."
- A route `/maker/:id` (or `/profile/:id`) can render a visitor view of a maker's profile using the same Profile head and Published Courses island.

### 4. Typed Client and Dev Stand-In (`src/site/create/space/createClient.ts`)

All connected Create actions go through one typed client module (`createClient.ts`) that calls `callAction` / `callServer` from `src/site/core/server.ts`. Where the course server does not yet provide an endpoint, `createClient.ts` uses a typed stand-in only when running with the dev account (`VITE_SYNTAX_DEV_ACCOUNT`), so swapping in the real server call is a one-line change.

Calls needed from the data helper (`server/`):
1. `POST /api/courses/:id/unpublish` -> `{ ok: true, listed: false }` (unpublishes a course, returning it to Only You; person-only).
2. `DELETE /api/courses/:id` -> `{ ok: true, id: string }` (soft-removes a course so `POST /api/courses/:id/restore` can undo it; owner/person-only).
3. `GET /api/published/maker/:userId` -> `{ maker: { id: string, name: string, official: boolean }, courses: Array<{ id: string, name: string, description: string | null, subject: string | null, lessons: number, publishedVersion: number, updatedAt: number }> }` (lists a maker's published courses for Profile).

### 5. States Presets (`src/site/core/dev/devStates.ts`)

Every connected and in-between state gets a real preset in States (and in `dev-state-switcher.test.tsx`):
- `create:none` (no AI connected, onboarding)
- `create:connecting` (connecting an AI)
- `create:connected-empty` (connected, 0 courses made yet)
- `create:connected-quiet` (connected, courses ready, quiet)
- `create:working` (connected, AI actively working on a course)
- `create:stopped` (connected, AI stopped partway)
- `create:offline` (Create while offline)
- `create:disconnected` (AI disconnected, courses kept)
- `create:signed-out` (Create while signed out)
- `create:two-ais` (two AIs connected)
- `create:many-courses` (40 courses)
- Plus existing local draft states (`create:courses`, `create:course`, `create:missing`).

## Verification

- `npx tsc -b`, unit tests (`npm test`), and `npm run build` pass.
- Real browser screenshots at 1440x900 and 390x844, light and dark, covering every state, 0/1/4/40 courses, long course name, 2 AIs connected, keyboard-only navigation, reduced motion, and Profile with published courses (owner and visitor).
