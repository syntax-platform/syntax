# v3 redesign, designer O

Written 2026-12-14 by designer O, for the critique round with the other designer. Built on `plan/design/v3/EXPERIENCE.md` (branch `design/v3`) and the owner's later words of 12-14, which win where they differ (they are listed in section 0). Home is mine outright, so it is the most complete section.

Names: **Study Academy** is the demo school, **Teacher A**, **Teacher B**, **Teacher C** are teachers, **Friend A** is a friend, **Student A** made a community class. The student in every walk is **Sam**, 15, Grade 10, whose math teacher posted a trigonometry practice assignment due before Friday's test.

---

## 0. What changed since EXPERIENCE.md (so a builder knows which wins)

| Topic | EXPERIENCE.md said | The owner since said | This design |
|---|---|---|---|
| Others | Others bubble and pocket | Renamed **Installed**; no Others pocket on the school tab | Installed bubble only |
| Courses | "courses" | Screens say **lessons** | Lessons everywhere; a group of lessons a maker put together is a **Bundle** |
| Starter lessons | Not in EXPERIENCE | Only in the On My Own flow | Only On My Own |
| School tab | Pockets with carousels | Google Classroom class tiles; Stream first | Class tiles, Stream first (the Stream layout is liked, kept and tidied) |
| Accolades | An icon on the school bar | ONE button; cards per class and topic; flip; "class pockets" | One button with a count; pockets live inside Accolades |
| Welcome scenes | Graph, question, card | Use the owner's graph; trigonometry the school teaches now | One unit circle, three beats |
| Mode question | Two equal tiles, "How Do You Want to Learn?" | Text weird, tiles terrible, With My School is Recommended | The question is removed; see 2.3 |

---

## 1. Walking the live preview as Sam

Walked on 2026-12-14 at 1440 by 900 and 390 by 844, every state from the States tool plus clicking through each path. What follows is what Sam would feel, in order. Numbers are measured from the page.

### 1a. Sam arrives from Teacher A's class link

Teacher A pasted the link in the class group chat with "practice before Friday".

1. **The link opens straight on "Your Grade".** Sam never saw what Syntax is, never saw the school, never saw the circle join land (it already played or was skipped while the page loaded). The only sign of the school is "Study Academy" in 16 px blue above the heading. *Hesitation: "Is this the thing my teacher sent? Where's the trig?"*
2. **Nothing says Teacher A sent it.** The link was for Math with Teacher A, yet Sam is asked their grade as if nobody knew. *Not trusting: a teacher's link that still asks questions feels like a random sign-up.*
3. **Grade 9 to 12 as four 275 by 186 tiles** with "GRADE" in small caps and a big number. Fine, but there is no Back on this step (school path), so a misclick on Grade 11 is fixed only on the next screen with Back.
4. **"Your Classes": three of four are already ticked** and turn dark grey with white text. The teacher's name under each becomes dark grey on dark grey and disappears. The teacher's picture is about 12 px on desk. "3 selected" sits alone in 12 px at the far bottom left, 800 px from the Done button. *Misclick risk: Sam presses Math to "open" it and unticks it instead. Bored: the bars look like a settings list.*
5. **"Start With a Few Lessons?"** shows Counting, Orbits and Circuits. None is trigonometry. *Confusion: "Do I need these for Friday?" The owner already said: no starter lessons in the school flow.*
6. **"All Set. Study Academy is on your tab bar."** with a tab bar picture that still says **Others**. A green tick pixel icon over Sema. *Flat ending: nothing says the school is official, nothing points at the trig assignment.*
7. **Start Learning lands on Home**, not on the assignment. Sam has to find the school tab, then Math, then the post. Three presses to reach what the link promised.

### 1b. Sam arrives from Friend A's link

1. **"Friend A Shared a Lesson Set"** at 50 px over two lines, a quote, and a Circuits card. "Lesson Set" is a word nobody uses. The friend's picture is 64 px, fine.
2. **No account step at all.** Start First Lesson drops Sam into a doorbell question inside a lesson. Syntax is supposed to be account only. *Not trusting later: progress from this lesson has nowhere to go.*
3. **After the lesson nothing asks about school.** Sam's class is on Syntax too, but the friend path never mentions it.
4. **"Go to Home"** top right is the only other choice; Home then has the one installed lesson and five sample lessons Sam did not ask for.

### 1c. Sam types the address

1. **Sign-in screen**, then the welcome. Scene 1: "Move It and See" with a line `y = 1.2x` and **minus and plus buttons**. It is not the owner's graph: no handle that grows, no spring, no snaps. Sam presses plus a few times. *Bored: it is a slope, not the trig they are revising.*
2. Scene 2: "Three choices, 2 paths each. How many routes?" (6, 8, 12). *Unrelated to anything Sam is doing this week.*
3. Scene 3: "Earn Your Cards" with the Circuits card, which the owner said is not good, and pressing it shows no back.
4. The scene dots are 11 px and the **Next button is at the far bottom right**, 500 px from the scene. Skip is a 64 by 44 key at the top right.
5. **"How Do You Want to Learn?"** with two 568 by 328 tiles whose previews still say "Others" and "Foundations of Math". Neither is marked Recommended. **Continue is greyed** until a tile is chosen, and the greyed bar does not say why.
6. **"Join Your School"**: the search field is 34 px tall (too thin for the main control of the page). Typing a wrong name shows "Can't find it? Ask your teacher for your class link." and **Learn On My Own Instead twice** (once in the page, once in the bar).
7. **Study Academy** is a 570 by 224 tile with a 42 px crest and "Riverside". Nothing says it is official. *Not trusting: "Example Tutoring" looks exactly as real.*
8. The circle join plays, then the same grade, classes, starter and All Set steps as 1a.

### 1d. After onboarding (all three)

- **Home, new account:** "Welcome, Ada", a "Your Progress" card with an empty ring and "0 lessons", "Start Learning by Doing" with Add a Lesson and Join Your School, and a **Start With a Lesson** shelf of five samples. The owner said Try Next must be empty for a new account; this shelf is the same thing under another name. Three things compete; Sam does not know which is "the" thing.
- **School tab:** the class tiles are the best screen in the preview (banner in the class colour, code, teacher picture, latest post). Problems: the latest post is cut after two lines, "2 of 3 Done" is a 50 px bar, "Updated" is 10 px blue text, Computing Club looks as official as Math. **Accolades 2/8** and **Add a Class** sit side by side at the same weight.
- **Class Stream:** liked by the owner, and it reads well. Problems: the Math header is a 56 px blue bar with a tiny code chip, "Teacher A · Grade 10" in 11 px; on a phone "MTH-10A" wraps and "Teacher A" wraps under the picture. The Stream and Classwork switch is small and grey.
- **Classwork:** a topic chip row, rows with "Due Friday · Posted Today", Hide Completed at the right, Archived Work at the bottom. Good bones; the rows are thin (48 px) and the due date is the quietest text on the row although it is the thing Sam cares about.
- **Installed:** the left rail is a column of 32 px chips with counts ("Math 2"), headed "SUBJECTS" and "BUNDLES" in 9 px caps. "Study Kit for Friday's Math Test" wraps in a 128 px wide button and has no maker on it. On the right: filter chips All, In Progress, Not Started, Finished, a sort menu, and two columns of 48 px rows. Finished lessons sit among unfinished ones. On a phone the rail becomes a sideways chip row that hides the bundles off screen. *Sam would never find the study kit.*
- **Accolades:** a centred sheet, "2 of 8 Earned", "Click any card to flip", rows per subject with arrows. The cards are good; the back is empty.

---

## 2. Onboarding

### 2.0 Rules for every onboarding screen

- **One stage, one column, one button.** Content is centred in a 640 px column on a desk (100% minus 24 px sides on a phone). The main 3D button sits directly **under the content**, not in a bar at the bottom of the window: the eye never travels. On a phone it sits at the bottom, above the safe area, because the thumb is there.
- **Top row, always the same:** Back (a quiet 3D key, 44 px) on the left from the second screen on; a thin progress line in the middle (4 px, 160 px wide); nothing on the right except on the welcome beats, where **Skip** is quiet text, not a key.
- **Sema is a character, not a sticker.** 120 px on a desk, 88 px on a phone, beside the heading on the left of the column. Sema reacts to each press (lean, blink, hop). Sema never talks in a bubble.
- **Heading 40 px desk / 30 px phone, weight 700. At most one line of subtext, 17 px, and most screens have none.** A line of subtext must say something the screen does not already show, or it is cut.
- **Steps slide** 34 px sideways with a fade over 260 ms, `cubic-bezier(.22,1,.36,1)`; Back slides the other way. A phone also swipes.
- **Nothing preselected the student did not choose,** except what the arriving link already said.
- **Every path ends in the same place in its kind:** where the link was pointing. A class link ends inside that class's Stream on the teacher's post. A friend link ends inside the shared lesson. A plain visit ends on Home.

### 2.1 The welcome: one unit circle, three beats (plain visit and friend path)

**Job:** in 30 seconds show what Syntax feels like, using the exact thing Sam is revising this week.

It is **one** stage that changes, not three slides. The unit circle stays on screen the whole time; only the line under it and what the circle asks of you change. It is built with the owner's graph parts (`src/site/lesson/graph/`): the handle sizes from `HANDLE_METRICS` (5 px dot in a 20 px disc that swells under the finger), `useHandlePhysics` (spring that settles and stops), and the three sounds `drag-started`, `grid-snap`, `drag-released`. The circle is the component from `plan/design/components/unit-circle.md`, in its smallest form. The slope graph with plus and minus is removed from onboarding.

Layout on a desk: circle 360 px on the left of the column, Sema and the heading on the right. On a phone: heading and Sema on top, circle 300 px, button under it.

**Beat 1. "Drag the Point"**
- The circle with a point at 0°, the teal cosine leg and orange sine leg, the angle readout big beside it: `0°`, `sin 0`, `cos 1`.
- A soft pulse on the handle until first touched (stops forever once touched).
- Dragging anywhere around the circle turns the point; it snaps every 15° with the snap sound, and special angles give the brighter two-note tick and an **Exact** badge (`sin 30° = 1/2`).
- After the first drag the button appears under the circle: **Next**. Before that, the button is not greyed, it is simply absent, and Skip is there.
- Sema leans with the point.

**Beat 2. "Find It Yourself"**
- The same circle. The heading changes; the question appears under it in 20 px: **Where is sine 1/2?**
- Sam drags and presses **Check**. Any right answer (30° or 150°) turns the shelf green, a ring bursts from the point, Sema hops. A wrong answer draws the dashed hint line at height 1/2, which crosses the circle at both answers; the button becomes **Try Again**.
- After right: a small line "There are two. Find the other?" and the button **Next**. Finding the second gives a second burst. Optional.

**Beat 3. "Earn the Card"**
- The circle shrinks and slides into the face of an **official card** (see 6.2): the card is the Unit Circle lesson's own card, pixel art of the circle with the point, its name "The Unit Circle", and the **Official Syntax** seal in the corner.
- The card turns once on its own to show its back for a second (three facts, the seal), then settles front up with the holo shine.
- Heading: **Earn the Card**. No subtext. The button: **Next** (on the friend path this beat is skipped, see 2.4).

Skip at any beat goes to 2.3. Reduced motion: no burst, no spin, the card is shown front up with a "Flip" key.

### 2.2 Arriving from a teacher's class link (the school path)

A class link carries: school, class, teacher, grade. A school-only link (from the school's own page) carries only the school; then steps 3 and 4 below appear.

**Screen 1. The invitation.** Job: make Sam trust it and press one button.
- Sign-in comes first as it does today (account only); the invitation is the first thing after it. On the sign-in screen itself a strip above the form says "Study Academy · Math with Teacher A" with the crest, so Sam knows the link worked before typing.
- Top to bottom, centred:
  1. The school crest, **96 px**, in a soft ring of the school colour. Under it the **Official School** badge: a check in a filled circle and the words, 15 px, in the school colour. (Official means Syntax checked the school.)
  2. **Study Academy**, 40 px.
  3. A **class tile**, 440 px wide, exactly the tile Sam will see on the school tab (section 4.1): banner in Math's colour with "Math" 24 px, "Grade 10", the teacher's picture 56 px overlapping the banner's edge, "Teacher A" with the check.
  4. Under the tile, the teacher's newest post as a single quote line, 17 px: "Trig practice before Friday's test." (the post title, not its body).
  5. The button: **Join Math**. Under it, quiet text button: **Not My Class**.
- Sema sits to the left of the crest, looking at it.
- No grade question, no class list, no mode question: the link said all of it.
- **Not My Class** opens the school's classes for that grade (screen 3) with nothing ticked.

**Screen 2. The circle join.** Pressing Join Math plays the circle join: the crest grows into a ring that closes around Sema with a soft click (the existing `CircleJoin`, kept). While the ring closes, the class tile slides under Sema and **stamps** into a small pocket shape labelled Math. 1.4 s in all. No button; it moves on by itself.

**Screen 3. "Your Other Classes"** (only on a school-only link or after Not My Class, and as an optional step on the class link). Job: add the rest in one look.
- Heading **Your Other Classes**, no subtext.
- The grade's classes as **class tiles** in a two-column grid (one column on a phone), the same tile as the school tab, 300 px wide, 168 px tall: banner in the class colour with the name 22 px, teacher picture **56 px**, teacher name 15 px. Official classes first; a community class (made by a student) shows the community symbol and "Made by Student A" instead of the check, and comes after a thin divider.
- Pressing a tile ticks it: the tile gets a 3 px ring in its own colour and a 28 px check badge on the banner's top right. The tile **does not change fill**, so text never disappears. Pressing again unticks.
- On the class link, Math is shown first, already ticked, with "Joined" in place of the check badge; it cannot be unticked here.
- Button: **Done** if any are ticked besides the link's class, else **Skip for Now**. The label tells the state; it is never greyed.

**Screen 4. Grade** appears only on a school-only link, before screen 3: the grades as 3D keys in one row, 120 by 120 px, number 44 px, "Grade" 13 px above it. One press moves on. The grade a class link carried is never asked.

**Screen 5. The ending.** See 2.6.

### 2.3 Typing the address (the general path)

After the welcome (2.1):

**Screen A. "Find Your School"** (replaces "How Do You Want to Learn?")

The mode question is removed. Asking "how do you want to learn" makes a 15 year old think about learning styles. What Sam actually knows is whether their school uses Syntax, and the answer shows itself when they search. So the mode is chosen by **what Sam does**, not by answering a question.

- Heading **Find Your School**, Sema beside it.
- Directly under it, **the With My School tile**, 640 px wide (full width on a phone), the 3D tile look, with a **Recommended** pill in its top left corner (13 px, filled, the accent colour). Inside the tile: the search field itself, 56 px tall, 20 px text, placeholder "School Name", focused on arrival on a desk (not on a phone, so the keyboard does not cover the tile). Under the field, inside the tile, a slim moving preview of the school tab (class tiles with teachers' faces sliding in), 120 px tall, which fades out as soon as Sam types.
- Under that tile, 24 px gap, **the On My Own key**: a smaller 3D key, 640 by 72 px, a book glyph, "On My Own" 18 px, and one line "Learn anything at your own pace" 14 px. It is clearly the second choice by size, never hidden.
- Typing shows results **inside the With My School tile**, under the field: each school a 3D row 72 px tall, crest 48 px, name 18 px, town 14 px, and the **Official** badge on official schools. Official schools first. At most five; more with "Show More".
- No match: one line inside the tile "No school by that name yet. Your teacher's link adds you in one step." and nothing else. On My Own stays below as it always is; it is never repeated.
- Pressing a school: the tile's row lifts, the crest flies to the centre and the circle join plays (2.2 screen 2), then grade (2.2 screen 4), then classes (2.2 screen 3, nothing preselected), then the ending.
- Pressing On My Own: goes to "Pick a Few Lessons" (2.5).
- The quiet line "You can change this any time in Settings" is removed. Settings is where people look anyway.

### 2.4 Arriving from a friend's link (the friend path)

A friend link carries: the friend, and one lesson or bundle they shared.

**Screen 1. The share.** Before sign-in, on the sign-in screen, the strip above the form shows Friend A's picture (32 px) and "Friend A sent you The Unit Circle". After sign-in:
- Friend A's picture 72 px, and under it **Friend A Sent You a Lesson**, 36 px. If the friend wrote a note it shows as one line in quotes, 17 px. If not, nothing.
- The **lesson's card**, front up, 260 px wide, tilting under the pointer, with the Official seal if it is an official lesson or "Made by Friend A" if the friend made it (with "Made With AI" when it was).
- The button **Start the Lesson**. Quiet text under it: **See What Syntax Is First**, which plays the welcome (2.1, beats 1 and 2 only) and comes back here.
- The share skips the welcome by default: the friend's lesson is the welcome.

**Screen 2. The lesson itself** (the real lesson player). The lesson is installed when Start is pressed.

**Screen 3. After the lesson** (or when Sam closes it): one screen, **Does Your School Use Syntax?**, Sema beside it. The With My School tile with its search (as 2.3, Recommended) and under it a key **Not Now**. Not Now sets On My Own and goes to Home with the friend's lesson as Next Up. Finding a school continues 2.2 from the circle join. This is the one moment the friend path pushes the school: after Sam has had a good minute, not before.

### 2.5 "Pick a Few Lessons" (On My Own only)

- Heading **Pick a Few Lessons**. No subtext.
- Six lessons as **3D lesson keys** (not cards; cards are earned), three columns on a desk, two on a phone: pixel picture 96 px tall on top, name 17 px, subject 13 px. The Unit Circle first.
- Pressing a key ticks it (ring and check badge, same as class tiles).
- Button: **Add These** when one or more is ticked, **Skip** when none. Never greyed.

### 2.6 The ending, for every path

**Job:** feel finished, see that this is official, and land where the link pointed.

One animation, 2.2 s, then it moves on by itself (a **Go** key is shown after 0.8 s for anyone who wants to skip ahead).
1. The column clears. Sema, at 140 px, stands in the middle.
2. **The seal.** A round seal, 120 px, rolls in and stamps beside Sema with a short thump and a ring of dust: for a school, the school's crest inside a ring that reads **STUDY ACADEMY · OFFICIAL SCHOOL ON SYNTAX**; for On My Own and the friend path, the Syntax mark inside a ring that reads **OFFICIAL SYNTAX LESSONS**. The seal is the same seal that sits on official cards, so Sam learns to read it.
3. **The tab bar builds itself** at the top of the screen, tab by tab: Home, then the school tab with its crest (or Library), then the Installed bubble. The same tab bar that will be there a second later, in the same place, so the stage does not cut: it **becomes** the app.
4. The column fades and the page the link pointed to slides up under the tab bar:
   - Class link: **Math's Stream**, the teacher's trig post at the top with a soft glow for 2 s.
   - General path with a school: **Home**, whose Next Up is the newest assignment from the classes just joined.
   - On My Own: Home, whose Next Up is the first lesson picked (or the empty first step if none, 3.2).
   - Friend path: Home with the friend's lesson as Next Up (they have already tried it).

Heading during the ending: **You're In**, 40 px, under Sema. No subtext.

### 2.7 Three ways a student gets onboarding wrong

| Mistake | How this design prevents it |
|---|---|
| Joins the wrong class, or unticks the one the teacher meant | The class link joins its class directly with its tile shown; the linked class cannot be unticked in onboarding; ticks are rings that keep text readable, and pressing a tile never opens anything |
| Picks On My Own by accident and never sees their school | With My School is the big tile with Recommended and the search already inside it; On My Own is visibly smaller; the friend path asks about school once after the lesson; Settings changes mode later |
| Gets lost in steps and quits | At most four screens on any path (class link: invitation, join, other classes, ending); the button always sits under the content; no greyed buttons, labels say what will happen; the ending lands on what the link promised |

### 2.8 Phone layout

All of the above in one column. The welcome circle sizes itself to the screen height so the button stays on screen without scrolling. Class tiles one per row, full width, 140 px tall. Back is the top left key; swiping right also goes back. The search field is not focused on arrival.

---

## 3. Home (owned by designer O)

### 3.0 What Home is for

Home answers one question: **"What do I do now?"** The answer is one thing, big. Everything else on Home is there to answer the second question a student actually has, **"Is anything due?"**, and the third, **"How am I doing?"**. Nothing on Home is for browsing; browsing is Installed and the community site.

Home stays the **Board** the owner approved: raised tiles on a grid that fits one desk screen without scrolling (sizes shrink within set limits, then it scrolls), with "Welcome Back" the owner loves.

### 3.1 The grid (desk, 1280 to 1600 wide)

A 12 column grid, 1120 px max width, 24 px gaps, centred. Rows fit the window height between 640 and 900 px; below 640 the page scrolls.

```
+-------------------------+---------------------------------------------+
| WELCOME (4 col)         |                                             |
| Sema 88 + name          |   NEXT UP (8 col, 2 rows tall)               |
+-------------------------+                                             |
| DUE SOON (4 col)        |                                             |
|                         |                                             |
+-------------------------+---------------------------------------------+
| YOUR PROGRESS (4 col)   | TRY NEXT (8 col), only if there is any       |
+-------------------------+---------------------------------------------+
```

Phone (one column, scrolls): Welcome, Next Up, Due Soon, Try Next, Your Progress.

### 3.2 State 1: a new account with nothing (no school, no lessons)

Happens when someone skipped everything, or left their only class and removed every lesson.

**Job:** one required first step, nothing else.

- The tab bar (Home, Library, Profile).
- One tile, centred, 640 px wide, 3D but not pressable as a whole:
  - Sema 120 px on the left, doing the small hop on arrival.
  - **Welcome, Sam** 36 px.
  - Two big 3D keys side by side (stacked on a phone), each 280 by 120 px:
    - **Join Your School** with a crest outline glyph 40 px, and the **Recommended** pill.
    - **Pick Some Lessons** with a lesson glyph 40 px.
- Nothing else. No empty progress ring (a ring of 0 tells a new person they are failing), no Try Next, no sample shelf.
- Join Your School opens the same Find Your School sheet as onboarding 2.3 (a centred sheet on a desk, a swipe-up sheet on a phone), ending in the circle join and the classes step. Pick Some Lessons opens the 2.5 picker in a sheet.
- When the first thing arrives, the tile folds away (scale 0.96, fade, 240 ms) and the full board grows in (tiles rise 12 px with a 40 ms stagger).

### 3.3 State 2: first visit (just finished onboarding)

Joined Math, Science and English; nothing started.

- **Welcome** tile: Sema 88 px hopping in, **Welcome, Sam** (not "Welcome Back" on the very first visit), and under it the school crest 20 px and "Study Academy" 14 px. No sentence.
- **Next Up** tile (8 columns, two rows): the newest assignment: Teacher A's **Trig Practice** with the Unit Circle lesson's pixel art filling the right half, title 36 px, under it the line "Math · Teacher A" with the teacher's face 24 px, and the **due chip** "Due Friday" in amber. At the bottom, the lesson's steps as segments (0 of 5 filled). The whole tile is the button; there is no Continue key inside it (owner: "Why is there a Continue button?"). Hovering underlines the title (the owner's own detail) and lifts the tile 2 px; pressing pushes it in 4 px.
- **Due Soon** tile: up to three rows, each a 3D row 56 px: the class colour bar on the left, lesson name 16 px, class name 13 px, and the due day on the right in 14 px ("Fri", "Mon"). Sorted by due date. Pressing a row opens the lesson. If there are more: "See All" in the tile's corner opens the school tab. If nothing is due: the tile shows "Nothing due" in 15 px with a small check, and nothing else.
- **Your Progress** tile: on the very first visit it shows each joined class as a row with its colour and **0%**, no ring. It does not show a big empty zero.
- **Try Next** is not shown (nothing installed by Sam yet). Next Up grows to fill its space (three rows).

### 3.4 State 3: with lessons (the everyday Home)

- **Welcome** tile: **Welcome Back, Sam** with Sema; under it one fact that is true today, chosen by this order: "2 due this week", "Halfway through Trig Practice", "Nothing due". 15 px. This replaces the generic "Pick up where you left off".
- **Next Up**: how it is chosen, in order:
  1. An assignment due in the next 3 days that is not finished, soonest first.
  2. The lesson Sam last opened and did not finish.
  3. The newest assignment not started.
  4. The next lesson in the bundle Sam opened most recently.
  5. A lesson Sam installed and has not started.
  If none: Next Up becomes the "All Done" tile (3.5).
  The tile shows: the lesson art, eyebrow **Next Up** 13 px, the lesson title 36 px, "Lesson 2 of 5 · Math · Teacher A" 15 px, the step segments with the current one pulsing softly, and the due chip when there is one. Pressing opens the lesson at the step Sam left; the tab bar pops the lesson bubble out of the place the lesson belongs (section 7).
- **Due Soon**: as 3.3. A lesson already in Next Up is not repeated here.
- **Your Progress** (owner: percentages per topic; show finished; some interaction to show all): one row per topic or class with its colour, name and a **percentage ring 32 px** (rings that close cleanly; a 100% ring gets a small star). Up to four rows; pressing the tile's corner "All" flips the tile in place (the card flip, 400 ms) to show every topic with finished and unfinished lessons as dots. Pressing a row opens that class or Installed filtered to that topic.
- **Try Next**: only lessons Sam has installed or been assigned and has **not started**, as 3D lesson keys (pixel art 120 px tall, name 15 px), up to four in a row. Never samples. If there are none, the tile is not shown and Your Progress widens to the full row.

### 3.5 Other states

- **All Done** (everything finished): Next Up becomes a calm tile: Sema sitting, **All Caught Up** 32 px, and one key **Open Accolades** (to look at what you earned). Due Soon shows "Nothing due".
- **Loading**: skeleton tiles in the same grid, the shimmer 1.6 s, no layout jump when content arrives.
- **Lesson did not load**: the Next Up tile turns amber at its edge, "This lesson didn't load" 17 px and **Try Again**. The rest of Home works.
- **Offline**: a small chip under the tab bar "Offline. Your progress is saved." Lessons that need a connection show it on their key.

### 3.6 Home: three ways a student gets it wrong

| Mistake | Prevention |
|---|---|
| Opens a lesson that is not due while the assignment due tomorrow waits | Next Up's order puts anything due in 3 days first; Due Soon sits right beside it with days on the right edge |
| Thinks a new account is broken or "behind" | No empty rings, no zeros, no sample shelves; one tile, two choices |
| Presses the wrong part of a tile (the art, the progress bar) and nothing happens | The whole Next Up tile is the button; every row in Due Soon and Try Next is a 3D key; nothing that looks raised is dead |

### 3.7 Home motion

- Arriving on Home: Sema hops once (8 px, 320 ms); tiles do not animate on every visit, only the first visit of the day.
- Next Up changing (after finishing a lesson): the old title slides up and out, the new one slides in from below (the existing title stage), 280 ms.
- Phone: tiles stack; Next Up is the first thing under Welcome and is 280 px tall.

---

## 4. The school tab

### 4.1 The school page

**Job:** get Sam into a class in one press.

Top to bottom:
1. **The school bar**, sticky: crest **56 px**, **Study Academy** 28 px, and the **Official School** badge (check in a circle, 13 px, beside the name; pointing at it or pressing it says "Official. Checked by Syntax."). Under the name: "Grade 10" 14 px. The town is removed (nobody needs their own town). At the right: **Add a Class**, a 3D key with a plus, and the **Accolades** button (6.1), which is one key.
2. **Pinned classes**, then the rest in the order they were added, as **class tiles** in a grid of three columns (two at 900 px, one on a phone). Each tile, 340 by 220 px:
   - **Banner** 96 px tall in the class colour, with the class's line art faintly behind; the class name 26 px white; under it the grade 14 px. The class code ("MTH-10A") is not on the tile (it lives in the class's three dots as Copy Class Link); it is a teacher's word, not a student's.
   - **Teacher picture 64 px**, a white ring, overlapping the banner's bottom right edge, the way Google Classroom does it.
   - Under the banner: **Teacher A** 16 px with the official check, or for a community class the community symbol and "Made by Student A".
   - **The latest post** as one line, 15 px, ending with an ellipsis, and its time "Today" 13 px.
   - At the bottom edge: **Due Friday** in amber when something is due within the week; otherwise nothing.
   - A small dot on the banner's top left when there is something new since Sam last opened the class.
   - The three dots (Pin, Copy Class Link, Leave) on the banner top right, 32 px.
   - Pressing the tile anywhere else opens the class at its Stream. The tile grows into the class header (shared element), 320 ms.
3. **Past Classes**, a closed 3D folder key at the bottom: "Past Classes". Pressing opens downward into the same tiles, greyed slightly, each with "Last Year" or "No Longer Used". Opening a past class works exactly like a current one.

Empty (school joined, no classes): Sema and **No Classes Yet** 24 px and the **Add a Class** key. No subtext.

### 4.2 Inside a class: the header

- The banner as on the tile but wide: 140 px tall on a desk, the class name 36 px, grade 15 px, the teacher picture 72 px on the right edge with **Teacher A** and the check under it. A community class: "Made by Student A" with the symbol, and "Not checked by your school" when pressed.
- Back arrow (a 3D key 44 px) on the banner's left. Three dots on the right (Pin, Copy Class Link, Edit This Class, Leave).
- **Update** appears only when the class's maker changed it since Sam last opened it: a 3D key "Update" with a dot.
- Under the banner, centred, the switch **Stream | Classwork**: the Profile-style small centred tabs, 40 px tall, **Stream first and default**.
- Sticky behaviour: when scrolled, the banner shrinks to a 64 px bar (name 20 px, teacher picture 36 px), the switch stays under it.

### 4.3 Stream

The owner likes this layout; keep it and fix what gets in the way.

- One column, 680 px wide.
- **Newest first.** Each post a card: teacher picture 40 px, **Teacher A** 15 px bold, time 13 px; the post text 16 px, up to four lines then "More"; the lessons attached as 3D lesson rows inside the post (pixel art 48 px, name 16 px, steps 13 px, and on the right a state: **Start**, **Continue** with a ring, or **Done** with a check). A post whose lessons are all done gets a calm green "Done" chip at its top right; the card does not grey out (Sam may want to reread it).
- A post with a due date shows **Due Friday** in amber next to the time.
- Nothing else in the Stream: no comments, no likes, no counts.
- Empty: "Nothing posted yet." 16 px, centred, and Sema sitting.

### 4.4 Classwork

**Job:** find any piece of work, see what's due, and not be bothered by what is finished.

- A sort control at the top left: a 3D key "Sort: Due Date" that opens a small sheet (Due Date, Topic, Newest). Default **Due Date**.
- A topic filter at the top right: a 3D key "All Topics" that opens a sheet of the class's topics. Not a chip row (the owner disliked chip walls).
- The list: 3D rows 64 px tall: pixel art 44 px, lesson name 16 px, topic 13 px, on the right the due chip (amber within 3 days, grey after) and the state (Start / ring / check).
- **Finished** lessons are not in the list. They collect in a closed folder at the bottom: **Finished** (a 3D folder key). Opening it shows them, calmer, each with "Review" on the right.
- **Archived** (old items the teacher archived): a second closed folder under Finished, **Archived**.
- Sorted by topic: headings 18 px with the topic name, rows under each.
- Empty: "No classwork yet." centred.

### 4.5 Past Classes

As 4.1 point 3. A past class opens normally; its header says "Last Year" in place of the grade; Update and Edit are hidden; Leave becomes Remove.

### 4.6 School tab: three ways a student gets it wrong

| Mistake | Prevention |
|---|---|
| Opens the community class thinking it is the teacher's | Community classes say "Made by Student A" with the symbol where the teacher's name would be, and the school's official check never appears on them |
| Misses the assignment because it is buried in Stream posts | The tile shows "Due Friday"; Home's Due Soon lists it; Classwork sorts by due date by default |
| Redoes finished work or can't find it again | Finished folds into its own folder in Classwork; in Stream it is marked Done but stays readable |

### 4.7 Phone

Class tiles one per row, banner 88 px, teacher picture 56 px. The class banner becomes 112 px and shrinks to 56 px on scroll. The class code is never on screen, so nothing wraps. Stream and Classwork fill the width with 16 px sides.

---

## 5. Installed

### 5.0 What Installed is for

The lessons Sam added outside classes: lessons a friend sent, bundles someone made (a study kit for Friday), lessons Sam's AI made. **Job: open the right group, then the right lesson, without reading much.**

### 5.1 Layout (desk)

Two panes, each scrolling on its own.
- **Left pane, 320 px wide**: the groups.
- **Right pane, the rest, up to 760 px**: the open group.
- Top of the page: the title **Installed** 28 px on the left; on the right the search icon (opens into a compact "Search Installed" field in place) and **Add a Lesson** (3D key). The Accolades key is not here (it lives on the school page or Library and Profile; one place each, see 6.1). The Installed / All Lessons switch stays only in With My School mode, as the owner ruled.

### 5.2 The left pane: groups as real, separated tiles

The owner: "a real something you scroll, and they're wide and separated... I could scroll it and I really can click on it prominently."

- Each group is a **3D tile 288 by 80 px**, with **12 px gaps** between tiles (they are separate objects, not a list):
  - an icon well 48 px on the left (the group's art: a bundle shows its cover pixel art, a subject its glyph in its colour);
  - the name 17 px, one line, ending in an ellipsis only past 22 characters;
  - a second line 13 px that says **who made it**, with the maker's face **24 px**: "Teacher A" with the check for an official teacher, "Syntax" with the seal for official Syntax lessons, "Friend A", or "You, with AI".
  - a progress ring 28 px on the right (how much of the group is finished).
- The selected tile is pressed in and outlined 2 px in the accent colour.
- Order, with a 13 px section label above each part (Title Case, not caps): **Bundles** first (they are why this page exists), then **By Subject** (Math, Science...), then **Everything** last. Bundles sort by most recently opened.
- The pane scrolls on its own with **two round 3D arrow keys** (36 px) at its top and bottom edges, shown only when there is more in that direction, and a soft fade at those edges. The mouse wheel over the pane scrolls only the pane.
- The first group selected on arrival is the most recently opened bundle; else Everything.

### 5.3 The right pane: one group

Top to bottom:
1. **The group header**, a tile 160 px tall:
   - Cover art 120 px square on the left (bundle art, or the subject glyph large).
   - Name 28 px.
   - **Made by**: the maker's face **40 px**, the name 16 px, and the standing: **Official** (check, for a teacher at an official school or Syntax), **Community** (symbol, anyone else), and **Made With AI** (a small plain chip, words only, no sparkle) when an AI made it.
   - A primary 3D key: **Start** / **Continue** (opens the group's next unfinished lesson).
   - The three dots: Rename (only your own), Remove From Installed, and for a bundle Sam made: Edit in Create.
2. **To Do**: the unfinished lessons as 3D rows 72 px: pixel art 52 px, name 17 px, "4 steps" or the step segments if started, and on the right Start or a ring.
3. **Finished**: a closed folder key at the bottom, **Finished**. Finished lessons go here and never sit among the unfinished ones (the owner: you do not redo a finished lesson). Opening the folder shows them as calm rows with **Review** and the earned card's small thumbnail (pressing the thumbnail opens Accolades on that card).

No filter chips, no sort menu: a group is small. Search covers the rest.

### 5.4 Lessons made with AI

The owner: a lesson made with AI may not match what you imagined.
- A lesson or bundle made with AI shows **Made With AI** on its header and the face of whoever asked for it.
- Before its first open, the row's key says **Preview** instead of Start: it opens the lesson's first step in a sheet with two keys under it, **Start Lesson** and **Not What I Wanted**. Not What I Wanted offers **Remove** and, when Sam made it, **Change It in Create** (opens Syntax Create on that lesson). Nothing is lost by trying.
- After a lesson from AI is finished, its finished row shows a small question "Was this right?" with two keys (a check and a cross). The answer goes back to the maker in Create. One question, once.

### 5.5 Empty states

- **Nothing installed**: Sema, **Nothing Installed Yet** 24 px, and two keys: **Add a Lesson** and, in With My School mode, **See All Lessons**. No subtext.
- **A group with everything finished**: To Do is replaced by Sema with a check and "All finished", and the Finished folder is open.
- **Search with no result**: "Nothing called that." and **Clear Search**.

### 5.6 Phone

The left pane becomes a **horizontal strip of the same tiles** at the top, 240 by 72 px each, snapping one by one, with the edge of the next tile showing (so it is obvious it scrolls). Under it the right pane. The header's cover art shrinks to 72 px. The owner liked the phone Library swipe-down; keep it.

### 5.7 Installed: three ways a student gets it wrong

| Mistake | Prevention |
|---|---|
| Can't find the study kit for Friday | Bundles are first, as big separate tiles, with the maker's face; the last opened bundle is selected on arrival; Home's Next Up also points into it |
| Trusts a community or AI lesson as if the teacher made it | "Made by" with face and standing on every tile and header; "Made With AI" in words; Official only where checked |
| Starts a finished lesson again, or loses one in a long list | Finished lessons fold into Finished; the primary key always opens the next unfinished one |

---

## 6. Accolades

### 6.1 One button

- One 3D key, 44 px tall: the card glyph (a small card with a shine line, no sparkle) and the number earned, "3". No words on a desk where space is short; the word **Accolades** shows on hover and to screen readers. No second layer, no stacked keys.
- Where it lives: the school bar (With My School), the Library title row (On My Own), and Profile. Never on Installed (one place per page).
- When a new card is earned, the key gets a dot until Accolades is opened.

### 6.2 The card

The card is the reward for finishing a lesson. It is always 5 by 7.

**Front** (exists today in `HoloCard`): the lesson's pixel scene, its name, its subject, and in the corner the seal: the round **Official Syntax** seal for official lessons, the school's crest seal for lessons from an official school's class, or the maker's face in a ring for community lessons. Earned cards shine (the holo) and tilt; a finished-with-every-step-right card gets the stronger foil.

**Back** (new; today it is empty):
- A pattern of the subject's colour in a fine pixel grid, the Syntax mark small in the middle top.
- **The Unit Circle** 20 px.
- **Three facts**, each one line, 14 px, written by the lesson's maker (the custom facts the owner asked for), for example "Sine is the height of the point.", "Every special angle has an exact value.", "Sine repeats every 360°."
- A line rule, then the **record**: "Earned Thursday 12 Dec" 13 px, "Math · Teacher A" with the teacher's face 20 px, and "5 of 5 right first try" when true.
- The seal again, small, bottom right.
- If a lesson has no facts yet, the back shows the record and the seal only (never "No facts").

The circuits card art is replaced (owner: not good) before it is used anywhere again; until then circuits is not used in onboarding or demos.

### 6.3 The Accolades sheet: class pockets

**Job:** look at what you earned, by class.

- A large sheet (900 by 640 on a desk; full height swipe-up on a phone). Title **Accolades** 28 px and the close key. No subtext.
- **Pockets**, one per class, plus one **On My Own** pocket for Installed lessons, plus **Past Classes** pockets at the end. The pocket is the design from #475 the owner called beautiful: a front in the class colour with the class name and the teacher's picture **48 px**; the tops of its earned cards standing up behind the front, fanned. In a three-column grid (two on a phone).
- Pocket order: the pocket with the newest card first.
- **Pressing a pocket** opens it: the pocket front slides down and the cards rise out into a **carousel** (Builder N's carousel from the pixel studio): one card large in the middle (300 px wide), neighbours smaller at the sides, swipe or arrow keys (arrows only shown when there are more cards that way). Cards not yet earned are dark silhouettes with a lock and "Finish to Earn"; pressing one offers **Open Lesson**.
- **Pressing the middle card flips it** (the existing spring flip) to its back. Pressing again flips back. Pointing tilts it.
- A **Back** key returns the cards into the pocket (the reverse motion).
- Empty (nothing earned yet): the pockets still show, empty, with "Finish a lesson to earn its card" once, at the top, 15 px. This is the one subtext the sheet ever shows.

### 6.4 Accolades: three ways a student gets it wrong

| Mistake | Prevention |
|---|---|
| Thinks pressing a card opens the lesson, or the reverse | In Accolades a card only flips; the only way into a lesson from here is the explicit Open Lesson on a locked card |
| Can't find Accolades | One key, same glyph and place on every page that has it, with a dot when something new was earned |
| Thinks cards are how to reach lessons | Cards appear only here, in onboarding's ending beat, and as the small thumbnail of a finished row; every way into a lesson is a 3D key |

---

## 7. The tab bar and the lesson bubble

### 7.1 What it shows

- **With My School:** Home, the school tab (crest 18 px and the school name), Profile on the right; and beside the tabs, separated by an 8 px gap, the **Installed** bubble (a small round-ended pill).
- **On My Own:** Home, Library, Profile.
- The current place is the raised, outlined pill (the owner prefers the outlined look).

### 7.2 The lesson bubble

When a lesson opens, a **lesson bubble** pops out of the place the lesson belongs to:
- From Installed: the bubble grows out of the Installed bubble's right edge (from a 0 width to its size, 260 ms, a small overshoot), showing the lesson's pixel art 20 px and its short name up to 18 characters. The Installed bubble stays visible and lightly highlighted so Sam sees where the lesson lives.
- From a class (Stream, Classwork, Home's Next Up for an assigned lesson): the bubble pops out of the school tab the same way.
- From Home for an installed lesson: out of Installed.
- Pressing the bubble returns to the lesson. Pressing its small cross (shown on hover, always on a phone) closes it; it shrinks back into its parent.
- Leaving the lesson for Home keeps the bubble (the lesson is still open in the background); it disappears when the lesson is closed or finished.
- Moving between tabs: the selection pill slides as one object (no lag behind, the owner's complaint); the lesson bubble never moves when the pill moves.

### 7.3 Phone

The tab bar sits at the bottom with icons and labels. Installed is the right end item, a pill. The lesson bubble appears **above** the tab bar as a floating pill attached by a short stem to its parent tab, so it never pushes tabs off screen.

### 7.4 Tab bar: three ways a student gets it wrong

| Mistake | Prevention |
|---|---|
| Loses the lesson after going to Home | The bubble stays until the lesson is closed |
| Doesn't know whether a lesson belongs to a class or to Installed | The bubble grows out of its parent and the parent stays lit |
| Presses Installed thinking it is a tab with the school in it | Installed is visibly a separate, smaller bubble with a gap; it never moves into the tab row |

---

## 8. Strongest ideas, in short

1. The welcome is one unit circle built from the owner's graph parts; drag, find, earn, in 30 seconds, on Friday's topic.
2. The mode question is gone: Find Your School is the Recommended big tile with the search inside it; On My Own is the smaller key under it. Mode follows from what Sam does.
3. A class link opens on an invitation that shows the exact class tile, teacher face and the teacher's newest post, with one button: Join Math. No grade, no class list.
4. Every path ends where its link pointed: a class link lands in that class's Stream on the teacher's post.
5. The ending stamps a seal (Official School on Syntax, or Official Syntax Lessons), the same seal printed on official cards, and the tab bar builds itself in place and becomes the app.
6. Home answers "what now, what's due, how am I doing": Next Up ordered by due date, a Due Soon tile beside it, progress by class in percentages, and no empty rings or sample shelves for a new account.
7. Installed groups are wide separate tiles with the maker's face and standing; bundles first; finished lessons fold away into a Finished folder.
8. Lessons made with AI open as a Preview with "Not What I Wanted"; one "Was this right?" after finishing.
9. Accolades is one key with a count; inside, class pockets open into a carousel; every card now has a back: three facts by the maker and the record of when and where you earned it.
10. The lesson bubble grows out of whichever place the lesson belongs to, and stays until the lesson is closed.

---

## 9. Open questions for the owner

1. **Removing "How Do You Want to Learn?" entirely**, with the school search as the big Recommended tile and On My Own as a smaller key under it. *Recommended: yes. Settings keeps the two-mode tile with arrows.*
2. **A class link skips the grade and class questions.** *Recommended: yes; the link already knows both; "Not My Class" covers mistakes.*
3. **Should the friend path show the welcome scenes?** *Recommended: no, the friend's lesson is the welcome; "See What Syntax Is First" is offered quietly.*
4. **The completion seal's words.** *Recommended: "Official School on Syntax" for a school, "Official Syntax Lessons" otherwise.*
5. **Where Accolades lives.** *Recommended: school page and Library title row, and Profile; not on Installed.*
6. **Accolades pockets** (the 06:15 message said no pouches, the later message asks for the class pockets). *Recommended: pockets inside the Accolades sheet only, one per class, never on the school tab.*
7. **Class codes on tiles.** *Recommended: hidden from students; "Copy Class Link" in the three dots does the job.*
8. **Finished lessons fold into a Finished folder** in Installed and Classwork. *Recommended: yes, closed by default.*
9. **Card back facts:** written by the lesson's maker (or its AI) as part of the lesson. *Recommended: yes, three facts, optional; the record and seal are always there.*
10. **"Was this right?"** after an AI-made lesson. *Recommended: yes, once per lesson, answer goes back to the maker in Create.*
