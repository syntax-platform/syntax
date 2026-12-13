# Piece 1: The Look and the Motion

Planner B, 2026-12-13. Every size, colour, curve and timing for Piece 1. Where `piece-1-library.md` says what is on screen, this file says exactly how it looks and moves, and wins on numbers. Tokens are the site's own (`src/site/core/theme/tokens.css`). The working study is `prototypes/b1/` (open it through the dev server at `/plan/library-v2/prototypes/b1/`; the panel at the bottom right slows it down five times, switches dark, phone and the card).

## 1. The one idea, in material

Three materials, and nothing else on the page has colour:

| Material | What it is | Its colour |
|---|---|---|
| **The card** | A course. A picture standing on the course's colour, raised on a darker side, its name in ink underneath | The course's own colour (the 13 hues of `courseColors.ts`) |
| **The pocket** | A class. A back, the cards' tops standing in it, and a front in front of them | The class's own colour |
| **The page** | Everything else: the title row, headings, words, buttons | Ink and tints only. The accent appears only on the focus ring |

The card is the same element on every face. It is never redrawn as something else: it only moves, scales and turns. That is what makes the change from Library to Classes readable.

## 2. The page

| | Desk | Phone (under 640) |
|---|---|---|
| Content width | 1100, centred; 24 side room below 1148 | the window less 16 each side |
| Top bar | 64 | 56 |
| Title row | 52 high, 24 below the bar, 20 above the content | 44 high, 16 below the bar, 16 above |
| Gaps used | 4, 8, 12, 16, 20, 24 (six) | the same |
| Corners | 18 (card picture), 22 (pocket, class header), 14 (quiet button), full (pill) | the same |

### 2.1 The title row

- **Words:** 28 px, weight 600, letter spacing -0.025 em (phone 22 px). The face you are on is `--sx-ink`. The others are `color-mix(in srgb, var(--sx-ink) 50%, var(--sx-bg))`: 3.5 to 1 in light and 5.0 to 1 in dark, above the 3 to 1 that large text needs. Pointing at one moves it to 70%. A colour change is 220 ms, `--sx-ease-out`. Nothing slides under the words: the row is a title, not a second tab bar.
- **Gaps:** 22 between words. Before the first school: a divider, 1 x 22, `--sx-border`, 4 to each side.
- **The count** stands after the current word only: 13 px, weight 500, `--sx-ink-subtle`, raised 10 px, 6 px from the word. It is the only count on the page (the control row does not repeat it).
- **A school's word** is its shield at 22 px, 8 px, then its name.
- **Add a Class** at the right end, outside anything that slides: 40 high, 16 side padding, corner 14, 1 px `--sx-border`, 15 px weight 500, a 16 px plus. Phone: a 40 px round glass button (`IconButton`) with the plus.
- **When the words do not fit** (three schools on a desk, always on a phone), they slide sideways under the finger or the wheel, and the right edge fades over 40 px into the page. No arrows: arrows on a title look like controls. The current word is scrolled into view when it changes.
- **Sticky** under the top bar, on `--sx-bg`. A 1 px `--sx-tab-line` hairline fades in over 160 ms once the page has scrolled 4 px.

### 2.2 The control row (a Library only)

The approved strip and menu, unchanged in look, 16 below the title row and 20 above the wall. Not on Classes and not in a class.

## 3. The card

| | Desk | Phone |
|---|---|---|
| In a row | 5 at 1100 (204 wide), gap 20 across, 24 down | 2, gap 12 across, 20 down (173 wide) |
| Picture | 0.8 of the width high (163, phone 138), corner 18 | the same |
| Side | 5 px under the picture: `color-mix(in oklab, var(--course-l) 58%, #000)`, dark `34%, #050608` | the same |
| Name | 14 below the picture. 15 px, weight 500, `--sx-ink`, two lines at most | the same |
| Second line | Only in a class (the day, "Tomorrow") or a school's library ordered by Name or Newest ("Math 9, Teacher A"). 13 px, `--sx-ink-subtle`. Never in your own Library | the same |

**The picture:** the course's object standing on its colour, 78% of the picture's height, 9% from its top, centred. Light: `radial-gradient(90% 90% at 50% 25%, color-mix(in oklab, var(--course-l) 90%, #fff), color-mix(in oklab, var(--course-l) 92%, #000))`. Dark: the same with 64% and 52% of the hue into `#0c0e14`, as Home's tiles do. A 1.5 px inner line of white at 35% keeps the edge crisp on any colour.

**Progress:** only once started. A 5 px bar inside the picture, 12 from its sides and bottom: white on white at 28%, corner 3.

**Finished, the card you earn:**
- A 26 px white disc, 12 from the top right, with a 14 px tick in the course's colour.
- Foil: a band of warm gold, ice blue and pink light at 115 degrees, `mix-blend-mode: soft-light`, drifting corner to corner over 9 s, back and forth. Under a pointer it stops drifting and follows the pointer instead.
- The inner line rises to white at 55%.

**Pointing (fine pointers only):** the picture tilts up to 4 degrees toward the pointer (perspective 700), and the object moves up to 10 px across and 8 px down more than its colour, so it stands in front of it. Following at 80 ms linear; letting go settles in 300 ms `--sx-ease-out`. **Pressing:** the picture sinks 2 px onto its side in 90 ms. Nothing tilts on a phone or with reduced motion.

**Focus:** the site's ring, 2 px `--sx-accent`, 3 px outside the picture.

## 4. The pocket

| | Desk | Phone |
|---|---|---|
| In a row | 4 at 1100 (260 wide), gap 20 | 2 (173 wide), gap 12 |
| Height | 236, shrinking with the window's height to fit (section 4.3), never under 196 | 190 |
| Front | the lower 60%, corner 22 | the same |
| Back | from 16% of the height to the bottom, corner 22 | the same |

- **Front:** light `color-mix(in oklab, var(--class-l) 88%, #000)`, dark `58%` into `#0c0e14` (white words on it are 5.5 to 1 at worst, measured on all 13 hues). A lip of light along its top, 1.5 px white at 28%, so it reads as the edge of something. A 6 px side under it, `50%` of the hue into black.
- **Back:** the inside of the pocket, `62%` of the hue into black (dark: `30%` into `#08090c`).
- **On the front,** padding 18 (phone 12), all at the bottom: the class, with the school's shield, 20 px, 8 px before it, 20 px weight 600 (phone 16), with the community symbol or the check mark 16 px after it; the teacher, 14 px at 88% white (phone 12); a 1 px white line at 22%, 8 above the live line; the live line, 14 px (phone 12). On a desk the live line is one line, cut with "..." only in the thing's name, never in its day: "Circle Worksh..., Tomorrow". On a phone it may take two lines and the front grows to fit.
- **The cards behind:** scaled to 44% of the pocket's width (114 px at 260). The first three stand fanned: across at -24%, 0 and +24% of the pocket's width, 8 px lower at the sides, turned -7, 0 and +7 degrees, the middle one in front. They stand up out of the back by about 84 px, so the picture shows and the name never does. Cards past the third are inside the pocket, unseen. With fewer than three the fan is centred, so the back never shows a hole: one card stands upright in the middle; two stand at -12% and +12% of the width, 4 px lower, turned -4 and +4 degrees.
- **Pointing at a pocket** lifts its three cards 10 px, one after another, 30 ms apart, 260 ms `--sx-ease-out`; letting go drops them together. **Pressing** sinks the front 3 px onto its side in 90 ms.
- **Update and the three dots:** 32 px round glass buttons, 12 from the front's top right, 6 apart.

### 4.1 Headings in Classes

A school's heading sits in a 34 px band above its group's first pocket: its shield at 20 px, 8 px, its name at 15 px weight 500 `--sx-ink-muted`. Pressing it opens the school's library. **Pinned** and **Made by You** use the same band with a 16 px icon.

### 4.2 Other Courses

Front `--sx-tint-1` with a 2 px `--sx-tab-line` line inside its edge, back `--sx-tint-2`, words in `--sx-ink`, no shield, no lip. It stays plain on purpose: the colour on the page belongs to classes and courses.

### 4.3 Fitting the window

Seven pockets in two rows need 64 + 96 + 2 x (34 + height + 20) pixels. A 1366 by 768 screen leaves about 657 for the page, so the pocket's height is `clamp(196px, (100vh - 268px) / 2, 236px)` on a desk: 196 at 657, 236 from 737 up. The fan and the words keep their sizes; only the back and the front's top room give way. Past eight pockets the page scrolls.

## 5. A class, opened

- **Header:** grows out of the pocket's front (section 6.3). 150 high (phone 120), full width, corner 22, the front's colour. In it: the shield and "Example Academy, Grade 9" at 14 px weight 500, 20 from the top and 26 from the left; at the bottom, 22 up, the class at 30 px weight 600 (phone 24) with its symbol, and under it 15 px at 90% white: "Teacher A. Unofficial, made by Maker One." Update and the three dots at its top right.
- **The title row** holds the back arrow (a 40 px glass button) and your classes as words, the same style as section 2.1.
- **Topics:** a heading at 18 px weight 500 `--sx-ink`, 32 below the header and 12 above its cards; 32 between one topic's last card and the next heading. The cards are the wall's cards. The first card of the first topic is the next thing to do: same size as the others (a bigger one would break the even rows and is not needed: it is already the first thing the eye meets), with its day as its second line.
- **Each topic's pile** stands in the next free place of its row (section 6.5).

## 6. What moves

Only transform and opacity move, with one exception named in 6.3. Every movement starts from where each thing is on screen at that moment, so a second press turns it round smoothly halfway. The page's own transitions are not used (they jump to the end when pressed again). Positions are read for every element first, then every animation is started; never read and write in turn.

**Curves:**
- **Thrown,** `cubic-bezier(0.16, 1, 0.3, 1)`: everything that flies. Fast away, long soft landing, no bounce (a tap should not bounce).
- `--sx-ease-out` for small things (colours, lifts, words).
- `ease-in` only for things leaving downward.

### 6.1 Gather: Library to Classes

| What | From | To | Time | Starts at |
|---|---|---|---|---|
| Each card | its place on the wall | its place in its pocket | 480 ms, Thrown | 35 ms x its class's place in the grid, + 12 ms x its place in the class (up to 6) |
| A pocket's back | 18 px low, clear | in place | 240 ms, Thrown | 200 + 35 x its place |
| A pocket's front | 28 px low, clear | in place, closing over the cards | 300 ms, Thrown | 250 + 35 x its place |
| A school heading | 6 px low, clear | in place | 240 ms | 200 |
| The control row | in place | 6 px up, clear | 160 ms | 0 |

Cards travel together with their class, class after class, so the eye can follow one group at a time. Seven pockets finish in about 780 ms; no single card waits more than 300 ms to start. A card past a pocket's third fades out as it lands, so it is seen going in and then hidden by the front.

### 6.2 Spread: Classes to Library

The fronts drop 28 px and fade in 180 ms `ease-in`; the backs fade in 120 ms at once (slower, and a press back halfway finds them still there as pale empty boxes); the cards fly to the wall 480 ms Thrown from 90 ms, class after class as in 6.1. Cards that were hidden inside a pocket fade in as they leave it.

### 6.3 Opening a class

- The pressed pocket's front becomes the header: one coloured element is cut to the front's shape and opened to the header's in 440 ms, Thrown (a `clip-path` on that one element, the named exception: it paints one rectangle, and was measured with the rest). The header's words rise 8 px and fade in, 260 ms from 200 ms.
- The class's cards fly from the pocket to their topics, 480 ms Thrown, 20 ms apart in the class's order, from 60 ms. Topic headings fade in from 160 ms, 40 ms apart.
- Every other pocket's front and back fade in 180 ms; their cards fade in 220 ms where they stand.
- **Closing** is the same backwards: the header closes into the pocket's shape in 400 ms, the cards fly back, the other pockets return from 260 ms.

### 6.4 Library to a school's library, and every strip, order or search change

Cards in both glide to their new places, 480 ms Thrown. Cards leaving fade and shrink to 92% where they stand, 220 ms. Cards arriving rise 16 px and fade in, 320 ms, from 120 ms, 14 ms apart, the last no later than 320 ms.

### 6.5 Hide Finished and the pile

- **On:** each finished card flies to the pile, 480 ms Thrown, while the others close up. In the pile the cards are at 94%, each 3 px right and 5 px up from the one under it, turned -4, 3, -2, 5, -3 degrees in turn; at most five show. Their names are hidden. A pile always shows at least two edges behind its top card: for a pile of one or two, the missing layers are blank backs in the top card's colour (62% into the page in light, 40% into #0c0e14 in dark, with the 5 px side), carrying on the same offsets and turned 5 and -3 degrees. They rise with the pile at 300 ms, 300 ms, and leave in 120 ms. So a pile of one never reads as a finished card turned a little. Under the top card a white pill (`--sx-bg`, `--sx-shadow-float`, 14 px weight 500): "12 Finished". It fades in at 380 ms, 260 ms.
- **Pressing the pile** spreads them back to their places in the same way and turns the switch off.

### 6.6 The first class

As 6.1, with three differences learned in the study. **The new class leads:** its cards (from the wall, and the ones new to this person, which rise from inside it) go first; the cards for Other Courses start 320 ms later, so the eye follows the gift, not the tidying. **The new pocket's back and front rise together as one piece**, 24 px further than usual, from 300 ms, after the wall cards standing in its place have started to leave; a back that arrives first is a dark slab over cards that are still there. **The title row's new words arrive:** each rises 10 px and fades in over 320 ms, Thrown, from 180 ms, 50 ms apart.  In the top bar, the tab's word rolls: Library rises 10 px and fades out while Classes rises in from 10 px below, 240 ms; the pill does not move.

### 6.7 Reduced motion

Nothing flies, tilts or drifts. Every change of face is a cross fade of 160 ms. The foil stands still at its middle. The pile still forms, without travel.

## 7. Light and dark

Both are designed with the same steps. In dark the pictures sit deeper (Home's dark mix), the fronts are 58% of their hue into the page's near black, and the foil is the same. The page's colours are only `--sx-bg`, `--sx-ink` and its mixes, `--sx-border` and `--sx-tab-line`.

## 8. Measured on the study

Chromium, 1366 by 657, 28 cards, 7 pockets, two gathers and two spreads each, frames counted for 1.1 s after the press:

| Processor | Work at the press | Frames over 20 ms while moving |
|---|---|---|
| Normal | 5 to 7 ms | 0 |
| Slowed 4 times | 37 to 67 ms | 1 to 2 per move, at the start |
| Slowed 6 times | 58 to 80 ms | 1 to 2 per move, at the start; the longest 100 ms |

Once moving, every frame was 16.7 ms: the work happens off the page's own thread. The only cost is one pause right after the press, while positions are read, at or under the 100 ms that a person does not notice. Reading every position first, then starting every animation, is what the study does now. Builder L measures the real build the same way, with 60 cards.

**At 60 cards** (Builder L's copy, now `?many=1` on the study) the press first cost 25 to 50 ms, and 170 to 800 ms slowed 6 times. A profile showed why: asking each card for its running animations, to cancel them, made the page work out every style again, once per card. Keeping each card's own move and cancelling that instead brought the press to 5 ms, and 50 to 125 ms slowed 6 times. Two rules for the real code follow:

- Keep each element's running move yourself; never ask the page for it inside the loop. Never read a style or a position after the first write of a press.
- Only cards on the screen fly (Planner A's 8.1). The rest are simply placed. That caps the press at what one screen holds, whatever the Library's size.

The finished cards' foil now drifts by `transform` on a layer three times the card's size, never by `background-position`, so it is not painted again while it moves (N41). It is not frozen while cards fly: nothing visible is cut for speed (N45). Hidden altogether, it changed the slowed frames very little on this laptop, so it was not the main cost here. Headless Chromium draws in software, so frame counts while moving are judged in a real window, as Builder L did.

## 9. What the study taught, kept here so it is not tried again

1. **A wall of full-colour tiles with the name on the colour is loud.** 24 of them read as a game screen. With the picture on its colour and the name in ink under it, the same 24 read as a collection of albums. Home keeps its tiles; the Library uses this card.
2. **A notch cut in the pocket's front shows what is behind it,** which was a card's name. Gone; a lip of light marks the edge instead.
3. **Cards must travel grouped by class,** not in reading order across the screen, or the eye cannot follow any of them and the pockets wait empty.
4. **A pocket's back must not arrive before its cards.** Seen empty, it is a dark box.
5. **Cards hidden inside a pocket show through a fading front.** They are kept clear until they leave.
6. **Turning round halfway** was tracked frame by frame on one card at a fifth of the speed: the largest step between two frames was 2 px in Chromium and 4 px in Firefox. No jump.
7. **Nothing may be left behind when a movement is turned round.** Every press gives every card, edge and label a new target, the ones leaving included, so no second name or card can stay in a place. Checked on the study after five quick sequences (Library, a class and back, a school and back, Classes and Library twice, Hide Finished on and off): no two visible cards in one place, and no pile edge left in Classes.
8. **Asking the page for an element's animations, or reading any style, between writes** costs a full style pass each time: with 60 cards it was most of the press. Each element's move is kept by the code that started it.
