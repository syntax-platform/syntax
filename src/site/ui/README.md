# Shared UI parts (`src/site/ui/`)

Each shared UI part lives in its own folder with its own stylesheet and is registered in `src/site/slots/targets.ts` when mods may restyle or replace it.

- `activity/`: Learning activity calendar heatmap and lessons-over-time bar chart (`ActivityTimeline`).
- `action/`: Shared 14px-radius buttons (`Button`), 44px icon button (`IconButton`), 3:1-outlined boolean `Switch`, and 3:1-edged `TextInput` (part target `ui.action@1`).
- `key/`: The raised key (`Key`), the one main button of a lesson and of a course page, and every button on Profile: tones `ink`, `quiet` (the second button), `danger`, `right` and `course` (needs only `--course` around it), widths `set`, `full` and `words`, and `size="small"` (44 tall) for a row of actions. Press down in 70 ms, back up in 220 ms with a little spring; Enter shows the press too. `sx-key-tile` is an answer, `sx-key-tool` a small bar button. No other file draws a raised edge. `PressFace` is a large raised link, a course tile (`feel="ready"`, lifts a hair under the mouse) or a big card (`feel="lean"`, leans toward it); held, either tips toward the finger, and its side never moves. `PressName` is the name on one, which its glint crosses.
- `card/`: A course as a raised tile in its own colour, the same on Home and in the Library (`CourseTile`, on `PressFace`), and `PlusTile`, the quiet tile that ends a row; the screen gives each its size. `CourseCard` is the flat cover with a caption, for Profile, Add and the course page. Both are part target `ui.card@1`. `courseColorVars`, `CourseGround` and `LessonSteps` are the tile's pieces, which Home's lead uses too.
- `countMark/`: Small outline count mark beside headings and nav items with numeric `value`, accessible `label`, and crisp 1.5px SVG stroke (`CountMark`, part target `ui.count-mark@1`).
- `dialog/`: Accessible modal dialog and confirm dialog with focus trap, inert background, Escape close, focus restoration, and iOS-safe scroll lock (`Dialog`, `ConfirmDialog`, part target `ui.dialog@1`).
- `island/`: Thick tab outline container (`Island`, `IslandHeader`) and SVG-notched variant (`NotchedIsland`, part target `ui.island@1`).
- `lane/`: Sideways-scrolling row of course covers with mandatory x-snapping, gutter-aligned scroll padding, and clipping-safe outline room (`Lane`, part target `ui.lane@1`).
- `menu/`: Viewport-bounded dropdown menu shell with keyboard navigation, 44px phone rows, and radio/action items (`MenuPanel`, `MenuItem`, `MenuRadioItem`, `MenuGroupLabel`, `MenuSeparator`, part target `ui.menu@1`).
- `planet/`: Category registry (`categories.ts`), square-root sizing (`sizing.ts`) and the pixel-art category sphere (`Planet.tsx`, part target `ui.planet@1`).
- `sheet/`: Bottom sheet on phones (`vaul`, swipe-down with velocity snap, grabber handle) and centred dialog on desk, sharing overlay and 44px close geometry with `dialog/` (part target `ui.sheet@1`).
- `state/`: Centered message state block (`StateBlock`, `StateArt`) and offscreen-pausing `LoadingBlock` skeleton (part target `ui.state@1`).
