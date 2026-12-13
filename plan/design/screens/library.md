# Library

## 1. Status

Status: draft, merged from three, 2026-12-06. Library, as `SITE.md` names it.

Merged by a judge from three independent drafts (`drafts/library.U1.md`, `library.U2.md`, `library.U3.md`). What was taken from each and why is in `reviews/judge-home-library.md`. Words in quotation marks are the exact words on the screen. A time such as "12-06 00:42" is the owner's message of that time. "The reference build" is the original app, and "the Dev site" is the later one.

> **Change of 2026-12-07 (DECISIONS N38; the owner found the Library confusing).** A designer wrote what confused (`scratch/L1/CLARITY.md`) and three layouts. The orchestrator chose layout A (`scratch/L1/A.html`, with the progress plate of `B.html`), and it replaces these parts of this file where they differ: the strip holds only "All", "In progress", "Not started", "Finished" (no hairline, no subjects); the control at the right of the strip's line is one menu with two parts, Subject ("All subjects", then the courses' subjects when at least two exist) and Order ("Active first", "Recently opened", "Name"), with a sort icon and its label reading "Order: Active first" or "Math, Active first"; "Add a course" has a quiet hairline outline, no fill; the progress track sits on a light plate so it reads on bright covers at phone size; one state and one subject may be combined, and a combination with no courses shows "No courses in this view" with "Show all courses". The full list is `scratch/L1/RECOMMEND.md`. Every owner ruling below still holds.

> **Change of 2026-12-13 (the owner asked for the Library to feel like Home).** Every course is the raised tile of Home's Next Up, 4 wide to 5 high, with its name and one quiet line on the tile's floor instead of a caption under a cover, and the grid ends with the same quiet plus tile as Home. [course-tile.md](../../blueprints/course-tile.md) says how. Where this file speaks of covers and captions, read tiles. The rulings below still hold: one even set, nothing larger than another, no button on a tile.

### The owner's rulings, which no later revision may drift from

**The seven of 12-05 22:30**, given after the owner opened a Library page with a button and several lines of text on every card.

1. **The card is the thing you press.** "Why put the Continue button before you could just click on the thing?" No card in the Library carries a button.
2. **A card says little.** "I hate how much text you add on actual courses." "It was so much better, with so much less information."
3. **The tabs are the outlined kind.** "I told you I didn't like the underline thing for the Home Library. I told you I like the outlined version".
4. **The You button stays as it is.** "I like the Profile button".
5. **No sentence that leads to new courses.** The line "Looking for something new? Find a course" "can be massively improved".
6. **The button that adds a course is liked. The page it opened and its wording were not.** "I did like the "Add to your library" button." Its page was "awful".
7. **The page was not yet clean, and parts were missing.** Meaning: states and details were unfinished, and the earlier, plainer page was better, though it too "still had room for improvement".

**The six of 12-06 00:42**, given after the owner opened a Library with courses in three groups and three sizes. They replace what the owner said at 00:12 about hierarchy and order in the Library.

1. **The Library is a collection, like albums.** "The library shows you albums. You can easily sort through it." One even set of covers, the same size and shape. Never groups of different sizes. What is in progress or finished shows as a quiet mark on the cover and through sorting and narrowing, never through size or position.
2. **The hierarchy among courses belongs on Home.** "This is more like a homepage than a library." Each screen has one job, and neither does the other's.
3. **The filter row is a strip that scrolls sideways.** "a thing that you can scroll through, has arrows on the side, looks super polished, has the acrylic glass thing on the arrows like they're floating on the side, super nice animations ... super smooth. It should have the background things like the Home and Library". Meaning: the same outlined capsule and sliding pill as the tabs, with an arrow on frosted glass at each end that has more.
4. **Every other state is designed as carefully as the full page.** Nothing found, an empty Library, loading, offline. Centred, with something of ours to look at, its exact words and one next step.
5. **Finding a course must not take the person out of the Library.** "the search thing is probably the worst. It just breaks your whole flow".
6. **The phone's bottom bar floats and is spread wider.** It was "better but pretty squished horizontally ... Could be spread out a bit more".

## 2. What this screen is for

The Library holds every course you have as one even collection, to sort through and open.

What the Library leaves to Home: it never picks a course for you. No cover is larger than another, nothing here says "Continue", and nothing here opens a lesson. Every cover opens that course's page. Home shows a few courses in order of what comes next. The Library shows all of them, the same.

## 3. Who arrives, from where, wanting what

1. **The learner looking for a course they have.** From the Library tab. They know roughly what they want: the geometry one, the one they finished last month, something they have not started. They remember a picture and a colour more than a name. They want to get to it by looking, by narrowing, or by typing a few letters, without being taken anywhere else.
2. **The learner with forty courses, on a phone.** The same wish at a size where looking alone fails. They want the collection to stay calm, and to cut it down to a handful in one press.
3. **The learner who has just added a course.** From Add, or from a course's page. They want to see that it arrived and where it now lives. The owner's own words on this: "I add but I don't see the course anywhere in the UI."
4. **The learner who wants another course.** They want the way to add one, without the page turning into a shop.

A person with no courses can also arrive here, by pressing "Library" on a first visit or after removing everything. Part 7 designs what they meet.

The learner who wants to carry on with their next lesson is not this screen's case. That is Home.

## 4. What the eye lands on

1. **The covers, as one field.** Colour and picture in even rows, starting at the top left where reading starts. Covers are the only colour on the page.
2. **The title "Library"** and the count beside it, which says in words how many courses are showing.
3. **The strip**, when the Library is long enough to have one, with "All" marked.

There is deliberately no single largest thing. A page with one large thing and smaller things under it is a home page, and the owner said so.

What was made quieter so the covers win:

- Every cover is the same size and shape, at every count from one course to four hundred.
- A course's state is a small mark on its cover, never a size or a place.
- There are no headings and no words between the rows.
- "Add a course" is plain text with a plus, not a filled button.
- The strip and the order control are ink and tints of ink. The frame has no colour of its own.
- At rest there is no filled button and no accent colour anywhere on the page.

### 4a. The reference build, the Dev site, and what this follows

Both were looked at on a desk (1440 wide) and a phone (390 wide), signed out, on 2026-12-06. So were the trial pages the owner has reacted to.

| | The reference build | The Dev site | This file |
|---|---|---|---|
| What the Library holds | Courses only. "2 installed courses". | "0 apps", "Import doc", and sections for extensions and documents. No courses. | Courses only. |
| How it is arranged | One wide grey panel per subject, each holding one small tile. Most of the page is empty panel. | One outlined panel with a sentence and two buttons. | One even grid. Subjects and states are choices on one strip, not shelves. |
| A card | A code ("MPM2D"), a star, the picture, the name, "0/16 lessons", "Details". | None. | A cover and a name, and one quiet line only when it says something about the learner. No button. |
| What the eye lands on | A black "Community Hub" button. | A blue "Community Hub" button. | The covers. |
| The current tab | A line under the word. | A line under the word. | The raised pill in the outlined capsule (the owner's ruling). |
| Phone | The desk bar squeezed, icons without words, at the top. | Five icons without words, fixed to the bottom edge. | Three worded tabs on one floating bar. The search field at the top. |

Where the two differ, the Dev site is the later statement, and it has nothing to follow here: no courses. So the card comes from the trial page the owner called better (a cover wider than tall in the course's own colour, the name under it, one quiet line, a progress line), and the shape of the whole page comes from the owner's ruling of 12-06 00:42. From the reference build one thing is kept: its subjects, which were panels there and are words on the strip here. Its pill-on-a-capsule filter is the look the strip uses, now holding what the owner asked to sort by.

The latest trial page was looked at closely, because the owner can open it. Three of its faults come from the design and are designed out in part 5: its strip arrows read as solid buttons (white in light, grey in dark) with nothing showing through them, a word sits half hidden beside an arrow, and its "nothing found" message sits high on a desk with the lower two fifths of the screen blank.

## 5. The page, top to bottom, on a desk

One content column, the same as Home's. It is as wide as five course covers and the four gaps between them (about 1100 across on a desk), centred in the window, and never wider. The title, the strip and the first cover all start on its left edge. "Add a course", the order control and the last cover of a full row all end on its right edge.

Top to bottom: the frame's bar, the title line, the strip's line (five courses or more), the collection. Nothing else. No boxes, panels or lines are drawn round any of them. Space separates them.

### 5.1 The frame's bar

The frame from `SITE.md`. The Library adds nothing to it.

- **The mark**, at the left: "Syntax" with its semicolon. It opens Home.
- **The tabs**: "Home" and "Library" in one outlined capsule. "Library" is marked by the raised pill, in place from the first moment the page appears.
- **The search field**, to the right: a lens, the word "Search", and the hint "Ctrl K" ("⌘ K" on a Mac). Part 5.5 says what it does here.
- **The You button**, far right: round. Signed out, the outline of a person. Signed in, the person's picture or first initial.

### 5.2 The title line

- At the left: **"Library"**, the page's title.
- Beside it, on the same baseline, quiet: **the count**. It says how many courses the grid is showing.

| What is showing | The count |
|---|---|
| Everything | "40 courses" ("1 course" for one) |
| Fewer, because of the strip, of typed letters, or of both | "6 of 40 courses" |
| Nothing | "0 of 40 courses" |
| Loading | "Loading your courses" |
| An empty Library, or a Library that failed to load | No count |

The count never says why fewer are showing. The pill on the strip and the letters in the search field already say it, in the places where it can be changed.

- At the right end of the line: **"Add a course"**, a plus and the three words, as plain text in full ink, with no fill and no outline. It opens Add. This is the button the owner liked, kept as one button in one place. It is the only way from this page to courses the person does not have.

### 5.3 The strip

Shown only when the Library holds five courses or more. With four or fewer there is no strip and no order control, on any device, and the collection sits straight under the title line.

**How it is drawn.** It is the frame's tabs again, the same part used a second time: one outlined capsule with a faint fill in the first tint, and inside it a raised pill behind the chosen word. The capsule has the tabs' height, outline, inset and corners. The pill is lighter than the capsule by tint alone, with no shadow. The words are words only, with no icons and no numbers. The chosen word is in full ink and the others are one step quieter. The capsule is as wide as its words when they fit. When they do not, it stops one gap short of the order control, and the words slide sideways inside it. The capsule itself never moves.

**What is in it**, left to right:

1. "All". Always first. Chosen when the page opens.
2. "In progress", "Not started", "Finished", in that order.
3. A thin upright hairline.
4. One word for each subject the person's courses name, in the order of the alphabet: for example "Computer science", "Geometry", "Math". Subjects show only when the courses name at least two different ones. Syntax never guesses a subject. *Depends on a decision not yet made: whether a course names its subject. If none does, the strip holds the first four words and is built the same way.*

A word that would show no courses, or every course, is left out (never "All"). So "Finished" appears on the day the first course is finished, and no word ever leads to an empty page. If only "All" is left, there is no strip.

**What a word does.** One word is chosen at a time. Pressing a word slides the pill to it and narrows the grid to those courses. "In progress" is every course with a lesson opened and a lesson left. "Not started" is every course with no lesson opened. "Finished" is every course with every lesson finished. A subject is every course of that subject, in any state. "All" shows everything. Nothing above the grid moves when the grid changes.

The chosen word is part of the page's address. So the browser's back button undoes it, a reload keeps it, and Home's "See all" can open the Library with "In progress" already chosen. Arriving by the Library tab always opens on "All", so nobody finds their courses hidden behind a choice they made yesterday.

**The arrows.** At an end where words are hidden, a round arrow floats over that end of the strip, inside the capsule, one inset from its end and centred on its height. The disc is as wide as the pill is tall. In it is a small chevron in full ink, pointing the way the hidden words lie.

- **When each shows.** Only at an end with words hidden beyond it. At the start there is one arrow, at the right. In between there are two. At the far end there is one, at the left. When every word fits there are none. They show whenever there is more, not only under a pointer, so they also say that the strip slides.
- **Frosted glass, exactly.** The disc has no solid fill. Whatever is behind it (the capsule's fill, a word, the pill) shows through, blurred until no letter can be read but its shape can still be seen. Over the blur lies a thin veil, about half see-through: in light, a veil of white; in dark, a veil of the dark page colour. One hairline runs round the disc. It has no shadow. The check a builder must pass, in both light and dark: slide the pill under an arrow, and its lighter shape must show through. If the arrow looks the same with something under it and with nothing under it, it is a button, not glass, and it is wrong. Where a browser cannot blur what is behind, the veil becomes nearly solid and nothing else changes.
- **How a word leaves under an arrow.** A word has one strength at a time, the same across all its letters. A word that stands wholly clear of the glass is at full strength. The moment any part of a word passes under the glass, the whole word dims together to about a third of its strength, in about 150 milliseconds. The part of it under the glass is seen through the glass, blurred. So a word is never sliced by a hard edge, never fades letter by letter, and never ends in half a letter.
- **Where the strip comes to rest.** Only at places where a whole word starts one small gap clear of the left glass (or at the very start), and at the very end. So at rest the left end always begins with a whole word, and at the right end the next word lies dimmed under the glass, which reads as "there is more".
- **What a press of an arrow does.** It turns the strip one page that way: the first word that was not whole becomes the first whole word at the other end, or the strip goes to its end if that is nearer. It takes about 250 milliseconds and stops softly. It never changes which word is chosen. One press is one page: holding it down does nothing more. On reaching an end, that end's arrow fades away where it stands, in about 150 milliseconds. An arrow never slides in or out.
- **The press area** of an arrow is larger than its disc: the whole end of the capsule, at least 40 across.

**A wheel or a trackpad.** A sideways scroll moves the strip, which then settles on the nearest resting place. An up or down scroll over the strip moves the page, as it does everywhere: the strip never traps the page.

**Choosing a word that is dimmed** brings it fully into view first, then the pill slides to it.

**With five things in it** (for example "All", "In progress", "Not started", "Finished", and nothing else): on a desk everything fits, the capsule is as wide as its words, and there are no arrows and no glass. **With twenty things in it** (four states and sixteen subjects): on a desk the strip runs to the order control and is about three pages long. The four states are always on the first page.

The strip does not stay on screen when the page is scrolled. Pressing the Library tab returns to the top.

### 5.4 The order control

At the right end of the strip's line, ending on the column's right edge. Shown only with five courses or more.

It is quiet text with a small down chevron after it, and it reads the current order: **"In progress first"**. There is no word "Sort" before it. Pressing it opens a small menu under it, its right edge on the column's right edge. The menu is a panel in the page's own background with one hairline round it and no shadow. It holds three choices, each 36 high, with a tick beside the current one:

| Choice | What it does |
|---|---|
| "In progress first" | Courses in progress, the most recently opened first. Then courses not started, the most recently added first. Then finished courses, the most recently finished first. This is how the Library comes. |
| "Recently opened" | By when each was last opened, whatever its state. Courses never opened come last, the most recently added first. |
| "Name" | A to Z. |

Choosing one closes the menu and puts the grid in that order. A press outside the menu, or Escape, closes it and changes nothing. The order changes where a cover sits and never how it looks. Under a word of the strip the same order holds within what is shown. The chosen order is kept on this device. The word chosen on the strip is not kept between visits.

With four courses or fewer there is no control, and the order is "In progress first". If the strip is left out because only "All" remains, the order control keeps its place at the right end of that line.

### 5.5 The collection

One grid, five covers across the column, as many rows as there are courses. Every card is the same size and the same shape, at every count from one course to four hundred, on every row. The same gap separates cards across and down. There are no groups, no headings inside the grid, and no card drawn larger than another.

**A card**, top to bottom:

1. **The cover.** Four wide to three high, in the course's own colour, with the course's own picture. Along its foot every cover keeps a narrow clear band of its own background, whatever the course's state, so the picture is the same size on every card.
2. **The name**, under the cover, semibold. At most two lines, then an ellipsis. Every card keeps room for two lines.
3. **One quiet line**, only on a course in progress: "4 of 16 lessons". Every card keeps room for it, so every row has the same height whatever is in it.

Nothing else is printed on a card: no subject, no author, no description, no code, no button.

**The state of a course is read from the cover, without words:**

| State | On the cover | Under the name |
|---|---|---|
| Not started | Nothing. The band is empty. | Nothing. |
| In progress | A thin line in the band, in the course's colour, as long as the share of lessons finished, on a quiet track that runs the band's width. The picture never crosses it. | "4 of 16 lessons" |
| Finished | The line, full. And a small round tick in the cover's top right corner: a disc in the course's line colour with the tick cut out of it in the cover's background. | Nothing. |

That is how the courses a learner has chosen stand apart from the rest: a line and a count where they have begun, a tick where they are done, bare covers elsewhere. No card is larger or placed apart for it.

**Pressing a card.** The whole card is the control: the cover, the name and the line. It opens that course's Course page. There is no second control on a card.

**With four courses or fewer** the cards are the same size as in a Library of forty. Two courses are two covers at the left of one row. The rest of the row and the page below are empty, and are left empty.

**A course that has just been added.** When a person arrives on the Library straight after adding a course, the Library opens on "All", the page is scrolled so that course's cover is in view, and an ink outline draws itself once round its cover and fades. The course is then an ordinary card, in its place by the current order.

**The end of the grid.** The count beside the title says how many there are, and the grid ends after its last row. There are no pages and no "Show more". In a very long Library the rows are drawn as they are scrolled to, with cover shapes holding the place of rows not yet drawn, so the page's length is right from the start.

**When the grid changes** (a word on the strip, a new order, a letter typed), the covers that stay glide to their new places and the covers that leave fade out, as one movement. Nothing above the grid moves.

### 5.6 Finding a course by typing

There is one search: the field in the frame. On the Library it searches this collection where it stands, at every size of Library. It does not open a screen, a panel or a list, and it does not replace the page.

- Pressing the field, or Ctrl K, puts the cursor in it. The field keeps its size and place. Its word changes from "Search" to "Search your Library" for as long as the Library is open.
- With each letter, the covers that do not match leave the grid and the rest close up, in the order already chosen. The title, the strip and the order control stay exactly where they are. The count says how many are showing: "3 of 40 courses".
- A course matches when the typed letters are found in its name, its subject or its author's name. Capitals and accents are ignored.
- The strip still applies. A word on the strip and typed letters narrow together.
- Once there are letters, the "Ctrl K" hint gives way to a small cross, spoken "Clear search". Escape does the same. Everything returns, at the same place on the page.
- Enter opens the first course showing. The down arrow moves from the field to the first cover.
- **The way to everything else.** While letters are typed, one quiet line follows the last cover, on the column's left edge, with a press area at least 40 high: **"Search all of Syntax"**. It opens the frame's search list under the field with the same letters, for a lesson, a setting, or a course the person does not have. It is the one place where this screen hands over to the wider search.
- Opening a course from a search and coming back returns to the same letters, the same word on the strip and the same place on the page. Leaving for Home or You empties the field. So does a reload, which keeps the word on the strip.

Getting from forty courses to one: press a word on the strip, press the cover. Two presses. Or type three letters and press the cover. One press. The page is never left.

### 5.7 Colour, type, gaps and corners

- **Colour.** The covers, their progress lines and their ticks. Nothing else on the page at rest, in light or in dark. The accent colour appears only as the keyboard focus ring. The glass of an arrow is whatever is behind it, blurred. Light and dark share one hierarchy.
- **Type, five roles.** The page title ("Library", semibold). The state line (the first line of a message in part 7, regular weight, one size under the title). Item title (a course's name, semibold). Body (the strip's words, "Add a course", the order control, a state's button). Secondary (the count, a card's quiet line, "Search all of Syntax", the second line of a message). Secondary text reads at 4.5 to 1 or better against the page in both themes. So does a dimmed word under the glass while it can still be read.
- **Gaps, six.** The gutter at the column's sides. The gap between regions (the title line, the strip's line, the grid). The gap between cards, across and down. The small gap between a cover and its name. The inset between the capsule and its pill. The gap between a state's drawing and its words.
- **Corners, four.** Covers. The capsule. The pill inside it. Fully round (the arrows, the tick). The order menu and a state's button use the capsule's corner.
- **No shadows anywhere.** No borders except the capsule's outline, the arrows' hairline and the order menu's hairline.

### 5.8 Hover, focus and pressed

As `SITE.md` gives them for the whole product. On this screen:

- **A card.** Focus is the accent ring round the cover. Hover, with a mouse only, is a faint ink outline round the cover in the same place as the ring. Pressed is a slight shrink of the cover.
- **A word on the strip.** Focus is the ring round the word, inside the capsule. Hover brings the word to full ink. Pressed is the pill arriving.
- **An arrow.** Hover makes the veil one step stronger. Pressed shrinks the disc slightly. Nothing lifts.
- **"Add a course", the order control, "Search all of Syntax".** Focus is the ring. Hover is a tint behind the words. Each has a press area at least 40 high.
- On touch, nothing stays lit after a press.

### 5.9 Three touches someone had to think of

1. **One construction, three times.** The strip, the top tabs and the phone's bottom bar are the same thing: an outlined capsule with a raised pill that slides to what is chosen. A person learns it once.
2. **Glass that is really glass, and words that leave whole.** The pill can be seen passing under an arrow, and a word dims as one word before it goes.
3. **The collection answers as you type.** Covers that do not match leave and the rest close up in one movement, while the count beside the title goes from "40 courses" to "3 of 40 courses" in the same place. Nothing opens over the page.

There is no decoration on the page. The drawing in a message state is that state's picture (part 7).

## 6. The page on a phone

Its own layout, on the frame's phone form. Top to bottom:

1. **The top bar**, which stays in place while the page scrolls under it: the mark at the left, then the search field, which takes the rest of the width and is 44 high. It does here what it does on a desk: it narrows the grid in place. It reads "Search your Library".
2. **The title line.** "Library" at the left. "Add a course", with its plus and its three words, at the right end, with a press area 44 high. The words stay: a plus alone is not a control a newcomer can read.
3. **The strip**, with five courses or more, on its own line. The capsule runs from the left gutter to the right gutter and is 44 high. The words slide inside it.
4. **The count line.** The count at the left ("40 courses"). With five courses or more, the order control at the right end of the same line. Its menu opens under it, each choice 48 high. On a phone the count is always on this line, never beside the title, so the title line never has to fit three things.
5. **The collection**: two cards to a row, always, at any count. Same card, same marks, same words. The name keeps room for two lines.
6. **The bottom bar**: "Home", "Library", "You", each an icon with its word under it, on one rounded bar that floats above the page. "Library" is marked.

With four courses or fewer: the top bar, the title line, the count line with the count alone, the collection.

**The strip under a thumb.**

- The words follow the thumb, carry on a little when it lifts, and settle softly on the nearest resting place (part 5.3). They stop softly at each end and never bounce past it.
- A sideways drag that starts on the strip moves only the strip, never the page. An up or down drag that starts on it moves the page, as anywhere.
- **The arrows are here too**, drawn exactly as on a desk: the same glass, the same disc, one at each end that has more. At the start that is one arrow, at the right, with the next word lying dimmed under it. Each arrow's press area is the end of the capsule, 44 by 44. Pressing one turns the strip a page, as on a desk. A thumb can already swipe the strip, so on a phone the arrows are mostly the sign that there is more. The owner asked for them by name and named no device, so they are on both.
- Each word's press area is the capsule's full height and at least 56 wide, a short word such as "All" included. Neighbouring words meet edge to edge, as the tabs do, so no press between two words is lost.
- **With five things in it**, on a phone the words do not fit: the first two or three are whole, the next is dimmed under the right arrow, and the strip is about two pages long. **With twenty**, it is about seven pages long. The four states are always on the first two pages.

**The bottom bar, which belongs to the frame.** It runs from the left gutter to the right gutter, exactly as wide as the page's content, so its ends line up with the covers above it and with the strip's capsule. Each of the three tabs takes a third of it. The raised pill fills its tab less the same inset the strip uses, and slides to the tab that is pressed. Then the strip at the top of the Library and the bar at the bottom are one construction at one width. The page scrolls behind the bar and fades out just above it, and the last row can always be scrolled clear of it. (`SITE.md` says "nearly the full width ... with a small even gap at each side" and puts the pill behind the icon only. The record lists both as changes for the map.)

- Pressing "Library" while on the Library returns the page to its top.
- Coming back to the Library from a Course page returns it as it was left: the same word on the strip, the same letters in the field, the same place down the page.

**Typing on a phone.** The field is in the top bar and never moves. While the keyboard is up the bottom bar is hidden, as the frame says, and the grid shows between the field and the keyboard. Nothing takes over the screen, and the bottom bar is never turned into a search field.

**What the first screen shows with forty courses:** the search field, the title, the strip, the count and the order, and two rows of covers, with the third row starting above the bottom bar.

**What a phone drops:** the "Ctrl K" hint, and the tabs and the You button in the top bar, which are the bottom bar here. Nothing is cut from the page itself.

**The thumb reaches** the bottom bar, the covers and, with a short stretch, the strip. "Add a course" is in the far top corner. That is accepted: it is pressed about once a month.

**Between a phone and a desk** the grid holds as many covers across as fit, up to five, with no cover narrower than a phone's. So it goes five, four, three as a window narrows, and two on a phone. From about 640 wide the title line and the strip's line take their desk form.

Nothing on the page scrolls sideways except the strip.

## 7. Every state

In every state the frame stays and works, and "Library" is in its place.

### 7.1 How a message state is drawn

When the grid has nothing to show, one block takes its place. It is the same block every time, on a desk and on a phone:

- It is **centred across the column**, and **centred top to bottom in the room the first screen has left** under the title line (or under the strip's line when the strip is there) and above the bottom of the window (on a phone, above the bottom bar). It never sits high with blank space under it.
- It is not in a box.
- Top to bottom, all centred, with one and the same gap between the drawing and the words:
  1. **A drawing of ours**, about as wide as one cover. It is drawn in the page's own outline (ink at the strength of secondary text), with one stroke of the accent colour. It is still. Each is described below, so the builder draws that one and not another.
  2. **The state line**, regular weight, one size under the page title. At most two lines.
  3. **A second line**, secondary text, at most two lines, no wider than about forty letters.
  4. **One next step**: a button with an ink outline and no fill, 44 high, as wide as its words with room each side. It is never filled and never in the accent colour: the drawing's one stroke is the only accent in the block.
  5. Where a failure needs a second way on, one quiet text button beside it.
- On a phone with the keyboard up, the block is centred in what is left above the keyboard, and the drawing is left out if the words and the button would not otherwise fit.

Sema is not in these drawings. The Library's own thing is the cover, so its states are drawn with covers. Sema's places are Home and Welcome.

### 7.2 Nothing found

The strip, the order control and the title line stay where they are. The count reads "0 of 40 courses". The drawing in all three cases: three cover outlines in a row, the middle one dashed, with a lens over it whose ring is the accent stroke.

| Case | State line | Second line | Next step |
|---|---|---|---|
| Nothing in the Library matches | "No course matches "trigonometry"" | "It may be one you don't have yet." | "Search all of Syntax", which opens the frame's search list with the same letters. Enter does the same. |
| Nothing matches under the chosen word, and other courses of yours do | "Nothing in Finished matches "geo"" | "2 of your other courses do." ("1 of your other courses does.") | "Show all matches", which chooses "All" and keeps the letters. Enter does the same. |
| Nothing matches, and Syntax is offline | "No course matches "trigonometry"" | "Check the spelling, or try a shorter word." | "Clear search", which empties the field and leaves the cursor in it. |

The typed letters are quoted as typed, cut at about twenty letters with an ellipsis. A word on the strip never leads to an empty page by itself, because a word with nothing in it is left out.

### 7.3 An empty Library

The title line holds "Library" alone: no count, and no "Add a course", because the block carries it and the same button is never shown twice. No strip, no order control.

- The drawing: three cover outlines in a row, the middle one dashed with a plus in it. The plus is the accent stroke.
- "No courses yet"
- "Every course you add is kept here."
- The next step: "Add a course", which opens Add.

A person on a first visit who presses the Library tab sees this. Once they start the course Welcome offers, it is here as the first cover.

### 7.4 Loading

Loading is not a centred block: it keeps the page's own shape so that nothing jumps.

- The frame appears at once, with "Library" already marked. The title "Library" and "Add a course" are real and work.
- In the count's place: "Loading your courses".
- If the person had five courses or more last time on this device, an empty capsule stands in the strip's place at its true height, and a short bar in the order control's place. Otherwise neither.
- In the grid's place, cover shapes in the first tint with one short bar under each, in the grid's final places: as many as the person had last time on this device, up to two rows, and one row when that is not known.
- The shapes hold still. No spinner. Real cards replace the shapes in place with a short fade, and nothing moves.
- Spoken once: "Loading your courses".
- If nothing has arrived after eight seconds, the page shows 7.6.

### 7.5 Offline

**With courses.** The frame's strip of words under the bar says "You're offline. Courses on this device still work." The grid, the strip, the order control and typing all work. "Add a course" stays, because a course in a file can still be added. A course that cannot open without a connection keeps its card in its place: its picture is drawn at half strength, its name stays at full strength, its quiet line reads "Needs a connection", and it cannot be pressed. A cover never disappears because the connection did. *Depends on a decision not yet made: whether a course is always kept whole on the device.*

**With no courses.** The block, with the title line holding "Library" alone:

- The drawing: the three cover outlines, with a short line above them broken in the middle. The broken ends are the accent stroke.
- "You're offline"
- "Finding a course needs a connection. A course in a file can still be added."
- The next step: "Add a course". Beside it, the quiet text button "Try again".

### 7.6 Something failed

**The Library did not load.** The title line holds "Library" alone. No strip, no count. The block:

- The drawing: three cover outlines, the middle one slipped and leaning on its neighbour. The slipped one's outline is the accent stroke.
- "Your courses didn't load"
- "Nothing is lost. They are still saved on this device."
- The next step: "Try again". Beside it, the quiet text button "Go Home".

**One course's card cannot be drawn** (its picture or its details did not arrive). Its card stays in its place at its size: the plain cover in the course's colour with its first letter, the name, and the quiet line "Didn't load". Pressing the card opens its Course page, which says what failed and offers "Try again". The rest of the grid is untouched.

**A course does not open when its cover is pressed.** The Library stays as it is. A notice (the frame's): "Analytic Geometry didn't load", with the action "Try again".

### 7.7 The other states, in one table

| State | What the person sees | The exact words | The one next step |
|---|---|---|---|
| **One to four courses** | The title line and one row of covers at the ordinary size. No strip, no order control. The rest of the page is empty. | "1 course" · "2 courses" | Press a cover. |
| **Five to a few dozen** | The strip, the order control, even rows. On a desk the strip may fit without sliding: then it has no arrows and no glass. | "8 courses" | A word on the strip, or a cover. |
| **Forty, or four hundred** | The same. One grid, every card the same size. On a desk the strip has one arrow, at its right. | "40 courses" · "In progress first" | A word on the strip, the order, or a few letters. |
| **A word on the strip is chosen** | The pill on that word. The grid holds only those courses. | "6 of 40 courses" | A cover, or "All". |
| **Letters are typed, with matches** | The grid narrowed where it stands. After the last cover, one quiet line. | "3 of 40 courses" · "Search all of Syntax" | A cover. Enter opens the first. |
| **A very long course name** | Two lines under the cover, then an ellipsis. Neighbours keep their height and the next row keeps its distance. The full name is spoken, and shows on hover. | "Reading Graphs and Charts in the News, at..." | |
| **A very long subject** | A word on the strip is never cut: a long subject makes a long word, and the strip slides. | | |
| **A very large count** | "104 of 216 lessons" fits one line at every width. The quiet line never wraps. | | |
| **A course with no picture**, or one whose picture does not load | A plain cover in the course's colour with its first letter. A course with no colour gets a neutral one. | | |
| **Just added a course** | The Library opens on "All", scrolled to it, and an outline draws once round its cover. | Spoken once: "Number Sense was added to your Library." | Press it. |
| **Just finished a course** | It has its tick. Under "In progress first" it now sits after the courses not yet finished. If "In progress" was chosen and is now empty, the strip moves to "All". | | |
| **Signed out** | Nothing differs. There is no sign-in line on this page. | | None here. Sign-in is on You. |
| **Signed in** | The You button shows a picture or an initial. Nothing else differs. | | |
| **Signed in on a device with no progress yet** | The account brings the list of courses, not their progress. Each course shows as not started. Nothing is said here: Home says it once. | | |
| **The address names a word that is not on the strip** | The Library opens on "All". Nothing is said. | | |
| **A course has been turned off** because it stopped working | Its picture is drawn at half strength and its quiet line says so. It can still be pressed, and its page says why. *Depends on the extension system.* | "Turned off" | Press it. |
| **Coming back from a Course page** | The Library as it was left: the same word, the same letters, the same place. | | |

## 8. Moving through it

**Keyboard order.** "Skip to content", the mark, "Home", "Library", the search field, You. Then in the page: "Add a course"; the strip (one stop); the order control; each card in reading order, left to right and row by row; "Search all of Syntax" when it shows. "Skip to content" puts focus on the first card. In a message state, the block's button comes where the cards would.

**Keys.**

| Key | Where | What it does |
|---|---|---|
| Tab | Into the strip | Lands on the chosen word. The strip is one stop. |
| Left, Right | On the strip | Move to the word before or after and choose it. The pill slides, and the strip turns by itself so that the word with focus is whole and clear of the glass. |
| Home, End | On the strip | Choose the first or the last word. |
| Enter, Space | On a card | Open its Course page. |
| Enter, Space | On the order control | Open the menu. Up and Down move in it, Enter chooses, Escape closes it and returns focus to the control. |
| Ctrl K (⌘ K on a Mac) | Anywhere on the page | Put the cursor in the search field. |
| Letters | In the field | Narrow the grid. |
| Enter | In the field | Open the first course showing. With none showing, do what the state's button does. |
| Down | In the field | Move focus to the first card. |
| Escape | In the field | With letters: clear them. With none: return focus to where it was before. |

The two glass arrows are not keyboard stops and are not spoken: the arrow keys already do their work, and a word that receives focus is always brought into view. There are no arrow keys between covers. A keyboard user with forty courses is not stuck without them: Ctrl K, three letters and Enter is shorter than any walk across a grid.

**What a screen reader announces.**

| Thing | Announced as |
|---|---|
| The page | Main region. Heading, level one: "Library". Then the count, as text: "40 courses". |
| The count, when it changes | Spoken once, politely, after a short pause: "6 of 40 courses". |
| "Add a course" | Link: "Add a course". |
| The strip | A group named "Show". Each word is one choice in it: "In progress, 2 of 7", with "selected" on the chosen one. |
| The glass arrows | Nothing. |
| The order control | Button: "Order: In progress first". In its menu: "Recently opened, not chosen". |
| The grid | List: "Your courses, 40 items". |
| A course not started | Link: "Thinking in Code. Not started." |
| A course in progress | Link: "Analytic Geometry. 4 of 16 lessons finished." |
| A finished course | Link: "Growing Patterns. Finished." |
| A course that cannot open now | "Analytic Geometry. Needs a connection." Announced as unavailable. |
| A course turned off | Link: "Analytic Geometry. Turned off." |
| The progress line and the tick | Nothing by themselves. Their meaning is in the link's words. |
| The search field, on this screen | "Search your Library". |
| A message state | The two lines as text, then the button with its own words. The drawing is not announced. |
| Loading | "Loading your courses", once. |
| A course just added | "Number Sense was added to your Library.", once. |

**What moves, and for how long.**

- **The pill** slides to the chosen word in about 200 milliseconds, fast at the start and soft at the stop, in the direction of the word.
- **The strip, on an arrow press**, turns one page in about 250 milliseconds and stops softly. Under a wheel, a trackpad or a thumb it follows the hand, and its only movement of its own is the soft settle onto a resting place.
- **An arrow** fades in or out, in place, in about 150 milliseconds as its end gains or loses hidden words.
- **A word** dims or returns to full strength, whole, in about 150 milliseconds as it passes under or out from the glass.
- **The grid, when it narrows, widens or changes order.** Covers that stay glide to their new places and covers that leave fade out, together, in about 200 milliseconds. While typing, each letter starts the movement from wherever the covers are, so it never stutters. With more than about thirty covers in view the covers do not glide: the grid changes with one short fade, because thirty things moving at once is noise.
- **The outline round a course just added** draws itself once in about 300 milliseconds, holds for about a second, and fades. It holds longer than any other movement here because an eye that has just arrived on the page has to find it.
- **Arriving from Home**, the page slides in a short way from the right. Arriving from You, from the left. At most 300 milliseconds.
- **On a press**, a cover shrinks slightly within 100 milliseconds.
- Nothing on this page loops.

**Under reduced motion.** The pill is on the chosen word at once. An arrow press puts the strip on its next page at once. Arrows appear and disappear at once. A word is at full strength or dimmed at once. The grid changes at once. The outline round a new course is simply there for two seconds and then gone. The page appears in place. A press is a tint in place of a shrink. The strip still follows a thumb or a wheel, because the person is moving it, and stops where it is left on the nearest resting place with no glide.

## 9. What is deliberately not on this screen

| Not here | Why |
|---|---|
| Groups, group headings, cards of different sizes | The owner: with groups it is "more like a homepage than a library". Size says "this one first", and that is Home's job. |
| A lead, an "Up next" band, a next lesson, a "Continue" button | Home's job. And the owner: "Why put the Continue button before you could just click on the thing?" |
| A button on a card ("Continue", "Open", "Details") | The owner's ruling: the card is the thing pressed. |
| A subject, an author, a description, a code or a next lesson on a card | The owner: "I hate how much text you add on actual courses." They are on the Course page. |
| "16 lessons" on a course not started, and the word "Finished" under a finished one | Neither says anything about the learner that the cover does not. A bare cover means not started, and the tick means finished. Both are spoken. |
| A row of courses the person does not have ("More courses", "Find more") | The Library is what you have. The owner on "Find more": "I don't know about that or whether we need it there". With two courses such a row would be more of the page than the person's own courses. Home's "Try next" shows new courses as covers, and "Add a course" is on this page. |
| A sentence that leads to new courses | The owner's ruling. |
| A sign-in line or button | Syntax works signed out. Sign-in is offered once, on You. |
| A second search field on the page | There is one search, in the frame, and here it searches this collection. |
| A search screen, a panel over the page, or search in the bottom bar's place | The owner: "It just breaks your whole flow". |
| Numbers on the strip's words | The count beside the title narrows when a word is pressed. |
| A second row of filters, or two words chosen at once | One strip, one choice. Typing covers the rest. |
| A switch between a grid and a list, pinning, favourites, folders, drag to reorder | Three orders and one strip already find one course in forty. Each of these is one more thing to learn. |
| A strip or an order control on a Library of four or fewer | There is nothing to sort. |
| A strip that stays at the top while the page scrolls | It would be a second bar. The Library tab returns to the top. |
| Pages, or "Show more" | A collection is one thing. The count says how many. |
| "Remove", or any menu on a card | It is behind "More" on the Course page. A card with a menu is a card with two targets. |
| Tools, documents, extension screens | Courses live in the Library. Nothing else does. |
| "installed", "apps", "packages", "extensions", "Official", "Community", "Import" | Words from how Syntax is built. A learner has courses. |
| A percentage, or a bare fraction | Progress is said one way: "4 of 16 lessons". |
| Sema | Nothing competes with the covers, and the states are drawn with covers. |
| A tip, a tour, or a "what is the Library" line | The count and the covers say it. |

## 10. The words, collected

**The frame, on this screen**: "Syntax" · "Home" · "Library" · "Search your Library" · "Ctrl K" · "You"

**The title line**: "Library" · "Add a course"

**The count**: "1 course" · "2 courses" · "40 courses" · "6 of 40 courses" · "0 of 40 courses" · "Loading your courses"

**The strip**: "All" · "In progress" · "Not started" · "Finished" · the subjects as the courses name them, for example "Computer science", "Geometry", "Math"

**The order control**: "In progress first" · "Recently opened" · "Name"

**A card's one line**: "4 of 16 lessons" · "Needs a connection" · "Didn't load" · "Turned off"

**Typing**: "Search all of Syntax"

**Nothing found**: "No course matches "trigonometry"" · "It may be one you don't have yet." · "Search all of Syntax" · "Nothing in Finished matches "geo"" · "2 of your other courses do." · "1 of your other courses does." · "Show all matches" · "Check the spelling, or try a shorter word." · "Clear search"

**An empty Library**: "No courses yet" · "Every course you add is kept here." · "Add a course"

**Offline**: "You're offline. Courses on this device still work." (the frame's) · "You're offline" · "Finding a course needs a connection. A course in a file can still be added." · "Try again"

**Failed**: "Your courses didn't load" · "Nothing is lost. They are still saved on this device." · "Try again" · "Go Home" · "Analytic Geometry didn't load" (a notice, with the course's own name)

**Spoken only**: "Show" (the strip's name) · "selected" · "Order: In progress first" · "not chosen" · "Your courses, 40 items" · "Thinking in Code. Not started." · "Analytic Geometry. 4 of 16 lessons finished." · "Growing Patterns. Finished." · "Analytic Geometry. Needs a connection." · "Analytic Geometry. Turned off." · "Clear search" · "Number Sense was added to your Library." · "You, signed out"

Read as a set: a thing here is always a "course". It is "in progress", "not started" or "finished" on the strip and when spoken. Progress is always "4 of 16 lessons". The page never says "install", "app", "extension", "filter" or "sort".

## 11. Open questions, each with the judge's answer

1. **Is "In progress first" the right order to open on?** It puts what the learner is in the middle of in the first row, which is a little of the hierarchy the owner moved to Home. Answer: keep it. It changes order and never size, the owner asked at 00:12 for finished courses to sink and for "an algorithm to show which ones you may be interested in, to resume", and one press changes it to "Name". The strongest fact against: the owner's word was "albums", and a shelf of records has no "in progress".
2. **An order control at all.** One draft had a single fixed order and no control. Answer: keep the control. The owner's words are "You can easily sort through it", and a person who thinks of a course by its name has no A to Z without it. It is one quiet piece of text, and it is absent with four courses or fewer.
3. **No "More courses" row, at any size of Library.** Two drafts kept one for a small Library, and the map keeps one. Answer: none. The owner doubted it belonged, the ruling makes the Library the person's own collection, and Home's "Try next" already shows new courses as covers. The cost is real: a newcomer's Library is one cover and an empty page. That emptiness is honest, and "Add a course" is on the line above it. If review finds the newcomer stuck, the fallback is the row for four courses or fewer only, under its own heading, after the page's largest gap.
4. **No quiet line on a course that is not started or is finished.** One draft printed "16 lessons" on every card so a newcomer could judge a course's size. Answer: leave it off. The owner's ruling is that a card says little, and the Course page says how big a course is. Every card still keeps room for the line, so rows stay even.
5. **The count says "6 of 40 courses", not "6 courses finished".** Answer: the plain count. It needs no table of phrasings, it never grows long on a phone, and the pill and the typed letters already say why.
6. **Typing here searches only the person's own courses.** Answer: yes, with "Search all of Syntax" as the one way out, both after the last cover and as the next step when nothing matches. A row of courses to add under the grid would put a shop back in the Library. The cost: a person who typed a setting's name sees "No course matches" and needs one more press.
7. **Five, not seven, for the strip.** One draft argued seven, the first cover a phone's first screen cannot show. Answer: five, the number in `RULES.md` rule 15. On a desk, five covers already fill a row.
8. **The arrows on a phone.** A thumb already does their work. Answer: keep them, because they are the sign that there is more and the owner asked for them by name. If the owner, seeing the built page, finds one in the thumb's way, the arrow goes and the glass and the dimmed word stay.
9. **A word dims whole at the glass, in place of a soft fade across the letters.** `RULES.md` rule 15 says "the words fading out before they reach it". Answer: the whole-word dim is that rule made exact. A fade drawn across the strip's edge cuts through letters, and the trial page showed it as a grey smudge.
10. **Where a subject comes from.** *Depends on a decision not yet made: what a course says about itself.* Answer for now: a course names one subject in one or two words. A course that names none appears under "All" and under its state only.
11. **The tick's place.** One draft put it at the end of the progress line, one in the top right corner, and the trial page in the top left. Answer: the top right corner, where it does not sit over the start of a picture and reads at arm's length on a phone. If review finds it missed, the fallback is the one word "Finished" as the quiet line.
12. **Not yet decided elsewhere:** whether a course's lessons are always kept on the device ("Needs a connection"), and what turning a course off means ("Turned off"). Each is written here as what the learner sees.
