# Home

## 1. Status

At a desk, how Home fits one screen and how its tiles are pressed is in [home-fit.md](home-fit.md) (owner, 2026-12-13). It replaces section 5.8 below for the lead and the course cards.

Status: draft, merged from three, 2026-12-06. Home, as `SITE.md` names it.

Merged by a judge from three independent drafts (`drafts/home.U1.md`, `home.U2.md`, `home.U3.md`). What was taken from each and why is in `reviews/judge-home-library.md`. Words in quotation marks are the exact words on the screen. A time such as "12-06 00:42" is the owner's message of that time. "The reference build" is the original app, and "the Dev site" is the later one.

### What the owner's rulings give Home

**The hierarchy among courses, and "Welcome back".** On 12-06 at about 00:42 the owner was shown a Library with courses in three groups and three sizes, and said:

> This is more like how the homepage would be. Not saying that's how the homepage will be. It will have the Welcome Back. It will be completely different but this is more like a homepage than a library.

> This is more like a homepage, which is pretty good

What this file takes from that, and what it does not:

1. **Home is where size and order say what comes next.** What a learner is in the middle of stands out here, and only here. The Library stays even.
2. **Home has its "Welcome back".** The owner, earlier: "I love, love, love the welcome back thing so don't change that. It's already good."
3. **The grouped page is material, not a decision.** "Pretty good" as a home, and in the same breath "completely different". So its idea is kept (bigger means sooner) and its shape is not copied: Home shows a few courses, never all of them, and one of them leads.

**Three more rulings bind Home as they bind every screen.**

4. **The thing itself is what you press.** "Why put the Continue button before you could just click on the thing?" Part 5.3 says how the lead keeps this.
5. **A card says little.** "I hate how much text you add on actual courses."
6. **The owner liked recommended things on a home page.** Of an earlier layout: "it had recommended stuff and whatnot. I'm sure we can make something even better". "Try next" is that, kept to one row.

The tabs are the outlined capsule with the sliding pill, Sema is not in the top bar, and the phone's bottom bar floats and is spread wide. Those belong to the frame and are followed here.

## 2. What this screen is for

Home puts you in your next lesson with one press, and shows your other courses in order of what comes next.

What Home leaves to the Library: Home never shows all of a person's courses, and nothing on it sorts, filters or searches them. It shows eleven covers at most, one of them large, and is the same height with forty courses as with two. The Library shows all of them, in one size.

## 3. Who arrives, from where, wanting what

1. **The learner coming back**, most days. They open Syntax, or press the mark or the Home tab. They want to carry on where they stopped without choosing anything. This is nearly every visit.
2. **The newcomer, a minute in.** They pressed "Start learning" on Welcome, answered a page or two, and closed the lesson. This is the first time they see Home. They have one course and no habits. They want to know two things: was what I just did kept, and what do I press now.
3. **The learner with two or three courses on the go**, who today wants the other one. They want to see it without going looking.
4. **The learner with nothing left to continue.** They finished what they were doing, or removed it. They want to know what to do next.

A person who has never started a lesson on this device does not see Home. They see Welcome in its place (`SITE.md`). So Home never has to explain what Syntax is.

A learner who wants to look through everything they have is not this screen's case. That is the Library.

## 4. What the eye lands on

1. **The lead**: one large cover, the name of the next lesson beside it, and the one filled word on the page, "Continue". It is the largest picture, the heaviest text and the only accent colour.
2. **The greeting**, with Sema beside it, whose eyes rest on the lead.
3. **The row under the lead**: the other courses in progress, at the ordinary size of a card.

Home has two sizes of cover, and the size says the order: the lead is as wide as two ordinary covers and the gap between them, about four times the area of any other cover. Everything else is the Library's own card.

What was made quieter so the lead wins:

- The greeting is in regular weight. It is a hello, not a banner. It has no box and no colour.
- Sema is small and nearly still.
- The cards under the lead carry no button and at most one quiet line.
- The headings of the rows are in regular weight.
- Finished courses are not on Home at all.
- There is no second filled control, no count card, no sign-in prompt and no search box in the page.

### 4a. The reference build, the Dev site, and what this follows

Both were looked at on a desk (1440 wide) and a phone (390 wide), signed out, on 2026-12-06. So was the grouped page the owner called "pretty good" as a home.

| | The reference build | The Dev site | This file |
|---|---|---|---|
| Greeting | "Welcome!" | Sema beside "Welcome to Syntax" (signed in: "Welcome back" and the first name) | "Welcome back, Ada", with Sema beside it. No exclamation mark. |
| Under the greeting | A card with a bare "0", a lightning mark, "Ready to start?", "0 of 16 lessons completed", "Open course" | A sentence about installing courses and tools | Nothing, except one true sentence in two cases (part 5.2). |
| The main thing | The current course: its picture, "LEVEL 1", its next two lessons, a wide blue "Start" | Two buttons, "Quick Search" and "Community Hub". No lesson. | The reference build's: the next lesson and one press into it. One lesson, not two. |
| What the eye lands on | The blue "Start" | The blue "Community Hub" | The lead and its "Continue" |
| The rest | A wide pill that looks like a text field: "Open your Library to switch courses..." | "Workspace" and four tiles that repeat the navigation | The other courses in progress, then one row of courses not started or to try. |
| Phone | The greeting and the count card are dropped. A blank gap of about a quarter of the screen. Icons without words at the top. | Five icons without words at the bottom. | Its own layout (part 6). |

Where they differ: the reference build gets you into a lesson and greets you weakly. The Dev site greets you well and gets you nowhere. The Dev site is the later statement, and the owner ruled on its greeting, so the greeting and Sema's place are the Dev site's. It has no lesson to continue because it has no courses of its own, so the one-press start is the reference build's. Neither's count card, tiles, pill or second lesson row is built: each repeats the frame or repeats what pressing the lead already does.

From the grouped page: its idea, that what you are in the middle of is larger and comes first. Not its shape: it listed every course, which makes a second Library.

## 5. The page, top to bottom, on a desk

One content column, the same as the Library's: as wide as five course covers and the four gaps between them (about 1100 across on a desk), centred in the window, and never wider. Every region starts on its left edge: Sema, the lead's cover, each heading, the first card of each row.

Top to bottom: the frame's bar, the greeting, the lead, "Also in progress", then one last row. No boxes, panels or lines are drawn round any of them. Space and a heading separate them. Below the last row the page is empty, and stays empty.

### 5.1 The frame's bar

The frame from `SITE.md`. "Home" is marked by the raised pill inside the outlined capsule, with "Library" beside it. The search field and the You button are at the right. Home adds nothing to the bar. Typing in the search field opens the frame's list of matches under the field. Home stays as it is behind the list, and is untouched when the list closes.

### 5.2 The greeting

- **Sema**, small, at the left, with Sema's left edge on the column's left edge. Sema is about twice as tall as the greeting's capital letters and is centred on the greeting's line. Sema is drawn as Sema is drawn everywhere, and nothing else on the page borrows Sema's colours.
- Sema's eyes rest on the lead, below. On arrival Sema glances once toward it and then rests. Sema can be poked with a pointer and reacts as Sema does everywhere, but leads nowhere, is not a keyboard stop, is not spoken, and does not speak.
- **The greeting**, one small gap to Sema's right. It is the page's heading, in regular weight. There is no heading "Home".
  - Signed in: **"Welcome back, Ada"** (the first name only).
  - Signed out, or when the account gives no first name: **"Welcome back"**.
  - No exclamation mark. The name is the one this device already knows when the page appears, and the greeting does not change while the page is open.
- **One quiet line under the greeting, in two cases only.** Each is true, is said once, and asks for nothing.

| When | Words |
|---|---|
| Signed out, on the day the first lesson was started on this device | "Your progress is saved on this device." |
| Signed in, on a device where no lesson has been started yet | "Progress is kept on each device, so this one starts fresh." |
| Otherwise | No line. The greeting sits alone. |

Room for the quiet line is always kept, so the lead is in the same place on every day.

There is no count of days here, no line of totals and no encouragement.

### 5.3 The lead

The largest thing on the page. It has no heading: it is what the page is.

**What is in it.**

- **The cover**, at the left, on the column's left edge. It is the course's cover in its usual shape (four wide to three high), as wide as two ordinary covers and the gap between them. Once the course is started it carries the course's thin progress line along its foot, in the course's own colour, on the clear band, drawn as it is in the Library.
- To its right, one gap from it, set to the left and centred as a group on the cover's height:
  1. **The lesson's name**, the largest and heaviest text on the page: "Right Triangles". At most two lines, then an ellipsis. Room for two lines is always kept.
  2. **One quiet line**: the course's name and the lesson's place in it: "Analytic Geometry, lesson 5 of 16". One line. If it is too long, the course's name is cut with an ellipsis and "lesson 5 of 16" is never cut.
  3. **The filled word**, in the accent colour, the only one on the page: "Continue", or "Start" when nothing in this course has been done. It is drawn as a button, 44 high, as wide as its word with room each side.

**The whole lead is one control.** It is as wide as the column and as tall as the cover: the cover, the words, the filled word and the empty space to their right all press, and all of it opens that lesson on the page where the learner stopped. If the lesson they were last in is finished, it opens the next lesson in the course's order that is not finished, on its first page.

**The filled word is the lead's label, not a button on it.** It has no press of its own, no keyboard stop of its own, and it is announced as part of the lead. This is how the lead keeps the owner's ruling. The owner asked why a button was put "before you could just click on the thing". Here the thing is pressed anywhere, and the word only says what a press will do. It is drawn filled because a first look has to answer "what do I press", and a newcomer needs a verb before they will press a picture.

Nothing on the lead opens the Course page. That is one press away in the Library, and part 11 says why.

**Which lesson leads.** Of the courses in the Library that are in progress, the one whose lesson was open most recently. A course is in progress when a lesson in it has been opened and at least one lesson is not finished. If no course is in progress, the course not yet started that was added most recently, on its first lesson, with "Start". A finished course never leads, and the word never reads "Review" here.

### 5.4 "Also in progress"

Shown only when another course is in progress. A newcomer with one course does not see this region or its heading.

- A heading in regular weight: **"Also in progress"**.
- Under it, one row of up to five cards, most recently opened first. Each is the Library's own card, at the Library's own size: the cover with its thin progress line, the course's name (at most two lines), and one quiet line, "2 of 4 lessons".
- **The whole card is pressed and opens that course's Course page**, exactly as the same card does in the Library. The top of that page carries on with its next lesson. There is no button on a card.
- **"See all"** sits at the right end of the heading's line only when a course in progress is not on the page, which takes seven in progress. It opens the Library with "In progress" chosen on its strip.

### 5.5 "Not started", or "Try next"

One last row of cards at the same size. It is one of two things, never both:

- **When the learner has courses they have not started**: the heading **"Not started"**, and up to five of them, the one added most recently first. Each is the Library's card for a course not started: the cover and the name, with no line. Pressing one opens its Course page, whose button reads "Start". With more than five, **"See all"** at the right end of the heading's line opens the Library with "Not started" chosen. The course on the lead is never repeated here.
- **When they have none**: the heading **"Try next"**, and up to five courses the learner does not have, as small cards (the cover and the name, nothing else). Pressing one opens its Course page, whose button reads "Add and start". **"See all"** at the right end of the heading's line opens Add. The row is left out when there is nothing to offer, when offline, and when the list could not be fetched. It never shows an error of its own.

A row with fewer cards than five starts at the left edge at the same size and simply ends. *Depends on a decision not yet made: which courses exist at launch and who chooses the ones "Try next" shows.*

Nothing else is on the page. Finished courses are in the Library, one press away on its strip.

### 5.6 How the regions sit

Greeting, lead and rows are stacked, with one and the same gap between regions. The lead's cover ends where the second card of the row beneath ends, so the lead's words start on the same upright line as the row's third card.

| | Two courses | Forty courses (twelve in progress, twenty not started, eight finished) |
|---|---|---|
| The lead | The lesson opened last. | The lesson opened last. |
| "Also in progress" | One card, if the other course is in progress. Otherwise no row. | Five cards and "See all". |
| The last row | "Not started" with one card, if the other course is not started. Otherwise "Try next". | "Not started": five cards and "See all". |
| The page's height | One screen. | The same. |

### 5.7 Colour, type, gaps and corners

- **Colour.** The covers and their progress lines. The accent, on the lead's filled word and on the keyboard focus ring, and nowhere else. Sema's own colours, on Sema. Everything else is ink and tints of it on the page's one background. Light and dark share one hierarchy.
- **Type, five roles.** The lesson's name on the lead (the largest size, semibold). The greeting (one size smaller, regular weight). Headings, and the first line of a state (one size smaller again, regular weight). Body (course names on cards in semibold, the filled word, a state's button). Secondary (every quiet line, "See all"). Secondary text reads at 4.5 to 1 or better against the page in both themes, and so does the filled word on the accent.
- **Gaps, five.** The gutter at the column's sides. The gap between regions. The gap between cards, which is also the gap between the lead's cover and its words. The small gap between a cover and its name, which is also the gap between Sema and the greeting. The small gap between a heading and its row.
- **Corners, two of its own.** Covers, and the filled word's shape. The soft shape of hover and focus uses the cover's corner.
- No shadows. No borders. No panels.

### 5.8 Hover, focus and pressed

As `SITE.md` gives them for the whole product. On this screen:

- **The lead.** Hover, with a mouse only, is a tint on one soft shape just outside the whole control: the column's width and the cover's height. The tint appears behind the cover and its words together and shows that they are one thing, and the filled word goes one step darker. Focus is the accent ring round the same shape. Pressed is a slight shrink of the whole lead.
- **A card.** As in the Library: the ring round the cover on focus, a faint ink outline round the cover on hover, a slight shrink when pressed.
- **"See all".** The ring on focus, a tint behind the words on hover, and a press area at least 40 high.
- On touch, nothing stays lit after a press.

### 5.9 Three touches someone had to think of

1. **Sema looks at the lead.** The one companion on the page is looking at the one thing to press. A newcomer's eye follows a face.
2. **One soft shape behind the whole lead** on hover and on focus, so a picture and words that sit side by side are shown to be one thing to press.
3. **The line grows when you come back.** On returning to Home from a lesson that was just finished, the lead's progress line grows by that lesson, once, and the lesson's name rolls up and out as the next one rolls in from below. It is the page's way of saying "that counted".

There is no decoration on the page: no glow, no gradient, no pattern behind the greeting.

### 5.10 Learning activity (added 2026-12-07, the owner's word, DECISIONS N38)

The owner asked on 2026-12-07 for the activity timeline on Home. After "Not started" or "Try next", show "Learning activity" on the same left edge. When a course row is absent, activity follows the last region that is present. The lead stays first and largest, and the only filled control stays on the lead.

It shows the last 365 days of lessons finished, with "Lessons by month" below, as quiet ink figures, with a sideways scroll of the calendar on a phone. Their height is held through loading, empty and failed states. Home's least height is set as if both course rows were present, so Home is the same height with two courses or forty, and unused space goes below the activity. Room is kept below it for the floating phone bar. What counts, the calendar, the keyboard and every state: `activity-timeline.md`.

## 6. The page on a phone

Its own layout, on the frame's phone form. The order is the same as on a desk, and no words change. What changes is the shape of each region.

1. **The top bar**, which stays in place while the page scrolls under it: the mark at the left, then the search field, which takes the rest of the width and is 44 high. It reads "Search".
2. **The greeting.** Sema at the left, the greeting beside it. The greeting may take two lines, breaking after the comma, and Sema is then centred on the two lines. A first name too long for its line is cut with an ellipsis. The quiet line, in its two cases, sits under the greeting.
3. **The lead** turns upright, and the whole stack is still one control. Top to bottom:
   - the cover, from the left gutter to the right gutter, with its progress line;
   - the lesson's name, at most two lines;
   - the quiet line: "Analytic Geometry, lesson 5 of 16";
   - the filled word, as a bar from gutter to gutter, 48 high.
   On arrival the filled word shows whole above the bottom bar, without scrolling. On a screen too short for that, the cover is drawn at two thirds of the content width, same shape, at the left edge, and everything under it stays as it is.
4. **"Also in progress"**: a sideways row that runs to the right edge of the screen. Its cards are a little narrower than the Library's on a phone, so that two are whole and the third is cut by the edge, which reads as "there is more". The row moves under the thumb and settles with a card's left edge on the left gutter. With one or two cards nothing is cut and the row does not move. "See all", when it shows, is at the right end of the heading's line with a press area 44 high.
5. **"Not started"**, or **"Try next"**: a second sideways row, built the same way.
6. **The bottom bar**: "Home", "Library", "You", each an icon with its word under it, on one rounded bar that floats above the page, with "Home" marked. It runs from the left gutter to the right gutter, so its ends line up with the lead's cover above it, and each tab takes a third of it. The raised pill fills its tab less a small inset. (This is the same change to the map that the Library's file asks for.)

- The page scrolls behind the bottom bar and fades out just above it. Under the last row there is empty space as tall as the bar, so the last row can always be brought clear of it.
- Pressing "Home" while on Home returns the page to its top.
- No arrows on the two sideways rows. The cut card says there is more, and a thumb moves them.
- Nothing else scrolls sideways.

**What the first screen shows:** the search field, the greeting, the whole lead with its filled word, and the heading of the next row above the bottom bar.

**The thumb:** the filled word sits in the lower half of the screen, just above the bottom bar, and the whole cover above it presses too. Nothing a learner needs is in the top third.

**What a phone drops:** the "Ctrl K" hint, and the tabs and the You button in the top bar, which are the bottom bar here. Nothing is cut from the page.

**Between a phone and a desk** (from about 640 wide) the lead takes its desk form, with its cover never wider than half the column, and each row holds as many whole cards as fit, without sliding.

## 7. Every state

In every state the frame stays and works, and the greeting is in its place.

### 7.1 How a state is drawn when there is no lesson to show

One block takes the lead's place and is exactly as tall as the lead, so Home keeps its shape and the rows under it do not move. It is not in a box. Centred across the column and top to bottom in that height:

1. **The state line**, regular weight, in the heading size. At most two lines.
2. **A second line**, secondary text, at most two lines, no wider than about forty letters.
3. **One next step**: a filled button in the accent colour, 44 high. It takes the place and the shape of the lead's filled word, so there is still exactly one filled thing on the page.
4. Where a failure needs a second way on, one quiet text button beside it.

Sema, beside the greeting, looks at the button. Sema is the drawing of every state on Home: there is one Sema on the page, so the block has none of its own.

### 7.2 The ordinary cases

| State | What the person sees | The exact words | The one next step |
|---|---|---|---|
| **First visit** | Not this screen. Welcome stands in Home's place until a first lesson has been started on this device (`SITE.md`). | Welcome's own. | Welcome's own. |
| **A minute after the first lesson was started** | The greeting with its quiet line. The lead. No "Also in progress". Then "Try next". | "Welcome back" · "Your progress is saved on this device." · "Slopes and Lines" · "Analytic Geometry, lesson 1 of 16" · "Continue" | Press the lead. |
| **A normal day** | The greeting, the lead, "Also in progress" if another course is in progress, then the last row. | "Welcome back, Ada" · "Right Triangles" · "Analytic Geometry, lesson 5 of 16" · "Continue" | Press the lead. |
| **Nothing in progress, and a course not started** | The lead shows the course added most recently, on its first lesson. Its cover has no progress line. That course is not repeated under "Not started". | "Slopes and Lines" · "Analytic Geometry, lesson 1 of 16" · "Start" | Press the lead. |
| **Signed in on a device with no progress yet** | The same, with the quiet line under the greeting. | "Welcome back, Ada" · "Progress is kept on each device, so this one starts fresh." · "Start" | Press the lead. |
| **The course last used is finished, and others are not** | The lead moves to the course in progress that was opened most recently. | | Press the lead. |
| **Back from a lesson just finished** | The lead's line grows by that lesson and the next lesson's name rolls in (part 5.9). | | Press the lead. |
| **Two courses** | Both in progress: the lead and a row of one card. One in progress: the lead, then "Not started" with one card. | | Press the lead. |
| **Forty courses** | The lead, five cards, five cards. "See all" on each heading's line. Home is exactly as tall as with six courses. | "Also in progress" · "Not started" · "See all" | Press the lead. The Library, for the rest. |
| **Signed out** | The greeting has no name. Nothing else differs. No sign-in prompt. | "Welcome back" | Press the lead. |

### 7.3 Nothing to continue

| State | What the person sees | The exact words | The one next step |
|---|---|---|---|
| **Every course is finished** | The block in the lead's place. Under it, "Try next". | "You've finished every course in your Library" · "Pick another below, or add one." · "Add a course" | "Add a course", which opens Add. |
| **Every course is finished, and nothing can be offered** (offline, or the list could not be fetched) | The block, with no row under it. | "You've finished every course in your Library" · "Any of them can be done again from your Library." · "Open your Library" | "Open your Library". |
| **The Library is empty** (every course was removed) | The block. Under it, "Try next". | "No courses yet" · "Add one to start. It is kept in your Library." · "Add a course" | "Add a course", which opens Add. |

### 7.4 Loading

Home keeps its shape so that nothing jumps.

- The frame appears at once, with "Home" already marked. Sema is drawn at once.
- The greeting is real at once: the name is the one this device already knows, and otherwise it reads "Welcome back".
- In the lead's place: a cover's shape at the lead's size in the first tint, two plain bars where the two lines of words will be, and a shape where the filled word will be, in the first tint and not in the accent.
- Under it, one heading-sized bar and one row of five cover shapes with a bar under each, standing for the last row. "Also in progress" has no shapes, because Syntax does not yet know if it will be there. It is fitted in before the shapes are replaced, so the real page arrives in one step and nothing moves afterwards.
- The shapes hold still. No spinner, and no words are shown. Spoken once: "Loading your next lesson".
- If nothing has arrived after eight seconds, the page shows "Progress cannot be read" (part 7.5).

### 7.5 Something failed, offline, and long names

| State | What the person sees | The exact words | The one next step |
|---|---|---|---|
| **Progress cannot be read** | The block in the lead's place, with a quiet text button beside the filled one. No rows. | "Your courses didn't load" · "Nothing is lost. They are still saved on this device." · "Try again" · "Open your Library" | "Try again". |
| **The lead's course cannot be drawn** | The lead keeps its shape and its place. The cover is the plain cover in the course's colour with its first letter. In the lesson's place, the first words below. The quiet line is the second. The filled word is the third. The rest of the page is unchanged, so a person with another course in progress can carry on with that. | "This course didn't load" · "Your progress in it is safe." · "Try again" | "Try again". |
| **The lesson does not open** when the lead is pressed | While it is working, the filled word shows a small spinner in place of its word. If it fails, the word returns and a notice (the frame's) appears. Home stays as it is. | "Right Triangles didn't open" Action: "Try again" | "Try again". |
| **"Try next" cannot be fetched** | The row and its heading are left out. Nothing is said: it is the last region, so nothing moves. | | |
| **The page itself fails** | The frame's own state for a failed page. | "Home didn't load" · "Try again" · "Open your Library" | "Try again". |
| **Offline, with lessons on this device** | The frame's strip of words under the bar. The greeting, the lead and "Also in progress" work as usual. "Try next" is left out. A lesson that needs a connection is passed over when the lead is chosen. A card whose course cannot open has its picture at half strength, the quiet line "Needs a connection", and cannot be pressed. *Depends on a decision not yet made: whether a course's lessons are kept on the device.* | "You're offline. Courses on this device still work." · "Needs a connection" | Press the lead. |
| **Offline, and no lesson on this device can open** | The lead stays in its place, with its picture at half strength. Its quiet line changes. The filled word is drawn in the first tint, not the accent, and the lead cannot be pressed. | "Needs a connection" | Reconnect. |
| **A course has been turned off** because it stopped working | It is passed over when the lead and the rows are chosen. The frame's notice says what happened. *Depends on the extension system.* | The frame's. | The notice's. |
| **A very long lesson name** | Two lines on the lead, then an ellipsis. The lead keeps its height, and the filled word does not move. | | The full name is spoken, and shows on hover. |
| **A very long course name** | On the lead's quiet line the course's name is cut and "lesson 5 of 16" is kept. Under a card, two lines, then an ellipsis. Every card keeps room for two lines, so a row holds its height. | "Reading Graphs and Charts in the..., lesson 5 of 16" | |
| **A very long first name** | The greeting is one line on a desk and at most two on a phone, and ends in an ellipsis. | | |
| **A course with no picture** | A plain cover in the course's colour with its first letter. A course with no colour gets a neutral one. | | |
| **Searching from here** | The frame's list opens under the search field, over the page. Home has not moved behind it. Its words belong to the Search file. | | Escape closes the list. |

## 8. Moving through it

**Keyboard order.** "Skip to content", the mark, "Home", "Library", the search field, You. Then in the page: the lead; "See all" beside "Also in progress" when it shows; each of its cards from left to right; "See all" beside the last row when it shows; each of its cards. "Skip to content" puts focus on the lead. Sema is not a stop. The lead's filled word is not a stop of its own. In a state, the block's button comes where the lead would.

**Keys.** Enter or Space on the lead opens its lesson. Enter or Space on a card opens its Course page. Enter on "See all" follows it. Ctrl K (⌘ K on a Mac) puts the cursor in the search field. Nothing on Home uses the arrow keys, and nothing traps focus.

**What a screen reader announces.** A person who cannot see that the lead is large is told in words what a sighted person is told by size and place.

| Thing | Announced as |
|---|---|
| The page | Main region. Heading, level one: "Welcome back, Ada". Then the quiet line, as text, when there is one. |
| Sema | Nothing. Sema is decoration here. |
| The lead | One link, the verb first: "Continue Right Triangles. Analytic Geometry, lesson 5 of 16." For a course not started: "Start Slopes and Lines. Analytic Geometry, lesson 1 of 16." |
| A lead that cannot be opened | "Right Triangles. Analytic Geometry. Needs a connection." Announced as unavailable. |
| A state's block | The two lines as text, then the button with its own words, then the text button if there is one. |
| "Also in progress", "Not started", "Try next" | Headings, level two. Then a list of the row's cards. |
| A card in progress | Link: "Thinking in Code. 2 of 4 lessons finished." |
| A card not started | Link: "Growing Patterns. Not started." |
| A small card under "Try next" | Link: "Number Sense. Not in your Library yet." |
| "See all" | Link: "See all courses in progress", "See all courses not started", or "See all courses you can add". |
| A progress line | Nothing by itself. Its meaning is in the link's words. |
| Loading | "Loading your next lesson", once, politely. |

**What moves, and for how long.**

- **Arriving from the Library or You**, the page slides in a short way from the left, as the frame says. At most 300 milliseconds, fast at the start and soft at the stop.
- **Sema's glance** toward the lead, once, on arrival: about 200 milliseconds. After that Sema blinks now and then, as Sema does everywhere. That blink is Sema's own behaviour and the one thing on the page that repeats. Sema does not walk, wave or call for attention.
- **Coming back from a lesson just finished**: the lead's line grows and the lesson's name rolls up as the next rolls in from below, together, in 300 milliseconds, once.
- **Shapes that were loading** are replaced with a fade of about 150 milliseconds.
- **On a press**, the lead or a card shrinks slightly within 100 milliseconds. How the lesson then arrives belongs to the Lesson's file: Home's part ends at the press.
- **On a phone**, a sideways row follows the thumb and settles with a card's left edge on the left gutter.

**Under reduced motion.** The page appears in place. Sema holds still, with eyes on the lead, and does not glance or blink. The line and the name are simply in their new state. Shapes are replaced at once. A press is a tint in place of a shrink. A sideways row still moves with the thumb, because the person is moving it, and stops where it is left.

## 9. What is deliberately not on this screen

| Not here | Why |
|---|---|
| Every course the learner has | That is the Library. Home shows eleven covers at most, however many courses there are. |
| Finished courses | They are not what comes next. The Library's strip has "Finished". |
| A strip, an order control, or anything that sorts | Home has an order of its own. Sorting belongs to the collection (the owner's ruling of 12-06 00:42). |
| A button on a card | The owner's ruling: the thing itself is pressed. |
| A separate "Continue" button beside a cover that goes somewhere else | Two targets in one block that lead to two places is a trap for someone who presses the big picture and lands on a list. The whole lead opens the lesson. |
| A way from the lead to the Course page | It would give the page's main thing two destinations. The same course's card in the Library goes there. |
| "Page 3 of 9", or "about 5 minutes", on the lead | One quiet line is the limit. The lesson opens where the learner stopped, and whether a lesson knows its length is not decided. |
| The lesson after the next one | The reference build listed two. A learner does one lesson at a time, and the Course page lists them all. |
| A count of days in a row | It does not change what the learner presses today. It is on You. |
| A count card, a lightning mark, "Ready to start?", "0 of 16 lessons completed" | The reference build's. A bare number with nothing to say on most days. |
| A line of totals under the greeting, a sentence that explains Syntax | The Dev site's. Home never has to explain Syntax: a newcomer meets Welcome first. |
| Four tiles, "Quick Search", "Community Hub", the pill to the Library, the rail that switches courses | Each repeats the frame or a row. |
| "Not started" and "Try next" together | Two rows of covers the learner has not begun read as a shop. One row, and the learner's own courses come first. |
| A search box in the page | There is one search, in the frame. |
| A sign-in prompt | Syntax works signed out. Sign-in is offered once, on You. |
| Points, levels, leagues, a daily goal, a countdown | Nothing here is a game about Syntax. The lesson is the reward. |
| News, tips, announcements | Not the learner's next step. |
| Tools, extensions, anything to manage | Home is for learning. |
| A second Sema, Sema speaking, Sema walking | One Sema, small, beside the greeting, looking at the lead. |
| A panel behind the lead | A box round one thing. Size and space do the work. |

## 10. The words, collected

**The frame, on this screen**: "Syntax" · "Home" · "Library" · "Search" · "Ctrl K" · "You"

**The greeting**: "Welcome back, Ada" · "Welcome back"

**The quiet line under it**: "Your progress is saved on this device." · "Progress is kept on each device, so this one starts fresh."

**The lead**: the lesson's name, for example "Right Triangles" · "Analytic Geometry, lesson 5 of 16" · "Continue" · "Start" · "Needs a connection"

**Headings**: "Also in progress" · "Not started" · "Try next" · "See all"

**On a card**: the course's name · "2 of 4 lessons" · "Needs a connection"

**Nothing to continue**: "You've finished every course in your Library" · "Pick another below, or add one." · "Any of them can be done again from your Library." · "No courses yet" · "Add one to start. It is kept in your Library." · "Add a course" · "Open your Library"

**Failed**: "Your courses didn't load" · "Nothing is lost. They are still saved on this device." · "This course didn't load" · "Your progress in it is safe." · "Try again" · "Open your Library" · "Right Triangles didn't open" (a notice, with the lesson's own name) · "Home didn't load"

**Offline**: "You're offline. Courses on this device still work." (the frame's)

**Spoken only**: "Continue Right Triangles. Analytic Geometry, lesson 5 of 16." · "Start Slopes and Lines. Analytic Geometry, lesson 1 of 16." · "Thinking in Code. 2 of 4 lessons finished." · "Growing Patterns. Not started." · "Number Sense. Not in your Library yet." · "See all courses in progress" · "See all courses not started" · "See all courses you can add" · "Loading your next lesson"

Read as a set: the page says "lesson" for the thing you do, "course" for the thing it belongs to, and "this device" for where progress is kept. A course is "in progress" or "not started", in the same words the Library's strip uses. The page never says "app", "install", "extension", "streak" or "free".

## 11. Open questions, each with the judge's answer

1. **Does the filled word on the lead go against the owner's ruling?** The owner said of the Library: "Why put the Continue button before you could just click on the thing?" Answer: no, because here the thing is what is pressed. The whole lead opens the lesson, and the word is its label, with no press of its own. A collection needs no verb, because each cover is the thing. The lead is one next step, and a first look has to answer "what do I press". If the owner reads the filled word as the button they ruled out, the fallback costs nothing in layout: the word is drawn as plain text in full ink, and the lead is otherwise unchanged.
2. **The lead opens a lesson, and the same course's card under it opens the Course page.** Answer: accept it. The lead names a lesson, carries a verb and is four times the size. A card names a course and carries neither. A card that opened a lesson on Home and a course page in the Library would be the same picture with two meanings, and one rule that always holds is worth a press. The cost: the second course is two presses from its lesson, not one.
3. **How far Home follows the grouped page the owner saw.** Answer: its idea and not its shape. One lesson leads, larger than anything on that page, because Home's first job is one press into a lesson. Home shows a few of each kind and sends the rest to the Library. Finished courses are left off. The strongest fact against all of it: the owner has not seen a Home, only a Library that looked like one, so every part of this is a reading.
4. **Courses not started are on Home.** One draft kept Home to courses in progress only. Answer: keep one row. The grouped page the owner called "pretty good" as a home had them, and a learner with nothing in progress but ten courses waiting should see more than one of them.
5. **"Try next" on Home.** One draft cut it. Answer: keep it, and only when the learner has no course of their own waiting. The owner liked recommended things on a home page, the map promises a newcomer two presses from Home to a new course, and the Library no longer shows courses the person does not have, so this row is now the one place a newcomer sees that Syntax holds more.
6. **No count of days in a row.** The map puts "3 days in a row" under the greeting, and two drafts kept it. Answer: not on Home. It does not change what the learner presses, a line that appears on some days and not others makes the page look different for no reason the learner chose, and You has the full picture. If the owner wants it, it returns as the quiet line under the greeting, where room is already kept.
7. **"Welcome back" for a person who arrived a minute ago.** One draft wrote "Welcome to Syntax" on the first day, because the person has not come back. Answer: "Welcome back", always. The owner said not to change it, Welcome has already said hello, and by the time Home shows they have been into a lesson and come back out.
8. **No way from the lead to the Course page.** One draft put "See all 16 lessons" under it. Answer: leave it off. It is a second target beside the page's main thing, and the Library is one press away. If review finds a learner wants the lesson list from Home often, the fallback is that one quiet line under the lead, outside it.
9. **What Sema does here.** Answer: glances once at the lead, rests with eyes on it, blinks, reacts to a poke, never speaks. If Sema cannot be aimed when delivered, Sema faces the page and holds still. The place does not change. *Depends on the Sema work, which is separate.*
10. **Which lesson is "next" when two courses were used on one day.** Answer: the one opened last.
11. **When a person who signs in on a second device is shown Home and not Welcome.** That is Welcome's file to settle. Home's rule covers them either way (part 7.2).
12. **Not yet decided elsewhere:** which courses "Try next" shows and who chooses them, whether a course's lessons are kept on the device, and what it means for a course to be turned off.
