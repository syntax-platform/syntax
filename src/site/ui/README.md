# Shared UI parts (`src/site/ui/`)

Every pop-up on a phone is the shared sheet and closes with a swipe down: `Sheet`, `MenuPanel`, `Dialog` and `ConfirmDialog` all do it by themselves (`plan/DECISIONS.md` N93). What leaves the page in use is a `Tray`. Never draw a pop-up any other way.

Each shared UI part lives in its own folder with its own stylesheet.

## Acrylic

The one see-through material, for small things that lie over a page: a menu, the phone's row of places, a bar over code. It should look almost like plain paper, and only up close show the page's colours, softly, a fine grain and a lit top edge. It is made of tokens (`core/theme/tokens.css`), so there is nothing to import and one place to tune:

```css
background: var(--sx-grain), color-mix(in srgb, var(--sx-bg) var(--sx-acrylic-thick), transparent);
-webkit-backdrop-filter: var(--sx-acrylic-soft);
backdrop-filter: var(--sx-acrylic-soft);
box-shadow: var(--sx-acrylic-rim), var(--sx-shadow-float);
```

- The first colour is the surface's own. `--sx-acrylic-thick` keeps words on it readable over anything; `--sx-acrylic-thin` is only for an end of a bar that holds no words.
- `--sx-acrylic-soft` is for pages and pictures, `--sx-acrylic-ink` for lines of text, which would only turn grey.
- Someone who asks their device for less transparency, and a browser that cannot blur, get the plain colour by themselves.
- At the edge of the window or of a box that clips, a blur has nothing left to work with and what is under it shows sharp: let the surface turn solid there (`shell/row/row.css`), or what is under it fade out (`lesson/screen/footBar.css`).
- Keep it small. A large surface over a page that scrolls is drawn again with every picture, so a sheet's ground may only cover a page that is held still. That ground is not acrylic: `--sx-ground-blur` leaves the page itself, a little out of focus, never clouds of colour.

## The parts

- `action/`: Shared 14px-radius buttons (`Button`), 44px icon button (`IconButton`), 3:1-outlined boolean `Switch`, and 3:1-edged `TextInput`.
- `key/`: The raised key (`Key`), the one main button of a lesson and of a course page, and every button on Profile: tones `ink`, `quiet` (the second button), `danger`, `right`, `course` (needs only `--course` around it) and `white` (on a course's colour), widths `set`, `full` and `words`, and `size="small"` (44 tall) for a row of actions. Press down in 70 ms, back up in 220 ms with a little spring; Enter shows the press too. `sx-key-tile` is an answer, `sx-key-tool` a small bar button. No other file draws a raised edge. `PressFace` is a large raised link, a course tile (`feel="ready"`, lifts a hair under the mouse) or a big card (`feel="lean"`, leans toward it); held, either tips toward the finger, and its side never moves. `PressName` is the name on one, which its glint crosses.
- `card/`: Shared course card wrapping `CourseCover` with 14px corners, hover underline, and 2px focus ring (`CourseCard`).
- `countMark/`: Small outline count mark beside headings and nav items with numeric `value`, accessible `label`, and crisp 1.5px SVG stroke (`CountMark`).
- `dialog/`: Accessible modal dialog and confirm dialog with focus trap, inert background, Escape close, focus restoration, and iOS-safe scroll lock (`Dialog`, `ConfirmDialog`). `tick` puts one box under a question, such as Don't Show Again, and `note` a few quiet words beside the title.
- `island/`: Thick tab outline container (`Island`, `IslandHeader`).
- `lane/`: Sideways-scrolling row of course covers with mandatory x-snapping, gutter-aligned scroll padding, and clipping-safe outline room (`Lane`).
- `menu/`: Viewport-bounded dropdown menu shell with keyboard navigation, 44px phone rows, and radio/action items (`MenuPanel`, `MenuItem`, whose `ticked` makes it a row that is on or off, `MenuRadioItem`, `MenuGroupLabel`, `MenuSeparator`). With `drops` and the class `sx-bar-panel` it is the bar's own ground coming down (`shell/barPanel.css`), as search does; the bar's menus use that.
- `page/`: `Section` is a heading (a link with a chevron when it has a full list) over its content; `RowList` and `Row` are flat rows with a hairline.
- `panes/`: A list with what is open beside it on a computer, and one after the other on a phone (`Panes`, `PaneLine`). `useTwoPanes` says which it is. The Dev page's Courses and the logs are made of it.
- `planet/`: The subjects' registry (`categories.ts`), their pixel palettes and the clock the profile's planets turn by.
- `ready/`: `Ready` is for something that opens in place and should answer at once: shut, it takes no room and keeps its styles and layout.
- `sheet/`: Bottom sheet on phones (`vaul`, swipe-down with velocity snap, grabber handle) and centred dialog on desk, sharing overlay and 44px close geometry with `dialog/`. `width="square"` is about as tall as it is wide, and low on a phone, with the rest to scroll (a maker). `arrow` puts a key at the left of its foot that goes to the end of what scrolls, and back. `width="side"` slides out from the top right on desk (Menu and Profile). `aside` makes it a panel at the right on desk over a light backdrop, and a shorter sheet on a phone, for an editor that shows its changes live on the page behind (Edit Profile). Focus moves in on open and Tab stays inside on both. `bare` begins at its very top, with no title bar: a picture can reach the edges, and the title is only read out (What's New, a maker's profile). `SheetBar`, written first in it, puts a small name in a coloured bar once its title has scrolled up, so the X never lies over words. `kept` is for one that is opened often: it is made in a quiet moment and stays, so a press only has to move it.
- `tray/`: `Tray` is a short card that comes up from behind the row of places on a phone and never covers it. The page over it stays in use, so it is for looking through a list (the Library's courses). A swipe down, its arrow or Escape puts it away. Anything that must be answered first is a `Sheet`.
- `state/`: Centered message state block (`StateBlock`, `StateArt`).
- `loading/`: The one way something that is not there yet gets on the screen. `Arrive` takes `here`, `coming` or `failed`: nothing for 150ms, then the shape of what comes (elements with the class `sx-shape`, at their real size) or the breathing S for a whole page, words after 4 seconds, Try Again after 12, and what happened when it failed. index.html draws the same picture before Syntax has loaded; `scripts/opening.mjs` compares the two.
- `textBox/`: A roomy box for a person's own words (`TextBox`): its label over it, its button in its corner, 16px or more so a phone does not zoom. It grows with the words, then scrolls; Command or Ctrl and Enter does what the button does.
- `tip/`: The name of a button that is only a picture, when the mouse rests on it (`useTip`): spread `onTip` on what holds the buttons and draw `tip` in it. It reads each button's `aria-label`, and `data-types` for what to type instead. `below` keeps the name off what is being written over the buttons. Never the browser's own `title` on such a button.
- `tabs/`: Every row of tabs. `CapsuleControl` is the ready one: the outlined capsule with the raised pill, three sizes, counts, and arrows when it does not fit. For a row with its own layout use `Tabs` and `Tab`. Never draw or measure a pill of your own.
