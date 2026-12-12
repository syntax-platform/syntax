# Inside a course: the lesson and the course page

Written 2026-12-12 to be built exactly. Where this file gives a number, a word or a colour, use it. Where the file and a picture disagree, the file wins; say so in the pull request.

**The pictures to aim at** are in `plan/design/in-course/`:

| Picture | Live file | States |
|---|---|---|
| `pictures/lesson-desk.jpg`, `pictures/lesson-phone.jpg` | `lesson.html#<state>`, then `,dark` or `,rail`. It can be played | `ask picked wrong wrong2 right shown end` |
| `pictures/bars.jpg` | `bars.html`, light and dark | both top bars, 5, 9 and 16 pages, three widths |
| `pictures/journeys.jpg`, `pictures/course.jpg`, `pictures/course-phone.jpg` | `journeys.html` (every case, each in a different real course), `course.html#springs,4,mid` | a course (`springs sound circuits charts counting clocks orbits sorting`), `3 4 8`, `new mid done`, `long`, `bare`, `dark`; the 48 renders are in `art/` |

Run `npm ci` first (the pages read the font from `node_modules`). They use the real `tokens.css`. `in-course.css` holds the new tokens and every measurement below. The mockups are pictures: do not import them, and write no `in-course.css` in `src/`.

**What this replaces:** the medallion path of N56, the three rings and the dock (N56 and later), the lesson's coloured band and its 640 px column, and UI-FINAL SM1 for these two screens only (Sema stands on the journey). It departs from screen rule 2 on purpose: on these two screens the thing you press has a hard lower edge, because the owner asked for 3D buttons. Bars, menus and panels still rest flat.

## 1. Why ours feels bad, ranked

Measured on 2026-12-12 on `next` and on the original, desk 1440 x 900, phones 390 x 844 and 320 x 640.

1. **A wrong answer teaches nothing.** 97 choose-one questions, 0 hints. Every miss says "Have another look, then try again." The original had a written hint for all 107 of its wrong choices ("Equal slopes are parallel, not perpendicular.").
2. **The question shouts.** The whole question is 28 px, weight 600, on up to eight lines. At 320 x 640 only one and a bit of four answers fit on the first view. The original: 16 px, normal weight, two lines, key words bold.
3. **Nothing to look at.** 1 page in 276 has a figure beside its question. In the original nearly every page has one, and on a right answer the figure itself draws the answer.
4. **Nothing feels pressable.** Answers are flat outlines with `transform: none` on press. The main button is 200 px wide, pushed to the right edge of the column, flat green before anything is right.
5. **Feedback is a full-width coloured band** (`#fff8dc`, `#d7ffb8`) that covers a third of a 320 phone and hides the answers under it. The surface has no frame, so nothing else can change state. (Ours has a coloured foot too, but it takes its own room and scrolls the answers clear of it, section 2.3.)
6. **The course page is broken on a phone.** `courseRemake.css:415` sets `bottom: 176px` on an element that is `position: relative`, which lifts the page 176 px. The title starts 116 px above the screen and cannot be reached. At 320 a lesson name reaches x = 341, so the page also scrolls sideways.
7. **Too many things say "progress"**: a card line, three spinning rings, a percentage, "Level 1, Lessons 1 to 4" and a dock repeating it. Two blues, a purple and the cover's own colour meet on one page. Nodes guess a drawing from words in the lesson's name.
8. **The words sound made by a machine** (section 4).

**Features that are missing.** From the original: a hint per wrong choice, three tries, one page back, a figure that answers, help in the bar, a place for notes and drawing, a list of what to look at again. From the product study: a frame that takes the state, an explanation after each answer, controls that look like what they do. From what is public about Duolingo: one clear path with one next step ([their own account](https://blog.duolingo.com/new-duolingo-home-screen-design)), missed questions coming back at the end (we have this), a character beside the path, and an end screen that says what you did. Its best known complaint is that the path takes away choice ([report](https://piunikaweb.com/2022/10/17/duolingo-app-update-with-path-ui-faces-backlash-from-users/)), so **every lesson here stays open to press**. Not taken: hearts, streak pressure, points.

## 2. The lesson

### 2.1 One idea: everything you press is a key

Button, answer, tile, tool, progress piece and journey stop are one material: a face standing on a darker side. Pressed, the face goes down and covers the side. One module draws it: `src/site/ui/key/` with `Key` (the button) and the class `sx-key-tile` (answers). No other file may draw a raised edge.

**`Key`**, the main button. Props: `tone: 'ink' | 'right' | 'course'`, `waiting?: boolean`, `full?: boolean`, plus normal button or link props.

| | Value |
|---|---|
| Box | 340 x 52 on a desk; full column width under 640 px. The same box in every state and tone, always centred |
| Face | 48 tall, radius 24, text 16/20 weight 600, centred |
| Side | `box-shadow: 0 4px 0 <side>`, and `inset 0 1.5px 0 rgba(255,255,255,.16)` on top |
| Hover (mouse only) | face to its hover colour, 200 ms. Nothing lifts |
| Pressed | face down 4 px, side gone, 100 ms ease-out down and up. Space and Enter show it too |
| Focus | 2 px `--sx-accent` ring, 3 px away from the 52 px box |
| Waiting (nothing to check) | face `--sx-tint-2`, side `--sx-tint-3`, text `--sx-disabled-ink`, no shine. It is `aria-disabled`, not `disabled`: a press still goes down and the note says what to do |
| Busy (over 300 ms) | the label stays, three 5 px dots follow it; the box does not change |

**Answer tile** (`sx-key-tile`): at least 63 tall, radius 14, border 2, lower border 5, padding 14 16, text 16/24 weight 500. Pressed: face down 3 px and lower border 2 (the box keeps its height with a 3 px margin on top). Badge: 26 px circle on the top right corner, 8 px out to the right and 11 px up, with a 3 px ring of `--sx-bg`, so it never sits on words.

| Answer state | Border, side, fill, text | Badge | Can be pressed |
|---|---|---|---|
| Rest | `tile-line`, `tile-side`, `tile-face`, `--sx-ink` | none | yes |
| Hover | border `--sx-control-border` | none | yes |
| Picked | `--sx-accent`, `pick-side`, `pick-tint`, ink | none | yes |
| Wrong, just checked | `again-line`, `again-side`, `again-tint`, `again-text` | cross, `again-badge` | no |
| Already tried | `--sx-border` all round, fill `--sx-tint-1`, `--sx-ink-muted` | grey cross on `--sx-tint-3` | no |
| Right | `right-line`, `right-side`, `right-tint`, `right-text` | tick, `right-face` | no |
| Shown | `--sx-ink` all round, `--sx-tint-1`, ink | tick, `--sx-ink` | no |
| The rest, after right or shown | `--sx-border` all round, `--sx-ink-muted` | none | no |

While the state is "wrong", the untried answers stay at full strength and **pressing one picks it at once**: it is Try Again and a new pick in one press.

**Layout of answers.** Two columns when there are 2 or 4 choices and every label is 14 characters or fewer, on every size down to 320. Otherwise one column, text to the left, 18 px side padding. Gap 12 on a desk, 8 on a phone. No numbers are drawn on the tiles; keys 1 to 5 still pick.

### 2.2 New tokens (into `tokens.css`, names start `--sx-`)

| Token | Light | Dark | Contrast light / dark |
|---|---|---|---|
| `key-face`, `key-face-hover` | `#3b3f4a`, `#484d59` | `#f4f5f7`, `#ffffff` | label 10.5 / 17.0 |
| `key-side`, `key-ink` | `#0b0c10`, `#ffffff` | `#969dab`, `#111318` | |
| `tile-face`, `tile-line` | `#ffffff`, `#c3c9d3` | `#1a1c21`, `#434853` | line 1.7 / 2.0 |
| `tile-side` | `#8b92a0` | `#6d7482` | 3.1 / 4.0 on the page (this edge is what shows the control) |
| `right-face`, `right-side`, `right-ink` | `#178442`, `#0d5429`, `#ffffff` | `#4fd07e`, `#23914c`, `#06210f` | label 4.8 / 8.6 |
| `right-line`, `right-fill` | `#178442`, `#1fa155` | `#4fd07e`, `#4fd07e` | 4.8, 3.3 / 9.5 |
| `right-tint`, `right-text` | `#e7f7ec`, `#0f5f2e` | `#12301d`, `#b9efcc` | 7.0 / 11.1 |
| `again-line`, `again-side` | `#b07400`, `#855800` | `#f2c14e`, `#a67c1d` | 3.9 / 11.2 |
| `again-tint`, `again-text` | `#fff5dc`, `#6b4700` | `#33270b`, `#f8e0a1` | 7.7 / 11.3 |
| `again-badge`, `again-badge-ink` | `#9a6500`, `#ffffff` | `#f2c14e`, `#2a1e00` | 5.0 / 9.7 |
| `pick-tint`, `pick-side` | `#edf2ff`, `#1546cc` | `#1b2540`, `#3a62c9` | ink on it 16.6 / 13.9 |
| `again-fill` | `#f0b52e` | `#f2c14e` | the frame and the shelf's edge; never the only sign |

Every hard coded colour in `loop.css`, `pages.css` and the question parts goes; these tokens take their place. Green only ever means right. Amber only ever means not yet. There is no red in a lesson.

### 2.3 The screen

| | Desk 1440 | Phone 390 | Phone 320 |
|---|---|---|---|
| Top bar | 72 tall, sides 32 | 60, sides 8 | 60, sides 6 |
| Left | Close, Previous Page | Close; Previous Page is in the menu | the same |
| Pieces | centred on the screen, at most 620 wide | fills what is left | the same |
| Right | Hint with its word, More | Hint, More | the same |
| Frame | margin 0 32 32, border 3, radius 26 | margin 0 8 8, radius 22 | the same |
| Column | 540, centred in the room above the dock | 338 | 276 |
| Column gaps | 24 | 16 | 16 |
| Shelf | the frame's whole foot: note 540 wide and at least 104 tall, then the button | 336, the same | 274, only as tall as its words |
| Button foot | 24 above the frame's foot | 12 | 10 |

The frame is the only box. The page inside it scrolls; the bar, the shelf and the button do not. Under the home bar of a phone add `env(safe-area-inset-bottom)` below the frame.

**The tools are small keys:** 40 drawn in a 44 box, radius 13, border 2, lower edge 5, icon 20. Close, Previous Page, Hint and More are all the same part. A tool that is not needed is not drawn and the rest close up; nothing leaves a hole. **Sema is not in the bar.** She is on the end screen and on the journey.

**The shelf carries the verdict.** It is one solid band across the foot of the frame, in `again-tint`, `right-tint` or `--sx-tint-1`, with a 3 px edge on top in the frame's colour (`again-fill`, `right-line`, `--sx-tint-3`). No glow, no fade, no box inside it. In it: a round sign 44 wide (36 on a phone; a turning arrow, a tick or an eye), the title 18/24/700, the reason 15/22, then the button. After a check it rises from the foot in 260 ms and the words follow 60 ms later. Before a check it has no colour.

**The shelf never covers an answer.** It is in the page's flow, so the part above it gets shorter, and after every check that part scrolls until the lowest answer is at least 12 px above the shelf. Windows under 760 tall and 900 or wider put the figure beside the question (two columns, 980 at most, figure 400), so nothing needs to scroll. Phones under 740 tall cap the figure at 168 and keep no empty room for the note.

**The pieces.** One small key for each page. Height, fill and sign tell the state, so it reads without colour.

| State | Height, desk / phone | Face | Sign |
|---|---|---|---|
| To come | 12 / 10, flat, no lower edge | `--sx-tint-3` | none |
| This page | 34 / 30, 1.35 times as wide, 28 at least | tile face, 2 px `--sx-ink` | its page number, 14/750 |
| Right first time | 26 / 22 with a 4 px lower edge | full `right-face` | tick |
| Right after a miss | the same | `right-tint`, 2 px `right-line`, its lowest quarter solid | tick |
| Shown, comes back | the same | `again-tint`, 2 px `again-line`, its lower half filled | turning arrow |
| Skipped | the same | page colour, 2 px `--sx-control-border` | dash |

Gap 5 (3 on a phone), at most 76 wide (92 for this page), radius 8. Under 34 px a piece: gap 3, sign 12. Under 17 px: gap 2, no signs, the fill speaks alone. More than 24 pages: one bar, with the page number on a marker. A page that is only read counts as right first time. Pieces are not buttons; each has a `title` such as "Page 3, right after a miss". *Rejected:* one rail with a round marker (`bars.html`). It is calmer, but a miss is a dot in a bar and the moment a page is won is only a line getting longer.

**The moment a piece fills** (on the verdict): colour runs in from the left, 300 ms; the tick lands from 0 through 1.5 to 1, 320 ms after a 180 ms wait; the piece dips 2 px, hops 6 px at 1.16 and settles, 460 ms after 120; a ring leaves it and fades, 420 ms after 340. A shown page only fills. **On Continue** the pieces slide to their new places in 260 ms and the next one grows out of its flat form to 1.08 and settles, 380 ms. Both are in `steps.js`, moving only `transform` and `opacity`.

**Previous Page** shows the finished page as it was answered, not pressable, frame without colour, button "Continue", which walks forward again to the page you were on. It is hidden on page one and on the end.

**Hint** (lamp icon) opens the note with the page's hint: title "Hint", `--sx-tint-1` fill. Pressing it again closes it. It costs nothing. With no hint on the page, and on the end, the button is not drawn.

**More** (three dots), 240 wide: "Sounds" with On or Off; "Previous Page" (phones); "Start Over"; "Keyboard Shortcuts" (desk only). **No Close Lesson, no separator.** Start Over asks first once anything is answered: title "Start This Lesson Over?", body "Your answers here will be cleared. Finished lessons stay finished.", buttons "Start Over" and "Keep Going".

### 2.4 Text

| Role | Size / line / weight | Where |
|---|---|---|
| Question and reading text | 16 / 26 / 400, key words 650, paragraphs 10 apart | `before` text and the prompt, all one style |
| Answer, button, note title | 16 / 24 / 500, 600, 650 | |
| Note body | 15 / 22 / 400 | |
| Task line, figure labels | 13 / 18 / 400, `--sx-ink-muted` | above the question only for: choose many, match, put in order |
| End title | 28 / 34 / 600 | |

There is no headline on a question, ever. A `text` page keeps its title at 22 / 28 / 600. The renderer joins a number and its unit (`3 cm`, `9.8 N`, `20 °C`) with a space that cannot break. Between two lines use `text-wrap: pretty`.

### 2.5 What the learner sees and reads

The note is one box: radius 14, padding 12 16 13, title then one or two sentences, and at most one quiet action at the top right (text 15/500, underlined, 44 tall). It arrives over 200 ms ease-out, from 4 px lower. No Why button: the reason is simply there.

| State | Button | Note title | Note body | Quiet action |
|---|---|---|---|---|
| Nothing picked | Check (waiting) | none | none | |
| Check pressed with nothing picked | Check (waiting) | Pick an Answer First | none (other kinds: "Fill the Space First", "Finish the Order First", "Match Every Pair First", "Type an Answer First", "Move It First") | |
| Picked | Check | none | none | |
| Wrong, first time | Try Again | Not Yet | that choice's own hint | |
| Wrong, second time | Try Again | Not Yet | that choice's own hint | Show Answer |
| Wrong, third time, or one choice left | Continue | The Answer Is 6 cm | the reason, then "You'll see this one again at the end." | |
| Right | Continue (green) | Yes, 6 cm | the reason | |
| Entry cannot be read | Check | That Isn't Counted | what is wrong with the entry | |
| Page comes back | Check (waiting) | none | none; the task line reads "One more go at this" | |

- "Yes, 6 cm" uses the answer in words when it is 24 characters or fewer, otherwise the title is "Yes". The same rule gives "The Answer Is ..." or "Here's the Answer".
- Two choices: the first miss shows the answer. Three choices: the second. Never ask someone to press the only one left.
- If a wrong choice has no hint, use the page's hint. If there is none either, the body is "That's not it. Read the question once more." This is a fault in the course: the checker warns (section 4).
- **The answers are always above the note.** At 320, scroll the page so that the last answer ends 12 px above the note (180 ms ease-out). The page always has enough room below it to do this.
- **The figure answers too.** Wrong: the learner's answer is drawn in `again-line`, dashed, open point, labelled "You said 4". Right: the true line or point draws itself in `right-line` over 500 ms. Shown: the same in `--sx-ink`.

### 2.6 The other kinds use the same material

| Kind | Draw it as |
|---|---|
| Choose many | one column of tiles with a 24 px square box at the left (radius 7, 2 px `tile-side`); picked fills it with `--sx-accent` and a tick. Missed ones after "shown": the Shown state. Right picks keep their tick after a miss; only wrong ones become Already Tried |
| Match pairs | two columns of tiles, lefts and rights. A made pair takes a small shared number badge and stays in place. Right pairs stay after a miss |
| Put in order | one column of tiles with a 6-dot grip at the left; drag, or press one then press its place. Arrow keys move the focused tile |
| Tiles | the space is a 2 px dashed `tile-side` box, 56 tall; the bank is tiles 48 x 48 at least; a used tile leaves an empty slot, so the bank never shifts |
| Keypad | answer box 56 tall, 2 px border, caret visible; keys 48 tall on a phone, 44 wide at least at 320 |
| Plot with a goal | handle 28 px dot in a 44 px disc; sliders 48 tall with the value in words to the right; the handle stays after a right answer |
| Text | title, text, figure; button "Continue" |

### 2.7 Motion, sound, keys, spoken words

| Event | Motion | Sound (existing name) |
|---|---|---|
| Press any key | 100 ms down, 100 ms up | `press` on the main button, `select` on an answer |
| Right | tile rises 4 px and settles, 320 ms `cubic-bezier(.2,1.4,.4,1)`; tick draws 240 ms; figure 500 ms; frame 200 ms; shelf 260 ms; the piece fills as in 2.3 | `correct`, then `progress` 180 ms later |
| Wrong, with a try left | tile shakes 6, -5, 4, -2, 0 px over 420 ms | `wrong`, at 0.6 of its level |
| Answer shown | figure 500 ms, no shake | none |
| Next page | old page fades 120 ms; new one fades in from 16 px right, 240 ms `--sx-ease-out` (Previous Page: from the left) | none beyond the press |
| End | Sema celebrates; the three facts count up over 600 ms | `finish` |

With reduced motion every move becomes a plain fade of 120 ms; presses still go down. Sounds obey the one switch; a blocked sound is never an error.

**Keys:** 1 to 5 pick; arrows move inside the answers; Enter is the main button from anywhere except a text field's own use, a keypad key, or a focused link or menu; Escape closes the menu or the hint and never leaves the lesson. After Continue, focus goes to the question (`tabindex=-1`). After Check, focus stays on the main button.

**Spoken.** The note is a `role="status"` region that is on the page from the start, and says title then body. The choices are a radio group named by the question; a tried one is `aria-disabled` and ends ", already tried"; the right one ends ", right answer". Progress says "Page 4 of 9, 1 to come back to". The figure's `aria-label` says what it shows and changes with the answer. The frame's colour is never the only sign: there is a badge, a title and words.

### 2.8 The end, and the unusual states

**End**, in the same frame, the button in the same place: Sema 120 tall (96 on a phone); "Lesson Finished"; the lesson's takeaway sentence, muted, at most 420 wide; a row of three facts between two hairlines: "7 of 8 right first time", "4 min in this lesson", "2 of 4 lessons finished". If pages were missed, a quiet row under the facts: "Look Again at 1 Page", which opens those pages with Previous Page's look. Quiet "Back to Course" 44 tall above the button. Button "Next Lesson". After the last lesson: title "Course Finished", the course card turns over once (the Library's card), button "See Your Card", which goes to the course page. With no takeaway written, the sentence is left out.

| State | Title | Body | Button | Log entry |
|---|---|---|---|---|
| Loading, over 300 ms | none: bar, frame and waiting button are drawn at once; three text bars and a 200 px figure block in `--sx-tint-2` | | Check (waiting) | |
| Loading, over 8 s | This Is Taking a While | "Your connection may be slow." | Try Again | `lesson.load_slow` |
| Did not load | This Lesson Didn't Open | "Try once more. Your place is safe." | Try Again, quiet Back to Course | `lesson.load_failed` |
| No page can be shown | Nothing to Show Here Yet | "This lesson needs a newer Syntax." | Back to Course | `lesson.none_to_show` |
| One page cannot be shown | note: One Page Was Left Out | "The rest of the lesson works." | | `lesson.page_skipped` |
| A page breaks while open | This Page Stopped Working | "Skip it and carry on." | Skip This Page, quiet Try Again | `lesson.page_broke` |
| Offline | nothing changes; the lesson is on the device | | | `lesson.offline` |
| Place cannot be saved | notice: Your Place Isn't Saving | "You can finish, but this device may forget where you were." | | `lesson.save_failed` |
| Course edited since | notice: This Lesson Changed | "We kept the answers that still fit." | | `lesson.place_carried` |

### 2.9 Against the weak spots the study lists

A small pale wrong mark: here a solid 26 px badge (5.0 : 1), and the tile, frame, figure and words all change. Right text at 3.5 : 1 and a rest border at 1.3 : 1: here 7.0 and a lower edge at 3.1. Nothing spoken: here one tested status region. Phone targets of 32 px: here 44 at least. A main button that shrinks on a verdict (367 to 250 px wide in the original too): here one box, tested to the pixel. A miss with no reason: here a hint for every wrong choice. Tiles and banks that shift: here empty places stay.

## 3. The course page

One job: carry on. The first look is the course's picture and its button; the journey is beside it.

**One hue.** `--course` is the course's line colour from `courseColors.ts`, one per theme. Every other course colour is mixed from it with `color-mix`, so all 13 hues work alike with no table: `--course-side` (32% black in light, 40% in dark), `--course-tint` (9% of the hue into the page colour, 16% in dark; the cover's ground and the tiles' warm ground), `--course-mid` (28%, 34% in dark) and `--course-ink` (white on light, `#111318` on dark). Every one of the 13 hues must give its label 4.5 : 1. Orange is 4.48 today, so the page uses `#b85707` (4.8). The button, the journey and the progress all use this hue. No blue, purple or green of any other thing appears.

### 3.1 The panel

Desk: 420 wide, sticky 24 below the site bar (not sticky when the window is under 740 tall), border 2 `--sx-border`, radius 24. Beside it a gap of 64 (at least 32) and the journey, at most 520 wide, the pair centred. Under 992 px wide: one column, at most 560, sides 16, panel first.

| Part | Desk | Phone 390 | Phone 320 |
|---|---|---|---|
| The course's object, see-through, centred on `--course-tint` | 220 tall | 132 | 88 |
| Inside padding | 24 28 28 | 18 18 20 | 14 16 18 |
| Course name | 28/34/600 | 28/33/600 | 22/28/600 |
| Description | 16/25, muted, all of it | 16/24 | 16/24, at most 4 lines |
| Facts | 13/18 muted: "Science · 4 lessons · 36 pages" (the author is added when it is not Syntax: "by Ms Rivera") | the same | the same |
| Hairline, then one step per lesson, 10 tall, gap 4, filled by how far each lesson is | | | |
| "1 of 4 lessons finished" 13/18 | | | |
| Next lesson's name 16/24/600 | | | |
| `Key tone="course"`, full width of the panel | 360 x 52 | 318 x 52 | 252 x 52 |

The button is **in the panel and nowhere else**. No dock, no floating bar, nothing sticky on a phone. On a first view of 320 x 640 the button must be whole and above the tab bar (it ends at y = 489 in the mockup, the bar starts at 568).

| Standing | Line | Lesson name shown | Button |
|---|---|---|---|
| Not in the Library | "4 lessons" | the first | Add and Start |
| Not started | "4 lessons" | the first | Start |
| Part way | "1 of 4 lessons finished" | the one you were in, else the first unfinished | Continue |
| Finished | "All 4 lessons finished" | none | See Your Card; quiet "Go Through It Again" under it |
| Turned off | "This course is turned off. Your progress is safe." | none | Turn On |
| No lessons | "No lessons here yet" | none | none |

More (three dots, 44 x 44, top right on the picture): "Remove from Library" or "Add to Library", as today.

### 3.2 The journey: a wave of lesson tiles

Settled on 2026-12-12 between the designer and the course page builder, after the owner rejected the road. *Rejected:* the road (a drawn path misses the centres, and the finished stretch is a second piece), the stack of cards and the filling scene (see the commit history of `journeys.html`), and a plain table of contents with numbers only (calm, but nothing a 14 year old wants to press; its discipline is kept below, and its numbers are the fallback). In a second round the builder asked for, and got: an even step, see-through pictures, Sema in the middle of the tile, and a phone wave large enough to read as meant.

**Each lesson is a raised tile showing its own object.** The tile is a key, the same material as every button: a face on a darker lower edge that goes down when pressed. On the face stands the lesson's object, rendered in the course art house style (master plan, "Course identity": soft lit solid objects, rounded edges, one camera and one light). There is **no line** between the tiles. The tiles sway on one rule and the names sit on one left edge, so nothing can miss and nothing jumps.

| | Desk (992 and up) | Phone | Under 360 |
|---|---|---|---|
| Tile, its face and lower edge | 144 + 8 | 100 + 8 | 84 + 8 |
| The lesson you are on | 168 + 8 | 116 + 8 | 96 + 8 |
| Face radius, border | 28, 3 | 24, 3 | 24, 3 |
| Tile zone (a column to the left of the names) | 256 | 172 | 116 |
| Sway: centre of tile n is the zone's centre + A x sin(n x 90 degrees) | A = 40 | 28 | 0, a straight column |
| Space between rows, and above the first | 28 | 24 | 24 |
| Room at the top of every row (for Sema) | 20 | 16 | 16 |
| Sema, standing in the middle of the current tile's top edge, feet 12 (10) into it | 60 tall | 50 | 46 |
| Name | 21/27/650, the one you are on 24/30 | 17/22, 19/25 | the same |

**Every row is as tall as the tallest** (`grid-auto-rows: 1fr`), so the step from tile to tile never changes and the wave stays a wave; a long name makes the whole list a little airier rather than one gap bigger. Every row keeps the same room at its top, so Sema fits above whichever tile is current without touching the row above or rising past the list. **No name is ever cut off** (no line clamp): an 80 letter name at 320 is five lines and that is fine. The zone is wide enough for the largest tile at full sway, so a tile can never touch a name, and no tile, tick or Sema comes within 16 px of the screen's edge. A sway smaller than 28 reads as a mistake, so under 360 the tiles stand straight instead.

**The words**, on one left edge 12 px from the zone (4 on a phone): "Lesson 2" 14/18/600 muted; the name; then one status line 14/20 muted. On the lesson you are on, the eyebrow and status are `--course`, 650, and a row of its pages sits between them (one 8 px bar per page, 3 apart, at most 200 wide, done `--course`, to do `--course-mid`).

| Stop | Face | Border and lower edge | On it | Status |
|---|---|---|---|---|
| Finished | its object on the warm ground (`--course-tint`) | `--course`, `--course-side` | a 34 px round tick at the top right, `--course` with a 4 px ring of the page colour | tick, "Finished" |
| The one you are on | its object on the warm ground; a 6 px `--course-mid` halo 3 px outside (5 on a phone) | `--course`, `--course-side` | **Sema stands in the middle of its top edge** | "Page 3 of 9" or "Start Here" |
| Not started | its object on the cool ground (4% of `--sx-ink` into the page, 7% in dark) | `--sx-tile-line`, `--sx-tile-side` | nothing | "9 pages" |
| Opened, not finished, not current | as not started | as not started | nothing | "Page 2 of 9" |

The object stays in full colour in every state, because every lesson may be opened; the ground and the edge tell the state, with the tick and the words.

**The pictures are see-through.** One per lesson and one per course, rendered once and saved, never drawn on the page. Each is rendered twice with the same light, on white and on black; the difference gives how much of the ground shows, so the object is solid and its shadow is a soft see-through dark that sits on any ground. The page draws the ground, so **one file serves all 13 hues and both themes**. A lesson's is 320 x 320 webp, 10 to 20 kB; the course's is 840 x 440 for the panel and 300 x 380 for its card. All 48 for the eight real courses are in `plan/design/in-course/art/`, named by lesson id and `course-<course id>`, `card-<course id>`. Each lesson in a course has its own object with its own outline, told apart at 100 px: never a second board or a second row of bars. They are made by the course art scene (`../syntax-next-planning/course-art/scene.js`, extended with the lesson objects and the see-through render). Until lessons have a `picture` field (section 6), the site keys them by lesson id in one table in `course/pictures.ts`. **With no picture, the face shows the lesson's number**, 44/750 (36 on a phone) in `--course` on the same ground. That is how a course made by an AI looks on its first day, and it must look intended.

**One press opens the lesson.** There is no choosing first, and any lesson may be opened. Press: the face, the tick and Sema go down 8 px in 100 ms, sound `press`. Hover: the cool border darkens to `--sx-control-border`.

**Headings.** A course with named sections shows each name once above its rows, 16/24/600, 32 above and 8 below, no box. A course without them shows nothing. "Level 1", "Lessons 1 to 4" and the level goals are gone from the screen.

**The end is the course's card**, in the tile zone on the same sway, 76% of the tile's width, 300 : 380, radius 16, leaning 5 degrees, with an 8 px lower edge in `--course-side`. Not yet earned, it shows its back: stripes in `--course` and a lighter mix, an inner line, and a lock in a round white seal. Words: "At the End", "Your Course Card", "Finish all 4 lessons to earn it". Earned: the front, the course's object on `--course-tint`, with a 3 px `--course` outline; Sema stands on it as on the current tile; "Earned. Press to turn it over", and pressing turns it over (the Library's own card part).

**Arriving from a finished lesson**: its tile's border takes `--course` from the top, the tick lands as a piece does in 2.3, then Sema hops from that tile to the next in one 500 ms arc and lands, the face dipping 4 px under her, and the halo fades in. Played once, `transform` and `opacity` only. With reduced motion it is simply there.

**Scroll.** The page scrolls the window and starts at the top, except when coming back from a lesson in a course longer than the screen, where the current row is centred. No `bottom`, `inset` or fixed height on any part of it. Bottom room 120 px on a phone.

**Keys and spoken words.** Tab goes panel button, then each lesson. Each tile and its words are one link: "Lesson 2, Where Does the Energy Go?, page 3 of 9". The list is named "Lessons". Up and down arrows also move between stops.

**Loading:** the panel with bars in `--sx-tint-2` and four blank tiles in `--sx-tint-2` after 300 ms. **Not found:** today's page stays.

## 4. Writing rules

For every line a learner reads. They go into the checker as warnings, into the authoring message, and into the eight courses.

1. Say what is there, then ask. At most two short sentences of setting, a new line, one question. 160 characters in all; the question at most 90.
2. Bold the one or two words the question turns on. Never a whole sentence.
3. An answer is an answer: at most 30 characters, no reasons in it. If one carries a reason, all do, and reasons belong in hints.
4. All answers have the same shape and about the same length. No joke answers.
5. Every wrong choice has its own hint: what that mistake missed, in at most 90 characters. It never gives the answer and never repeats the choice.
6. The reason says why in at most two sentences and 140 characters. Start with the idea, not with "This" or "The answer".
7. Write "you", and "it's", "don't", "you'll". Read it aloud; if you would not say it to a friend, change it.
8. No riddle order ("One: a press always makes it ring"), no lists of three for rhythm, no "not X, but Y", no grand words (journey, unlock, dive in), no sentence that only praises.
9. New word: plain idea first, then the word in bold, then the number.
10. Buttons are one or two words in Title Case. No full stop on a label. No em dashes.
11. The task line only says how to answer ("Choose all that apply"). When the control shows it, there is no task line. "Choose the right answer", "Read this" and "Move it until it fits" go.

Before and after, from the real files:

| Course, page | Before | After |
|---|---|---|
| springs, `two-apples` | You hook an apple onto a spring, and it stretches 3 cm. You hook a second, identical apple on beside it. How far does the spring stretch now? | One apple stretches this spring **3 cm**. You hang **a second apple**, just as heavy, beside it. / How far does the spring stretch now? |
| same, answers | 6 cm. Twice the pull, twice the stretch. / About 4 cm. Each apple adds a bit less. / Still 3 cm. It has already stretched. / 9 cm. The stretch grows faster than the load. | 6 cm / About 4 cm / Still 3 cm / 9 cm |
| same, hint for "About 4 cm" | Have another look, then try again. | The second apple pulls just as hard as the first one did. It doesn't add less. |
| same, reason | The second apple pulls just as hard as the first, so the spring gives way just as much again: 3 cm plus 3 cm. | Same pull, same stretch. Each apple adds 3 cm, so two add 6. |
| circuits, `doorbell` | You press a doorbell. It either rings or it stays quiet. How many different results can that one press have? | You press a doorbell. It rings, or it stays quiet. / How many things can happen? |
| same, answers | One: a press always makes it ring. / Two: it rings, or it stays quiet. / Three: quiet, soft, and loud. / Four: one result for each finger. | 1 / 2 / 3 (and no fourth: it was a joke) |
| circuits, `on-off` | A wire here is on when something happens, and off when it does not. On is 1, also called true. Off is 0, also called false. Nothing sits between. | A wire is either **on** or **off**. We write on as **1** and off as **0**. There's no halfway. |
| circuits, `and-gate` | A gate is a decider. AND is a gate. Its output is 1 only when every input is 1. Any input of 0 makes the output 0. | An **AND** gate looks at all its wires. If every one is on, it turns on. If even one is off, it stays off. |
| circuits, `toaster` | A toaster heats only when it is plugged in and the lever is down. It is plugged in. The lever is up. Does it heat? | A toaster needs **both**: the plug in and the lever down. Yours is plugged in, but the lever is **up**. / Does it heat? (Yes / No) |
| springs, `pull-and-stretch` | A stretched spring pulls back, and its pull grows in step with its stretch: double one, double the other. This is Hooke's law. | Stretch a spring twice as far and it pulls back twice as hard. That's **Hooke's law**. |
| sound, `bell-jar` | An electric bell rings inside a glass jar. A pump slowly takes the air out of the jar. What do you hear? | A bell is ringing inside a glass jar. A pump slowly sucks **all the air** out. / What happens to the sound? (It fades away / It gets louder / It gets higher / Nothing) |
| orbits, `hammer-feather`, reason | With no air in the way, gravity speeds every object up at the same rate, so they land together. | Only air holds a feather back, and the Moon has none. An Apollo 15 astronaut tried it in 1971: both landed together. |
| counting, `lunch-rule` | Each sandwich can go with every drink. Two sandwiches, and three drinks for each, makes six lunches. When you take one thing from each list, and every match is allowed, multiply the list sizes. | 2 sandwiches, and each can go with 3 drinks. That's 2 × 3 = 6 lunches. **One from each list? Multiply.** |
| charts, `guess-the-jump` | Chart A draws both bars up from 0. Chart B draws them up from 40, so only the top of each bar shows. Which chart makes Tuesday look like a huge jump? | 48 lemonades on Monday, 52 on Tuesday. Here are two charts of it. / Which one makes Tuesday look **huge**? (the two charts are drawn) |

## 5. Mods

Add screens `course` and `lesson` to `targets.ts`. Every id gets a `Part` or `Slot` in the page. A part that breaks falls back to ours, as elsewhere.

| Id | Kind | May | What it is given |
|---|---|---|---|
| `course.about@1` | part | wrap, replace, tokens | course name, facts, progress, next lesson, `open()` |
| `course.about.end@1` | slot | add | the same |
| `course.journey@1` | part | wrap, replace, tokens | lessons with their standing, `open(id)` |
| `course.stop@1` | part | wrap, replace | one lesson, its picture, its number, its standing. Must keep our link: the mod draws what is inside it |
| `course.end@1` | slot | add | course id, finished or not |
| `lesson.screen@1` | part | tokens only | course id, lesson id |
| `lesson.tools@1` | slot | add (44 x 44 buttons in the bar; over two go into the menu) | page id, page place, `openPanel(node, title)` |
| `lesson.progress@1` | part | wrap, replace, hide, tokens | the steps |
| `lesson.note@1` | part | wrap, replace | state, title, body |
| `lesson.page.after@1` | slot | add, under the question | page id, kind, phase (never the right answer before it is shown) |
| `lesson.end@1` | slot | add, under the three facts | first-try count, time, missed pages |

Not open to mods: the main button, the judging, the saved place, Close. Tokens are limited to the `--sx-` names in 2.2 and `--course*`; the kit drops a pair whose label falls under 4.5 : 1, with a log entry. Keyboard focus and the status region stay ours even when a part is replaced.

**Two example mods, which are the test** (in `demoMods.tsx`, on only in Dev):

- **Exam Countdown** adds to `course.about.end@1`: "12 days to your test", and a progress line "About 1 lesson every 4 days". It reads the model only. Turning it off leaves no trace.
- **Page Notes** adds a pencil to `lesson.tools@1`. It opens a panel (360 wide beside the frame at 1200 and wider, a sheet from the bottom below that) with one text field, kept per page. The lesson's state, its keys and the button's box do not change while it is open; Enter in the field makes a new line and never checks the answer.

A third, broken on purpose, replaces `lesson.note@1` and throws: the learner still sees our note.

## 6. What the screens need from the data layer

`feat/lesson-core` (`packages/course/src/lesson.ts`) already gives phase, button, answer, misses, repeat, note, why, right words, time and count, three tries, a hint per choice, `before` blocks, and `show-answer`. The screens use that and keep **no state of their own** about the lesson. Still needed, by name; how is the data layer's business:

```ts
interface LessonReading {            // added to what read() returns
  steps: { id: string; state: 'todo' | 'now' | 'done' | 'again' }[]
  tried: unknown[]                   // wrong answers on this visit, oldest first
  canShowAnswer: boolean             // true from the second miss
  hint: string | null                // the page's own hint, for the Hint button
  shownAnswer: unknown | null        // the right answer as data, only when right or shown
  missedPages: string[]              // for "Look Again"
}
interface Lesson {
  look(pageId: string): { page: PageDoc; answer: unknown; phase: 'right' | 'reveal' | 'read' } | null  // Previous Page
  // On a miss that leaves one choice, or on the third, the phase is 'reveal', never 'hint'.
  // A new answer sent while the phase is 'hint' is try-again and the answer in one step.
}
interface CourseReading {            // the course page, the Library and Home all read this
  facts: { lessons: number; pages: number; subject: string; author: string | null }
  finished: number
  sections: { name: string | null; lessonIds: string[] }[]
  lessons: { id: string; name: string; pages: number; pagesDone: number
             standing: 'finished' | 'current' | 'opened' | 'new' }[]
  next: { lessonId: string; word: 'Start' | 'Continue' } | null
}
// Optional words in the course file
// lesson.takeaway: string (at most 140), course sections with a name,
// figure.answers: { [choiceId]: { x: number; y: number; label?: string } }  so a figure can draw each answer
```

Also: text marks `**bold**`; a choice label cap the checker warns about at 30; warnings for a wrong choice without a hint and for the lengths in section 4.

**New for the journey and the pieces:** an optional `picture` name on each lesson (3.2), and for every page in a place its outcome: `first`, `miss`, `shown`, `skipped` or none (2.3).

## 7. The build: five pull requests, in order

Each goes into `next`, starts only when the one before is merged, and carries: its table below with "Measured" filled in by the builder, pictures at 1440, 390 and 320 in light and dark next to the mockup's, and the log names it adds. Delete what it replaces in the same pull request. `npm run build` and `npm test` pass with no errors. Measurements come from a script (`scripts/verify-in-course.mjs`, grown by each pull request) using `getBoundingClientRect`, never by eye.

### PR 1. The key, the colours and the frame
Needs `feat/lesson-core` and its website half on `next`, with the gaps of section 6 it can give. **Files:** new `src/site/ui/key/{Key.tsx,key.css,index.ts}`; new `src/site/lesson/screen/{LessonScreen.tsx,LessonBar.tsx,Steps.tsx,LessonMenu.tsx,Note.tsx,lesson.css}`; `core/theme/tokens.css`; choose-one and text in `course/pages.tsx` and `pages.css`; `pages/CourseRemakePage.tsx` (opens `LessonScreen`). **Delete:** `lesson/loop/{LessonLoop.tsx,loop.css,reduce.ts}`, `lesson/lessonShell.css`, `lesson/parts/player/`.

| Check | Plan | Measured |
|---|---|---|
| Main button box in ask, picked, wrong, second wrong, right, shown, end: desk | 340 x 52 at x 550, y 789, all seven the same | |
| The same at 390 and 320 | 336 x 52 at x 27, y 769; 274 x 52 at x 23, y 567 | |
| Face while pressed | 4 px lower, outer box unchanged | |
| First answer's place, ask against right, 390 | same x, width, height; y within 1 px | |
| Two taps at the old and new centre of the button | both hit it | |
| Question text | 16 px, 26 px, 400 | |
| Each pair in 2.2, light and dark, read from the page | at least the number given | |
| Lowest answer to the shelf after wrong, second wrong, right, shown: 1440x900, 1280x640, 390x844, 390x664, 320x640 | 12 px or more, every one | |
| Pieces with 5, 9 and 16 pages, every state, at 1440, 390, 320 | as `bars.html`; nothing crosses a tool | |
| Hint missing, and the end | no hole in the bar | |
| Menu items | Sounds, Start Over, Keyboard Shortcuts (desk). No "Close Lesson" in the source | |
| Enter from the body, 1 to 5, Escape | check or continue; pick; never leaves | |
| Status region present before the first check; its text after right and wrong | yes; title and body | |
| Sideways scroll at 320 | 0 px | |

### PR 2. Every kind, the figure that answers, hint, look back, end and unusual states
**Files:** `lesson/parts/{choose-many,match-pairs,put-in-order,plot,keypad,build-from-tiles,core}/*`; new `lesson/screen/{LessonEnd.tsx,LessonStates.tsx}`; `core/sound/voices.ts` (level of `wrong` only). **Delete:** the parts' own colours and their own feedback boxes.

| Check | Plan | Measured |
|---|---|---|
| Each of 7 kinds: ask, wrong, right, shown at 3 sizes and 2 themes | 168 pictures, nothing clipped, button box as PR 1 | |
| Smallest target in any kind at 320 | 44 x 44 | |
| At 320 after a miss: gap from last answer to note | 12 px or more | |
| Bank, pairs and order after a move | no other tile changes place | |
| Wrong, then right on a plot figure | "You said" mark drawn; true line drawn | |
| Previous Page from page 5 to 2 and back | answers as given; nothing can change; place kept | |
| Every row in 2.8's table made to happen | title, body, button, log entry seen | |
| Reload in the middle of a typed answer | the same page, the same typing | |

### PR 3. The course page
**Files:** new `src/site/course/{CoursePage.tsx,CourseAbout.tsx,Journey.tsx,pictures.ts,coursePage.css}` and the renders under `public/course-art/``; `components/courseColors.ts` (the page's hue set). **Delete:** `course/LevelPath.tsx`, `course/coursePath.css`, `pages/courseRemake.css`, and the rings, dock and levels in `CourseRemakePage.tsx` (what remains is the route's small wrapper).

| Check | Plan | Measured |
|---|---|---|
| Top of the panel at scroll 0: desk, 390, 320 | 88, 64, 64 | |
| Course name fully visible at scroll 0, at 390 and 320, after a lesson and after a reload | yes | |
| Sideways scroll at 320, 390, 768, 991, 992, 1440 | 0 px | |
| Tile centre against A x sin(n x 90 degrees); the step from row to row; the names' left edge | 1 px or less; all equal; all equal | |
| Sema against any other tile or card, and against the top of the list; any tile, tick or Sema against the 16 px edge | never touching | |
| Names crossing a tile, the tick, Sema, the card or another name; any name cut off, with 80-letter names, 1, 3, 4, 8 and 24 lessons; not started, part way, finished | none (rectangles tested) | |
| Button whole above the tab bar on the first view at 320 x 640 and 390 x 844 | yes | |
| Words "Level", "Lessons 1 to" and any spinning ring on the page | none | |
| Label on the button in all 13 hues, both themes | 4.5 : 1 or more | |
| Presses from the course page to a lesson | 1 | |
| All six standings in 3.1 | pictures | |

### PR 4. Mods
**Files:** `slots/targets.ts`, `slots/demoMods.tsx`, `slots/demoMods.css`, the new screens (wrapping in `Part` and `Slot`), `plan/design/extension-system.md` (the list).

| Check | Plan | Measured |
|---|---|---|
| Ids from section 5 listed by `listTargets('course')` and `listTargets('lesson')` | 5 and 6 | |
| Both screens with no mods: pixel difference before and after this pull request | 0 | |
| Exam Countdown and Page Notes on, used, off | work; no trace | |
| Button box with Page Notes open, 1440 and 390 | centred in the frame, 52 tall; nothing covered | |
| The broken mod | our note shows; the mod is named in the log | |
| Right answer reachable by a mod before it is shown | no | |

### PR 5. The words
**Files:** `courses/*.syntax`, `packages/course/src/check.ts` (warnings), `src/site/create/message/*` (the rules an AI is given).

| Check | Plan | Measured |
|---|---|---|
| Wrong choices with their own hint | all | |
| Questions over 160 characters; answers over 30 | 0; under 5%, each with a reason | |
| Pages with a figure | at least half of those that ask something | |
| Lessons with a takeaway | all 32 | |
| The lines in section 4's table | word for word | |
| One course read aloud by someone who did not write it | no line changed, or the changes listed | |

**Review.** I check each pull request against this file and the pictures, line by line, then play one whole lesson on a phone size before it may merge. If something here proves wrong while building, stop, write what was seen, and propose the change in the pull request. Do not settle it in code.
