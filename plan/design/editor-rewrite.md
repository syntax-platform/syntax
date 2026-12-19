# The course editor, rewritten inside Syntax (N63)

Status: decided 2026-12-11; research running. This replaces the "inside a course", "big cut" and "preview" steps of `monorepo.md`. Its data layer section (one checked document per course, an ordered change log, one door for the editor, AIs, the CLI and the MCP) still holds, and so does `packages/course` as the one core.

> **Replaced by `plan/design/canvas-in-syntax.md` (N66).** 
>
> **Rejected, 2026-12-11 22:26.** The owner, on the binding plan below and its mockup: "that UI is terrible, it did not listen to anything I said, it's so disconnected"; "the people using this don't know what an API is"; "remember this is integrated in Syntax, and you're missing the dozens of messages I sent, like that huge message earlier, all about this". Do not build from "The binding plan" below or from `plan/design/screens/editor-mockup.html`. Known misses: the editor was planned as a separate `/edit` area instead of opening over Syntax from "Make a course" with "Loading Syntax Canvas" and a back arrow (owner, 2026-12-11 morning); its settings were put on the Profile page instead of the "Your Account" window the profile menu opens; technical words (API, keys, MCP) were shown to people who do not know them. A new plan is being written from every one of the owner's messages.

## What the owner asked

See N63 in `plan/DECISIONS.md` for the owner's words. In short: rewrite it, with the original as reference, only the features we want, properly, looking good; research completely; the editor lives in Syntax and the old Canvas leaves the repo.

## Order

1. **Remove the old Canvas** from the repository (`canvas/`). It stays in git history and in the archived fork.
2. **Research**, five studies, each a file in `plan/research/editor/`:
   - `doop-client.md`: every feature of Doop's editor, how it is built, keep, rebuild simpler or drop.
   - `doop-server.md`: auth, sync, data, history, MCP; a proposed minimal server.
   - `products.md`: how other products let authors build lessons; a recommended author experience.
   - `tech.md`: canvas, sync, server and front-end choices; where the editor fits in the website; a load budget.
   - `ai-and-look.md`: AIs over MCP and the read-only AI steps panel; Syntax's tokens and components for the editor.
3. **The plan:** done 2026-12-11, below ("The binding plan"), with the mockup `plan/design/screens/editor-mockup.html`. This file grows a screen-by-screen plan (every element, where it sits, what clicking it does, which component it uses), the server and its MCP tools, and the build order in small PRs.
4. **Build**, in small PRs into `next`, each with a preview link and screenshots, in the order E1 to E16 of section 4 below.


---

# The binding plan (written 2026-12-11)

This part binds builders the way `plan/design/screens/*.md` and `plan/UI-FINAL.md` do. Every PR names the lines it builds and carries the conformance table at the end. The clickable picture of it is `plan/design/screens/editor-mockup.html`. Open it in a browser; it loads nothing from the network.

Sources are cited in brackets: [client] `plan/research/editor/doop-client.md`, [server] `doop-server.md`, [products] `products.md`, [tech] `tech.md`, [look] `ai-and-look.md`, [rules] `plan/design/screens/RULES.md`, [site] `plan/design/screens/SITE.md`, [uif] `plan/UI-FINAL.md`, and decisions by number (N62 to N65 in `plan/DECISIONS.md`).

One assumption from the dictated words: "a new Documents tab in Profile" is read as a new **Thick tab** titled "Your Documents". "Thick tab" is the owner's word for a section on Profile [uif 1]. It is not read as a row of tab buttons, because Profile has no tab buttons today: `src/site/profile/ProfilePage.tsx` is a column of Islands. If a tab strip was meant, only the frame around the same content changes.

## 1. How the editor lives inside Syntax

The editor is not a second app with a door into Syntax. It is a few new screens of the one website, and it reuses every account piece Syntax already has (N63 item 1, N65). These are all the places where the two meet:

| Where | What changes | Source |
|---|---|---|
| **Clerk session** | Clerk is the only sign-in. The editor calls `getToken()` from `@clerk/react` and sends the token as `Authorization: Bearer` to the server and in the websocket `hello`. The server checks it with the public keys, and the user id is the token's `sub`. There is no editor sign-in screen, no second session and no user table. Signed out, `/edit` shows Profile's signed-out page with the line "Sign in to make courses." | [server 5.2], N64 item 3, `src/site/clerkAuth.tsx` |
| **User ids and names** | Members, changes and presence store the Clerk `sub`. Names and pictures are read from Clerk on the client (`useUser`) and never copied into the server. The one exception is the name an actor had when a change was made. | [server 5.2] |
| **Cloud sync and preferences** | Course documents never go into `syntaxCloudV1`, which has an 8 KB ceiling and a 7,200 byte hard limit. Only two small editor preferences join `CloudPrefsPayload` in `src/site/cloudSchema.ts`: `editorLastCourseId?: string` and `editorZoom?: number`. Everything else about a course lives on the server. Progress through a course you are editing is ordinary learner progress. | [server 5.1], `src/site/clerkSync.ts` |
| **Profile: Your Documents** | A new Thick tab on Profile, between "Your Courses and Tools" and "Account and This Device". It lists the courses you author and is the one home of their settings: people and roles, link access, publishing state, and the API keys that AIs and the CLI use. See section 2.9. | N65, [uif 5] |
| **Routing** | Lazy routes in `src/site/frame/routeState.ts`, area `edit`: `/edit` (your courses), `/edit/new`, `/edit/:courseId`, `/edit/:courseId/:lessonId/:pageId` (opens with that page selected, so a link can point at a page) and `/edit/:courseId/preview/:lessonId/:pageId`. The editor's code is one lazy chunk in `src/site/edit/`. Learners download none of it, and CI checks this. | N64 items 5 and 11, [tech 5], `src/site/lazyPage.ts` |
| **Header (Bar)** | Outside a course the site's Bar is unchanged. Inside `/edit/:courseId` the Bar becomes the editor's top bar (section 2.3). It keeps the 64 height, the SyntaxMark at the left and the profile button at the right, so the frame never jumps. The desk nav tabs hide inside a course, as they do in a lesson. | [site 5], [look B3 editorShell] |
| **AI button** | The existing `src/site/deprecated/canvas/ConnectAiButton.tsx` (three marks: Claude, ChatGPT, Gemini) moves to `src/site/ui/aiButton/`. Outside a course it opens a small menu with "Connect an AI" (the connect steps) and "Your API Keys" (which opens Profile, Your Documents). Inside a course it opens the read-only AI Steps panel. It never has a text field. | N63 item 4, [look A7] |
| **Library** | Once a course you author has a published release, it shows in the Library like any course, with no special badge on its card. "Make Your Own Course" at the end of the Library opens `/edit/new`. | [site 8], STATE slice 5 |
| **Course page** | People with the editor or owner role see an "Edit" button (outline, not filled) beside the course title on `/course/:id`. It opens `/edit/:id` at the lesson last opened. In the editor, Back returns to the course page at the same lesson when the editor was opened from there. | [products 4] |
| **Draft or release** | Learners only ever see the published release (`published_version`). An author on the course page sees the release too, with a quiet line under the title: "Your draft has 4 changes since this release. Open Draft". Preview from the editor plays the draft in the real lesson player under a 44 "Draft" bar with "Back to Editing". | [server 5.4], [products 4] |
| **Home** | No new tile; the "Lead course" tile stays a learning tile. If the person has a course with unpublished changes, the Welcome tile's second line may say "Your draft of Vectors has changes to publish" and link to the editor. It is one line, with no box. | [uif 6], `home.md` |
| **Sema** | Sema does not live in the editor's chrome. The top bar profile button still shows Sema's face for people without a picture, as it does everywhere. Sema appears at 64 in the editor's empty states (an empty course, and no AI steps yet), with the same face as on Profile. | SM1, SB1 in [uif 3] |
| **Notices** | One toast part (new, `ui/toast`) for "Saved", "Undone", "Refused" and "Published". Server problems use the site's notice system in `src/site/notice/`. Each toast is logged through `src/site/log.ts`. | [look B3] |
| **Logs** | One logger, `src/site/log.ts`, with the namespaces `editor.*`, `ai_steps.*` and `documents.*`, for example `editor.change_sent`, `editor.change_refused`, `editor.conflict`, `documents.role_changed` and `documents.key_created`. Each carries `courseId` and `version`. | owner priorities, [look A7] |
| **Phone** | On a phone the site stays a learning app [products 4]. `/edit` (the course list) and Profile's Your Documents work fully at phone width. Inside a course the page shows alone at full width, and the outline and inspector open as Sheets from a bottom bar. Text fields can be edited; drag and multi-select are off. See section 2.14. | [look B3 editorShell], [uif 4] |
| **Mods** | Every new editor part registers a part target in `src/site/slots/targets.ts`, as every `ui` part does, so a mod can restyle it. Page kinds from extensions get an inspector with no extra work, because the inspector is built from each kind's schema. | [uif 8], [products 3] |

## 2. Screens and states

All sizes are in px. Tokens are the `--sx-*` names of `src/site/theme/tokens.css`. "ui/x" names an existing part in `src/site/ui/`. "new ui/x" names an editor part from [look B3], added to the same set with its own CSS, a README line and a part target.

### 2.1 Your courses (getting in), `/edit`

Owner ruling: getting in shows only your courses as Syntax's course cards (the cover with the course's name), plus New Course (N62 item 5).

- **Bar:** the site's Bar, unchanged. The page title "Your Courses" is in display size (28), 32 under the Bar, at the content's left edge (max 1100, gutter 24).
- **Grid:** `ui/card` CourseCard at its Library size, in the same grid as `src/site/library/`: 4 columns at 1100, 3 at 820, 2 under 640, gaps 24 (16 on phone). Each card is the cover (`components/CourseCover`) with the course name under it in item size, and a meta line, "Draft" or "Published 2 days ago", in meta 13 muted. Nothing else is on the card.
- **New Course:** the first cell, the same size as a card: a 2px dashed `--sx-tab-line` outline, radius 22, a 24 plus and "New Course" in item size. Clicking it opens section 2.2.
- **Click a card:** opens `/edit/:id`. Keys: the arrows move between cards and Enter opens one.
- **Right click, or the card's 44 More button (shown on hover and focus):** a menu (`ui/menu`) with Open, Course Settings (opens Profile, Your Documents, at that course), Duplicate and Delete (a ConfirmDialog, danger).
- **Empty:** only the New Course cell, with the StateBlock "No courses yet. Start one, or ask your AI to." under it, beside the AI button's marks.
- **Loading:** a LoadingBlock skeleton of 4 cards (cover in tint-1, line in tint-2), never a spinner.
- **Error:** the StateBlock "Your courses did not load." with Try Again (outline button). Logged as `editor.list_failed`.
- **Signed out:** Profile's signed-out page (`ProfileSignedOut`) with the line "Sign in to make courses."

### 2.2 New course

A Dialog (`ui/dialog`; a Sheet on phone), 440 wide.
- The title "New Course" (title 22). A "Name" field (TextInput, required, 1 to 80 characters). A "Cover Colour" field: six swatches from `components/courseColors.ts`, 32 circles, 8 apart. A "Start From" field: a Switch row of "Empty" and "One Lesson". The default is One Lesson, which makes "Lesson 1" with a Text page.
- Buttons: Cancel (quiet) and Create (primary, the one filled control).
- Create sends `POST /api/courses { course }`. On success it opens `/edit/:id` with the first page selected. A 422 shows the core's fix under the field it names.
- Keys: Enter creates, Escape cancels.

### 2.3 The course editor, desk (1280 and up)

Three regions on one background, split by 1px `--sx-border` hairlines, with no boxes and no shadows [look B3 editorShell], [rules 2]:

```
+------------------------------------------------------------------------------------------+
| Top bar 64                                                                                |
+----------------+------------------------------------------------------+------------------+
| Outline 264    | Stage (tint-1), page windows                         | Inspector 320    |
|                |                                                      | (or AI Steps 360,|
|                |                                    [zoom toolbar]    |  History 360)    |
+----------------+------------------------------------------------------+------------------+
```

**Top bar** (64, bg, a hairline under it; replaces the Bar inside a course):

| Element | Where | Shows | Does | Part |
|---|---|---|---|---|
| Back | left, 44 IconButton | an arrow left | goes to `/edit`, or to the course page if opened from there; Esc when nothing is selected | ui/action IconButton |
| Course name | after Back, 8 gap | title size 22, one line, ellipsis at 360 | click renames in place (TextInput at the same size); Enter saves (`course.rename`), Esc cancels | new ui/inlineEdit |
| Save state | after the name, 12 gap | meta 13 muted: "Saved", "Saving", "Offline, changes wait", or "Refused" in danger ink | clicking "Refused" selects the page with the problem | text |
| Edit / Preview | centre | Switch row, 40 tall | Preview opens section 2.10. Key P | components/capsule |
| People | right group | up to 4 avatars at 28, overlapping by 8, then "+3"; AIs show their mark | click opens the People menu (who is here and where); clicking a person jumps to their page | new ui/avatarStack |
| Undo, Redo | right group | 44 IconButtons | Ctrl+Z, Ctrl+Shift+Z | ui/action |
| History | right group | 44 IconButton, a clock | opens the History panel (2.8). Key H | ui/action |
| AI button | right group | the three marks, 44 tall | opens AI Steps (2.7). Key A | new ui/aiButton |
| Share | right group | outline Button "Share" | opens the Share dialog (2.9) | ui/action outline |
| Publish | right end | primary Button "Publish", the one filled control [rules 3], N64 item 6 | opens the Publish dialog (2.9) | ui/action primary |
| Profile | far right | the site's profile button | as everywhere | frame/ProfileMenu |

**Outline** (264 wide, resizable from 220 to 360 on an 8 edge; its width is kept in local storage):
- A header row, 48 tall: "Outline" in meta 13 muted, and a 44 IconButton plus (Add Lesson).
- The tree (new ui/tree) is an ARIA tree with a roving tabindex. A lesson row is 36 tall: a 16 chevron, the lesson name at item 16, and a CountMark of its pages. A page row is 36 tall with an indent of 20: the kind's icon at 16 (lucide: Text `AlignLeft`, Choose One `ListChecks`, Graph `ChartSpline`, Keypad `Calculator`, Build From Tiles `Blocks`), the page title (the first words of its prompt, or "Text page"), and an 8 danger dot when the page fails a check.
- Selected row: tint-2 fill, ink. Hover: tint-1. Focus: the site ring. Rows have radius 10.
- Clicking a page selects it, and the stage scrolls to its window (220, ease out). Clicking a lesson selects the lesson, and the inspector shows the lesson's name and description.
- Dragging a row lifts it with `--sx-shadow-float`, and a 2px accent line shows where it will drop. Dropping sends `lesson.move` or `page.move`; Escape cancels the drag.
- Between page rows, on hover, a 20 "+" appears at the left edge. It opens the Add Page menu: the kinds with a search, Duplicate and Paste.
- Keys: Up, Down, Left (collapse), Right (expand), Enter (focuses the inspector's first field), F2 (rename), Ctrl+D, Delete, Alt+Up and Alt+Down (move).
- Presence: a 16 avatar at the right of a row shows where another person or an AI is.

There is no layers panel. The outline is the only structure: course, lessons, pages. That is the "layers massively simplified" ruling (N63 item 3).

**Stage** (the rest; a tint-1 field, the one place a tint is the field [look B3 stage]):
- Each lesson is a row of page windows, left to right, with the lesson name above the row in meta 13 muted. Rows are 64 apart and windows 32 apart.
- **Page window:** 360 x 640 at 100% (phone size), bg, 1px `--sx-border`, radius 22. It is drawn by the website's own player pieces as real React components, with no iframe (N64 item 5). Above it, 8 up: the kind's icon and "Page 3, Choose One" in meta 13.
- Selected window: a 2px accent ring outside the border. Hover: the border goes to `--sx-border-strong`.
- **Inside a window, only course things can be selected** (N63 item 3): the prompt, each choice, the answer, a hint, a tile, the graph. Hovering a thing draws a 1px dashed accent outline (radius 10) and a small meta label such as "Choice 2". Clicking selects that thing: it gets a 2px accent outline, and the inspector scrolls to its field and focuses it. A div, a span, HTML or CSS can never be selected. A double click on text edits it in place, in the same font with a caret, and Enter or a click outside commits one `page.set` change.
- **Pan:** Space and drag, middle drag, or a two-finger scroll. **Zoom:** Ctrl and the wheel, or a pinch, from 25 to 200%, with CSS transforms on one layer [tech 1].
- **Zoom toolbar** (floating, bottom right, 16 in from the edges): float bg, float border, `--sx-shadow-pill`, radius pill, 40 tall. It holds minus, the percentage (click for 100%), plus, Fit (Shift+1) and Fit Selection (Shift+2) [look B3 toolbar], each with a tooltip and a shortcut chip (new ui/tooltip, new ui/kbd).
- Clicking the empty stage clears the selection.

**Inspector** (320, right; see section 2.4). Only one right panel shows at a time: Inspector, AI Steps or History. Opening AI Steps or History replaces the inspector, and closing them brings it back.

### 2.4 Page inspector, per kind

The inspector is built from each kind's schema in `packages/course` (N64 item 5), so a kind from an extension gets one with no extra code. Parts: new ui/inspector (`Field`, `FieldGroup`, `TextArea`, `NumberInput`, `Select`, `SegmentedField`) [look B3 inspector]. A Field is a label in meta 13 muted above the control, and a help or error line under it (danger ink). Groups are titled by a heading (item 16) and 24 of space, never a box. The body has 16 padding. Every edit is one change (`page.set`), sent 400 ms after the last keystroke or on blur, and it can be undone.

The header for every page (at the top, 56 tall): the kind's icon, the kind's name such as "Choose One" (item 16), "Page 3 of Lesson 1" in meta, and a 44 More button with Duplicate, Change Kind (when the fields map across), Move to Lesson and Delete.

| Kind | Fields, in order |
|---|---|
| **Text** | Title (TextInput); Body (TextArea; TeX between `$` signs shows rendered in the window); Figure (Select: none, image, graph). |
| **Choose One** | Prompt (TextArea); Choices (a list: each row has a TextInput, a 44 "correct" radio, a feedback TextInput under it, a drag handle and delete); Add Choice; Shuffle (Switch); Feedback When Wrong (TextInput); Hints (an ordered list). |
| **Graph** | Prompt; Function or Points (TextInput, TeX); Axes: x and y minimum and maximum (four NumberInputs in a 2 x 2 grid); What the Learner Does (Select: plot a point, drag a line, read a value); Accepted Answer and Tolerance; Hints. |
| **Keypad** | Prompt; Accepted Answers (a list of TextInputs, TeX); Checked By (SegmentedField: Exact, Equivalent, Within Tolerance); Tolerance (NumberInput, shown only for Within Tolerance); Keys Shown (chips); Feedback for Common Wrong Answers (pairs); Hints. |
| **Build From Tiles** | Prompt; Target (TextInput); Tiles (chips, each with a distractor toggle); Accepted Orders (a list); Hints. |

Every question kind shares the same lower group [products 3]: **Hints**, **Feedback**, and **Test This Page**, a TextInput where the author types an answer and sees the checker's verdict ("Correct" in accent ink, or "Not correct: 3/4 is not equal to 0.7"). It runs the core's checker locally; nothing is sent.

When a thing inside the window is selected, its field is outlined in accent and scrolled into view. Problems from `checkCourse` show under their field in danger ink. On "Refused", the first problem's field gets the focus.

With a lesson selected, the inspector shows Name and Description. With the course selected (clicking the name in the outline header), it shows Name, Description, Cover Colour and Category.

### 2.5 Empty, loading, error

- **Empty course:** the stage shows new ui/emptyStage in its centre: Sema at 64, "Add the first page" (title 22), one outline button "Add Page" (which opens the kind menu), and a meta line "Or ask your AI. Its steps show under the AI button." The outline shows "Lesson 1" with no pages.
- **Loading a course:** the top bar with a skeleton for the name, an outline of 6 skeleton rows (tint-1, radius 10), and three window skeletons on the stage. Never a spinner. After 8 s a "Still loading" meta line appears.
- **Error loading:** a StateBlock in the stage, "This course did not open.", with Try Again and Back to Your Courses. Not found, or no access: "You do not have access to this course. Ask its owner to share it." Logged as `editor.open_failed` with the status.

### 2.6 Conflict, refused change, offline

The server has the final say (N64 item 2).
- **Refused change** (422 from the core): the edit is rolled back in the window, and a toast says "Refused: a Choose One page needs one correct choice" with "Show" (which selects the field). The page's outline row keeps the danger dot until the problem is fixed. Logged as `editor.change_refused`.
- **Conflict** (409, a stale `baseVersion`): the client fetches `GET /changes?after=N`, applies them, and sends the person's pending edit again, once. If that also fails, a toast says "Someone changed this page at the same time. Your edit was not kept." with "Show Their Change", which opens History at that version. There is never a merge dialog.
- **Offline:** the save state reads "Offline, changes wait". Edits wait in memory only (no offline editing, N64 item 9) for up to 60 s; after that the fields lock with a muted line, "Reconnecting". On reconnect, `hello { since }` catches up and the waiting edits are sent.
- **Access removed while open:** on the `role` message, a Dialog says "You no longer have access to this course", with one button, Back to Your Courses.
- **View-only role:** the editor opens read only. Fields are plain text, Publish and Share are hidden, and "View only" shows in the save state's place.

### 2.7 AI Steps panel (read only)

Owner: "the AI button should just show the AI steps, not sending a message to it" (N63 item 4). Built as in [look A7]: new ui/stepList inside new ui/panel, 360 wide on desk, a Sheet on phone.

- Header, 56 tall: "AI Steps" (item 16), a CountMark of running runs, and a 44 close.
- **There is no text field anywhere.**
- **A run:** the AI's mark at 20, "Claude, over MCP" (item 16), a status sentence (body), and a time ("2 min ago", or, while running, a pulsing 8 accent dot and "Now", the one allowed loop). Its steps are under it.
- **A step:** a 36 row like a tree row, with a verb line made from the ops ("Added page 3 to Lesson 2", "Changed the prompt on page 4") and a meta line with the time and version. Several ops in one change collapse under the summary behind a 16 chevron. Clicking a step selects that page and scrolls the stage to it.
- **A refused step** is muted: "Tried to add a choice. Refused: needs one correct choice."
- **Undo:** two quiet buttons on hover of a run or a step, "Undo This Step" and "Undo This Run". They send `POST /undo` as the person, and the undo shows as a new step by the person. A refused undo reads: "Page 4 changed after this step, so it cannot be undone. Open History."
- **States:** never connected shows "Connect an AI" with the three marks and three short steps (copy the MCP address, add an API key from Profile, Your Documents, ask the AI to make a lesson). Connected with no runs shows Sema at 64 and "No AI has changed this course yet." Offline shows the last list and "Reconnecting". An error shows a StateBlock.
- Live: new steps slide in at the top of the open run (120 ms, opacity and 4px; instant with reduced motion).
- Logs: `ai_steps.open`, `ai_steps.undo`, `ai_steps.undo_refused`.

### 2.8 History

New ui/panel, 360 wide, in the same place as AI Steps.
- Header "History". A list of changes grouped by day, under a day heading in meta 13 muted. Each row has an avatar or AI mark at 20, a verb line, the time and the version. Published versions carry a "Published" label (outline, radius 7, like the CountMark).
- Clicking a row shows the course as it was at that version, read only, under a 44 bar: "Viewing version 41, Tuesday" with "Back to Now" and "Restore This Version" (outline). Restoring makes one new change out of the inverse ops of everything after that version; history only grows (N64 item 8).
- Key H toggles the panel; Esc closes it.

### 2.9 People, sharing, publishing: Profile's Your Documents and two dialogs

Owner (N65): the course documents, their sharing, people and roles, link access, publishing state and API keys live in a new Documents tab on Profile. The editor's Share and Publish buttons open small dialogs that show and change the same settings, with "All Settings in Profile" at their foot. Nothing lives only in the editor.

**Profile, "Your Documents"** is a Thick tab (`ui/island` Island and IslandHeader: 2px `--sx-tab-line`, radius 22, padding 24, or 18 on phone [uif 2]). It goes after "Your Courses and Tools" and before "Account and This Device" in `ProfilePage.tsx`. In the two-column layout (1120 and up) it sits in the main column.

- **IslandHeader:** "Your Documents", a CountMark of the courses, and at the right a compact outline Button "New Course" (opens 2.2). A meta subtitle: "Courses you make or help make."
- **Course rows**, not cards: Profile already shows covers in Your Courses and Tools, and a list of rows keeps to "so much less stuff". Each row is 64 tall: a 48 CourseCover thumbnail with radius 10, the name (item 16), a meta line ("Owner · Published 2 days ago · 3 people" or "Editor · Draft, never published"), and at the right a 44 IconButton Open (to the editor) and a chevron that opens the row's settings. Rows are split by 1px `--sx-border` hairlines, never boxes [uif 2].
- **An open row** (one at a time; its height opens over 220, ease out) has four groups, each titled by a meta heading:
  1. **People:** each person with an avatar at 28, their name, and a role Select (Owner, Editor, Viewer) or the text "Owner"; and a remove button (44 IconButton). An "Invite by Email" TextInput with a compact Invite button. Sends `PUT /api/courses/:id/members`.
  2. **Link Access:** a Switch row "Off / Can View / Can Edit", and a quiet "Copy Link" button. Sends `PUT /api/courses/:id/link`.
  3. **Publishing:** "Published version 38, 2 days ago" or "Never published"; "Draft has 4 changes since"; Publish (outline here, since Profile already has its filled control) and Unpublish (quiet, with a ConfirmDialog).
  4. **Danger:** "Delete Course" (danger quiet), with a ConfirmDialog that asks for the name to be typed. Owner only.
- **API Keys**, the last part of the same Thick tab, under a hairline and the heading "API Keys for AIs and the CLI": rows such as "Claude on my laptop · made 3 Dec · last used 2 h ago" with Revoke (danger quiet). "New Key" (compact outline) opens a Dialog that asks for a name, then shows the key once, in mono, with Copy and the line "This is shown once." Sends `POST /api/keys` and `DELETE /api/keys/:id`. The MCP address shows here too, with Copy.
- **Empty:** "No courses yet." and New Course. For keys: "No keys yet. An AI needs one to edit your courses over MCP."
- **Signed out:** the Thick tab does not show, because Profile is then its signed-out page.
- **Demo account:** the Thick tab shows two sample courses, read only, with the meta line "Sign in to make your own".
- Logs: `documents.open`, `documents.role_changed`, `documents.link_changed`, `documents.key_created`, `documents.key_revoked`.

**Share dialog** (editor, 480 wide): the People and Link Access groups, using the same parts as above, and "All Settings in Profile".

**Publish dialog** (editor, 480 wide): runs `checkCourse` first. When all is clear it reads "Publish version 42? Learners get it the next time they open the course." with Publish (primary). With problems it lists them ("2 problems"), each with its page and field; clicking one closes the dialog and selects it, and Publish is disabled. On success a toast says "Published" and the Profile row updates live.

### 2.10 Preview as learner

- The Edit / Preview switch, or P. The site's own lesson page (`src/site/lesson/`) plays the draft from the selected page, at its real size, under a 44 "Draft" bar (tint-1, hairline): "Preview of your draft" and "Back to Editing" (outline). Esc returns to the editor with the same page selected.
- "Whole Lesson" in the Draft bar plays the lesson from the start with progress, and records no progress.

### 2.11 Course page, draft and release (learner side)

- On `/course/:id`, an author sees Edit (outline Button) beside the title, and, when the draft is ahead, a meta line under the title: "Your draft has 4 changes since this release. Open Draft".
- For everyone else nothing changes: they see the published release only.

### 2.12 Keyboard help

`?` opens a Dialog listing every command of section 3 with its kbd chips, grouped as Move, Edit and View.

### 2.13 Middle widths (768 to 1279)

The outline collapses to a 56 rail of lesson initials. Clicking it opens the outline as a floating panel (tint-1, `--sx-shadow-float`, which is on the allowed float list). The inspector stays 320.

### 2.14 Phone width (under 768)

- Top bar, 56 tall: Back, the course name (item 16), the AI button, and a More menu (Share, Publish, History, Preview).
- The selected page window alone, full width minus 16 gutters, scaled to fit. Swiping left and right moves between pages.
- Bottom bar, 56 tall, in the Dock's place: Outline (opens a Sheet with the tree), Edit Page (opens a Sheet with the inspector) and Add Page.
- Tapping a prompt or a choice opens the inspector Sheet at its field. Drag, multi-select and zoom are off. Text fields and hints can be edited; inputs use 16 font [uif 7].

## 3. Commands, state, server calls

### 3.1 Commands

One registry (`src/site/edit/commands.ts`). Each command has an id, a Title Case label, keys, `when` (a test on the selection), and a `run` that sends core ops. Menus, the key handler, the help dialog and WebMCP all read it. Ctrl means Cmd on a Mac.

| Id | Label | Keys | Ops or call |
|---|---|---|---|
| `undo` | Undo | Ctrl+Z | `POST /undo` |
| `redo` | Redo | Ctrl+Shift+Z | `POST /undo { version }` of the last undo |
| `select.next` | Next Page | Down, J | none |
| `select.prev` | Previous Page | Up, K | none |
| `select.parent` | Select Lesson | Left | none |
| `select.clear` | Clear Selection | Esc | none |
| `page.add` | Add Page | N | `page.add` |
| `page.duplicate` | Duplicate Page | Ctrl+D | `page.add` with the copy |
| `page.delete` | Delete Page | Delete, Backspace | `page.remove` |
| `page.moveUp` | Move Up | Alt+Up | `page.move` |
| `page.moveDown` | Move Down | Alt+Down | `page.move` |
| `page.copy` | Copy Page | Ctrl+C | none |
| `page.paste` | Paste Page | Ctrl+V | `page.add` |
| `page.test` | Test This Page | T | none (local checker) |
| `lesson.add` | Add Lesson | Shift+N | `lesson.add` |
| `lesson.rename` | Rename | F2 | `lesson.rename` |
| `lesson.delete` | Delete Lesson | Shift+Delete | `lesson.remove` |
| `course.rename` | Rename Course | click the name | `course.rename` |
| `choice.add` | Add Choice | Ctrl+Enter in a choice | `page.set` |
| `edit.inPlace` | Edit Text | Enter, double click | `page.set` |
| `view.preview` | Preview | P | none |
| `view.fit` | Fit All | Shift+1 | none |
| `view.fitSelection` | Fit Selection | Shift+2 | none |
| `view.zoomIn` | Zoom In | Ctrl+= | none |
| `view.zoomOut` | Zoom Out | Ctrl+- | none |
| `view.zoomReset` | Zoom to 100% | Ctrl+0 | none |
| `panel.ai` | AI Steps | A | none |
| `panel.history` | History | H | none |
| `panel.outline` | Toggle Outline | Ctrl+\ | none |
| `course.share` | Share | none | dialog |
| `course.publish` | Publish | Ctrl+Shift+P | `POST /publish` |
| `help.keys` | Keyboard Shortcuts | ? | none |

Single-letter keys never fire while a text field has the focus. The core names `page.move` here; if the core has only `page.remove` and `page.add`, the editor sends both in one batch until a `page.move` op is added.

### 3.2 The editor's state (Zustand, N64 item 5)

```ts
interface EditorState {
  courseId: string
  role: 'owner' | 'editor' | 'viewer'
  doc: CourseDocument          // from packages/course: the confirmed server copy
  version: number              // the server version of doc
  pending: PendingChange[]     // sent, not yet confirmed: { clientId, ops, baseVersion }
  view: CourseDocument         // doc with pending applied: what is drawn
  selection:
    | { kind: 'none' }
    | { kind: 'course' }
    | { kind: 'lesson'; lessonId: string }
    | { kind: 'page'; lessonId: string; pageId: string; part?: PagePart }
  // PagePart names a course thing only: { part: 'prompt' } | { part: 'choice'; index } |
  // { part: 'answer'; index } | { part: 'hint'; index } | { part: 'tile'; index } | { part: 'graph' }
  rightPanel: 'inspector' | 'ai' | 'history'
  camera: { x: number; y: number; zoom: number }
  connection: 'connecting' | 'live' | 'offline' | 'closed'
  people: Person[]             // presence, from the room
  runs: AiRun[]                // AI Steps, from course_runs and course_changes
  problems: CourseProblem[]    // from checkCourse(view), by lesson, page and field
  historyAt: number | null     // a version being viewed read only
}
```

Rules: `view` is always `applyOps(doc, pending)`. A `change` message from the room applies to `doc` and drops the matching pending entry. The selection survives changes, and moves to the nearest page when its page is removed.

### 3.3 Server calls and live messages, per action

These match the proposed server [server 5.4, 5.5, 5.6] being built in `server/`.

| Action | Call | Live message others receive |
|---|---|---|
| Open Your Courses | `GET /api/courses` | none |
| Create a course | `POST /api/courses` | none |
| Open a course | `GET /api/courses/:id`, then the websocket `/api/live` with `hello { token, courseId, since }` | `people { joined }` |
| Select a page | websocket `here { lessonId, pageId }`, throttled to 250 ms | `people { moved }` |
| Any edit | `POST /api/courses/:id/ops { ops, baseVersion }` | `change { version, actor, ops }` |
| Undo, Redo, undo an AI step or run, restore a version | `POST /api/courses/:id/undo { version? }` | `change` (with `undoes`) |
| History | `GET /api/courses/:id/changes?after=N` | none |
| Share, roles | `PUT /api/courses/:id/members` | `role { role }` to the person changed |
| Link access | `PUT /api/courses/:id/link` | none |
| Publish | `POST /api/courses/:id/publish` | `change`, carrying the new `published_version` |
| Learner read, preview | `GET /api/published/:id` for learners; authors preview from `view` | none |
| API keys | `POST /api/keys`, `DELETE /api/keys/:id`, and `GET /api/keys` (added) | none |
| AI Steps | reads `course_runs` and `course_changes` (`GET /changes`); live through `change` with `actor.kind: 'ai'` and a `run_id` | `change`, `people` (an AI while a call runs) |
| Token expiry | websocket `reauth { token }` | none |

Two things are asked of the server work: `course_changes` gains `run_id` and `summary`, with a `course_runs` table [look A7], so the AI Steps panel has a source; and `GET /api/keys` lists keys for Profile. The MCP tools are as in [server 5.6].

## 4. Build order: small PRs into `next`, each ending with something to click

| # | PR | Something to click | Depends on |
|---|---|---|---|
| E1 | `server/`, minimal (another agent is building it now) | the server tests, and `curl` | none |
| E2 | React 19 for the website | the site, as before | none (N64 item 7) |
| E3 | Editor parts in `src/site/ui/`: panel, tree, inspector fields, tooltip, kbd, toast, avatarStack, inlineEdit, shown on `/dev/ui` | `/dev/ui` shows each part, light and dark | none |
| E4 | The lazy `/edit` route, and Your Courses with New Course, against the server | open `/edit`, make a course | E1, E3 |
| E5 | Profile, Your Documents: rows, open row, People, Link Access, Publishing, API Keys | Profile lists your courses; make a key | E1, E3 |
| E6 | Editor shell: top bar, outline (select, add, rename, reorder), empty stage | the outline works on a real course | E4 |
| E7 | Stage: page windows drawn by the player pieces; pan, zoom, fit | see every page of a course | E6 |
| E8 | Selecting course things inside windows; inspector for Text and Choose One | click a choice and edit it | E7 |
| E9 | Inspectors for Graph, Keypad and Build From Tiles; Test This Page | edit every kind | E8 |
| E10 | The room: live changes, presence, conflict, refused, offline | two tabs edit one course | E8 |
| E11 | Undo and History | undo across a reload | E10 |
| E12 | AI Steps panel, and the AI button inside a course | an MCP client's edits appear as steps | E10, the server's MCP |
| E13 | Share and Publish dialogs; the course page's Edit button and draft line; the Library entry | publish, then see it as a learner | E5, E11 |
| E14 | Preview as learner | P plays the draft | E7 |
| E15 | Phone width | edit a hint on a phone | E9 |
| E16 | The speed budget check in CI (N64 item 11), the keyboard help, WebMCP | `?`, and the budget report | all |

### Conformance table (every PR carries one)

| Plan line (section and words) | Built as | Light | Dark | Desk | Phone | Screenshot path | Kept? |
|---|---|---|---|---|---|---|---|
| 2.3 Outline: "Selected row: tint-2 fill, ink." | `ui/tree` `.sx-tree-row[aria-selected]` | yes | yes | yes | not shown | ... | yes, or no and why |

Each PR also lists the RULES.md scores of every screen it touches, and the logs it adds.
