# Piece 1: The Look and the Motion

Planner B, 2026-12-13. Every size, colour, curve and timing for Piece 1. Where `piece-1-library.md` says what is on screen, this file says exactly how it looks and moves, and wins on numbers. Tokens are the site's own (`src/site/core/theme/tokens.css`). The working study is `prototypes/b2/` (open it through the dev server at `/plan/library-v2/prototypes/b2/`; `?many=1` gives 60 cards, `?theme=dark`, `?view=library`, `?sealed=empty`; the panel at the bottom right slows it five times). `prototypes/b2/measure.mjs` gives every number in section 8. `prototypes/b1/` is the earlier study, with the short card.

**Amended 2026-12-13 by Planner B, owner direction 21:21:** the course card is a tall collectable card, and a pocket holds it deep down. Sections 1, 3, 4, 5, 6.1, 6.2, 6.3, 6.5, 6.6, 8 and 9 changed; each changed part is marked. Planner A has not yet reviewed them.

## 1. The one idea, in material

Three materials, and nothing else on the page has colour:

| Material | What it is | Its colour |
|---|---|---|
| **The card** | A course, as a tall card you collect. The picture on its top half, its details on the bottom half, raised on a darker side. Earned (bright) when the course is finished, sealed (grey) until then | The course's own colour (the 13 hues of `courseColors.ts`), only once earned |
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

*Planner B amended, owner direction 21:21 (and the owner's rulings relayed at 21:37 to 21:53).*

A course is a tall card, 5 wide to 7 high, like a trading card. **The top half is its picture; the bottom half is its details.** You earn the card by finishing the course: until then it is **sealed**, with its picture in grey; finished, it is **earned**, in its colour, with its shine. Piece 1 shows only these two. Better editions you can earn later (the pixel studio's rarer cards and the card's back) are a later piece, and nothing in Piece 1 hints at them.

| | Desk, 1440 and 1366 (content 1100) | Phone 390 (content 358) | Phone 320 (content 288) |
|---|---|---|---|
| In a row | 6, gap 16 across, 24 down | 2, gap 12 across, 16 down | 2, gap 12 across, 16 down |
| The card | **170 x 238** (was 204 wide, picture 163 high, name under it) | **173 x 242** | **138 x 193** |
| Narrower desks | 5 in a row from 840 to 999 of content, 4 from 640 to 839; the card keeps 5 to 7 | | |
| Corner | 16; the picture's window 11 | the same | the same |
| Side | 5 px under the card, as before | the same | the same |

**The top half: the picture.** A window 6 px in from the card's top and sides, down to the card's middle line (at 170: 158 x 113). The course's object stands in it, 82% of its height, 9% from its top, centred, on the course's colour: the same radial ground as before (light: `radial-gradient(90% 90% at 50% 25%, color-mix(in oklab, var(--course-l) 90%, #fff), color-mix(in oklab, var(--course-l) 92%, #000))`; dark: 64% and 52% into `#0c0e14`). Inner line 1.5 px white at 35%. Pointing tilts the whole card up to 4 degrees (perspective 700) and moves the object up to 10 px across and 8 px down inside its window; following 80 ms linear, settling 300 ms `--sx-ease-out`. Pressing sinks the card 2 px onto its side in 90 ms. Nothing tilts on a phone or with reduced motion.

**The bottom half: the details,** in ink, on the card's own cardstock. Padding 10 top, 12 sides, 11 bottom (320: 8, 9, 9). Top to bottom:

1. **The course's name.** 15 px, weight 600, 19 px lines (320: 14 px).
2. **One line about it,** 13 px, 18 px lines, `--sx-ink-subtle`: the course's own one sentence ("Numbers that wrap around like a clock"), or its subject when it has none. **The name and this line share three lines**: a one-line name leaves two for it, a two-line name one; it is cut with "..." at its end. At 320 they share two, so the line about it shows only under a one-line name. Where the agreed text gives the card a second line (in a class, the next thing's day, "Tomorrow"; in a school's library ordered by Name or Newest, "Math 9, Teacher A"), that line takes this place.
3. **At the bottom, how far:** 13 px weight 500, `--sx-ink-muted`. Not started: "9 Lessons". Started: "4 of 9 Lessons". Earned: a 14 px tick and "Finished", in `--sx-ink`. **No progress bar on any card** (owner, 21:37).

**Sealed (not finished).** Cardstock `--sx-tint-1` (dark: 6% ink into the page), its edge a 1 px `--sx-border`, its side 14% ink into the page (dark: the page 70% into black). The window is `--sx-tint-2` (dark: 10% ink into the page) with the object in grey (no colour at all, drawn from the pixel art's grey ramp, at 55%), and a 16 px lock 10 from its top right, `--sx-ink-subtle` at 70%. The name is `--sx-ink-muted`. No colour, no shine, no tick.

**Earned (finished).** Cardstock `color-mix(in oklab, var(--course-l) 6%, var(--sx-bg))` (dark: 12% into `#12141a`), its edge 1 px `color-mix(in oklab, var(--course-l) 26%, var(--sx-border))` (dark: 34% into white at 10%), plus 1.5 px of the course's colour 40% into white just inside it. The picture in full colour, its inner line at 55%. A 26 px white disc 10 from the window's top right, with a 14 px tick in the course's colour. **The shine** covers the whole card: a band of warm gold, ice blue and pink light at 115 degrees, `mix-blend-mode: soft-light`, on a layer three times the card's size moved only by `transform`, drifting corner to corner over 9 s and back; under a pointer it follows the pointer. It keeps moving while the card flies.

**Not yours yet, in a school's library:** the sealed card, with **Add** (26 high, white at 92%, 12 px weight 600) in place of the lock.

**Focus:** the site's ring, 2 px `--sx-accent`, 3 px outside the card.

## 4. The pocket

| | Desk | Phone |
|---|---|---|
| In a row | 4 at 1100 (260 wide), gap 20 | 2 (173 wide), gap 12 |
| Height | 236, shrinking with the window's height to fit (section 4.3), never under 196 | 190 (320: 196, 138 wide) |
| Front | the lower 60%, corner 22 | the same |
| Back | from 16% of the height to the bottom, corner 22 | the same |

- **Front:** light `color-mix(in oklab, var(--class-l) 88%, #000)`, dark `58%` into `#0c0e14` (white words on it are 5.5 to 1 at worst, measured on all 13 hues). A lip of light along its top, 1.5 px white at 28%, so it reads as the edge of something. A 6 px side under it, `50%` of the hue into black.
- **Back:** the inside of the pocket, `62%` of the hue into black (dark: `30%` into `#08090c`).
- **On the front,** padding 18 (phone 12), all at the bottom: the class, with the school's shield, 20 px, 8 px before it, 20 px weight 600 (phone 16), with the community symbol or the check mark 16 px after it; the teacher, 14 px at 88% white (phone 12); a 1 px white line at 22%, 8 above the live line; the live line, 14 px (phone 12). On a desk the live line is one line, cut with "..." only in the thing's name, never in its day: "Circle Worksh..., Tomorrow". On a phone it may take two lines and the front grows to fit.
- **The cards behind, deep in the pocket like fries in a carton.** *Planner B amended, owner direction 21:21 (and the owner's rulings relayed at 21:37 to 21:53).* The tall cards stand inside, their bottoms down behind the front, and **only the top 38% of each card shows above the lip: its picture, never its details.** Never floating above the pocket. Each card is **50% of the pocket's width** (desk 130 x 182, was 114 wide; phone 390: 86 x 121; phone 320: 69 x 97), turned about the point where it meets the lip. The first three stand fanned: across at -22%, 0 and +22% of the pocket's width (was 24%), 8 px lower at the sides (phone 6), turned -6, 0 and +6 degrees (was 7), the middle one in front. Cards past the third are inside, unseen, lower down. With fewer than three the fan is centred: one stands upright in the middle; two stand at -12% and +12%, 4 px lower, turned -4 and +4 degrees. Measured on the study, every card's words stay at least 36 px under the lip at rest on a desk (phone 34, 320: 27), and 22 px when lifted.
- **Pointing at a pocket, or pressing it,** lifts its three cards by 8% of a card's height (desk 15 px, was 10), so 46% shows: the whole picture, still never the words. One after another, 30 ms apart, 260 ms `--sx-ease-out`; letting go drops them together. **Pressing** also sinks the front 3 px onto its side in 90 ms.
- **Update and the three dots:** 32 px round glass buttons, 12 from the front's top right, 6 apart.

### 4.1 Headings in Classes

A school's heading sits in a 34 px band above its group's first pocket: its shield at 20 px, 8 px, its name at 15 px weight 500 `--sx-ink-muted`. Pressing it opens the school's library. **Pinned** and **Made by You** use the same band with a 16 px icon.

### 4.2 Other Courses

Front `--sx-tint-1` with a 2 px `--sx-tab-line` line inside its edge, back `--sx-tint-2`, words in `--sx-ink`, no shield, no lip. It stays plain on purpose: the colour on the page belongs to classes and courses.

### 4.3 Fitting the window

Unchanged by the tall cards (measured on the study: seven pockets fully on screen at 1366 by 657 and 1440 by 789, desk light and dark, Chromium and Firefox; on a phone the first two rows show, four pockets). Seven pockets in two rows need 64 + 96 + 2 x (34 + height + 20) pixels. A 1366 by 768 screen leaves about 657 for the page, so the pocket's height is `clamp(196px, (100vh - 268px) / 2, 236px)` on a desk: 196 at 657, 236 from 737 up. The fan and the words keep their sizes; only the back and the front's top room give way. At 196 a lifted card rises at most 6 px above the pocket's box, into the gap above it, clear of a heading's words. Past eight pockets the page scrolls.

## 5. A class, opened

- **Header:** grows out of the pocket's front (section 6.3). 150 high (phone 120), full width, corner 22, the front's colour. In it: the shield and "Example Academy, Grade 9" at 14 px weight 500, 20 from the top and 26 from the left; at the bottom, 22 up, the class at 30 px weight 600 (phone 24) with its symbol, and under it 15 px at 90% white: "Teacher A. Unofficial, made by Maker One." Update and the three dots at its top right.
- **The title row** holds the back arrow (a 40 px glass button) and your classes as words, the same style as section 2.1.
- **Topics:** a heading at 18 px weight 500 `--sx-ink`, 32 below the header and 12 above its cards; 32 between one topic's last card and the next heading. The cards are the wall's cards, 6 in a row on a desk (*Planner B amended, owner direction 21:21*). The first card of the first topic is the next thing to do: same size as the others (a bigger one would break the even rows and is not needed: it is already the first thing the eye meets), with its day as its second line.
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
| Each card | its place on the wall | **32 px above its place in its pocket (phone 20), then down into it** | **520 ms** (was 480): the first 60% Thrown, then the drop, `cubic-bezier(0.45, 0, 0.25, 1)` | 35 ms x its class's place in the grid, + 12 ms x its place in the class (up to 6) |
| A pocket's back | 18 px low, clear | in place, opaque by 30% of its time | 240 ms, Thrown | **120** + 35 x its place (was 200) |
| A pocket's front | 28 px low, clear | in place, **opaque by 15% of its time**, so the cards drop in behind something solid | 300 ms, Thrown | **120** + 35 x its place (was 250) |
| A school heading | 6 px low, clear | in place | 240 ms | 200 |
| The control row | in place | 6 px up, clear | 160 ms | 0 |

*Planner B amended, owner direction 21:21:* a tall card does not slide in sideways; it is carried to its pocket and dropped in, like a card into a sleeve. The card shrinks on the way (desk from 170 to 130 wide) and its shine keeps moving. Cards travel together with their class, class after class, so the eye can follow one group at a time. Seven pockets finish in about 850 ms (was 780); no single card waits more than 300 ms to start. A card past a pocket's third fades out as it lands, so it is seen going in and then hidden by the front.

### 6.2 Spread: Classes to Library

*Planner B amended, owner direction 21:21:* each card first rises out of its pocket, 48 px (phone 30), then flies to the wall: 520 ms in all, the rise the first 22% (`cubic-bezier(0.3, 0, 0.4, 1)`), the rest Thrown. Cards start at once (was from 90 ms), class after class as in 6.1. The fronts and backs stay until their cards are out, then drop 28 px and fade in 140 ms `ease-in`, from 360 + 35 ms x the pocket's place (was at once). Cards that were hidden inside a pocket fade in as they leave it.

### 6.3 Opening a class

- The pressed pocket's front becomes the header: one coloured element is cut to the front's shape and opened to the header's in 440 ms, Thrown (a `clip-path` on that one element, the named exception: it paints one rectangle, and was measured with the rest). The header's words rise 8 px and fade in, 260 ms from 200 ms.
- The class's cards rise out of the pocket first and then fly to their topics, as in 6.2 (520 ms), 20 ms apart in the class's order, from 60 ms. *Planner B amended, owner direction 21:21.* Topic headings fade in from 160 ms, 40 ms apart.
- Every other pocket's front and back fade in 180 ms; their cards fade in 220 ms where they stand.
- **Closing** is the same backwards: the header closes into the pocket's shape in 400 ms, the cards fly back and drop in as in 6.1, the other pockets return from 260 ms.

### 6.4 Library to a school's library, and every strip, order or search change

Cards in both glide to their new places, 480 ms Thrown. Cards leaving fade and shrink to 92% where they stand, 220 ms. Cards arriving rise 16 px and fade in, 320 ms, from 120 ms, 14 ms apart, the last no later than 320 ms.

### 6.5 Hide Finished and the pile

- **On:** each finished card flies to the pile, 480 ms Thrown, while the others close up. In the pile the cards are at 94%, each 3 px right and 5 px up from the one under it, turned -4, 3, -2, 5, -3 degrees in turn; at most five show. The words on their bottom halves fade out in 160 ms; the pictures stay (*Planner B amended, owner direction 21:21*). A pile always shows at least two edges behind its top card: for a pile of one or two, the missing layers are blank backs in the top card's colour (62% into the page in light, 40% into #0c0e14 in dark, with the 5 px side), carrying on the same offsets and turned 5 and -3 degrees. They rise with the pile at 300 ms, 300 ms, and leave in 120 ms. So a pile of one never reads as a finished card turned a little. On the top card's bottom half, centred at 72% of its height, a white pill (`--sx-bg`, `--sx-shadow-float`, 14 px weight 500): "12 Finished" (was under the top card's picture). The blank backs are whole tall cards. It fades in at 380 ms, 260 ms.
- **Pressing the pile** spreads them back to their places in the same way and turns the switch off.

### 6.6 The first class

As 6.1, with three differences learned in the study. **The new class leads:** its cards (from the wall, and the ones new to this person, which rise from inside it) go first; the cards for Other Courses start 320 ms later, so the eye follows the gift, not the tidying. **The new pocket's back and front rise together as one piece**, 24 px further than usual, from 240 ms (was 300, so the front is solid before the first card drops in), after the wall cards standing in its place have started to leave; a back that arrives first is a dark slab over cards that are still there. **The title row's new words arrive:** each rises 10 px and fades in over 320 ms, Thrown, from 180 ms, 50 ms apart.  In the top bar, the tab's word rolls: Library rises 10 px and fades out while Classes rises in from 10 px below, 240 ms; the pill does not move.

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

### 8.1 The tall cards, on study B2

*Planner B amended, owner direction 21:21.* `prototypes/b2/measure.mjs`, 2026-12-13, on this laptop while other work was running on it (84% busy), so the frame counts below are worse than the same study would give on a quiet machine, and only the sizes, the press and the words-under-the-lip checks are firm.

| Check | Result |
|---|---|
| Card on the wall | 170 x 238 at 1366 and 1440; 173 x 242 at 390; 138 x 193 at 320. The same in Chromium and Firefox |
| Pockets at 1366 by 657 and 1440 by 789 | 7 of 7 fully on screen, light and dark, both browsers (pocket 260 x 196 and 260 x 236) |
| Words under a pocket's lip | at least 36 px at rest and 22 px lifted on a desk; 34 and 25 at 390; 27 and 20 at 320 |
| Picture standing out of a pocket | 56 px, lifted 70, on a desk; 26 and 36 at 390; 19 and 27 at 320 (the side cards, the lowest) |
| The press, 60 cards, Chromium | 5 to 10 ms; 28 to 48 ms slowed 4 times; 59 to 90 ms slowed 6 times. Under 100 ms throughout |
| The press, 60 cards, Firefox | 7 to 14 ms |
| Frames over 20 ms while moving, 60 cards, headless Chromium | 6 to 11 per move normal, 10 to 17 slowed. Before the laptop was busy the same study gave 0 to 10 normal. Judge in a real window (Builder L) |
| Grey picture against an empty window | no difference in frames or press |
| Turning round halfway, one card at a fifth of the speed | largest step between two frames 1.5 to 3.4 px in Chromium; Firefox headless draws too few frames to judge (11 px between frames 130 ms apart) |
| A card's words under its own pocket's half-clear front | gathering: 7 frames of 205 at a fifth of the speed, about 7 ms at full speed. Spreading: 25 of 245, while the front fades over cards that land on the wall beneath it; that is a pocket dissolving over the wall, not a card seen inside a pocket (section 9, item 5) |

## 9. What the study taught, kept here so it is not tried again

1. **A wall of full-colour tiles with the name on the colour is loud.** 24 of them read as a game screen. With the picture on its colour and the name in ink under it, the same 24 read as a collection of albums. Home keeps its tiles; the Library uses this card.
2. **A notch cut in the pocket's front shows what is behind it,** which was a card's name. Gone; a lip of light marks the edge instead.
3. **Cards must travel grouped by class,** not in reading order across the screen, or the eye cannot follow any of them and the pockets wait empty.
4. **A pocket's back must not arrive before its cards.** Seen empty, it is a dark box.
5. **Cards hidden inside a pocket show through a fading front.** They are kept clear until they leave.
6. **Turning round halfway** was tracked frame by frame on one card at a fifth of the speed: the largest step between two frames was 2 px in Chromium and 4 px in Firefox. No jump.
7. **Nothing may be left behind when a movement is turned round.** Every press gives every card, edge and label a new target, the ones leaving included, so no second name or card can stay in a place. Checked on the study after five quick sequences (Library, a class and back, a school and back, Classes and Library twice, Hide Finished on and off): no two visible cards in one place, and no pile edge left in Classes.
8. **Asking the page for an element's animations, or reading any style, between writes** costs a full style pass each time: with 60 cards it was most of the press. Each element's move is kept by the code that started it.
9. **A tall card must drop into its pocket, not slide in** (*Planner B amended, owner direction 21:21*). Carried straight to its place, its bottom half crossed the front while the front was still fading in, and its words showed through. Carried to just above the pocket and dropped in, with the front solid by 15% of its time, they show for about 7 ms.
10. **Sealed cards with an empty window turn the page grey.** With most courses unfinished, every pocket showed three blank frames and the wall a grid of locks. With the object in grey, the wall still reads as a collection, a grey clock can be followed into Math 9, and the earned cards stand out more, not less. The empty window stays in the study (`?sealed=empty`) for the owner to compare.
11. **A pocket's front must start from below its own place.** The study's first gather sent fronts flying in from the page's corner, because their starting place was set after positions were read. Set a new pocket's starting place, then read.
