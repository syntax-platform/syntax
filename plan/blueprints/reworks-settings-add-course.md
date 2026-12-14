# Blueprint: Settings, Add, and Course Page 3D Reworks

## Purpose

Overhaul three screens of the Syntax website so they match the raised 3D key and tile language of Home and Profile:

1. **Settings (`/settings`, plus `/settings/extensions`)**: Calm, easy to scan, grouped into Thick tabs (`Island`), with every choice and action rendered as a raised 3D button or raised 3D tile from `src/site/ui/key/`.
2. **Add (`/add`)**: Rebuilt from zero with Home-style raised 3D course and tool tiles (`PressFace` and `PressName`), a visible search bar on desk, 3D kind filters, and raised 3D buttons in the header and sheets.
3. **Course Page and its tools (`/course/<id>`)**: Redesign the course panel, the three-dots menu trigger and menu rows, and the tool buttons around the journey with raised 3D buttons and course-coloured depth, leaving the lesson journey player itself unchanged.

## Shared 3D Material (`src/site/ui/key/`)

All raised edges live in `src/site/ui/key/`. We add two lightweight CSS classes and helper usage in `key.css` alongside `Key`, `sx-key-tile`, `sx-key-tool`, and `PressFace`:

- **`.sx-key-choice`**: A tactile raised 3D option button (`border: 2px solid var(--choice-line)`, `box-shadow: 0 4px 0 var(--choice-side)`, 14px radius, 44px height) that lifts 1px on mouse hover and presses down 4px on active or Enter. When `aria-pressed="true"`, it takes the bold ink key surface (`--sx-key-face` / `--sx-key-side` / `--sx-key-ink`). Supports a `data-layout="tile"` variant for visual choice cards (such as Light, Dark, Match Device, and Course Page Layout) with a 5px lower edge.
- **`.sx-key-select-wrap` / `.sx-key-select`**: A raised 3D native `<select>` control matching `.sx-key-choice`, keeping full native keyboard and mobile picker accessibility.
- **`.sx-key-switch`**: A raised 3D on/off toggle button (`role="switch"`) for Courses and Tools rows.
- **`PressFace`** stays untouched in behaviour; Add uses it with `feel="ready"` for courses (real `<a>` links) and tools (interactive `role="button"` tiles with Space/Enter support).

No file outside `src/site/ui/key/` defines new raised button edge styles for these screens.

## 1. Settings (`/settings`) and Courses and Tools (`/settings/extensions`)

- **Header**: Title `Settings` with a quiet live status badge (`Saved`, `Settings reset`, or error message).
- **Four Thick tabs (`Island`)**, never nested, 24px gap on desk and 16px on phone:
  1. **Look and Sound**:
     - **Color Mode**: Three raised 3D visual preview tiles (`Match device`, `Light`, `Dark`) showing miniature window previews in pure SVG/CSS so each mode reads at a glance.
     - **Sounds**: Raised 3D `On` and `Off` choice buttons with icons.
     - **Course Page Layout** (when `COURSE_LAYOUT_CHOICE_OPEN` is enabled): Uses the same raised 3D tile style.
  2. **Sema**:
     - Header carries the `Show Sema` raised 3D `On` and `Off` buttons.
     - When on: two-column studio layout (stacks on phone). Left shows interactive pixel Sema on a tinted stage with a live caption of the current Shape, Tail, and Expression. Right shows wrapping grids of raised 3D choice buttons for all 10 Shapes and all 8 Tails (no cramped hidden scrollbar), plus the raised 3D Expression `<select>`.
  3. **Navigation and Welcome**:
     - **Where the Syntax Mark Goes**: Raised 3D `Home` and `Library` choice buttons beside a small quiet `Key` for `Reset`.
     - **Welcome Guide**: Small quiet `Key` link for `Show Welcome Again`.
  4. **Reset**:
     - `Reset All Settings` using a small danger `Key` (disabled with `"Already the Defaults"` note when already at defaults), opening `ConfirmDialog`.
- **Courses and Tools (`/settings/extensions`)**: Grouped inside clean `<Island>` containers, with raised 3D switches and raised 3D `Key` buttons (`Repair`, `Remove`, and `Add a Course` in empty state).

## 2. Add (`/add`)

- **Header**: Title `Add`, `CountMark`, calm subtitle, and two raised 3D `Key` buttons (`From a File` and `From a Link`).
- **Finder bar**: Visible search field (`data-testid="add-search-row"`) on desk (phone keeps the top-bar search field per U4), paired with raised 3D kind filter buttons (`All`, `Courses`, `Tools`) when both courses and tools are present.
- **3D Tile Grid**: Every course and tool renders as a bold raised 3D `PressFace` tile (`feel="ready"`, 6px darker bottom edge, sliding glint on `<PressName>`).
  - Courses with a course object (`hasCourseObject`) show the lit course-hued wall, subtle subject SVG pattern, and crisp 3D object on top, with a dark course-tinted floor carrying `<PressName>` and quiet metadata (lesson count or `Added` badge).
  - Tools (and courses without a 3D object) show their full-bleed `CourseCover` art inside the same raised 3D tile frame with `<PressName>` and `Tool` or `Added` badge.
  - Clicking a course opens its Course page; clicking a tool opens `AddToolSheet`.
- **Sheets and State Blocks**: `AddImportPanel` (drop-zone card for files + link form + Look before adding preview), `AddToolSheet`, and `SettingsStateBlock` all use raised 3D `Key` buttons.

## 3. Course Page and Its Tools (`/course/<id>`)

- **Journey player stays unchanged**: `LessonMap`'s winding path, round lesson stops, SVG path line, and lesson progression logic stay as they are, and `LessonScreen` is untouched.
- **Course Panel (`CourseAbout`)**:
  - Rich course-coloured hero stage at the top of the panel using the lit wall, subject pattern (`coursePatternUrl`), and `CourseObject` (falling back to `CoursePicture` or `CourseCover`), framed cleanly in the panel.
  - **Three-dots menu button (`[data-testid="course-more"]`)**: Replaced with a raised 3D `sx-key-tool` button (44px hit target, 40px raised face with 4px bottom edge that presses in and holds down while open).
  - **Three-dots menu (`[data-testid="course-more-menu"]`)**: Spacious menu shell with tactile 3D button-style rows, crisp icons, and clear actions: Jump to Current Lesson (when lessons are visible), Turn Off / Turn On Course (when owned), and Remove from Library / Add to Library.
  - **Course tool buttons around the panel and journey**:
    - Quick raised 3D `Key` tool button in the panel (`Jump to Current Lesson` when in progress, `Add to Library` when not yet added, `Go Through It Again` when finished, `Back to Library` when empty).
    - Map floating dock (`.sx-cp-dock`) gets a crisp 3D raised card treatment matching `ui/key/` (2px border, 4px lower edge, clean contrast in light and dark) around the existing `PrimaryKey`.
    - Shelf navigation buttons (`.sx-cp-shelf-nav button`) use the raised 3D `sx-key-tool` material.
    - Locked and missing lesson states in `CourseRemakePage` use a raised 3D `Key` button for `Back to Course`.

## Verification

- `npx tsc -b`, `npx vitest run`, and `npm run build` pass with 0 errors.
- Checked in Chromium and Firefox at 1440x900, 1366x768, and 390x844, in both light and dark themes, with 0 page errors and 0 horizontal overflow.
- All existing contracts for Settings, Extensions, Add, and Course pages stay green, plus new unit tests covering the 3D controls and course tools.
