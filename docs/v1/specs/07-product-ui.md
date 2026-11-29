> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 07. Product and UI

Design lead: product and UI for Syntax Extensions V1. Status: proposal for owner and critic review. Date: 2026-11-29.
Scope: shell information architecture, every core screen and its states, extension management flows, the lesson player, design tokens, regressions against `eb8d860`, accessibility, mobile, acceptance checks.
Ranking used for every trade-off: functionality, then reliability, then simplicity, then extensibility.

This design owns layout, placement and visuals. Design 08 owns the words, states and log events; where a message appears below, the exact copy is 08's and is quoted, not rewritten. Design 02 owns slot and surface names; this design says where they render and how they look. Design 04 owns the player runtime; this design specifies the default player view.

---

## 0. Summary of decisions

1. **Five core places, nothing else.** Home, Library, Extensions, Settings, Profile. Course pages, tool screens and the lesson player are extension screens inside the shell frame. Today's split between Extensions and Community Hub disappears: **Extensions** is the one place to discover, install, update, inspect and manage everything. "Community Hub" stays as the name of the catalog that feeds its Discover section (and of the separate website).
2. **Restore the original, do not redesign it.** Home (course hero with level path and Start), Library (subject groups of illustrated cards with "0/16 lessons" and "Details") and the lesson player come back from `eb8d860` by moving code, guarded by screenshot comparison. The current generic "Workspace" dashboard cards go away.
3. **Course covers.** Every core screen in this design works with a course-supplied cover image and a generated fallback.
4. **Extensions page: one search, four sections, one add button.** Needs attention, Updates, Installed, Discover. One "Add from file or link" button replaces the two "Install from URL" forms and the "Local development" form, which moves to Settings, Developer.
5. **One detail page for every extension**, installed or not, at `#/extensions/:id`, with tabs About, What it adds, and Log. "Inspect" on any toast opens the Log tab at the event.
6. **The lesson player is the `eb8d860` player, specified as a contract.** Its Check bar, feedback colors, timings, sounds, keyboard and mobile sheet are written down here as numbers so later rewrites cannot drift (they drifted in V3).
7. **Draw is a split view toggled from the top-right pencil**, filling 02's `lesson.workspace` slot. Side by side above 860 px, stacked with a draggable divider below, as in the original.
8. **Five failure surfaces, each with one job:** inline card (a block or a screen failed), toast (something changed you should know), banner (a lasting condition), Safe Mode screen (Syntax started without extensions), static recovery page (Syntax itself failed). No other failure UI exists.
9. **Tokens come from our own tuned values.** One `src/core/tokens.css` collects the values already in `lesson.css` and `mpm2dBrilliant.css`. An industry study of interactive lesson platforms confirmed the principles (semantic feedback colors, 100 to 300 ms motion, one easing curve, a short radius scale).
10. **Mobile gets four bottom tabs:** Home, Library, Extensions, Profile. Settings lives in Profile and the menu.

---

## 1. Evidence

### 1.1 Screens compared

Screenshots in `designs/07-shots`: `base-*` from `eb8d860` (baseline, port 5190), `cur-*` from the current branch `feat/v15-release-rehearsal` (port 5189), `-d` desktop 1440 wide, `-m` mobile 390 wide. Three were added in this pass: `base-lesson-pen-closed-d.png`, `base-lesson-pen-open-d.png`, `base-lesson-help-d.png`.

| Screen | Original (`eb8d860`) | Current |
|---|---|---|
| Home | "Welcome!", streak card ("Ready to start? 0 of 16 lessons completed", Open course), course hero with illustration, "LEVEL 1", level path preview, blue Start, pill "Open your Library to switch courses..." (`base-home-d.png`) | "Welcome to Syntax" box plus four generic "Workspace" cards: Library, Extensions & Courses, Community Hub, Settings (`cur-home-d.png`) |
| Library | Subject groups with icons (Math, Computer Science), illustrated cards with short code (MPM2D), favorite star, "0/16 lessons", "Details"; filter All, Official, Community; Community Hub button; "Manage plugins & packages" (`base-library-d.png`) | "0 apps", "Import doc", empty box mentioning "standalone or embedded extensions" (`cur-library-d.png`) |
| Course page | Left: course card with art, description, lesson and exercise counts, dates. Right: level header, winding level path, Start card. Course tabs in header (Unit 2, Conference, Playbook) after "Library" (`base-course_mpm2d-analytic-geometry-d.png`) | No course installed by default |
| Extensions | "Plugins": search, groups (Theme packs, App plugins, Embedded engines, Installed courses), colored icons, toggles, Open (`base-plugins-d.png`) | "Mods and courses", Upload .syntax, Install from URL, Local development, a second INSTALL FROM URL, empty Installed (`cur-extensions-d.png`) |
| Community Hub | Search, kind tabs with counts, sort (Featured, A-Z, Installed), Featured and Directory card grids (`base-community-d.png`) | Empty box with Refresh, Extensions, Web Hub buttons (`cur-community-d.png`) |
| Profile | Guest card, four stats, Account & Cloud Sync, "Your courses" with progress bars, Workspace section (`base-profile-d.png`) | Guest card, streak, days active, installed, documents, activity heatmap, sessions chart, Account & Cloud Sync (`cur-profile-d.png`) |
| Settings | Color mode, logo destination, momentum slide, theme packs, core workspace tools, learning and pen options, Sema, sounds and voice, welcome tour (`base-settings-d.png`) | Color mode, navigation bar style, logo destination (each with a reset control), Sema, sound, backup and restore, welcome tour (`cur-settings-d.png`) |
| Lesson | Close, back arrow, green progress track, check dots, Sema, help, playbook, pencil; bordered surface; floating Check and Skip; yellow retry state with inline feedback (`base-lesson-*`) | Not reachable without a course |

### 1.2 Original player facts used in this design

All from `eb8d860`. `src/lessons/lesson.css` lines 1 to 106 (layout, footer, feedback colors, mobile sheet), `src/lessons/LessonControls.tsx` (footer labels and states), `src/mpm2d/mpm2dBrilliant.css` lines 9 to 56 (graph and choice tokens) and 2170 to 2190 (pen split), `src/mpm2d/GeoLessonPlayer.tsx` lines 337 to 410 (portrait split at 859 px), 772 to 805 (keyboard), 811 to 820 (split ratios and snaps), 1155 to 1170 (pen toggle labels), `src/mpm2d/pageTypes.ts` lines 221 to 233 (which pages allow drawing), `src/services/lessonSounds.ts` (cue vocabulary).

### 1.4 Interactive lesson design principles

An industry study of interactive lesson platforms informed these principles.

- **Motion:** keep transitions between 100 and 300 ms. The original Syntax player uses `cubic-bezier(.22,1,.36,1)` for the pen split and line draw-in.
- **Radii:** use a short named scale for choices, panels and pills.
- **Feedback colors are semantic and gentle:** correct is green, a retryable miss is amber, never red. Red is kept for real errors. The original Syntax player already follows this (yellow retry, gray final miss).
- **One primary action, always in the same place**, bottom center, with the page content above it and nothing competing.
- **A fixed sound vocabulary** shared by every interactive.
- **Text pages are quiet:** one column, generous vertical whitespace, a single Continue.

---

## 2. Information architecture

### 2.1 Map

```
Syntax
  Home  #/                         continue learning, current course hero
  Library  #/library               installed courses (and tool screens), grouped by subject
    Course page  #/course/:id/*    extension screen (level path, details); header tabs come from the course
      Lesson player  #/course/:id/lesson/:lessonId   immersive, own top bar
  Extensions  #/extensions         one place: needs attention, updates, installed, discover
    Extension detail  #/extensions/:id      About | What it adds | Log
    Add from file or link (sheet)           also: drop a file anywhere, or open #/install?url=...
  Settings  #/settings             app preferences; extension settings at #/settings/ext/:id
    Diagnostics  #/settings/diagnostics     core log, crash reports, copy bug report
    Developer  #/settings/developer         only when Developer mode is on
  Profile  #/profile               account, sync, progress, activity, Course data (delete per course)
  Tool screens  #/mod/:id/:screen  extension screens opened from Library, menu or palette
  Safe Mode     shown in place of Home when Syntax started without extensions
  Recovery      #/recovery and static HTML in index.html when React cannot start
```

### 2.2 Routes

| Route | Screen | Zone (02) | Change from today |
|---|---|---|---|
| `#/` | Home | Guarded | Restore `eb8d860` Home. |
| `#/library` | Library | Guarded | Restore illustrated cards. Remove "apps", "documents", "Import doc". |
| `#/course/:id/*` | Course screens | Open | Rendered by the course inside the shell frame. |
| `#/extensions` | Extensions | Sealed | Merges `ExtensionsPage.tsx`, `CommunityHubPage.tsx`, `ModsPanel.tsx`, `NativeDevExtensions.tsx`. |
| `#/extensions/:id` | Extension detail | Sealed | New. Replaces `#/community/:id`. |
| `#/install?url=` | Install confirm sheet over the current page | Sealed | New. |
| `#/settings`, `#/settings/:section`, `#/settings/ext/:id` | Settings | Sealed core sections, guarded extension sections | Adds Diagnostics, Developer and per-extension pages. |
| `#/profile` | Profile | Guarded | Adds Your courses and Course data. |
| `#/mod/:id/:screen` | Tool screen | Open | Keep. |
| `#/recovery` | Recovery | Sealed | New (02, 08). |
| `#/community`, `#/community/:id`, `#/plugins` | Redirects | | Redirect to `#/extensions` and `#/extensions/:id` so old links and bookmarks keep working. |
| `#/ext/*`, `#/native-extension/*` | Removed | | Old runtimes go away (01). Redirect to `#/library` with no message. |

### 2.3 Header and navigation

The header is the sealed rail from 02 section 3.2. Height 64 px desktop, 56 px at 768 px and below, as today.

**Learning context** (Home, Library, Profile, course pages, tool screens):
```
[Syntax Dev + Sema mark]  [Home] [Library]  ...extension header actions...  [Search Ctrl K] [sound] [theme] [avatar or Sign in] [menu]
```
- The Sema mark beside the logo returns (it was in `eb8d860`, it is missing now). It is the `TopBarSema` from `src/mascot`, so idle animation and pokes work there.
- Home and Library tabs keep their icons (the original had them) and the sliding underline. The underline is placed correctly on first paint: the active tab is computed from the route before the first render, so it never animates in from the left on load.
- On a course page the rail shows "← Library" first, a 1 px divider with 16 px gap, then the course's own tabs (the original showed "Unit 2, Conference, Playbook"). Going back to Library animates the underline back to Library in 200 ms.
- Extension header actions (02 `shell.header.actions`) render between the tabs and the search button. At most two show as icon buttons; more go into the menu under the extension's name. This keeps the sealed right group from being pushed off screen.

**Manage context** (Extensions, Settings and their sub-pages):
```
[Syntax Dev + Sema mark]  [← Back to Library] | [Settings] [Extensions]   ...   [Search] [sound] [theme] [avatar] [menu]
```
- This is the owner's earlier request ("Settings should replace the top tabs", "Back to Library before the main tabs, with space and a smooth transition"), with Courses and Community Hub folded in: courses are managed in Extensions and learned in Library, and Community Hub is now Extensions, Discover. See Q3.
- The switch between contexts cross-fades the tab group in 160 ms; "Back to Library" slides in from 8 px left. Reduced motion: no slide, 0 ms.

**Lesson context:** no shell header. The player's own top bar (section 5.3) with a sealed Close control at top left (02's immersive exit control).

**Menu (hamburger, right):** Settings, Extensions, Diagnostics (only after a recent problem or in Developer mode), Help and docs, Report a problem (copies the 08 bug report), extension menu items grouped under each extension's name, then "About Syntax" with version and channel. Nothing about workspaces.

**Profile dropdown (avatar):** name and email, "Profile", "Sign out" (or "Sign in"). No duplicate account actions (owner feedback); session switching stays inside Clerk's own control.

**Mobile (767 px and below):** header shows logo, search icon, avatar and menu. A bottom tab bar with four items: Home, Library, Extensions, Profile, icons with labels, 56 px plus the safe area. Today it has five (it also has Community Hub). Settings is reached from Profile ("Settings" row at the top) and from the menu. The bottom bar is hidden inside the lesson player and inside immersive extension screens. The "Navigation bar style" setting (Bottom bar or Sliding pill) stays.

**Command palette (Ctrl K):** core commands always first (Open Library, Open Extensions, Open Settings, Add from file or link), then courses by name, then extension commands. Unchanged component (`src/ui/CommandPalette.tsx`).

### 2.4 Where extensions show up in core screens

| Place | Slot or surface (02) | How it looks | Limit |
|---|---|---|---|
| Header | `shell.header.actions` | 36 px icon buttons with tooltip | 2 visible, rest in menu |
| Home | `home.sections`, `home.hero`, `home.page` | Full-width sections below the hero, 32 px apart | None; a broken section is removed and its extension stopped (08 F1 shared surface) |
| Library | `library.header`, `library.card.badges`, `library.card.menu`, `library.card` | Badges top-left of the card art (max 2), items in the card's "..." menu | Card art and title always render from stored data |
| Course details | `course.details` | Rows under the course description ("Works better with Video Walkthroughs") | |
| Lesson | `lesson.header.actions`, `lesson.toolbar`, `lesson.workspace`, `lesson.page.below`, `lesson.completion.actions` | See section 5 | 3 icons right of Help, rest in an overflow |
| Profile | `profile.sections` | Sections between Activity and Course data | Course data always last |
| Settings | `ctx.settings.define` | Its own page `#/settings/ext/:id`, listed under "Extension settings" | |

### 2.5 Rejected alternatives

| Choice | Rejected | Why |
|---|---|---|
| One Extensions page with a Discover section | Keep Community Hub as its own page | The owner called the split a mess. Two pages showed two install forms and two lists of the same packages. |
| Sections in one scrolling list | Tabs "Installed" and "Discover" | Tabs hide updates and problems behind a click and add a toggle the owner already disliked. One search box filters every section at once. |
| Courses listed in Extensions with a "Course" label | A courses or extensions toggle | Owner rejected the toggle. Courses must be manageable (update, turn off, uninstall, log) in the same place as tools. |
| Library shows courses, plus a small Tools row | Library shows everything including "documents" and "embedded widgets" | The original Library was courses only and was liked. Tool screens still need a home, so they get one compact row at the bottom. |
| Extension settings on `#/settings/ext/:id` | Settings tab inside the extension detail | One home for every setting matches 02 and Obsidian. The detail page links to it. |
| Four mobile tabs | Five tabs including Community Hub | Community Hub is no longer a place. Four leaves room for labels at 320 px. |

---

## 3. Screen specs

Shared layout: content column max 872 px (today's), Library and Extensions grids max 1064 px (original Library width), 24 px side gutter desktop, 16 px mobile. Page title 32/40 bold, subtitle 14/20 muted. Section headings 20/28 bold. Every state below names its trigger; copy in quotes is 08's or new copy following 08 section 7.

Protected rule (08 decision 5): Home, Library, Extensions, Settings, Profile and Safe Mode render from stored data (manifests, catalog cache, progress summaries in IndexedDB). They never call extension code in their render path, except inside the guarded slots of section 2.4, each wrapped in an error boundary that falls back to the core rendering.

### 3.1 Home

Restore `eb8d860` Home (`base-home-d.png`, `base-home-m.png`), driven by the most recently opened course.

Desktop, two columns at 1064 px max:
- Left card (radius 24, 2 px border): XP and streak number with bolt icon at top, Sema reacting below, "Ready to start?" or "Keep going", "3 of 16 lessons completed", secondary button "Open course".
- Right card: course art overlapping the top edge (the original's signature), course title 28/36 bold, level label in the course accent color ("LEVEL 1"), the next two lessons of the level path with their node art and status dots, primary button "Start" or "Continue".
- Under both: the pill "Open your Library to switch courses..." (links to Library).
- `home.sections` render below, then nothing else. The generic "Workspace" cards are removed.

Mobile: the right card becomes the page (art, title, level, the lesson rows and Start pinned near the bottom, as in `base-home-m.png`), followed by the pill. The streak card moves below.

| State | Trigger | What shows |
|---|---|---|
| First visit, nothing installed | No installed courses | Illustrated welcome (Sema, 28/36 "Welcome to Syntax"), body "Find a course in Community Hub. It installs in a few seconds and works offline after that.", primary "Browse Community Hub" (opens Extensions at Discover), secondary "Add from file or link". Title per 08 L1 is "Your Library is empty" in Library; Home uses the welcome title. Only these two actions, no duplicate shortcuts (owner feedback). |
| Installed, never opened | Courses installed, none opened | Hero for the first installed course with "Start". |
| Resume | A resume snapshot exists | Hero shows "Lesson 3: Midpoint, page 4 of 9" and "Continue" (08 L7). |
| Loading | Progress summaries not read within 600 ms | Card skeletons with the exact final sizes. Never a blank page or layout jump. |
| Course needs attention | Course state `needs`, `stopped` or `paused` | Hero art desaturated 60 percent, a line under the title with the 08 state label ("Needs attention"), button "Fix" opens the extension detail. |
| Course missing art | No cover in manifest or the image fails | Generated cover (section 6.6). |
| Safe Mode | Safe Mode active | The Safe Mode screen (3.10) replaces Home. |
| Storage blocked or full | 08 F8 | Banner under the header; Home otherwise normal. |

### 3.2 Library

Restore `eb8d860` Library (`base-library-d.png`, `base-library-m.png`).

- Title "Library", subtitle "2 courses". Right: filter segmented control "All, Official, Community" (only when both kinds are installed) and the button "Browse Community Hub" (black, as the original's "Community Hub" button).
- Courses grouped by subject. Subject comes from the manifest (`subject`, free text, for example "Math"), with an optional subject icon from the course; no subject goes under "Other". Each group: icon plus 24/32 bold heading, then a rounded panel (radius 24, background `--sx-surface-sunken`) holding cards.
- **Card (176 x 216, radius 16, 2 px border with a 4 px bottom lip):** short code top-left in 11/16 caps muted (for example "MPM2D"), favorite star top-right, course art centered (120 px), then under the card: title 16/24 bold, "0/16 lessons" muted and "Details" link. Favorite courses sort first in their group. Hover lifts the card 2 px in 120 ms; press drops it onto the lip in 100 ms.
- Progress text is from the host progress summary (04 section 6.3). A course that provides no lesson count shows "Not started", "In progress" or "Completed".
- "Details" opens a sheet (desktop right drawer 420 px, mobile bottom sheet) rendered by the core from the manifest: art, description, counts, "Made by", version, recommended tools with "Get", `course.details` rows, and buttons "Open", "Manage" (extension detail). This is the original's Details affordance, and it never needs course code.
- **Tools row** at the bottom, only when installed tools contribute a screen: heading "Tools", compact 56 px rows (icon, name, one-line description, "Open").
- Bottom link "Manage extensions" (the original had "Manage plugins & packages").

| State | Trigger | What shows |
|---|---|---|
| Empty | No courses installed | One empty panel: Sema illustration, "Your Library is empty", "Find a course in Community Hub. It installs in a few seconds and works offline after that.", primary "Browse Community Hub", secondary "Add from file or link". The header buttons hide in this state so actions are not shown twice (owner feedback). |
| Loading | Store read over 600 ms | Group heading skeleton and 3 card skeletons. |
| Installing | A course install is in progress | Its card appears immediately in its group with the art dimmed, a progress ring over the art, and "Installing" under the title. |
| Updating | State `updating` | Small ring badge on the card, label "Updating". Card stays usable unless the course is open. |
| Needs attention | State `needs` | Amber dot badge, label "Needs attention". Clicking the card opens the course gate screen (08 F5 copy) instead of the course. |
| Stopped | State `stopped` | Gray badge "Stopped after a problem". Click opens the course page error card (08 F1) with "Turn on again". |
| Paused | Safe Mode | All cards show "Paused in Safe Mode", art desaturated. Click explains and offers "Turn extensions back on". |
| Card layer failed | A `library.card` patch threw | Core card renders for that course only; the extension is handled per 08 F1 shared surface. |
| Hidden by an extension | `library.entries` hid entries | Sealed line under the title: "3 courses hidden by Focus Mode. Show all" (02). |
| Uninstalled with data kept | Course removed, progress stays | Not shown in Library. Shown in Profile, Course data, as "Not installed". |

### 3.3 Course page frame

The course owns everything under the header (open zone). Core owns:
- The header rail with "← Library" and the course's tabs.
- A loading skeleton of the level path if the course has not rendered in 600 ms (08 L5).
- The error card if the course screen throws (08 F1, "Analytic Geometry could not show this page", actions "Try again", "Back to Library", quiet "Details").
- The "needs" gate (08 F5) shown instead of course code when a required extension is missing, off or the wrong version.

The default course page that ships in the starter (04 section 10) is the original layout (`base-course_mpm2d-analytic-geometry-d.png`): course card left, level header with Filter, winding level path, scroll-down button, percent ring, and the floating Start card at the bottom right column. It is moved from `DivergingLevelPath.tsx` and `CourseShell.tsx`, not rewritten.

### 3.4 Extensions

One page for every installed extension and every catalog entry.

```
Extensions                                                  [Add from file or link]
3 installed · 1 update ready
[ Search extensions and courses...                                          / ]

NEEDS ATTENTION (only when non-empty)
  [row] Analytic Geometry   Needs Draw, which is turned off              [Turn on Draw]
UPDATES (only when an update needs the person: blocked, or waiting for the course to close)
  [row] Draw 3.1.0 → 3.2.0   Installs when you leave the lesson           [Install now]
INSTALLED                                                            Courses first, then tools
  [row] icon  Analytic Geometry   Course · Syntax · 2.3.0    Updated 2 days ago   [Open] [on/off] [...]
  [row] icon  Draw                Tool · Syntax · 3.1.0      Included with Analytic Geometry   [on/off] [...]
DISCOVER  from Community Hub                     [Featured | A to Z]          8 available
  [card grid, 2 columns desktop, 1 mobile]
```

- **Rows** reuse the original Plugins row (`base-plugins-d.png`): 40 px rounded-square icon in the extension color, name 16/24 bold, kind label ("Course" or "Tool"), author, version muted, one-line description, toggle on the right. Courses show "Open" before the toggle. The "..." menu holds: Details, Settings (if any), Check for updates, Turn off, Uninstall, Copy bug report (only after a problem).
- **Embedded extensions** (shipped inside a course) are rows indented under their course with "Included with Analytic Geometry" and no Uninstall (they leave with the course). If two courses include the same tool, it is listed once as a normal row with "Used by 2 courses".
- **State label** in place of the "Updated" text, using 08's state model exactly: Starting, Off, Stopped after a problem, Needs attention, Paused in Safe Mode, Updating. Color: amber for Needs attention, gray for Off and Stopped, blue ring for Starting and Updating.
- **Discover cards** reuse the original Community Hub card (`base-community-d.png`): icon, name, verified check for official, author and version, two-line description, bottom bar with kind and the action ("Get", "Installed" with check, "Open", "Update"). Featured is a 2-card strip above the directory when sorting by Featured.
- **Search** filters all sections live (name, author, description, kind). "/" focuses it. With a query, empty sections hide, and "No matches for 'geo'. Try a different word or add from file or link." shows when nothing matches.
- **Removed from this page:** the second "Install from URL" form, the "Local development" form (moves to Settings, Developer), "Mods and courses", "extension.json", "Refresh", "Web Hub" and "Official Extensions Repo" buttons (a quiet "Open Community Hub website" link sits at the bottom of Discover instead).

| State | Trigger | What shows |
|---|---|---|
| Nothing installed | Fresh device | Installed section shows one line: "Nothing installed yet. Pick something below, or add a file or link." Discover is directly below, so the page is never empty. |
| Catalog loading | First fetch | Discover shows 4 card skeletons. Installed renders immediately from local data. |
| Catalog offline | Fetch failed and no cache | Discover shows 08 F9: "You're offline", "Installed courses still work. Community Hub needs a connection.", "Try again". |
| Catalog stale | Showing cache | Quiet line "Showing Community Hub from 3 hours ago." No action needed; it refreshes on reconnect. |
| Catalog empty | Hub has zero entries | "Community Hub has nothing yet. You can add a course from a file or link." with "Add from file or link". |
| Installing | Any install | The row appears in Installed at once with a progress ring replacing the toggle and "Installing". "Still installing. Large courses can take a minute." after 5 s (08 L2). |
| Install failed | Any install error | Row removed; toast with 08's message for the code. Nothing half installed. |
| Installing in another tab | Web Lock held (08 F13) | Add button shows "Installing in another tab" and is disabled. |
| Needs attention, Stopped, Paused | 08 states | Section "Needs attention" at top with the fix action as the row's button. |
| Safe Mode | Active | Page works fully. A strip above the list: "Syntax started in Safe Mode. Extensions are paused." with "Turn extensions back on". |

### 3.5 Extension detail

`#/extensions/:id`, the same page for catalog and installed entries.

- Header block: 64 px icon, name 28/36, "Course by Syntax" or "Tool by Ana Lee", version, size, verified check for official. Primary action per state (table in section 4.1). Secondary: "Settings" (links to `#/settings/ext/:id`) and "...".
- Tabs: **About**, **What it adds**, **Log**.
  - About: cover art, description (Markdown, sanitized, rendered by core), screenshots if provided, "Includes Draw" or "Works better with Video Walkthroughs" rows with "Get", "What's new" (changelog) for the current version, links (website, report a problem from the manifest `bugs`).
  - What it adds: computed by the host, never self-declared (BRIEF): screens, header buttons, lesson tools, commands with their shortcuts, settings, Library or Home changes, patches to core surfaces, other extensions it requires or recommends, conflicts found ("Ctrl+D is used by Draw, so Sketchpad's shortcut is off." from 08 F6). For catalog entries not yet installed, this tab lists what the manifest declares, marked "From the manifest".
  - Log: 08 section 6.5 exactly. Visible when Developer mode is on or the extension had a warn or error in the last 7 days. "Inspect" from a toast opens this tab scrolled to the event, highlighted for 2 s.
- Footer of About, quiet text: id, source ("Community Hub", "File", "Link from example.com"), installed date. Ids appear only here and in the Log.

| State | What shows |
|---|---|
| Loading | Header skeleton; tabs disabled for up to 600 ms, then content. |
| Not found | "This extension isn't installed or in Community Hub." with "Back to Extensions". |
| Catalog entry offline | Cached manifest if any, with "You're offline" note under the Get button and the button disabled. |
| Installed, problem | A card above the tabs with 08's title and body for the current state and its actions. |

### 3.6 Adding from a file or link

Three entry points, one confirm sheet.

1. **Button "Add from file or link"** (Extensions header, Library and Home empty states, palette). Opens a sheet (desktop dialog 480 px, radius 24; mobile bottom sheet):
   - A dashed drop area, 160 px tall: upload icon, "Drop a .syntax file here", link "or choose a file". Clicking anywhere in it opens the picker filtered to `.syntax`.
   - Divider "or".
   - One field "Paste a link" with placeholder "https://..." and button "Continue". Paste auto-trims spaces; Enter submits.
   - No mention of manifests, JSON, URLs ending in `extension.json`, or development servers.
2. **Drop anywhere.** Dragging a file over any core page shows a full-window overlay (blue tinted, 2 px dashed inset border, "Drop to install") within 50 ms of dragenter (08 L3). Dropping a non-`.syntax` file: toast "That isn't a Syntax course or extension. Look for a file ending in .syntax." Dropping several files installs them one after another, each with its own confirm.
3. **Link `#/install?url=`.** Opens the current page (or Home) with the confirm sheet. Hub links go to the Hub detail page instead (08 L4).

**Confirm sheet** (after reading the manifest, 08 L3): art and name, "Course by Ana Lee · 2.3.0 · 12 MB", source line ("From a file" or "From example.com"), "Includes Draw" and "Also installs Draw 3.1 from Community Hub." rows, the one-sentence notice from 08 L3 (owner question 08 Q4), buttons "Install" (primary) and "Cancel". Checking takes "Checking link" with a spinner after 600 ms, up to 15 s. Errors replace the sheet body with 08's catalogue copy for the code (`PKG_CORRUPT`, `DEP_MISSING` and so on) and an "OK" button; "Details" expands the precise reason.

### 3.7 Settings

Single column, 872 px. Section order:

1. **Appearance and navigation** (sealed): Color mode (Light, Dark, System), Navigation bar style (Bottom bar, Sliding pill), Clicking the Syntax logo opens (Library, Home). Each row keeps today's reset control (owner requested), shown only when the value differs from the default.
2. **Sound** (sealed): "Sound effects" on or off, volume slider (new, 0 to 100, default 80), "Play a sample" button. The header sound toggle and this row are the same preference.
3. **Sema** (sealed): today's Sema studio (shape, tail, expression, motion) with Reset.
4. **Lessons** (sealed, small): "Reduce motion" (System, On, Off), "Press Enter to check and continue" (default on).
5. **Extension settings**: one row per extension that defines settings, with icon, name and a chevron to `#/settings/ext/:id`. The old "Core workspace tools" and "Learning & Pen workspace" toggles return here as Draw's and Video Walkthroughs' own settings (for example Draw: "Show step plan", "Collapse pen controls by default"; Video Walkthroughs: "Sema narration").
6. **Backup and restore** (sealed): Export and Import, as today.
7. **Diagnostics** (sealed): link to `#/settings/diagnostics` (core log, crash reports, "Copy bug report").
8. **Getting started**: "Replay tour".
9. **Developer** (sealed): a single toggle "Developer mode". When on, `#/settings/developer` appears with: "Connect to syntax dev" (the local development form moved from Extensions), "Show developer logs for all extensions", "Show dev overlay tools" (Agentation and Eruda, today always on in dev builds and overlapping content on mobile, `cur-home-m.png`), and build info.

Extension settings pages (`#/settings/ext/:id`) render core controls from the definition (`ctx.settings.define`, 02): toggle, choice, slider, text, with the extension's name and icon as the title and "Reset to defaults" at the bottom. If the extension is off, the page shows its settings read-only with "Turn on Draw to change these."

States: loading is instant (local prefs). Sync conflict and offline are 08's; Settings shows "Offline, will sync later" next to synced rows when offline.

### 3.8 Profile

1. Account card: avatar with the small Sema, name or "Guest learner", "Sign in" or account email; sync status line ("Synced 2 minutes ago", "Offline, will sync later", "Local device storage, sign in to sync your preferences and installed extensions across devices").
2. Stats row (4 tiles): Current streak, Lessons completed, Days active, Courses. No "Documents" and no "0 exts" abbreviations.
3. **Your courses** (restored from `eb8d860`): each installed course with art, title, progress bar, percent, "Open".
4. Activity heatmap and sessions chart (kept from today; the owner did not object to them; they move below Your courses). Filter chips become "All" and "Courses" only.
5. `profile.sections` from extensions.
6. **Course data** (sealed, always last): heading "Course data", text "Progress, answers and drawings saved on this device." List: art, name, size ("2.1 MB"), "Not installed" tag for uninstalled courses that still have data, button "Delete data". Dialog and toasts are 08 L10 verbatim. Sorted by size when opened from the storage-full banner ("Free up space"). Empty: "No course data on this device yet."
7. Nothing about workspaces (owner feedback), Settings shortcut row at the top on mobile only.

### 3.9 Failure surfaces

| Surface | Used for | Placement and look | Lifetime |
|---|---|---|---|
| **Inline card** | A block, lesson page or extension screen failed (08 F1, F12) | Same size as the failed area when known, min 160 px; radius 16, 1 px border `--sx-border`, `--sx-surface-sunken` background, a small broken-piece icon, title 16/24 bold, body 14/20, buttons. Never red. | Until the person acts or leaves |
| **Toast** (Sonner) | One-time news: an extension was turned off, an update was applied or rolled back, a command failed, install done | Top right, 72 px from the top on desktop (under the header, today's `offset={72}`), top center 16 px on mobile. 356 px wide, radius 16, icon, title, body, up to 2 actions. | 08 section 2.7: 10 s with actions, pauses on hover; auto turn-off toasts stay until dismissed |
| **Banner** | Lasting conditions: storage full or blocked, Safe Mode strip, another tab has a newer version | Full width under the header, 44 px, amber tint for warnings, neutral for info, one action, close only when the condition allows | Until the condition ends |
| **Safe Mode screen** | 08 F10 | Section 3.10 | Until extensions are turned back on |
| **Recovery page** | React cannot start, or `#/recovery` | Static HTML in `index.html`, no fonts beyond system, no JS framework | Until reload |

Rules: at most 3 toasts visible; more collapse into Sonner's stack. Two toasts with the same code within 10 s merge with "(2)". "Inspect" always goes to the extension detail Log tab at the event. Toasts never appear during a lesson for updates (08 L8); failure toasts do appear in lessons, top center on all sizes so they do not cover the player's top-right tools.

### 3.10 Safe Mode screen and recovery page

Safe Mode screen (replaces Home, normal header, 640 px column):
- Sema illustration in a calm pose, title 28/36 "Syntax started in Safe Mode", body per 08 F10.
- A list of extensions, each with icon, name, switch (all off), and the tag "Running when Syntax stopped" (amber) on the suspect.
- Primary "Turn extensions back on" (all except the suspect), secondary "Copy bug report".
- Library, Profile, Settings and Extensions work; course cards show "Paused in Safe Mode".

Recovery page (static): system font, centered 480 px card, title and body from 08 F10 step 4, buttons "Reload", "Start without extensions", "Copy details", small link "Reset Syntax settings on this device". Light and dark from `prefers-color-scheme`. It must render with JavaScript modules failing to load.

---

## 4. Extension management flows

The step-by-step journeys with copy are 08 L2 to L10 and F1 to F13. This section fixes the UI for each state and action so every flow lands on the same controls.

### 4.1 State to UI matrix

| State (08) | Library card | Extensions row label | Row control | Detail primary action | Menu items |
|---|---|---|---|---|---|
| Not installed (catalog) | n/a | n/a (Discover card) | "Get" | "Get" | Open Community Hub website |
| Installing | Ring over art, "Installing" | "Installing" | Ring | Disabled "Installing" | none |
| `on` | Normal | "Updated 2 days ago" for 7 days after an update, otherwise version | Toggle on; "Open" for courses | "Open" (course or screen) or none (tool) | Settings, Check for updates, Turn off, Uninstall |
| `starting` (after 600 ms) | Normal | "Starting" | Toggle on, spinner | none | Turn off |
| `off` | Dimmed 40 percent, "Off" | "Off" | Toggle off | "Turn on" | Uninstall |
| `stopped` | Gray badge | "Stopped after a problem" | Toggle off | "Turn on again" (08 F3 repeat rule applies) | Inspect, Check for updates, Uninstall, Copy bug report |
| `needs` | Amber badge | "Needs attention" with the cause | The fix ("Turn on Draw", "Install Draw", "Update Draw") | Same fix | Inspect, Uninstall |
| `paused` | Desaturated | "Paused in Safe Mode" | Toggle off | "Turn extensions back on" | none |
| `updating` | Small ring badge | "Updating" | Ring | Disabled | none |
| Update waiting | Normal | "Update ready, installs when you leave the course" | "Install now" (closes the course first after a confirm if it is open in this tab) | "Install now" | |

### 4.2 Flows in UI terms

- **Install from Discover:** Get, ring in place (under 100 ms), row appears in Installed, button becomes "Open" for courses, toast "Analytic Geometry is in your Library" with "Open" (08 L2). Recommended tools appear under the button as quiet rows, never a modal.
- **Install from file or link:** section 3.6, then as above. Required tools install in the same step and appear as indented "Included with" rows or normal rows.
- **Update:** automatic and silent (alpha decision). Visible only as the "Updated" label and the "What's new" section on the detail page for 7 days, and one batched toast after leaving a lesson (08 L8, 08 Q5).
- **Turn off and on:** the toggle. Turning off a tool that installed courses require shows a confirm: "Turn off Draw? Analytic Geometry needs Draw and will pause until you turn it on again." buttons "Turn off" and "Cancel". Courses can be turned off too (they leave Library while off and show in Extensions with "Off").
- **Uninstall:** "..." then Uninstall, dialog per 08 L9 including the dependents line, 200 ms fade out of Library and Extensions, toast with "Undo" for 10 s.
- **Inspect:** from a toast, a row's menu, or the detail page Log tab. Always the same place.
- **Conflict (declared):** 08 F6 dialog with the two named buttons. Shown at install and at turn on.
- **Delete course data:** only Profile, Course data (08 L10).
- **Report a problem:** menu item and "Copy bug report" in Log; both copy 08's bug report and show toast "Bug report copied. Paste it into an issue or a message to the author." with "Open issue page" when the manifest has `bugs`.

---

## 5. Lesson player

The default player is the `eb8d860` player moved into `@syntax/ui` (04 sections 6 and 7, MOVE). This section is its visual and interaction contract. Numbers come from `eb8d860` unless marked NEW.

### 5.1 Principles

1. One primary button, always at the same spot, bottom center. The learner's eye and thumb never search.
2. Feedback is color plus words plus sound plus Sema, never color alone.
3. A retryable miss is amber and kind; a final miss is neutral gray; red never appears in a lesson.
4. Motion confirms cause and effect within 100 to 300 ms and never delays input.
5. The page is a quiet column; interactives get the width they need, text does not.
6. Every control works by keyboard, and Enter always does the obvious next thing.

### 5.2 Layout

Desktop and tablet (769 px and up):
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [X]        [←]  [■■■■■■■■■■■■░░░░░░░░░░░░░░░░]  [•][•][•]     [Sema][?][📖][✎] │  64 px, margin 0 32
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │                    LEVEL 1 · LESSON                                      │ │  surface: 2 px border,
│ │                    Prompt text 16/26 (h1 32/40)                          │ │  radius 24, margin 0 32 32
│ │                    figure / interactive                                  │ │  content max 540
│ │                    answer block                                          │ │
│ │                    inline feedback                                       │ │
│ │                     [      Check      ]  Skip                            │ │  footer floats 16 px from bottom
│ └──────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```
- Page padding 20 20 100 (the 100 keeps content clear of the floating footer). Content max 540 px; interactives may opt into 720 px (`width: 'wide'` on the block, NEW) for graphs and code.
- Tablet 769 to 1060 px: after feedback the footer becomes a row, feedback text left, buttons right (max 320 px).
- Mobile (768 px and below): top bar 56 px, margin 0 12; surface margin 0 12 12, radius 16; the footer becomes a bottom sheet after feedback (5.5).

### 5.3 Top bar

- Left: Close (48 px target, 16 px icon, muted). Opens nothing; leaves to the course page, saving first. If the learner is mid-answer, no confirm (progress is saved).
- Center: Back arrow (disabled on page 1), progress track (max 592 px, 12 px tall, radius 12, gray `#e5e5e5`, fill `#20c852`, min fill 16 px, width animates 200 ms), the check dots (16 x 12, one per check problem: gray, green when correct, dark gray when missed), Forward arrow (enabled up to the furthest page reached).
- In a check (quiz) the track hides and the dots grow to show "Check 2 of 3".
- Right, in this order: Sema (reacts: proud on correct, confused on retry, sad on final miss; hidden under 768 px), Help (?), `lesson.header.actions` from extensions (for example the Playbook book icon), the `lesson.workspace` toggle (Draw pencil). Max 3 extension icons, more in a "..." overflow. Active toggles get a 48 px blue-tinted circle (`base-lesson-help-d.png`).
- XP counter shows only when the course turns it on (04 `PlayerConfig.xp`).

### 5.4 Page and content

- Eyebrow 11/16 caps, letter spacing 0.08em, muted: "LEVEL 1 · LESSON", "WORKED EXAMPLE", "INTERACTIVE LAB".
- Prompt 16/26, bold for key terms, KaTeX inline math at 1.05em.
- Figures center; captions 13/20 muted under them.
- Choice blocks: 2 columns when every option is short (math, numbers), 1 column for sentences; 64 px min height; radius 14; 2 px border plus a 4 px bottom lip (`--choice-border`, `--choice-shadow`). Selected: blue border and tint (`#456dff`, `#eef2ff`, lip `#3358e6`). Retry miss: amber (`#eab308`, `#fefce8`) with a circled x badge at the right. Correct: green (`#22c55e`, `#ecfdf3`).
- Inline feedback: a box directly under the answer, radius 12, amber tint for retry ("Equal slopes are parallel, not perpendicular."), green for correct when the block has a success line. Announced by the live region (5.12).

### 5.5 The Check bar

The footer is one row of buttons, max 367 px wide, centered, 16 px from the surface bottom. Buttons are 48 px pills with a 4 px lip: the face sits 4 px above a darker base and drops onto it on press in 100 ms.

| Phase (04) | Primary label | Primary colors (face / lip / text) | Secondary | Skip | Surface border | Sound | Sema |
|---|---|---|---|---|---|---|---|
| answering, nothing chosen | Check (disabled) | `#f2f2f2` / none / `#b3b3b3` | none | "Skip" link | `#e5e5e5` | none | idle |
| answering, ready | Check | `#383838` / `#000` / white | none | "Skip" | `#e5e5e5` | none | idle |
| retry (wrong, attempts left) | Try again | `#f7c325` / `#b78900` / `#5c4400` | "Why?" after N misses (policy, default 2), "Get help" otherwise | "Skip" | `#ffd13b` | `hint` | confused |
| correct | Continue (Finish on last page) | `#29cc57` / `#15b441` / white | "Why?" | none | `#20c852` | `correct` | proud |
| incorrect (final) | Continue | `#383838` / `#000` / white, de-emphasized while "Why?" is unseen | "Why?" emphasized (primary style) until opened once | none | `#b3b3b3` | `incorrect` | sad |
| revealed | Continue | dark | "Why?" | none | `#b3b3b3` | none | neutral |
| non-problem page | Continue or Finish | dark | none | none | `#e5e5e5` | `continue` on press | idle |
| grade threw (08 F12) | Try again | dark | none | "Skip question" | `#e5e5e5` | none | neutral |

- Feedback appearance: the footer content animates in 200 ms after a 200 ms delay (`cubic-bezier(.25,.1,.25,1)`), so the answer's own color change lands first, then the bar.
- Mobile: after feedback the footer becomes a bottom sheet: full width, padding 14 16 plus safe area, top border, background `#ebfaef` (correct), `#fff8dc` (retry), `#f2f2f2` (final miss), slides up 300 ms `cubic-bezier(0,0,.58,1)`. In checks, it shows the result icon and "Correct!" or "Incorrect" at 20 px bold above the buttons.
- Disabled Check is never silent: hovering or focusing it shows the tooltip "Choose an answer first" (NEW, accessibility).
- Skip marks the page skipped, never wrong (08 F1 rule extends to normal skips).
- The bar is identical with Draw open or closed. (In `base-lesson-pen-open-d.png` a worked example shows a disabled Check with Draw open but Continue with Draw closed; the moved player must not keep that difference.)

### 5.6 Explanations, hints and help

- **Why?** opens the explanation: desktop a centered modal (max 640 px, radius 24, steps with "Next", final step "Continue"), mobile a full-height sheet. With Draw open it replaces the left pane instead (original behavior), so the drawing stays visible.
- **Help (?)** opens a menu anchored under the icon (`base-lesson-help-d.png`): "Guided hints" (tagged "Recommended", one hint at a time inside the page), "Video walkthrough" (only when Video Walkthroughs is installed and the page has one). Hints reveal in place under the prompt with a 160 ms fade and slide of 4 px; each costs nothing and is counted (04 `hintsUsed`).
- Hints never auto-open. After 2 misses the "Get help" secondary button in the retry bar opens the same menu.

### 5.7 Progress and completion

- Resume opens the exact page (08 L7). The track fills to the current page instantly on load (no animation from zero).
- Completion is the moved `LessonCompletion.tsx` and `CompletionFrame.tsx`: Sema celebration, lesson title, stats (checks correct, time), XP tally with `xp-tally-1` to `xp-tally-final` cues if XP is on, `lesson.completion.actions` from extensions, primary "Continue" back to the course page with the next node highlighted. Check (quiz) completion shows which checks were missed and offers "Review".

### 5.8 Sounds

The original vocabulary (`lessonSounds.ts`), one Howler instance, one preference (Settings, Sound), honoring the volume.

| Cue | Played by | When |
|---|---|---|
| `correct` | Player | Correct check |
| `hint` | Player | Retryable miss, invalid answer, hint shown |
| `incorrect` | Player | Final miss |
| `continue` | Player | Continue pressed |
| `lesson-complete`, `course-complete`, `skill-check-failed` | Player | Completion screens |
| `xp-tally-1..5`, `xp-tally-final` | Player | XP count-up |
| `lightweight-choice` | Blocks | Selecting an option |
| `toggle-on`, `toggle-off` | Blocks and shell toggles | Switches, pen toggle, Draw toggle |
| `drag-started`, `drag-released`, `grid-snap`, `highlight-node` | Blocks | Direct manipulation |

Rules: no sound on page load or on hover; at most one cue per 60 ms (a second cue inside that window is dropped); sounds never block input; a failed load falls back to silence with the existing 60 s cooldown. Every file must be original or licensed (section 6.6).

### 5.9 Motion

| Event | Duration | Easing | Reduced motion |
|---|---|---|---|
| Button press (lip drop) | 100 ms | ease | Kept (it is feedback, no travel) |
| Hover and selection color | 120 ms | ease | Kept |
| Progress fill | 200 ms | ease | Instant |
| Feedback bar in | 200 ms after 200 ms delay | `cubic-bezier(.25,.1,.25,1)` | Fade only, 120 ms |
| Mobile feedback sheet | 300 ms | `cubic-bezier(0,0,.58,1)` | None |
| Page change | 220 ms, content slides 24 px and fades | `cubic-bezier(.22,1,.36,1)` | Fade 120 ms |
| Draw split open or close | 220 ms flex-basis | `cubic-bezier(.22,1,.36,1)` | Instant |
| Graph line draw-in | 420 ms | `cubic-bezier(.22,1,.36,1)` | Instant |
| Point pop-in | 160 ms | `cubic-bezier(.34,1.56,.64,1)` | Instant |
| Hint reveal | 160 ms | ease-out | Instant |

Reduced motion follows the OS unless overridden in Settings, Lessons, and sets `:root[data-reduced-motion='true']` (the original attribute). Nothing in the player waits for an animation before accepting input.

### 5.10 Draw split view

- The pencil at the far right of the top bar toggles the `lesson.workspace` slot (02). Labels and pressed state as the original: "Open Pen Workspace" becomes "Open drawing" and "Close drawing"; disabled with tooltip "Drawing isn't needed on this step" when the page disallows it (`isPenEnabledForPage`, now a page option `draw: boolean` with the same defaults: off for explore pages, on for checks, worked, math input, multi-step and plan pages).
- **Landscape, 860 px and up:** lesson left, drawing right (`base-lesson-pen-open-d.png`). Lesson width starts at 38 percent (min 320 px, max 58 percent), the divider is draggable (8 px hit area, grip mark), the split ratio persists per course. Dragging the lesson past 86 percent snaps Draw closed; dragging the drawing past 86 percent snaps it full screen (the original's 0.14 and 0.72 snaps). Both panes keep radius 20 and the surface border color of the current phase stays on the lesson pane.
- **Portrait, under 860 px:** stacked, lesson on top, drawing below, horizontal divider, ratios 0.26 to 0.62 with snaps at 0.13 (full drawing) and 0.77 (close), as the original.
- Draw state (open or closed) persists per lesson; the drawing itself is per page and saved through Draw's own storage (counted in Profile, Course data).
- With two workspace providers, a sealed two-tab switcher appears at the top of the pane (02 section 8.5).
- Explanation opens into the lesson pane while Draw is open (5.6).

### 5.11 Keyboard

| Key | Action | Condition |
|---|---|---|
| Enter | Check, Try again, Continue or Finish, whichever the bar shows | Focus not in a text input, button, link or the drawing; no dialog or menu open (original rule, `GeoLessonPlayer.tsx:772-805`). Setting "Press Enter to check and continue". |
| 1 to 9 | Select option N | Choice blocks, focus not in an input |
| ? (Shift+/) | Why? when available, otherwise Help menu | |
| H | Next hint | Hints available, NEW |
| Escape | Close the explanation, menu or sheet; if nothing is open, nothing (never leaves the lesson) | |
| Alt+Left, Alt+Right | Previous and next visited page | NEW, mirrors the arrows |
| Tab order | Close, Back, progress (skipped), Forward, top-right tools, page content, Check bar | |

Draw has no default single-key shortcut (it would fire while typing and common chords collide with Edge and Chrome on Windows). It registers a palette command "Toggle drawing" that people can bind.

### 5.12 Player accessibility specifics

- A visually hidden live region (`role="status"`) announces "Correct!", "That's incorrect. Try again.", "That's incorrect." and the feedback text, as the original does, plus "Page 4 of 9" on page change (NEW).
- Focus moves to the page heading on page change and to the primary button after feedback.
- Every interactive block must provide its `describe()` text (04) as an accessible description, so graphs are not silent to screen readers.
- Targets at least 44 x 44 px on touch, 32 x 32 px with pointer.

### 5.13 Failures inside the player

Exactly 08 F1 (block card "This question could not load", page card, Skip), F12 (block missing, grade threw), and 04 section 6.5. The inline card takes the block's space so the layout does not jump, and the Check bar switches to Continue with the page excluded from totals.

---

## 6. Design tokens

### 6.1 Principles

1. **Collect, don't invent.** Every token value below already exists in `eb8d860` CSS. `src/core/tokens.css` declares them once as `--sx-*` custom properties; `lesson.css` and the split `mpm2dBrilliant.css` reference them. No visual change is allowed during the move (screenshot diff).
2. **Semantic names over raw colors** (`--sx-feedback-retry`, not `--yellow-400`), so courses and blocks express intent and future themes can remap them.
3. **Every color has a dark value** and every text pair meets WCAG AA (4.5:1 body, 3:1 large text and UI parts), checked by a test.
4. **Courses consume tokens through `@syntax/ui`** and keep course-specific styles scoped to the course root (no themes for now, BRIEF). Courses may set `--sx-accent` on their root for their brand color; nothing else is overridable globally.
5. **A short scale beats a long one.** Four durations, three easings, seven radii, a 4 px spacing grid.

### 6.2 Tokens

| Token | Light | Dark | Source |
|---|---|---|---|
| `--sx-ink` | `#141414` | `#ffffff` | `--geo-ink`, `--bg-ink` |
| `--sx-ink-secondary` | `#666666` | `#b3b3b3` | `--bg-muted` |
| `--sx-ink-muted` | `#999999` | `#808080` | `--geo-ink-muted` |
| `--sx-surface` | `#ffffff` | `#141414` | `--bg-surface` |
| `--sx-surface-sunken` | `#f8f8f8` | `#1c1c1c` | `--geo-surface-subtle` |
| `--sx-border` | `#e5e5e5` | `#2e2e2e` | `.lesson-surface`, `--geo-border` |
| `--sx-accent` | `#456dff` | `#7491ff` | `--geo-blue`, `--bg-blue` dark |
| `--sx-accent-strong` | `#375ce3` | `#abbdff` | `--bg-blue` |
| `--sx-primary-face` / `--sx-primary-lip` | `#383838` / `#000000` | `#f2f2f2` / `#b3b3b3` | `.lesson-action` |
| `--sx-feedback-correct` / `-lip` / `-tint` | `#29cc57` / `#15b441` / `#ebfaef` | `#29cc57` / `#15b441` / `#0b2a14` | lesson.css 38-39, 68 |
| `--sx-feedback-retry` / `-lip` / `-ink` / `-tint` | `#f7c325` / `#b78900` / `#5c4400` / `#fff8dc` | same face, tint `#2e2508` | lesson.css 40-41, 70 |
| `--sx-feedback-final` / `-tint` | `#b3b3b3` / `#f2f2f2` | `#666666` / `#1f1f1f` | lesson.css 16, 69 |
| `--sx-progress` | `#20c852` | `#29cc57` | lesson.css 10 |
| `--sx-danger` | `#e14b4b` | `#ff8585` | `--bg-red` (destructive buttons only, never in lessons) |
| `--sx-warning` | `#d7a613` | `#fce49d` | `--geo-amber` (Needs attention) |

Dark values marked from `--bg-*` dark exist today; the tint darks (`#0b2a14`, `#2e2508`, `#1f1f1f`, `#1c1c1c`, `#2e2e2e`) are NEW and must pass the contrast test before use.

**Type:** body 16/26, small 14/20, caption 13/20, eyebrow 11/16 caps 0.08em, title 32/40 bold, section 20/28 bold, card title 16/24 bold. Weights 400, 500, 700. Family `--sx-font-sans` (section 6.6), mono `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`, math KaTeX.

**Spacing:** 4 px grid: 4, 8, 12, 16, 20, 24, 32, 48, 64.

**Radii:** `--sx-radius-xs` 2 (focus rings, close button), `sm` 8, `md` 12 (inline feedback, menus), `choice` 14, `lg` 16 (cards, mobile surface), `xl` 20 (split panes), `panel` 24 (lesson surface, dialogs, Library group panels), `pill` 9999.

**Elevation:** the 4 px lip (face translated -4 px over a darker base) for pressable things: buttons, choices, cards. Shadows only for floating layers: menus and toasts `0 8px 24px rgb(0 0 0 / 0.12)`, dialogs `0 16px 48px rgb(0 0 0 / 0.16)`.

**Motion:** `--sx-dur-1` 100 ms (press), `--sx-dur-2` 120 to 160 ms (state, small enter), `--sx-dur-3` 200 to 220 ms (progress, split, page), `--sx-dur-4` 300 ms (sheets). Easing `--sx-ease-out` `cubic-bezier(.22,1,.36,1)`, `--sx-ease-pop` `cubic-bezier(.34,1.56,.64,1)`, `--sx-ease-sheet` `cubic-bezier(0,0,.58,1)`.

**Breakpoints:** 480 (small phones), 768 (mobile layout ends), 860 (Draw portrait split ends), 1060 (tablet footer row ends), 1280.

**Layers (z-index):** content 0, sticky header 100, Draw divider 150, menus 300, sheets and dialogs 400, toasts 500, drop overlay 600, dev overlays 700.

### 6.3 Focus

A 2 px `--sx-accent` outline with 2 px offset on `:focus-visible` for every interactive element, core and blocks. Never removed without a replacement.

### 6.4 Icons

Lucide at 1.75 px stroke, 16 px inline, 20 px in buttons (today's set). Extension icons: square with radius 10 at 40 px; the manifest provides an SVG or PNG; the fallback is the first letter on the extension color (today's `ExtensionIcon.tsx`).

### 6.5 Copy in UI

08 section 7 applies to every string here. Plus: buttons are verbs ("Get", "Open", "Turn on again"), never "Submit" or "OK" except to dismiss pure information; no "mods", "packages", "manifest", "worker", "runtime" in learner copy.

### 6.6 Fonts, sounds and course art

- **Font:** use an openly licensed (SIL OFL) grotesk. Candidates to compare side by side on the real Home, Library and a lesson page: Figtree, Instrument Sans, Onest, Manrope. Pick by screenshot review with the owner; ship it in core `public/assets/fonts` and `@syntax/ui`, set `--sx-font-sans`.
- **Sounds:** use original or CC0 sounds of the same length and character, keeping the cue names so no code changes.
- **Course art:** official courses get original illustrations. Until then, a generated cover: the course accent color, a large icon or the short code, on a soft gradient, at the same 120 px art size, so the card layout is unchanged. Manifest fields `cover` (card art) and `icon` (row icon) are the only art inputs core uses.

---

## 7. Regressions to restore

Ranked by functionality impact first. "Evidence" names the screenshot or file.

| # | Regression | Evidence | Fix |
|---|---|---|---|
| R1 | Lesson player quality: the V3 course replaced the 3,578-line `mpm2dBrilliant.css` with 107 lines; the current branch has no working Brilliant-grade course by default | BRIEF section 3, `base-lesson-*` | Move the `eb8d860` player and CSS (section 5, 04 MOVE). Screenshot diff per page kind. |
| R2 | Library lost illustrated cards, subject groups, filter, favorites, "0/16 lessons", "Details" | `base-library-d.png` vs `cur-library-d.png` | Section 3.2. |
| R3 | Home lost the course hero, level path preview, Start, streak card and the "switch courses" pill; replaced by four generic cards | `base-home-d.png` vs `cur-home-d.png` | Section 3.1. |
| R4 | Extensions page shows two "Install from URL" forms and a "Local development" form to students, and jargon ("Mods and courses", `extension.json`) | `cur-extensions-d.png` | Section 3.4, 3.6, 3.7 Developer. |
| R5 | Community Hub lost search, kind tabs, sort and the card grid; it is now a separate empty page with three utility buttons | `base-community-d.png` vs `cur-community-d.png` | Merged into Extensions, Discover (3.4). |
| R6 | Course page with level path is not reachable on Stable without the old course | `base-course_*` | Starter course page (3.3, 04 section 10). |
| R7 | Settings lost lesson-related options (pen step plan, collapse pen controls, catch-up paths, Sema narration) | `base-settings-d.png` vs `cur-settings-d.png` | Return as extension settings of Draw, Video Walkthroughs and the course (3.7). |
| R8 | Profile lost "Your courses" with progress | `base-profile-d.png` vs `cur-profile-d.png` | Section 3.8. Keep the newer activity charts below. |
| R9 | Header lost the Sema mark beside the logo and the Home and Library tab icons | `base-home-d.png` header vs `cur-home-d.png` | Section 2.3. |
| R10 | Mobile bottom bar has five items including Community Hub | `cur-home-m.png` | Four items (2.3). |
| R11 | Dev overlays (Agentation, Eruda gear) cover content on the Dev channel, including on phones | `cur-home-m.png` gear over the Library card | Behind Developer mode, "Show dev overlay tools" (3.7). |
| R12 | Plugin rows with colored icons, toggles and "Open" became an empty list with an outline icon | `base-plugins-d.png` | Row design reused in Extensions (3.4). |
| R13 | Library empty state duplicates shortcuts already in the header (owner feedback) | `cur-library-d.png` | One set of actions (3.2 Empty). |

Kept from current, not regressions: Search with Ctrl K in the header, reset controls in Settings, Backup and Restore, the navigation bar style setting, activity charts in Profile, "Back to Library" before the manage tabs.

Not restored on purpose: Theme packs (BRIEF: no themes for now), "Floating Windows" as a core feature (it can return as an extension), the Workspace section of Profile (owner feedback).

---

## 8. Accessibility requirements

1. WCAG 2.2 AA for every core screen and the default player, in light and dark.
2. Contrast: body text 4.5:1, large text and UI component boundaries 3:1. The disabled Check (`#b3b3b3` on `#f2f2f2`) is exempt as disabled, but it gets the tooltip in 5.5 so its reason is available.
3. Every feedback state has text, not only color (5.5, 5.12). Choice states add an icon (x badge, check).
4. Keyboard: every action reachable, visible focus (6.3), logical order, no traps; dialogs trap focus and return it on close; Escape closes.
5. Screen readers: landmarks (`header`, `nav`, `main`, `footer` in the player), headings in order, `aria-current="page"` on the active tab, `aria-pressed` on toggles (sound, theme, Draw), live regions for lesson feedback and toasts (Sonner's `aria-live`; verify per 08 check 15), progress bars with `aria-valuenow` and a label.
6. Motion: respect `prefers-reduced-motion` plus the Settings override (5.9).
7. Zoom and text size: layouts work at 200 percent zoom and with browser text size at 150 percent without clipping or horizontal scroll.
8. Targets: 44 x 44 px on touch, 24 x 24 px minimum anywhere (WCAG 2.5.8).
9. Language: `lang` set from the course for lesson content; core copy in plain English (08 section 7).
10. Blocks: every block provides `describe()` text (04) used as the accessible description; blocks with drag must offer a keyboard path (arrow keys move by one grid step, Shift moves by five).

## 9. Mobile requirements

1. Real breakpoints tested: 320, 360, 390, 430 (phones), 768 and 820 (tablets portrait), 1024 and 1180 (tablets landscape), 1280 and 1440 (laptops).
2. No horizontal page scroll at any width from 320 px.
3. Safe areas: bottom bar and lesson feedback sheet pad with `env(safe-area-inset-bottom)`; header with the top inset in standalone mode.
4. Use `100dvh` for the player (the original does) so browser toolbars do not hide the Check bar.
5. The on-screen keyboard must not cover the Check bar or the focused input: math and text inputs scroll into view; the bar sits above the keyboard using the `visualViewport` height.
6. Toasts top center on phones (today's `mobileOffset={16}`), never over the bottom bar or the Check bar.
7. Touch: no hover-only actions; long-press is never required; drag interactions have a 4 px slop before starting.
8. Bottom sheets (Details, Add from file or link, explanation) can be dismissed by swiping down and by a visible close button.
9. The drop overlay is desktop only; on phones the file picker and paste field cover installs.

---

## 10. Acceptance checks

Automated unless marked manual. Run in CI for PRs touching `src/shell`, `src/ui`, `src/core/tokens.css` or `@syntax/ui` player files.

1. **Visual parity with `eb8d860`.** Playwright with the `msedge` channel screenshots Home, Library, the course page and one lesson page of each original page kind (`explore`, `worked`, `choice`, `multi-choice`, `math-input`, `plan-order`, `read-plan`, `multi-step`) in feedback states (unanswered, selected, retry, correct, final miss) at 1440 x 900 and 390 x 844, light and dark, in the baseline and the new build, with the same course content. Pixel difference at most 0.5 percent per shot, excluding the font swap (run once with the old font locally to prove layout parity, then accept the new font baseline once the owner signs off).
3. **IA.** Routes in 2.2 resolve; `#/community`, `#/community/:id` and `#/plugins` redirect; the header shows exactly the tabs in 2.3 per context; mobile shows exactly four bottom tabs.
4. **One install path.** The Extensions page contains exactly one file input and one link field (DOM query), and no text matching `/extension\.json|mods|manifest|localhost|127\.0\.0\.1/i` unless Developer mode is on.
5. **States.** Every row of the tables in 3.1 to 3.5 and 4.1 has a Playwright test using 08's fault fixture extension and package generator, asserting the label, the action button text and where it navigates.
6. **Protected screens.** With the fault fixture set to throw in every guarded slot and patch, Home, Library, Extensions, Settings and Profile render within 1 s with the core fallback, and every course is still openable from Library (02, 08 check 14).
7. **Player contract.** For a fixture lesson, assert per phase in 5.5: the button label, computed face and lip colors, surface border color, sound cue requested (spy on the sound service), Sema expression, live region text, focus target. Assert the 200 ms delay and 200 ms duration of the feedback animation via computed styles.
8. **Keyboard-only lesson.** Complete a 6-page fixture lesson (choice, math input, multi-step, explanation, hint, completion) using only the keyboard, with a test asserting focus after each step.
9. **Draw.** Toggle opens the split at 38 percent within 260 ms; the divider drag snaps closed beyond the snap point; portrait at 390 px stacks; the bar is identical open and closed (DOM snapshot of the footer).
10. **Accessibility.** axe-core reports zero serious or critical violations on every core screen and on each lesson fixture page, light and dark.
11. **Contrast.** A unit test computes the contrast of every text and background token pair used together (list kept in `tokens.contrast.json`) in both modes, failing under the 8.1 thresholds.
12. **Mobile.** At each width in 9.1, assert `document.scrollingElement.scrollWidth <= innerWidth` on every core screen and lesson fixture; assert the Check bar is fully visible with the on-screen keyboard simulated by a reduced `visualViewport` (manual on a real iPhone and Android per release).
13. **Reduced motion.** With `prefers-reduced-motion: reduce`, no animation in the player longer than 120 ms (computed styles).
14. **No em or en dashes** in any UI string (08 copy lint covers `src/ui`, `src/shell`, `@syntax/ui`).
15. **Manual per release:** the owner reviews Home, Library, a full lesson and the Extensions page on desktop and phone in both themes, and the Safe Mode screen.

---

## 11. Trade-offs, ranked

| Decision | Functionality | Reliability | Simplicity | Extensibility | Verdict |
|---|---|---|---|---|---|
| Merge Community Hub into Extensions | Same features, fewer steps | Fewer code paths (four pages become one) | One page | Discover can later take filters and collections | Do it |
| Restore original screens by moving code | Highest quality known | Proven code, diffed | No redesign work | Slots added around, not inside | Do it |
| Library shows courses plus a Tools row | Tool screens stay reachable | | Small addition | | Do it |
| Extension settings on Settings sub-pages | Same | One renderer | One home | | Do it |
| Replace the font and art | Slight look change | Removes a legal risk to the whole project | Needs one review round | | Do it, owner signs off the font |
| Draw without a default key | Small loss | Avoids conflicts with typing and browser chords | | Bindable command | Do it |
| Volume slider and Reduce motion setting | More control | | Two rows | | Do it |
| Developer mode hides dev tools | Developers flip one switch | Students never meet dev forms | | | Do it |

---

## 12. Alignment with other designs

- **08:** Assumed "Community Hub as the discovery surface" with its own detail page. This design merges it into Extensions; 08's copy that says "Browse Community Hub" or "Community Hub" as a source still fits (it is the catalog name). 08 L2's "Community Hub detail" is `#/extensions/:id`. 08's "Settings > Diagnostics" is `#/settings/diagnostics`. 08 Q4 (file warning sentence) and Q5 (update toast) are unchanged and shown in 3.6 and 4.2.
- **02:** Sealed rail contents match, with "Extensions" and "Settings" as manage-context tabs rather than permanent rail links on desktop; they are always one click away through the menu and the palette, and on mobile Extensions is a permanent tab. Extension settings at `#/settings/ext/:id` matches "Settings > Extensions". Ids are written `syntax.draw` in 02 and `syntax:draw` in 08; the UI shows the id only in About and Log, so the UI follows whichever 01 and 05 settle.
- **04:** The phases, policy and commands of section 6.2 and 6.3 map one to one onto the Check bar table in 5.5. 04's keyboard list (Enter, ?, numbers, Escape) is kept and extended by H and Alt plus arrows. 04's `PlayerConfig.slots` lets a course restyle any part; 5.5 describes the default.
- **01 and 05:** The file extension `.syntax` and the `#/install?url=` link are assumed.

---

## 13. Owner questions

2. **Name of the unified place.** "Extensions" (recommended, matches 02 and today's tab) or something friendlier like "Add-ons"?
3. **Manage tabs.** Your earlier note listed "Settings, Extensions, Courses, Community Hub" as the manage tabs. With the merge I propose only "Settings" and "Extensions" after "Back to Library". OK, or keep a "Courses" tab that opens Extensions filtered to courses?
4. **Tools in Library.** Show tools that have screens as a small "Tools" row at the bottom of Library (recommended), or keep Library strictly courses?
5. **Profile charts.** Keep today's activity heatmap and sessions chart below "Your courses" (recommended), or go back to the simpler original Profile?
