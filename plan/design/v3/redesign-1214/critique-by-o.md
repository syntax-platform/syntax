# Critique by designer O of designer N (round 2)

Written 2026-12-14 by designer O. Reads `designer-n.md` (branch `design/v3-redesign-1214-n`, 6984084e) against `designer-o.md` (this branch, 503daf6f) and the owner's 12-14 words (the planning notes for 12-14, quoted below exactly as dictated). Same cast as both files: **Sam**, 15, Grade 10 at **Study Academy**, **Teacher A** posted trig practice due before Friday's test; **Friend A** shares lessons; **Student A** runs a community class.

How to read each screen: **Adopt** means N is better and O's design should take it. **O holds** means O's version is better, shown by a moment where Sam clicks through N's version and it goes wrong. **Both weak** means neither file gets it right yet.

Both walks of the live preview (pr-482) agree on nearly every fault: sign-up page that never says who sent the link, tiny teacher pictures on dark selected bars, starter lessons in the school flow, the "Others" tab picture at the end, the slope graph with plus and minus, the circuits card, a greyed Continue, the empty ring and sample shelf on Home. N found three faults O missed, and they are real: the card flip shows **mirrored text**, the phone **Continue falls off screen** under the two mode tiles, and the lesson page says **"Course Finished"**. O's design fixes the first two by construction (a designed back; no mode tiles), but the third needs a line in the build list.

---

## 1. Screen by screen

### 1.1 Onboarding: the teacher's class link

**Adopt from N**
- The **class code on the teacher strip** (`MTH-10A`). O hid codes as "a teacher's word". The owner disagrees in so many words (section 2.4). On the invitation it also answers Sam's real question: "is this my Math, or the other Grade 10 Math?"
- **"Not Your School?" as the quiet top right action.** Clearer than O's "Not My Class" under the button, because the top right is where the welcome's Skip was, so Sam already looks there for the way out.
- **Search by class code** in Find Your School (typing `MTH-10A` finds Study Academy and Math). A student who lost the link but remembers the code gets in with one field.
- **"Grades 9 to 12 · 4 Classes"** as the school's second line. Better than O's town line, which O also wanted gone.

**O holds**
- **The ending lands by itself, where the link pointed.** N ends the class link on a card with two buttons, **Open Math** and **Go to Home**. Moment: Sam on the bus taps the link, signs up, presses Join Math, the ring closes, and now has to choose again between two buttons. Sam presses Go to Home because "home" sounds like the start; Home shows Next Up, which is fine, but the teacher's post with its note ("practice before Friday") is now two presses away and the link's promise is broken. O lands on Math's Stream with the post glowing; nothing to choose.
- **O shows the teacher's newest post on the invitation.** N shows the teacher strip only. Moment: Sam reads "Join Math" with a face and a code, and still wonders whether this is the thing for Friday. O's one quote line, "Trig practice before Friday's test.", is the reason to press.
- **Nothing preselected.** N's school-only link (Step 2) "pre-selects official classes for that grade". Moment: Study Academy has two Grade 10 Math sections (Teacher A and Teacher B). Sam picks Grade 10, the page jumps to Your Classes with both Maths, Science and English ticked, and the button already reads **Join 4 Classes**. Sam presses it, the screen the preview already showed. Sam is now in a Math class that is not theirs and will get Teacher B's posts on Home. The owner: "You pick a grade and then pick a teacher with their actual profile picture." Picking is the student's act.

**Both weak**
- Neither designs what happens when the link is **expired or the class is full / archived**. N has an expired state only for the friend link. Needed: "This class link has ended" with the school's tile and **Find Your Class** (opens that school's grade list).
- Neither says what happens to a student **already in the class** who taps the link again. It must skip onboarding and open the Stream.

### 1.2 Onboarding: the friend's link

**Adopt from N**
- **The trust pill on the shared lesson**: "Official Syntax Lesson" or "Made With AI · Friend A", before Sam starts. O had the seal on the card but the words are faster to read.
- **"Friend A Sent You This"** with the friend's name once. O's "Friend A Sent You a Lesson" says the same; N's catches the repeated name in the preview, keep that rule.
- **An expired invite state** (O had none).
- **"Join My School First" as a quiet second button.** The owner asked for "really pushing joining with My School" on every link; a door before the lesson answers that for the student who already knows.

**O holds**
- **Ask about school again after the lesson**, not only before. Moment with N alone: Sam taps Start Lesson (of course; that is what the friend sent), plays it, and is in Home in On My Own mode. The school question never comes back; Sam's class is on Syntax and Sam never finds out. O's "Does Your School Use Syntax?" after the lesson catches this student, once, after a good minute.
- **No 750 ms "Official Launch" card** between Start and the lesson. It is a wait, and it repeats the trust pill Sam just read.

**Both weak**
- Neither says what the friend link does when Sam **already has an account in With My School mode**. It should add the lesson to Installed and open it, with no onboarding at all.

### 1.3 Onboarding: typing the address (welcome and the mode choice)

**Adopt from N**
- **A goal on the first beat: "Drag to 30°."** O's "Drag the Point" gives no target, so a student drags once and wonders if that was it. A target that turns green with "Exact · sin 30° = 1/2" is the whole lesson in one move.
- **Next is always there**, with a soft pulse once 30° is hit. O hid Next until the first drag; a student on a trackpad who does not get the drag sees only Skip and feels stuck.
- **Three starter lessons, not six**, and the Unit Circle first (O had six keys). Fewer is easier.
- **The diorama previews** inside mode tiles are better art than O's sliding class tiles, and they can live in Settings' mode tile, which the owner called "terribly designed".

**O holds**
- **Find Your School replaces the mode question.** N keeps "Where Are You Learning?" as two equal tiles, select, then Continue. Moment: Sam presses With My School; the tile gets a border; nothing else happens; Sam looks for what changed and finds a Continue button at the bottom (on a phone, the screen where it fell off before). That is two presses and a hunt to reach a search field. O puts the search field inside the Recommended tile, so Sam's first press is typing "Study". On My Own sits under it, smaller, never hidden. See 2.1 for the owner's words.
- **"Find It Yourself" is the feature the owner asked to show** ("good visual diagrams of all the features, the graphing"): a question, a check, a hint line on a wrong answer. N folds it into dragging to a target. Keep it, but as a one-line follow up on N's beat ("There's another. Find it?"), not a whole beat.

**Both weak**
- **Subtext.** N's mode tiles each carry four words of subtext ("Classes, teachers, study kits."), and the bottom note "Change anytime in Settings." O's On My Own key carries "Learn anything at your own pace". The owner said "less subtext" three times. Cut all three.
- **Neither tests the welcome on a short laptop** (1366 by 768). The circle, heading, Sema and button must all fit; both files only say it on a phone.

### 1.4 Onboarding: the ending

**Adopt from N**
- **The real top bar slides in** rather than a picture of one. O said the bar "builds itself"; N says the same thing more plainly. Same idea, take N's words in the spec.
- **"Friday Practice Ready"** on the class link ending. A specific line beats O's plain "You're In".

**O holds**
- **One stamp, no buttons.** N ends with a credential card plus two buttons. The owner: "Final completion animation is bad; it should show this is an official Syntax course." An animation that stamps the official seal, the same seal Sam will later see on cards, is what was asked; a card with a ribbon reads as another form.

**Both weak**
- Neither gives the ending a **sound**. The welcome already uses the snap sounds; the stamp needs a soft thump (O mentions "a short thump" but no sound name in `src/site/lesson/sounds`).

### 1.5 Home (O's screen)

**Adopt from N**
- **"More From Your Classes"** as the name of the lower row on a new school account; it says where the lessons came from. O's Try Next was empty on day one; this fills it honestly with assigned work, never samples.
- **Try Next on a phone as a sideways snap strip** with the next tile peeking. O stacked it.
- **All Caught Up gets a quiet second key, Browse All Lessons**, beside Open Accolades.
- **Empty On My Own Home**: N's two 188 px tiles **Join Your School (Recommended)** and **Browse Official Lessons**. O's second key was "Pick Some Lessons", which opens a picker of six; Browse goes to the full Library, which is where an On My Own student lives anyway.

**O holds**
- **A Due Soon tile beside Next Up.** N has none; due work appears only as Next Up's chip and a "Math due Friday" line. Moment: Sam has trig due Friday and an English reading due Thursday. N's Next Up shows trig (it ranked "upcoming due class assignments first", and both are). The Thursday reading is in the bottom row among other class lessons, with no day on it. Sam does trig Wednesday night and misses English. O's Due Soon lists both by day, Thursday first.
- **Next Up is the button; there is no "Start" verb inside it.** N's tile has a "Start" label inside. The owner: "Why is there a Continue button?"
- **No "Your Classes" quick list on Home.** N puts three class rows on Home for a new school account. The school tab is one press away in the tab bar, with the same classes as big tiles. Moment: Sam presses "Math" on Home, lands on Math's Stream, presses Back, and is on the school page, not Home: the back stack now feels wrong. One road to a class, the tab.

**Both weak**
- **Progress on a new account.** N hides it ("hidden whenever completedLessons === 0"); O shows 0% rows. The owner: "Empty progress bar is fine but fix it." So it should show, empty, without looking like failure: each class's ring as an outline with its colour and no number until the first step is done.
- Neither says what Home does with **two schools**. Next Up's order must cross schools; Due Soon must show the school crest at 14 px on each row when there are two.

### 1.6 School tab (school page)

**Adopt from N**
- **The class code on the tile**, as a small pill on the banner (owner quote, 2.4).
- **The full school name on a phone**, never "Study A...", and the header as one row.
- **The Add a Class sheet contents**: the school's classes, a class code field, and a quiet "Another School". O never specified this sheet, and the owner called Add a Class "the worst, terribly designed".
- **The redesigned crest.** O asked for "the crest" without designing it; N drew it (cobalt rounded shield, open book). The owner: "The Study Academy icon is pretty bad."

**O holds**
- **Accolades is an icon.** N writes "Accolades" as a word on the button. The owner: "Beside Add Class, this should be Seeing Your Accolades, which is just an icon." Keep O's card glyph; drop O's count number and use a dot for a new card (N is right that a number inside the button looks like a second layer).
- **One line of the latest post, no progress bar.** N's tile has code, pin, menu, name, teacher, time, two lines of post, a progress bar with "2 of 3 Done", and a due pill or an Updated dot. The owner on the current tab: "It's so dense, so populated." Moment: three tiles in a row each with two lines of post and a bar; Sam's eye goes to the bars (which look like the thing to act on) rather than "Due Friday".

**Both weak**
- **Community classes.** N separates them under "Clubs and Study Groups" in onboarding but not on the school page; O says "Made by Student A" on the tile only. Both should put them after a thin divider on the school page too, so Computing Club never sits between Math and English looking as official.

### 1.7 Inside a class: Stream and Classwork

**Adopt from N**
- **The phone banner in three rows** with `nowrap` on the code and the teacher name. O hid the code to stop the wrap; N fixes the wrap and keeps the code.
- **Attachments in two columns on a desk** when a post has two or more.
- **Finished attachments lose their Start pill** so unfinished work owns the eye.
- **Empty Stream: "No Posts Yet" plus View Classwork.**
- **A topic chip row in Classwork** when a class has five topics or fewer (one press beats O's two-press sheet); the sheet only past five.

**O holds**
- **Finished work goes in a closed Finished folder, not behind a Hide Done toggle.** Moment: Sam taps Hide Done Monday to clear the list. Thursday night Sam wants to reread the finished Unit Circle lesson before the test. It is gone; nothing on screen says it is hidden; the toggle reads "Hide Done" in its pressed state at the far right, which Sam does not connect to the missing lesson. O's Finished folder sits at the bottom of the list with its count, always.

**Both weak**
- **Default order.** O defaults to Due Date, N to Teacher's Order. The owner: "go by topic". So the default is grouped by topic in the teacher's order, each row with its due chip; Due Date is the second sort.
- **Teacher edits after Sam finished** (a lesson changed). Only O's Update key hints at it. A finished row whose lesson changed needs "Changed" in grey, never undoing the earned card.

### 1.8 Installed

**Adopt from N**
- **The rail at 340 px with 14 px gaps and 88 px bundle tiles** (O had 320, 12, 80). The owner's words decide it (2.2).
- **The maker's face at 48 px as the bundle tile's icon**, with the standing badge on it. O put the bundle cover art in the well and a 24 px face on the second line, which is the "teacher icon tiny" the owner complained about.
- **No "Installed" heading** under the tab that already says Installed. O kept a 28 px title.
- **A bundle keeps its numbered order**, finished lessons as short "Done" rows inline, unfinished ones tall. Better than O's Finished folder inside a bundle, because a study kit's order matters ("do 1, then 2").
- **The phone: two rows of chrome**, rail tiles 56 px tall.
- **"Lesson Finished"**, not "Course Finished", on the lesson's bottom bar.

**O holds**
- **No sparkle for AI.** N uses a "violet spark-frame glyph" on Made With AI everywhere (rail well, lesson rows, card backs). The owner: "remove these AI tells, like that weird sparkle icon." O's Made With AI is words only.
- **The way out of a bad AI lesson is on the surface.** N puts Preview Outline and Edit With AI in the row's "..." menu. Moment: Sam starts the AI lesson Friend A made, step 2 explains sine as the x value. Sam closes it. Nothing says what to do; the "..." is 32 px at the row's right end and Sam never opens menus. O's first press is **Preview** with **Not What I Wanted** under the step. Merge: keep O's Preview, add N's outline as its content.
- **Finished per group, not one global Finished.** N moves finished lessons to a single Finished card in the rail. Moment: Sam wants to review the Math lessons finished this term: opens Finished, gets every subject in a two-column grid. O's Finished folder sits at the bottom of each group, so Math's finished are inside Math. Keep N's Finished card too as an "everything finished" view, but each group also keeps its own folder.
- **Browse All only in With My School mode.** N puts "My Lessons | Browse All" on Installed and Library alike. The owner: "The two-tab Library (Installed / All Courses) is only for the classroom (With My School) mode. All Courses = the community site on its own domain."

**Both weak**
- **"Bundles" or "Study Kits".** N says Study Kits on screen; O says Bundles. Needs the owner (2.5).
- **Removing** a lesson that belongs to a bundle: neither says whether it leaves the bundle or only hides. It should ask once: "Remove from this bundle only" or "Remove everywhere".

### 1.9 Accolades and cards

**Adopt from N**
- **On My Own pockets are per subject**, school mode per class plus one Installed pocket. The owner: "card carousels per course and per topic".
- **"2 of 8 Earned" with a small bar** in the sheet header (not on the button).
- **An inspection stage**: the card glides to the middle over a dimmed backdrop, with Flip Card and, for a locked card, Open Lesson. Clearer than O's "Back key returns the cards".
- **Two-sided flip with `backface-visibility: hidden`**, named, because the mirrored text bug is real.
- **No arrows when a pocket has three cards or fewer.** The owner: "no arrows when not needed".

**O holds**
- **A card in Accolades only flips.** N adds Open Lesson under an earned card too. Moment: Sam taps the Unit Circle card to see it big, then taps the bigger of the two buttons; it was Open Lesson, and Sam is inside a finished lesson. Open Lesson only on locked cards.
- **The pocket opens into Builder N's carousel.** The owner: "these course pockets are good but they don't have my carousel thing that's still in the mockup". N's pockets fan three peeking tops and swipe inside the rim; that is a peek, not the carousel. Pressing a pocket opens the carousel (O); hover fan on the closed pocket (N) is fine as a hint.
- **No invented rarity tiers or serials.** N's "Foil Rare", "Secret Gold" and "07 / 12" are not in the owner's words; a serial suggests a set to complete that the student cannot see. One foil for finishing with every step right is enough.

**Both weak**
- **The back's record line.** O had "5 of 5 right first try"; N says no scores. N is right that it can read as a grade; drop it. Keep the date and the class with the teacher's face.
- Neither says how the **onboarding card** (Unit Circle, shown in the welcome) relates to Accolades: is it earned already? It must not be; it shows as locked in the Math pocket until the lesson is finished.

### 1.10 The tab bar and the lesson bubble (desk)

**Adopt from N**
- **The follower moves in 1:1 lockstep** when the bubble grows (`followerRef`), so Installed never lags. That is the owner's exact complaint ("the Installed tab lags behind; should be a smooth slide over").
- **One lesson bubble at a time**; opening another lesson cross-fades the name in place.
- **The top bar Search steps aside on Installed and Library** (owner: "the top bar search must not show on the Library").

**O holds**
- **The bubble stays until the lesson is closed.** N retracts it when Sam presses Home or the school tab. Moment: Sam is on step 3 of the trig lesson, presses Home to check what else is due, then wants to go back. The bubble is gone. Sam goes to the school tab, Math, Stream, finds the post, presses Continue: four presses to return to where Sam was a second ago. O keeps the bubble; one press back.

**Both weak**
- **Two schools plus a lesson bubble** on a 1280 px desk: neither measured it. Needs a rule: past two schools, school tabs show the crest only, with the name on hover.

### 1.11 Phone

**Adopt from N**
- **The tab bar slides down while Sam answers inside the lesson player**, so Check has the bottom edge.
- **The bottom action bar in onboarding, pinned above the safe area.**
- **The school name never truncated** (a rule both files now share).

**O holds**
- **No sideways-scrolling tab bar.** See 2.3. Moment with N's bar on 390 px with two schools: Home, Study Academy, Example Tutoring, Installed, a lesson bubble, Profile. Profile is off the right edge. Sam wants Settings (in Profile on the menu), swipes the bar, the bar scrolls but a tap during the swipe lands on Installed instead. A bar that scrolls is a bar where the thumb cannot learn positions.

**Both weak**
- O's "bubble above the tab bar on a stem" was never drawn at 390 px with a keyboard open; it may cover the lesson's answer field. Rule: the bubble hides whenever the keyboard is up.

---

## 2. Where we disagree on the owner's words

### 2.1 The mode question ("Where Are You Learning?" with Recommended, or no question)

- Owner: "'How do you want to learn?' text weird; With My School / On My Own tiles terrible design. With My School should be Recommended."
- Owner, the morning list: "General onboarding: prompts 'Join a school' so you can search for a school; Sema there."
- Owner (the earlier ruling kept in the plan): two visible modes, picked in onboarding, changed in Settings with arrows.

The owner asked for a better question and better tiles, not for no question. But the morning words describe the screen as a **prompt to join a school with a search**. O's screen is both: two visible choices (the Recommended school tile and the smaller On My Own key), and the first is already the search. N's is the fix the owner literally asked for (new words, Recommended), but keeps the select-then-Continue that hid Continue on a phone. **Needs the owner**, shown side by side; O recommends the search-inside-the-tile version, with N's dioramas as the tiles' art.

### 2.2 The Installed rail width and tile size

- Owner: "A real something you scroll, and they're wide and separated on the library on the side. I could scroll it and I really can click on it prominently."
- Owner: "Bundles: teacher icon tiny; show who made it and whether it is official."

**Decided: N.** 340 px rail, 88 px bundle tiles with a 48 px maker face, 14 px gaps. The difference from O is small, and "wide" and "prominently" both point to the bigger one.

### 2.3 One sideways-scrolling phone taskbar, or Installed apart

- Owner: "There will be a little bubble for tab nav called Others and you could still swap to that page and it'll smoothly transition. That's just not connected to tab nav directly."
- Owner: "The opening, of course, was the bubble attached to the installed."

**Decided: O.** Installed is a separate bubble, not a tab inside the bar. N's complaint is real (the preview's bar truncates the school name and crushes the tabs) but the fix is to free space, not to merge Installed and make the bar scroll. Merge: on a phone, **Profile moves to the top bar's right** (N's phone top bar already has the Menu there), the bottom bar holds Home and the school tab with its full name, and Installed sits after an 8 px gap as its own pill. With two schools, the school tabs show crest and a short name the school sets ("Study Acad." is the school's own choice, never a cut).

### 2.4 Class codes on tiles

- Owner: "Instead of 'Foundations of Math' shelves: classes like Math and English with a course code, designed like Google Classroom."

**Decided: N.** O was wrong to hide them. Code on the tile banner as a small pill, on the invitation strip, and in the class header; copyable in the header only.

### 2.5 "Study Kits" or "Bundles"

- Owner: "people may make a bundle of courses (e.g. a study kit for an upcoming math test). Syntax Create should support making bundles."

The owner's noun is **bundle**; "study kit" is the owner's example of one. Students may read "Study Kits" faster, but a bundle for a project or a hobby is not a study kit. **Needs the owner.** O recommends "Bundles" on screen, with a bundle's own name often being "Study Kit for ...".

### 2.6 Accolades: icon, word or count

- Owner: "Beside Add Class, this should be Seeing Your Accolades, which is just an icon."
- Owner: "Accolades should be ONE button like other designs; the two-layer thing with three buttons stacked in a corner looks bad."

**Decided: an icon** (O), with **no number inside** (N). A dot marks a new card. The word shows on hover and to screen readers.

### 2.7 The lesson bubble when leaving the lesson

- Owner: "when you open a course, the Installed button should slide behind (a pop-out tab that slides). Going back to Home or the school tab, the Installed tab lags behind; should be a smooth slide over."

The quote is about the slide, not about whether the bubble stays. It does not decide this; the student moment in 1.10 does. **O recommends keeping the bubble**; if the owner wants it gone on leaving, it must at least come back from Next Up in one press.

### 2.8 Pockets at all

- Owner, 06:15: "do not show the card pouches". Later: "We still haven't fully added the card designs and the latest mockups of the class pockets in a very nice way."

Both designers read the later words as winning, inside the Accolades sheet only, never on the school tab. Agreed; listed so the owner sees it was a choice.

---

## 3. Merged recommendation, per screen

**Class link onboarding.** Sign-up shows a strip with the crest, "Math · Teacher A" and the code. Then one invitation: 96 px crest with Official School, the class tile with code and 56 px teacher face, the teacher's newest post as one quote line, **Join Math**, and "Not Your School?" top right. The circle join plays, an optional Your Other Classes screen (nothing ticked, rings not dark fills), then the seal stamps and the real top bar slides in, landing on Math's Stream with the post glowing. Expired or already-joined links handled.

**Friend link onboarding.** Sign-up strip with the friend's face. Then "Friend A Sent You This", the note if any, the lesson card with its trust pill in words, **Start Lesson** and a quiet **Join My School First**. No welcome scenes, no launch card. After the lesson, if no school was joined, one screen: Does Your School Use Syntax? (search inside the Recommended tile) or Not Now. Already signed in: add and open, no onboarding.

**Plain visit onboarding.** Welcome on one unit circle built from the owner's graph: **Drag to 30°** (Exact on hit, Next always there, "There's another. Find it?" optional), then **Earn the Card** with the real two-sided flip. Then Find Your School: search inside the Recommended tile (school name or class code), On My Own as the smaller key; or N's two tiles if the owner keeps the question (2.1). School: circle join, grade keys, classes nothing preselected, stamp, Home. On My Own: three starter lessons, Unit Circle first, then stamp and Home. No subtext on any screen.

**Home.** O's board: Welcome with one true fact, Next Up as the whole button (due work first), Due Soon beside it with days, Your Progress per class with outline rings that start empty, and Try Next or **More From Your Classes** only with real unstarted lessons. Empty On My Own: Join Your School (Recommended) and Browse Official Lessons. All Caught Up: Open Accolades and quiet Browse All Lessons. Phone: Next Up first, Try Next as a snap strip.

**School tab.** One row header: N's crest, full name, Official check, the Accolades **icon** with a dot, and Add a Class (N's sheet: school classes, code field, Another School). Class tiles three across: banner with name and code pill, 64 px teacher face, teacher with check, one line of the latest post, Due Friday when due; no progress bar. Community classes after a divider. Past Classes folder at the bottom.

**Class Stream and Classwork.** Banner with name, code, teacher face, Update only when changed; N's three-row phone banner. Stream first: posts newest first, attachments two across on a desk, finished ones calm with no Start. Classwork grouped by topic in teacher order by default, topic chips up to five topics, sort by Due Date as the second choice, Finished and Archived as closed folders at the bottom with counts. No Hide Done toggle.

**Installed.** No page heading. Rail 340 px, scrolling on its own with arrows only when needed: Bundles first as 88 px tiles with the 48 px maker face and standing badge, then Subjects, then Everything and an everything-Finished view. Right pane: group header with maker face, Official / Community / Made With AI in words (no sparkle), Start or Continue. Bundles keep their numbered order with finished rows short; subjects put finished in a closed folder. AI lessons open on Preview (N's outline) with Not What I Wanted. Browse All only in With My School mode. Phone: two chrome rows, 56 px rail tiles.

**Accolades and cards.** One icon key with a dot. Sheet header "Accolades" with "2 of 8 Earned" and a bar. Pockets per class plus Installed (school mode) or per subject (On My Own), in the colour with the teacher's face; hover fans the tops; pressing opens Builder N's carousel, arrows only past three cards. Middle card flips (true two sides); locked cards offer Open Lesson; earned cards never do. Back: three maker facts, date, class and teacher, seal. No tiers, no serials, no scores.

**Tab bar and lesson bubble.** Desk: Home, school tab(s), then Installed after a gap; Search, Create, Menu, Profile on the right; Search hides on Installed and Library. The bubble grows from the place the lesson belongs, the follower moves 1:1, one bubble at a time, and it stays until the lesson is closed. Two or more schools: crest-only tabs past two.

**Phone.** Bottom bar: Home, the school tab with its full (or school-set short) name, and Installed as its own pill after a gap; Profile in the top bar. No sideways scrolling. The bar slides away inside the lesson player and whenever the keyboard is up. Onboarding's button is pinned above the safe area; class tiles one per row; the class banner in three rows.

---

## 4. The eight points that matter most

1. **Class codes go back on.** The owner said "with a course code"; O was wrong to hide them, N is right.
2. **The phone tab bar must not scroll, and Installed stays apart.** The owner: "That's just not connected to tab nav directly." Free space by moving Profile to the top bar.
3. **No sparkle on Made With AI.** N uses a violet spark glyph everywhere; the owner named "that weird sparkle icon" as an AI tell to remove.
4. **Nothing preselected in Your Classes.** N's grade step ticks every official class; with two Math sections Sam joins the wrong teacher. The owner: "pick a teacher with their actual profile picture."
5. **Endings land where the link pointed, with no second choice.** N's Open Math / Go to Home sends half the students away from the teacher's post.
6. **Home needs Due Soon.** Next Up alone hides the second assignment due sooner; this is the one thing a student opens Home for besides "what now".
7. **Take N's Installed sizes and maker faces** (340 px rail, 88 px bundle tiles, 48 px faces, numbered bundle order); keep O's per-group Finished folders, surface AI Preview, and Browse All only in With My School mode.
8. **Two questions for the owner:** keep a mode question (N's "Where Are You Learning?") or let the school search be the question (O); and "Bundles" or "Study Kits" on screen.
