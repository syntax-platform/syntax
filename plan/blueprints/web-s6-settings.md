# Blueprint: Website slice 6, the settings area (Settings, Extensions, Add)

## Narrow Tabs

DesktopBar and PhoneTopBar share SettingsTabs. Its three links keep their own widths and share the measured pill, scroller and glass arrows with CapsuleControl. The arrows move the view without changing pages. Arrow keys move focus, Enter follows a link, and resizing keeps the focused or selected item in view. Sema's Shape and Tail rely on this same overflow behavior, with no outer set of arrows. Test focus underneath an arrow and check both browsers at 320, 390 and desktop widths, including touch and reduced motion.

## Purpose

### Saving Choices

Settings confirms a change only after the device accepts it. Reset attempts every write and checks all three results. A failed write keeps the choice working for this visit, explains how to try again and logs a warning. Test denied writes for color, sound, Sema and reset, as well as successful changes across a reload.

This slice builds the three screens of the settings area on top of the slice 1 frame (`DesktopBar`, `PhoneTopBar`, `PhoneBottomBar`, `SiteFrame`), the shared capsule (`src/site/components/capsule/`), the slice 1 design tokens, and the slice 3 `CourseCover`:

1. **Settings** at `/settings`: changes color mode, sounds, how Sema looks, and what the Syntax mark opens, with quiet immediate saving and a confirmed reset of all settings.
2. **Extensions** at `/settings/extensions`: lists every course and tool installed on this device from `useRegistryStore`, letting the learner turn each off or on, repair a broken one, or remove it after confirming, with a designed empty state.
3. **Add** at `/add`: finds courses and tools from the community catalogue and narrows the list in place via the top search field, adds them without requiring an account, reveals newly added courses outlined in the Library, and offers quiet "From a file" and "From a link" panels alongside offline and failed-catalogue states.

It does not change the legacy extension format, Home's activity timeline, Profile, Course pages, or Lesson internals.

---

## Screen 1: Settings (`/settings`)

### What this screen is for
Changes how Syntax looks, sounds, and behaves, and how Sema looks, with every choice saving at once on this device.

### What the eye lands on
1. **The title "Settings"**, aligned on the content column's left edge, with a quiet status spot beside it ("Saved" or "Settings reset") that appears briefly when something changes.
2. **Appearance and sound**, the first group of controls, with the shared outlined capsule and raised sliding pill for Color mode and Sounds.
3. **Sema**, with a live small Sema beside the shape, tail, and expression pickers.

At rest there is no filled accent button anywhere on the page. Color comes only from Sema and the keyboard focus ring.

### Sections and rows
Grouped into three calm sections with no boxes wrapping groups and no section holding a single lonely row:

1. **Appearance and sound**
   - **Color mode**: quiet line `"Follows your device until you pick light or dark"`, `CapsuleControl` with `"Match device"`, `"Light"`, `"Dark"`.
   - **Sounds**: quiet line `"Plays short chimes during lessons"`, `CapsuleControl` with `"On"`, `"Off"`.
2. **Sema**
   - Live small Sema (`SettingsSema`, same `Sema` mount as `HomeSema`, 68px, interactive on click/poke, paused under reduced motion, never a keyboard stop) beside three `CapsuleControl` (`size="small"`) rows reading and writing `SyntaxPrefs`:
   - **Shape**: `SEMA_SHAPES` (`Classic`, `Jenson Star`, `Squircle`, `Pebble`, `Capsule`, `Triangle`, `Hexagon`, `Cloud`, `Droplet`).
   - **Tail**: `SEMA_TAILS` (`Jenson`, `Palatino`, `Original`, `Bembo`, `Poliphilus`, `Garamond`, `Gill Sans`, `Didot`).
   - **Expression**: `SEMA_EXPRESSIONS` (`Neutral`, `Happy`, `Laughing`, `Excited`, `Proud`, `Curious`, `Attentive`, `Surprised`, `Confused`, `Suspicious`, `Shy`, `Sleepy`, `Unimpressed`, `Sad`, `Angry`, `Scared`).
3. **Navigation and reset**
   - **What the mark opens**: quiet line `"Chooses where Syntax in the top bar takes you"`, `CapsuleControl` with `"Home"`, `"Library"`, plus a quiet `"Reset"` button beside it that returns the mark to `"Home"` (shown when changed or disabled when already default).
   - **Welcome page**: quiet line `"See the first-visit screen again"`, quiet link `"See the welcome page again"` to `/welcome?from=settings`.
   - **Reset all settings**: quiet line `"Returns color mode, sounds, Sema, and the mark to how Syntax came"`, neutral outline button `"Reset all settings"`.

Below the sections: fenced `<Slot name="settings.end" />`.

### Every state and exact words
- **Default**: all controls show current persisted values; no saved badge until a change occurs.
- **Change made**: saves immediately to `localStorage` and shows quiet `"Saved"` beside the title (announced politely via `aria-live="polite"`), fading after 2.2 seconds.
- **Reset confirm dialog**: opened by `"Reset all settings"`. Heading `"Reset all settings?"`, body `"This returns color mode, sounds, Sema, and what the mark opens to how Syntax came. Your courses and progress are kept."`, buttons `"Cancel"` (first) and `"Reset all settings"` (second, neutral outline, never filled). Confirming resets all values and announces `"Settings reset"`.
- **Phone (`< 640px`)**: every row stacks its label above its control; Sema sits cleanly above its three pickers; touch targets are at least 44px; `CapsuleControl` scrolls sideways inside its own capsule without horizontal page scroll.
- **Reduced motion**: pill changes are instant and Sema settles without looping animations.
- **Throwing slot**: `settings.end` isolates any crashing entry into `"{label} couldn't load."` + `"Try again"`, leaving Settings working.

### What is deliberately not on this screen
- Theme packs (`SITE.md` section 4: removed).
- Tool switches (live on Extensions only).
- Backup and saved data deletion (live on Profile).
- Sign-in prompts or account menus.
- Underline tab styles (ruled out by owner on 2026-12-05).

---

## Screen 2: Extensions (`/settings/extensions`)

### What this screen is for
Lists every course and tool added to Syntax on this device so a learner can turn one off or on, repair a broken one, or remove it.

### What the eye lands on
1. **The title "Extensions"** with a quiet tabular count beside it on desktop (`"8 extensions"`, `"1 extension"`, hidden when empty).
2. **The list of installed items**, starting with course covers (bringing full-bleed color) followed by tools with crisp icons, all aligned on one vertical edge.

At rest there is no filled button on the screen.

### Rows and actions
Reads directly from `useRegistryStore`. When both courses and tools are installed, shows two calm headings (`"Courses"` and `"Tools"`, regular weight, no boxes). When only one kind exists, shows the list directly.

Each row holds:
- **Cover or icon** (`64x48` 4:3 frame): `CourseCover` for courses (muted at half strength when turned off), or a rounded tile holding the tool's validated `iconSvg` (or a clean fallback icon) for tools.
- **Name** (semibold, 1-line ellipsis on desk, 2-line max on phone; courses link to `/course/<id>`).
- **One quiet line**: what it is and its state:
  - Course, active: `"Course, by Syntax"` (or author display name).
  - Course, turned off: `"Course, turned off"`.
  - Tool, active: `"Tool, by Syntax"` (or `"Course tool, by Syntax"` for embedded tools).
  - Tool, turned off: `"Tool, turned off"`.
  - Broken item: plain explanation in place of the author line (for example `"Math Graph Engine is turned off."` or `"Needs Math Graph Engine to open."`).
- **Actions** at the right:
  - Fenced `<Slot name="extensions.row.actions" props={{ record, isBroken }} />`.
  - Healthy row: `"Turn off"` (when on) or `"Turn on"` (when off), plus `"Remove"`.
  - Broken row: `"Repair"` (re-enables or restores missing official dependencies / clears broken state in the registry) plus `"Remove"`.

### Every state and exact words
- **Normal list**: all installed courses and tools with immediate off/on toggles.
- **Broken extension**: detected via `computeCourseDependencyStatus(records, id)` (missing or disabled required tool) or preview override. Shows plain-English reason, `"Repair"` and `"Remove"`. Pressing `"Repair"` fixes the dependency in `useRegistryStore` and logs `extensions.repaired`.
- **Remove confirm dialog**: heading `"Remove <name>?"`. Body for a course: `"Removing keeps your progress. You can add it again later."` Body for a tool: `"Removing takes this tool off this device. You can add it again later."` (plus `"Used by <course names>."` if installed courses depend on it). Buttons: `"Cancel"` first, `"Remove"` second (never filled).
- **Empty list**: title line shows `"Extensions"` alone (no count). Centred block with a 3-tile outline drawing (one accent stroke, no fill), `"Nothing added yet"`, `"Courses and tools you add on this device show up here."`, and one neutral outline button `"Add a course"` leading to `/add`.
- **Phone (`< 640px`)**: each row keeps cover/icon and title on top, with actions cleanly aligned on a 44px touch row underneath so nothing crowds or overflows horizontally.
- **Throwing slot**: a crashing entry in `extensions.row.actions` is contained inside its row without breaking the list or actions.

### What is deliberately not on this screen
- Items the learner has not added (those live on Add).
- Update feeds, version numbers, or raw JSON/manifest editors.
- Legacy "plugin" or "package" wording.
- New extension formats or manifest schemas.

---

## Screen 3: Add (`/add`)

### What this screen is for
Finds a course or tool from the catalogue and adds it to this device, or adds one from a file or a link.

### What the eye lands on
1. **The title "Add"** with its quiet count (`"18 courses"`, or `"3 of 18 courses"` when narrowed), and two quiet choices on the right: `"From a file"` and `"From a link"`.
2. **The catalogue list**, where 4:3 course covers carry all resting color and each row carries one `"Add"` button.

Typing in the frame's top search field (`"Search courses and tools"`) narrows this list directly in place without opening a popover over the page.

### Rows and actions
- Optional `CapsuleControl` (`"All"`, `"Courses"`, `"Tools"`) shown only when both uninstalled courses and uninstalled tools are present.
- Each row holds:
  - **Cover or icon** (`88x66` on desk, `72x54` on phone): full-bleed `CourseCover` for courses, rounded icon tile for tools.
  - **Name** (semibold, 1-line ellipsis on desk, 2-line max on phone).
  - **One quiet line**: factual subject and author (`"Math, by Syntax"`, `"Computer science, by Syntax"`, or `"Tool, by Syntax"`).
  - **One action**:
    - Before adding: `"Add"` (neutral outline button). Pressing installs into `useRegistryStore` (`skipSignInCheck: true`, no account needed), marks `markHasHadCourse()` for courses, keeps the item in place during this visit marked `"Added"`, and shows a quiet notice (`"<name> added"`).
    - After adding: `"Added"` (with a small check icon). Pressing `"Added"` on a course opens `/library?added=<id>`, which opens the Library on `"All"`, scrolls to the new course, and draws the ink outline once round its cover (`library.md` 5.5). Pressing `"Added"` on a tool opens `/settings/extensions`.
- Below the list: fenced `<Slot name="add.end" />`.

### Quiet panels: "From a file" and "From a link"
Each opens a small, clean dialog panel (`AddImportPanel`) with `"Close"` and Escape dismissal:
- **From a file**: chooses a `.syntaxcourse`, `.syntaxplugin`, `.syntaxembeddedplugin`, or `.json` file via `parsePackageFile`. Works offline. Invalid file shows `"This file isn't a Syntax course or tool. Choose another file."` Valid file shows **Look before adding**: name, `"by <author>"`, what it is (`Course` or `Tool`), short summary, and `"Add and start"` (the panel's single filled accent button for courses) beside `"Add"` (neutral outline; for tools, `"Add"` alone).
- **From a link**: pastes an `https://` link and checks it (`validatePackageManifest`). When offline, shows `"Needs a connection"` and disables checking. Invalid or unreachable link shows `"Couldn't read a course or tool from that link. Check the link and try again."` Valid link shows the same **Look before adding** confirmation.

### Every state and exact words
- **Narrowed in place**: count updates (`"3 of 18 courses"`).
- **Nothing matches typed letters**: centred block with search outline drawing (one accent stroke), `"No course matches \"<query>\""`, `"Check the spelling, or add a course from a file or a link."`, and `"Clear search"`.
- **Loading catalogue**: neutral still skeleton rows in the list's final positions, count reads `"Loading courses"`.
- **Offline**: `"From a file"` stays available. Centred block with broken-line drawing (one accent stroke), `"You're offline"`, `"Finding courses needs a connection. A course in a file can still be added."`, `"From a file"` and quiet `"Try again"`.
- **Failed catalogue**: centred block with slipped-cover drawing (one accent stroke), `"Can't reach the list right now"`, `"Your courses still work. You can still add one from a file."`, `"Try again"` and quiet `"From a file"`.
- **All catalogue items already added**: centred block with `"You already have every course in the list"`, `"You can still add a course from a file or a link."`, `"Open your Library"`.
- **Phone (`< 640px`)**: frame top bar holds the back arrow and the `"Search courses and tools"` field in place of the screen title; `"From a file"` and `"From a link"` sit cleanly on one row under the Settings sections capsule; rows stack neatly with 44px touch targets.
- **Throwing slot**: `add.end` isolates crashes without breaking the catalogue or import panels.

### What is deliberately not on this screen
- A second search field inside the page (there is one search, in the frame).
- Store/marketplace chrome, ratings, badges, prices, or promotional banners.
- Sign-in gates to add a course (`SITE.md` journey 3).

---

## Files added and modified

### Added under `src/site/settings/`
- `src/site/settings/settingsModel.ts`: defaults, `loadSitePrefs`, `resetAllSiteSettings`, sound storage helpers, and plain-English formatting helpers.
- `src/site/settings/SettingsSema.tsx`: live small Sema preview mounting `src/mpm2d/mascot/Sema.tsx` using the same pattern as `HomeSema`.
- `src/site/settings/SettingsPage.tsx`: Settings screen (`/settings`) with `CapsuleControl` pickers, quiet save indicator, mark-target reset, confirmed reset-all dialog, and `settings.end` slot.
- `src/site/settings/extensionsData.ts`: registry adapter computing installed items, broken dependency status, real repair logic, and cover/icon mapping.
- `src/site/settings/ExtensionsPage.tsx`: Extensions screen (`/settings/extensions`) with turn off/on, repair, confirmed remove dialog, empty state, and `extensions.row.actions` slot.
- `src/site/settings/addData.ts`: community catalogue + built-in topic courses builder into valid installable `SyntaxPackageManifest` entries, in-place search filter, and preview overrides.
- `src/site/settings/AddImportPanel.tsx`: small "From a file" and "From a link" panels with Look-before-adding confirmation.
- `src/site/settings/AddPage.tsx`: Add screen (`/add`) with in-place search narrowing, Add -> Added -> Library outline flow, offline/failed/loading/empty states, and `add.end` slot.
- `src/site/settings/SettingsStates.tsx`: shared centred message-state blocks with custom outline SVG drawings (single accent stroke) and confirm dialog primitive.
- `src/site/settings/settings.css`: all styles for Settings, Extensions, and Add built strictly from slice 1 CSS tokens and shared capsule classes.
- `src/site/__tests__/settings-area.test.tsx`: Vitest + Testing Library unit and DOM tests.
- `scripts/verify-site-s6.mjs`: Playwright verification and screenshot capture script.

### Modified
- `src/site/SiteApp.tsx`: mount `SettingsPage`, `ExtensionsPage`, and `AddPage` on `/settings`, `/settings/extensions`, and `/add`, wire `loadSitePrefs`, sound persistence, reset all, catalogue retry, and `searchValue` on `/add`.
- `src/site/components/SearchField.tsx`: treat `mode === 'add'` as an in-place narrowing mode (like `mode === 'library'`) so typing on `/add` narrows the catalogue list in place instead of opening the global search popover over it.
