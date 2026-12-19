# Shared UI parts (`src/site/ui/`)

Every pop-up on a phone is the shared sheet and closes with a swipe down: `Sheet`, `MenuPanel`, `Dialog` and `ConfirmDialog` all do it by themselves (`plan/DECISIONS.md` N93). Never draw a pop-up any other way.

Each shared UI part lives in its own folder with its own stylesheet and is registered in `src/site/slots/targets.ts` when mods may restyle or replace it.

- `activity/`: Learning activity calendar heatmap and lessons-over-time bar chart (`ActivityTimeline`).
- `action/`: Shared 14px-radius buttons (`Button`), 44px icon button (`IconButton`), 3:1-outlined boolean `Switch`, and 3:1-edged `TextInput` (part target `ui.action@1`).
- `key/`: The raised key (`Key`), the one main button of a lesson and of a course page, and every button on Profile: tones `ink`, `quiet` (the second button), `danger`, `right` and `course` (needs only `--course` around it), widths `set`, `full` and `words`, and `size="small"` (44 tall) for a row of actions. Press down in 70 ms, back up in 220 ms with a little spring; Enter shows the press too. `sx-key-tile` is an answer, `sx-key-tool` a small bar button. No other file draws a raised edge. `PressFace` is a large raised link, a course tile (`feel="ready"`, lifts a hair under the mouse) or a big card (`feel="lean"`, leans toward it); held, either tips toward the finger, and its side never moves. `PressName` is the name on one, which its glint crosses.
- `card/`: Shared course card wrapping `CourseCover` with 14px corners, hover underline, and 2px focus ring (`CourseCard`, part target `ui.card@1`).
- `countMark/`: Small outline count mark beside headings and nav items with numeric `value`, accessible `label`, and crisp 1.5px SVG stroke (`CountMark`, part target `ui.count-mark@1`).
- `dialog/`: Accessible modal dialog and confirm dialog with focus trap, inert background, Escape close, focus restoration, and iOS-safe scroll lock (`Dialog`, `ConfirmDialog`, part target `ui.dialog@1`).
- `island/`: Thick tab outline container (`Island`, `IslandHeader`) and SVG-notched variant (`NotchedIsland`, part target `ui.island@1`).
- `lane/`: Sideways-scrolling row of course covers with mandatory x-snapping, gutter-aligned scroll padding, and clipping-safe outline room (`Lane`, part target `ui.lane@1`).
- `menu/`: Viewport-bounded dropdown menu shell with keyboard navigation, 44px phone rows, and radio/action items (`MenuPanel`, `MenuItem`, `MenuRadioItem`, `MenuGroupLabel`, `MenuSeparator`, part target `ui.menu@1`).
- `page/`: The one page shape. `Page` is a title, a wide main column and one quiet side column that moves above, below or away when there is no room; `Section` is a heading (a link with a chevron when it has a full list) over its content; `CoverGrid` holds `CourseCard`s; `RowList` and `Row` are flat rows with a hairline; `SideNav` is places or choices down the side, and one swiping row on a phone. Every screen of the website uses these and sets no widths of its own.
- `planet/`: Category registry (`categories.ts`), square-root sizing (`sizing.ts`) and the pixel-art category sphere (`Planet.tsx`, part target `ui.planet@1`).
- `sheet/`: Bottom sheet on phones (`vaul`, swipe-down with velocity snap, grabber handle) and centred dialog on desk, sharing overlay and 44px close geometry with `dialog/` (part target `ui.sheet@1`).
- `state/`: Centered message state block (`StateBlock`, `StateArt`) (part target `ui.state@1`).
- `loading/`: How a wait looks. `LoadingBlock` for one thing in its own size, `PageSkeleton` for a whole page in its shape (`library`, `profile`, `page`). Both fade in after 120ms and carry one soft sweep that stops off screen.
- `tabs/`: Every row of tabs. `CapsuleControl` is the ready one: the outlined capsule with the raised pill, three sizes, counts, and arrows when it does not fit. For a row with its own layout use `Tabs` and `Tab` (a link when it has an `href`, otherwise a button). `usePassingTabs` is for tabs that slide open and shut at the end of a bar, such as the course you are in. Never draw or measure a pill of your own ([blueprint](../../../plan/blueprints/tabs.md)).
