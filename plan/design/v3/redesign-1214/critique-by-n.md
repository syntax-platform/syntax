# Syntax v3 Redesign Critique: Designer N on Designer O

Date: 2026-12-14
Author: Designer N (Round 2)
Reviewing: `plan/design/v3/redesign-1214/designer-o.md` (commit `503daf6f`) against `plan/design/v3/redesign-1214/designer-n.md` (commit `6984084e`)

This is a direct, honest design critique between Designer N and Designer O, grounded in how Sam (15, Grade 10 at Study Academy, revising for Friday's trigonometry test on a laptop and a phone) actually clicks through every screen. Where O's design is stronger, I say **Adopt** plainly. Where mine is stronger, I trace the exact click-by-click moment where O's version trips Sam up. Where both of us missed something, I call both of us out.

---

## 1. Screen-by-Screen Critique

### 1.1 Onboarding: Teacher's School Link and Direct Class Link

**Where O is better than N**
- **Direct class link invitation (O 2.2 Screen 1): Adopt.** Showing the exact 440 px class tile Sam will later see on the school tab (Math banner, 56 px teacher portrait overlapping the edge, Official check) plus Teacher A's newest post as one quote line ("Trig practice before Friday's test.") is far stronger than my plain teacher strip. It proves in one second that the link leads to Friday's assignment and teaches what a class tile looks like before Sam ever reaches the school tab.
- **Nothing preselected that Sam did not choose (O 2.2 Screen 3): Adopt.** My design pre-ticked all Grade 10 official classes. If Sam is not enrolled in every listed class and hits Done fast, they join classes they do not take. Leaving extra classes unticked and changing the button label between `Skip for Now` and `Done` (never greyed) is safer and clearer.
- **Button directly under content on desktop, pinned to bottom on phone (O 2.0): Adopt.** My pinned desktop footer bar leaves a wide empty gap between a centered card and the action button on a 1440x900 screen. Keeping the button right beneath the content on desktop removes wasted eye travel, while pinning it above the safe area on phone keeps it under the thumb.

**Where N is better than O (concrete click-by-click moments)**
- **O interrupts a direct class link with an extra "Your Other Classes" screen before Math.** In O 2.2 Screen 3 and O 2.7, Sam taps Teacher A's link for Friday's trig practice, clicks `Join Math`, watches the 1.4 s Circle Join, and is then stopped by a grid of Science, English, and Computing Club where Math is shown a second time as an unclickable `Joined` tile. Sam has to read the screen, realize nothing else is required, and find `Skip for Now`. My direct class link goes straight from `Join Math` through Circle Join into Math's Stream, leaving `Add More Classes` quietly on the ending or on the school tab.
- **O removes class codes (`MTH-10A`), which breaks section matching on a school link.** When Sam opens Study Academy's school link on Grade 10 and two sections of Math exist (or Teacher A teaches Period 2 and Period 4), O's tiles only say `Math` and `Teacher A`. Sam has no way to match the `MTH-10A` code Teacher A wrote on the board. My mini-classroom cards keep `MTH-10A` in the coloured top cap so Sam confirms the exact section on the first look.
- **O leaves the school-only link (`#/join/study-academy`) Screen 1 unspecified.** O's Screen 1 depends on a class tile and a teacher post, and Screen 4 (`Grade`) is inserted out of sequence "before screen 3". If Sam opens a school-wide link with no class attached, O never defines what Screen 1 shows. My spec separates school-wide (`Join Study Academy` -> Circle Join -> Grade -> Classes) from direct class (`Join Math` -> Circle Join -> Math) cleanly.

**Where both are weak**
- **Already-signed-in students clicking a second teacher's link.** In real school use, Sam creates an account for Math in September, then taps Teacher B's Science link in October. Both of us wrote the link flow only as first-time onboarding after sign-up, with no fast in-app confirmation sheet ("Join Science with Teacher B?") for signed-in students.
- **Schools without grade levels.** Neither spec auto-skips the Grade step when a school, club, or tutoring centre has zero or only one grade group.

---

### 1.2 Onboarding: Friend's Link

**Where O is better than N**
- **Asking about school AFTER Sam plays the friend's lesson, not before (O 2.4 Screen 3): Adopt.** My screen put `Join My School First` beside `Start Lesson ->` before Sam had tried anything. A 15-year-old tapping Friend A's link wants to try the lesson right now, not configure school settings first. O lets Sam play the lesson first and asks `Does Your School Use Syntax?` once on exit, when Sam actually cares.
- **Quiet `See What Syntax Is First` option (O 2.4 Screen 1): Adopt.** Letting a curious newcomer try Beats 1 and 2 of the Unit Circle and return to Friend A's share is smarter than either forcing the welcome or hiding it completely.

**Where N is better than O (concrete click-by-click moments)**
- **O puts a tilting Collector Card on the Friend Share screen as the preview of an unstarted lesson (O 2.4 Screen 1).** Sam opens Friend A's link, sees a 260 px holographic card tilting under the cursor for "The Unit Circle", and clicks the card expecting it to start the lesson or flip open. Instead it either does nothing (dead click) or starts the lesson (teaching Sam the exact wrong rule that cards launch lessons, breaking both `EXPERIENCE.md` Principle 4 and O's own Section 6.4). My design uses a raised 3D lesson tile with an explicit `Official Syntax Lesson` or `Made With AI · Friend A` pill and a clear `Start Lesson ->` 3D button.
- **O has no recovery state for an expired or invalid invite link.** If Sam taps a week-old link from a group chat, O gives no screen for it. My spec handles it directly (`This Invite Link Expired` -> `Join Your School` / `Browse All Lessons`).

**Where both are weak**
- **Friend sharing a multi-lesson Bundle.** Both specs mention a friend can share a bundle, yet both draw the screen for a single lesson. Neither shows the bundle's lesson list in the preview or explains whether `Start` installs the whole bundle at once.

---

### 1.3 Onboarding: Plain Visit Arrival, Welcome Scenes, Mode Choice, School Search, Starters

**Where O is better than N**
- **One continuous Unit Circle across 3 beats (O 2.1): Adopt.** This is the single best interaction idea in O's document. Keeping the exact same Unit Circle on stage for Beat 1 (`Drag the Point`), Beat 2 (`Find It Yourself: Where is sine 1/2?`, with the dashed horizontal hint line crossing 30 degrees and 150 degrees on a wrong check), and Beat 3 (`Earn the Card`, where the live circle physically shrinks into the card face and flips once) is vastly more memorable than my 2-scene jump. My 2-scene cut skipped the actual "check your thinking" moment.
- **Zero pre-ticked starters and zero greyed buttons (O 2.0, 2.5): Adopt.** My Step 4B pre-ticked Unit Circle and my Mode Choice started with a greyed `Continue ->` button. O's rule that primary buttons are never greyed and always label what happens (`Add These` vs `Skip`) removes dead clicks.
- **Removing the "You can change this any time in Settings" footnote (O 2.3): Adopt.** It is clutter nobody reads during setup.

**Where N is better than O (concrete click-by-click moments)**
- **O deletes the Mode Choice screen and traps phone self-learners behind a keyboard on "Find Your School" (O 2.3 Screen A).** Trace Sam (or an independent learner) on a 390x844 phone after Beat 3:
  1. The screen headline commands **Find Your School**, followed by a huge tile with a `School Name` input and a 120 px animated school preview. The `On My Own` option is a small 72 px fallback bar pushed to the bottom.
  2. Sam taps `School Name` to check if their school is listed. The phone keyboard rises ~300 px and completely buries the `On My Own` key below the fold.
  3. Sam types their school name, sees `"No school by that name yet. Your teacher's link adds you in one step."`, and sees no button to switch to On My Own unless they manually dismiss the keyboard.
  My `Where Are You Learning?` screen shows both modes as real, visual 3D tiles (`With My School` clearly badged **Recommended**) fitting 100% on a 390x844 phone above the fold, and keeps `Learn On My Own Instead` reachable on the School Search screen.
- **O hides the `Next` button on Beat 1 until Sam drags the handle (O 2.1 Beat 1).** If Sam is using a keyboard (required by AGENTS.md) or pauses before touching the circle, having no primary button below the circle makes the screen look stuck; Sam clicks `Skip` at top right and accidentally skips Beats 2 and 3. Keeping `Next` visible from the start (and brightening/pulsing it once the point moves) prevents accidental skips.
- **O's School Search only accepts school names, not class codes.** When Teacher A writes `MTH-10A` on the board, Sam types `MTH-10A` into O's `School Name` box and gets `"No school by that name yet."` My search accepts both school names and class codes (`Search school name or class code`) so typing `MTH-10A` matches Study Academy and Math immediately.

**Where both are weak**
- **Keyboard control of the Unit Circle.** Neither spec writes out the keyboard interactions for the Unit Circle (ArrowLeft/ArrowRight stepping 15 degrees, Shift+Arrow jumping special angles, Enter submitting Beat 2). Without this, keyboard-only learners cannot complete Beat 1 or Beat 2.
- **Replaying Welcome from Settings (`Show the Welcome Again`).** Neither spec defines exiting back to Settings after Beat 3 so replaying the welcome does not accidentally dump Sam back into Find Your School or overwrite their mode.

---

### 1.4 Onboarding: The Ending (All Arrivals)

**Where O is better than N**
- **The stamped Official Seal + live tab bar assembling in place and revealing the real destination page underneath (O 2.6): Adopt.** Stamping the same round Official Seal (`STUDY ACADEMY · OFFICIAL SCHOOL ON SYNTAX` or `OFFICIAL SYNTAX LESSONS`) that appears on official cards teaches Sam how to recognize official Syntax material, and morphing straight into Math's Stream with Teacher A's Friday post softly glowing for 2 seconds beats my extra static credential screen and extra button press.

**Where N is better than O (concrete click-by-click moments)**
- **O auto-advances the ending after 2.2 seconds on every path (O 2.6).** Earlier in O 1a, O rightly called out the live preview for auto-advancing Circle Join before Sam could read it. Yet O repeats the same mistake on the ending: if Sam looks away for two seconds on a general path, the Official Seal and tab-bar assembly disappear before Sam registers where the school tab and Installed bubble landed. Under reduced motion, an automatic 2.2 s jump feels jarring. Pause auto-advance on reduced motion or pointer hover, extend settle time cleanly, or auto-advance only on direct deep-links while keeping a crisp `Go` key right away.
- **O forgets phone tab-bar placement during the ending.** O 2.6 says `"The tab bar builds itself at the top of the screen, tab by tab"`, which is wrong on a phone where the taskbar sits at the bottom. My ending explicitly animates the desktop top bar from above and the phone taskbar from below.

**Where both are weak**
- **No quiet `Add More Classes` path when a direct class link skips Step 3.** If Sam lands directly in Math's Stream from a class link, neither ending clarifies how Sam discovers `+ Add a Class` on the school tab later without adding a cluttered popup.

---

### 1.5 Home (Owned by Designer O)

**Where O is better than N**
- **Adopt O's Home Board architecture overall.** O owns Home and built the better screen in almost every structural decision:
  1. **Dedicated `Due Soon` tile (O 3.1, 3.3, 3.4): Adopt.** Putting up to 3 upcoming due items right under Welcome prevents Sam from starting a non-urgent lesson while Friday's assignment sits untouched. My Home only had a 1-line text warning inside Welcome.
  2. **Deterministic 5-tier Next Up priority order (O 3.4): Adopt.** Due within 3 days -> last opened unfinished -> newest unstarted assignment -> next in most recent bundle -> unstarted installed lesson. Clear for students and unambiguous for builders.
  3. **Whole Next Up tile as the press target with no `Continue` button inside it (O 3.3): Adopt.** Honors the owner's `"Why is there a Continue button?"` and keeps the hover underline on the title.
  4. **Per-topic percentage progress rings instead of one bare total donut (O 3.4): Adopt.** Directly matches the owner's ask for percentages per topic and showing finished work.
  5. **Try Next collapses cleanly so Next Up grows when empty (O 3.3, 3.4): Adopt.** Better than my extra `More From Your Classes` shelf on Day 1.
  6. **Loading skeletons, failed-lesson recovery, and offline chip (O 3.5): Adopt.** My spec omitted all three real-world resilience states.

**Where N is better than O (concrete click-by-click moments)**
- **O shows three `0%` rows on First Visit (O 3.3).** Sam just finished joining Math, Science, and English and lands on Home for the very first time. O's `Your Progress` tile greets Sam with `Math 0%`, `Science 0%`, `English 0%`. Even without an empty donut ring, a column of zeros still makes a brand-new student feel behind on Day 1. Replacing `Your Progress` with my `Your Classes` quick-jump rows (class colour dot + class name + arrow into Stream) until Sam finishes at least one lesson step is warmer and immediately useful.
- **O flips the entire `Your Progress` tile in place to show `All` (O 3.4).** On a 1440x900 desk screen, `Your Progress` occupies a single compact grid row (~170 px tall). When Sam has 4 classes plus 3 personal subjects and clicks `All`, flipping that small tile 180 degrees traps 7+ rows inside a tiny 170 px scrollable box inside the Home Board. Clicking `All` should open a clean centered sheet (or jump to Profile -> Statistics) instead of creating a nested scroll trap inside a Home tile.
- **O's empty Home `Pick Some Lessons` opens only the 6-item starter picker (O 3.2).** If a returning learner removes their lessons and wants to pick from the full library, being boxed into 6 starters is a dead end. My `Browse Official Lessons` opens the full Browse All view (or O's picker needs a `Browse All Lessons` button at its bottom).

**Where both are weak**
- **Two schools on Home.** Neither spec handles a student enrolled in two schools (Study Academy and Example Tutoring): O's Welcome tile displays only one school crest, and neither disambiguates `Due Soon` or `Next Up` when both schools have a class named `Math`.

---

### 1.6 The School Tab (School Bar, Class Tiles, Past Classes)

**Where O is better than N**
- **Cleaner, calmer class tile body (O 4.1): Adopt.** O puts one crisp line for the latest post + time, shows amber `Due Friday` only when due within a week, puts a subtle unread dot top-left, and uses a generous 64 px teacher portrait overlapping the banner seam. My tile crowded a timestamp, 2-line post body, progress bar, `2 of 3 Done` text, AND status pill into one 236 px card. Adopting O's calmer tile (adding only a hairline 4 px progress track at the very bottom edge when progress > 0) reads much faster.
- **Shared-element morph from class tile into class header (O 4.1, 320 ms): Adopt.** Physically connects the school grid to the inside of the class.
- **`Copy Class Link` inside each tile's `...` menu (O 4.1): Adopt.** Makes sharing a class with a friend effortless.

**Where N is better than O (concrete click-by-click moments)**
- **O hides class codes (`MTH-10A`) completely from students (O 4.1, 4.7).** On the first week of school, Sam opens the School tab to check their schedule or give a classmate the join code for Teacher A's Period 2 Math. Nothing on the tile or inside Math shows `MTH-10A`. Sam has to hunt inside a `...` menu just to copy a link. Showing a quiet, non-wrapping `MTH-10A` pill on the banner (and copyable inside the class header, as N specifies) lets Sam verify their section at a glance.
- **O's sticky school bar overflows a 390x844 phone screen (O 4.1, 4.7).** O puts a 56 px crest, 28 px `Study Academy`, Official School badge, `Add a Class`, and the Accolades key in the sticky bar without defining phone compaction. On a 390 px phone, those elements exceed 390 px and recreate PR #482's exact `Study A...` truncation bug. My phone school bar shrinks the crest to 36 px, sets `Study Academy` to 21 px untruncated, and compacts the right side to two crisp 40x40 px 3D icon keys (`Accolades` and `+`).
- **O's desktop Accolades button drops the word `Accolades` and shows only `[card] 3` (O 6.1).** On a 1440 px desktop bar with hundreds of pixels of open space, `[card] 3` next to `Add a Class` looks like a mysterious counter pill rather than a destination. Sam has to hover to discover it opens Accolades. My desktop bar gives ONE clean 3D key `[card glyph] Accolades` (plus a small dot when a new card is earned, zero nested count pill), and uses the icon-only 40x40 px key only on phone.

**Where both are weak**
- **Study Academy's crest artwork.** I proposed replacing the constellation icon with an open-book shield crest; O left the crest unaddressed. Neither of us checked whether the owner wants to keep the existing constellation emblem from PR #482 or replace it.
- **Joining a second school from `+ Add a Class` -> `Another School`.** Neither spec describes how the new school tab animates into the bar and whether the view switches immediately to the newly added school.

---

### 1.7 Class Stream and Classwork

**Where O is better than N**
- **Classwork toolbar and folded `Finished` section (O 4.4): Adopt.** O replaces my chip wall (`All Topics | Trigonometry | ...`) with two crisp 3D keys (`Sort: Due Date` and `All Topics` sheet) and automatically folds finished work into a closed `Finished` folder above `Archived`. That obeys `EXPERIENCE.md` ("never a wall of chips") and removes the manual `Hide Done` toggle completely.
- **Sticky collapsing class banner on scroll (O 4.2, 4.7): Adopt.** Shrinking the banner from 140 px to 64 px on desktop (112 px to 56 px on phone) while keeping `Stream | Classwork` pinned underneath frees huge reading room on long Streams.
- **Amber `Due Friday` chip directly beside the post timestamp in Stream (O 4.3): Adopt.** Sam spots deadlines immediately while scanning posts.

**Where N is better than O (concrete click-by-click moments)**
- **O gives finished and unfinished Stream attachments equal button weight (O 4.3).** Teacher A posts 3 lessons for Friday's review. Sam has finished 2 of them and opens Math on Thursday night. In O's Stream, all 3 rows sit stacked in one column with right-side status labels (`Done`, `Done`, `Start`), and the post does not quiet the completed rows. In my Stream, 2+ attachments sit side by side on desktop and finished attachments drop the loud `Start ->` pill for a quiet green `Done` label, so the 1 remaining lesson grabs Sam's eye instantly.
- **O's phone class banner collides when `Update` is present (O 4.2, 4.7).** O puts Back, 36 px class name, 72 px teacher portrait + name + check, `Update` button, and `...` inside a 112 px phone banner with no mobile row layout. When Teacher A updates Math, `Update` collides with the teacher name on a 390 px screen, repeating PR #482's broken wrapping. My explicit 3-row phone banner (Row 1: `←` left, `Update` + `...` right; Row 2: `Math` + non-wrapping `MTH-10A` + check; Row 3: `24 px Avatar + Teacher A · Grade 10` on one line) prevents every wrap collision.
- **O drops `Teacher's Order` from Classwork Sort (O 4.4).** O only offers `Due Date`, `Topic`, and `Newest`. When Teacher A assigns 4 lessons all due Friday (or unscheduled practice units), `Due Date` scrambles the exact learning sequence Teacher A built. Keeping `Teacher's Order` as a sort choice (and as the tie-breaker for equal due dates) fixes this.

**Where both are weak**
- **Anxiety around the `Update` button.** Both specs place an `Update` 3D button in the class header, yet neither tells Sam what changed ("1 new lesson added; your progress is kept") before or after pressing it. A student before a Friday test may be afraid clicking `Update` will reset their completed steps.

---

### 1.8 Installed (and Solo Library)

**Where O is better than N**
- **Bundles first on the left rail, selecting the last-opened bundle on arrival, with maker face + standing + progress ring right on each tile (O 5.2): Adopt.** Sam opens Installed on Thursday night to finish `Study Kit for Friday's Math Test`. In O's layout, that bundle is at the top of the rail and already open on arrival: zero clicks. My layout put `All Active` first, forcing an extra click every time.
- **AI-made lesson `Preview` button + `Not What I Wanted` + one-time `"Was this right?"` feedback (O 5.4): Adopt.** I buried `Preview Outline` and `Edit With AI` inside a `...` overflow menu that most students never open before clicking a lesson. O's `Preview` button on an unstarted AI lesson (opening step 1 in a sheet with `Start Lesson` and `Not What I Wanted` -> `Remove` or `Change It in Create`) directly answers the owner's concern about AI lessons missing the mark, without nagging official lessons.
- **Cutting redundant filter/sort controls inside small groups (O 5.3): Adopt.** Inside a single bundle or subject, deleting extra status strips and sort dropdowns keeps the right pane calm.

**Where N is better than O (concrete click-by-click moments)**
- **O repeats "Installed" three times in 100 pixels on desktop and bloats mobile header height (O 5.1, 5.6).** In O 5.1, the top tab bar says `Installed`, the page header prints `Installed` at 28 px, AND the mode switch says `Installed | All Lessons`. On a 390x844 phone, stacking that redundant heading, the switch, the 72 px horizontal tile strip, and the group header pushes Lesson 1 past the middle of the screen. My spec deletes the duplicate H1 completely, labels the switch **`My Lessons | Browse All`**, and collapses 7 mobile chrome rows into 2 so 3 to 4 real lessons appear immediately above the bottom taskbar.
- **O rips finished lessons out of a numbered Bundle sequence (O 5.3).** Sam finishes Lesson 1 of Teacher A's 3-lesson `Study Kit for Friday's Math Test`. In O's design, Lesson 1 disappears from the list and hides inside a closed `Finished` folder at the bottom. Next time Sam opens the kit, it looks like a 2-lesson kit starting halfway through. For Subjects and `Everything`, O's closed `Finished` folder is great; inside a **numbered Bundle**, my compact 58 px collapsed done milestones (`✓ 1. Counting Arrangements · Done · View Card`) preserve the teacher's exact sequence while letting unfinished lessons stand tall.
- **O truncates real Bundle titles on the left rail at 22 characters (O 5.2).** `"Study Kit for Friday's Math Test"` is 32 characters. In O's 288 px one-line tile, it cuts to `"Study Kit for Friday's..."`, hiding `"Math Test"`. If Sam has two study kits for Friday (Math and Science), both tiles read identically! Widening the rail to 320 to 340 px and allowing **2 crisp lines** on Bundle tiles (as N does) keeps the full title readable.
- **Word choice honesty:** Note that O's section label **`Bundles`** is better than my **`Study Kits`** because not every bundle is a study kit (e.g., `"Waves and Motion Lab Pack"`). I adopt **`Bundles`** as the section name while keeping my 2-line title budget.

**Where both are weak**
- **The mobile Library swipe-down sheet.** O drops one sentence (`"The owner liked the phone Library swipe-down; keep it"`) without designing how it interacts with the new horizontal tile strip; I forgot to mention it entirely. If both a horizontal group strip AND a swipe-down filter sheet exist on phone, they must have distinct jobs (e.g., swipe-down opens the full vertical list of Bundles + Subjects when Sam has many groups, rather than duplicating a separate filter chip wall).

---

### 1.9 Accolades and Cards

**Where O is better than N**
- **Pocket-to-Carousel opening flow (O 6.3): Adopt.** Pressing a Class Pocket slides the pocket front down and raises its cards into a centered 300 px carousel where Sam can flip through every card in Math with arrows or touch swipes, then press `Back` to tuck them back into the pocket. My design forced Sam to click a tiny 140 px peeking card into a single-card modal, close the modal, and click the next tiny card one by one. O's carousel feels like actually opening a binder pocket.
- **Earned record + conditional `"5 of 5 right first try"` + graceful empty-facts fallback on the card back (O 6.2): Adopt.** Adding the teacher's 20 px face, `Math · Teacher A`, `"5 of 5 right first try"` (only when achieved, never shaming lower scores), and cleanly omitting the facts section when a lesson has none is much tighter than my three undefined rarity tiers (`Earned`, `Foil Rare`, `Secret Gold`), which I should drop.
- **`Past Classes` pockets at the end of Accolades (O 6.3): Adopt.** Cards earned last year stay collected instead of vanishing when the school year rolls over.
- **Explicitly retiring the Circuits card art until replaced (O 6.2): Adopt.**

**Where N is better than O (concrete click-by-click moments)**
- **O removes `Open Lesson` from earned cards (O 6.4).** Sam opens Math's pocket on Thursday night, flips their earned Unit Circle card, reads the three trig facts on the back, and decides to do a quick 2-minute review of that lesson. In O's design, `Open Lesson` only appears on locked cards, so Sam has to close Accolades, open Math, open Classwork, open Finished, and click Review. Putting two quiet 3D buttons below the centered card (`Flip Card` primary + `Open Lesson` quiet, as N does, while keeping taps on the card itself strictly flip-only) gives Sam a 1-click path without confusing cards with lesson buttons.
- **O's empty state assumes pockets exist (O 6.3).** On a brand-new `On My Own` account with 0 lessons installed, there are zero class or subject pockets to render. O's `"the pockets still show, empty"` leaves a blank sheet. My empty state (`Your First Card Waits Here` + `Browse Official Lessons`) handles 0-pocket accounts cleanly.
- **Desktop Accolades entry button label:** As noted in 1.6, showing `[card glyph] Accolades` on desktop (and icon-only on phone) avoids O's ambiguous bare `[card] 3` button.

**Where both are weak**
- **Keyboard navigation across the three layers (pockets -> carousel -> flipped card).** Neither spec defines exact focus handling (`Enter`/`Space` to flip, `Left`/`Right` to move cards, `Esc` stepping back one layer from carousel to pockets before closing the sheet).

---

### 1.10 The Tab Bar and Lesson Bubble (Desktop)

**Where O is better than N**
- **Keeping the lesson bubble open when Sam visits Home or a class (O 7.2): Adopt.** Suppose Sam is on Step 3 of 5 in Trig Practice and clicks `Study Academy` to re-read Teacher A's hint in the Stream. In my design, clicking `Study Academy` retracted and destroyed the lesson bubble, forcing Sam to navigate all the way back through the class or Installed. O keeps the bubble alive until Sam clicks `×` or finishes the lesson, so Sam jumps straight back to Step 3 in one click.
- **Origin-truthful lesson bubble (O 7.2): Adopt.** Launching an installed lesson from Home pops the bubble out of `Installed`; launching a class assignment from Home pops it out of `Study Academy`. My design popped Home-launched lessons out of the main capsule regardless of where they lived, breaking the spatial map.

**Where N is better than O (concrete click-by-click moments)**
- **O misplaces Profile inside the desktop tab bar and omits lockstep spacing (O 7.1, 7.2).** In the real Syntax desktop bar (`DesktopBar.tsx`), Profile is the round Sema avatar button on the far right beside Search, Create, and Menu. O 7.1 writes `"Home, the school tab, Profile on the right; and beside the tabs, separated by an 8 px gap, the Installed bubble"`, which puts Profile between the school tab and Installed. And when a lesson pops out of the school tab, my `1:1` GPU lockstep slide (`followerRef`) moves `Installed` cleanly out of the way and caps the lesson bubble at `180 px` with ellipsis so long titles never collide with the right-side toolbar.
- **O makes the desktop `×` close button hover-only (O 7.2).** On a school touchscreen Chromebook or for a keyboard-only student, a hover-only `×` is invisible and unreachable. Keeping a quiet, always-visible `22x22 px` `×` button (N 2.6) works for mouse, touch laptops, and keyboard alike.
- **O leaves two Search icons visible on Installed and Library.** My desktop bar automatically steps the Global Search icon aside on `/installed` and `/library` so two Search buttons never sit stacked in the top-right corner.

**Where both are weak**
- **Narrow desktop widths (1024 px to 1280 px) with 2+ schools and an open lesson bubble.** Neither spec defines which element compacts first (e.g., shortening the lesson bubble width, then scrolling the school tabs inside the main capsule) before anything collides with `Search | Create | Menu | Profile`.

---

### 1.11 Phone (Taskbar, Lesson Bubble, and Mobile Ergonomics)

**Where O is better than N**
- **Floating lesson bubble ABOVE the phone bottom bar, attached by a short stem to its parent tab (O 7.3): Adopt.** Putting the open lesson chip inside the bottom taskbar (my 2.6) stretches the bar wider and forces horizontal scrolling just to tap `Profile` or return to the lesson. Floating the open lesson pill cleanly above the dock (and hiding it while actively answering questions in the player) preserves one-tap return without crowding the bottom tabs.
- **Never auto-focusing Search on phone arrival (O 2.3, 2.8): Adopt.** Prevents the mobile keyboard from covering onboarding or Installed on load.

**Where N is better than O (concrete click-by-click moments)**
- **O's fixed non-scrolling phone bottom bar overflows 390 px on the very first school (O 7.3).** Measure O's bottom bar on a 390x844 phone (`366 px` inside `12 px` margins): `Home` (72 px) + `Study Academy` (145 px) + `Profile` (72 px) + `Installed` pill (92 px) + gaps (20 px) = **401 px**. With even one school, O's fixed bar reproduces PR #482's exact `Study Acad...` chop, and joining a second school (`Example Tutoring`) shatters the bar completely. My **unified horizontally scrollable glass taskbar** eliminates the cramped orphan button beside the dock, shows the full school name without truncation, and scales smoothly to 2+ schools.
- **O leaves mobile chrome bloat on Installed and wrap collisions on School and Class headers.** As traced in 1.6, 1.7, and 1.8, my phone layouts explicitly collapse Installed from 7 chrome rows to 2, keep `Study Academy` untruncated on the school bar with 40x40 px icon keys, and structure the Class Banner into 3 clean non-wrapping rows.

**Where both are weak**
- **Risk of `Profile` peeking off-screen on a 1-school phone in N's scrollable taskbar.** Criticizing my own design honestly: with my generous `min-width` values (`78 + 150 + 86 + 78 = 392 px`), `Profile` sits slightly clipped at the right edge even with just ONE school, which hurts discoverability. Tightening horizontal padding inside the unified dock so all 4 items (`Home`, `Study Academy`, `Installed`, `Profile`) fit visibly inside 366 px for 1 school, while enabling smooth horizontal scrolling with dynamic edge fades the moment a 2nd school is joined, fixes BOTH O's truncation crash and N's clipped-Profile flaw.

---

## 2. Disagreements on the Owner's Words

| Disagreement | Designer O's position | Designer N's position | Owner's recorded words / ruling | Verdict |
|---|---|---|---|---|
| **1. "How Do You Want to Learn?" mode screen** | Removes the mode question completely; folds it into a `Find Your School` screen with a Recommended school-search tile and a smaller `On My Own` key below (O 2.3). | Keeps a two-tile mode choice (`Where Are You Learning?`) with `With My School` badged **Recommended** and compact visual dioramas fitting on 390 px phone (N 2.1C). | `EXPERIENCE.md` 2 & 4.1: *"The two modes are shown, never hidden: in onboarding as two big 3D tiles, each with a small moving preview of its own tab bar and first page."* Later 12-14 feedback (O 0): *"Text weird, tiles terrible, With My School is Recommended."* | **Needs the owner.** The owner hated the wording and ugly tiles, not necessarily seeing both modes, yet O's fold saves a step. If O's fold is tried, `On My Own` must stay reachable above the phone keyboard. |
| **2. Class Pockets placement** | Inside **Accolades only**; School tab uses Google Classroom class tiles (O 6.3, 9 #6). | Inside **Accolades only**; School tab uses Google Classroom class tiles (N 2.5, 4 #3). | `CONFORMANCE.md` 5 records the owner change to *"Google Classroom-style full-width raised 3D class tiles"* on the School tab; later 12-14 words ask for *"class pockets"* in Accolades (superseding the earlier 06:15 *"No card pouches"* note). | **Decided by owner's latest 12-14 words** (both designers agree: Classroom tiles on School tab, Class Pockets inside Accolades only). |
| **3. Phone bottom taskbar: scrollable unified dock vs separate `Installed` pill** | Keeps `Installed` as a separate pill at the right end of a fixed bottom bar (O 7.3). | Replaces the separated button with ONE unified horizontally scrollable glass taskbar (N 2.6). | `EXPERIENCE.md` 2: *"Others is a small round bubble next to the tab bar, not a tab"* (renamed `Installed`, `CONFORMANCE.md` 2). That rule was designed on desktop; no owner ruling yet on phone scrolling vs separate pill. | **Needs the owner.** Keep the separate `Installed` capsule on desktop; on 390 px phone, a unified dock (fitting 1 school without scroll, scrolling smoothly on 2+ schools) is the only way to stop `Study Acad...` truncation. |
| **4. Class codes (`MTH-10A`) on tiles and headers** | Hides class codes everywhere from students; puts `Copy Class Link` in `...` (O 4.1, 4.7). | Shows `MTH-10A` on class tiles, onboarding class cards, and as a copyable pill in the class header (N 2.1A, 2.3A, 2.3B). | `CONFORMANCE.md` 5 explicitly records as owner changes: class tiles *"with... class codes"* and class hero banner *"with one-tap copyable class code pill"*, plus *"Class Code join"* in Add a Class (`CONFORMANCE.md` 9). | **Decided for N.** Keep `MTH-10A` visible and copyable (and adopt O's `Copy Class Link` in `...` as well). |
| **5. Welcome scenes: 3 beats vs 2 scenes** | One Unit Circle, **3 beats**: Drag -> Find sine = 1/2 -> Earn the Card (O 2.1). | **2 scenes**: Drag Unit Circle to 30 degrees -> Earn the Card (N 2.1C). | `EXPERIENCE.md` 4.1: *"Three short scenes... a graph you drag, a question that checks your thinking, a finished course turning into a card... there are three scenes, no more."* Plus 12-14 ruling: use the owner's graph and trigonometry. | **Decided for O.** One continuous Unit Circle across all 3 beats honors both `EXPERIENCE.md` and the 12-14 trigonometry ruling. |
| **6. Direct class link: skip or show "Your Other Classes"** | Inserts Screen 3 (`Your Other Classes`) after Circle Join before landing in Math (O 2.2). | Skips extra classes on a direct class link and drops straight into Math's Stream (N 2.1A). | `EXPERIENCE.md` Principle 8: *"The way in decides the path... Nobody is asked what a link already says."* | **Decided for N.** A direct class link already names the class; go straight to Math's Stream and leave adding other classes to the school tab. |
| **7. Accolades button: `[icon] 3` vs `[icon] Accolades`** | One 3D key with card glyph + count (`3`), no word on desktop (O 6.1). | One 3D key with `[card glyph] Accolades` on desktop, icon-only 40x40 key on phone, no count pill (N 2.3A, 2.5). | `EXPERIENCE.md` Principle 5 (*"No counts beside titles, nothing stacked twice"*), 5.1 (*"the Accolades icon (a 3D icon button)"*), and 12-14 *"ONE button"*. | **Needs the owner** on the label detail (`Accolades` text vs count `3` vs icon alone on desktop). Both agree strictly ONE button with an unread dot and zero nested pill. |
| **8. Bundle terminology & `Finished` lessons in Installed** | Calls groups **Bundles**; puts `Finished` as a closed folder at the bottom of the right pane (O 0, 5.2, 5.3). | Calls groups **Study Kits**; puts `Finished` as a left-rail swap card and collapses done steps inside kits (N 2.4). | `CONFORMANCE.md` 6 and O 0 use **Bundles** (`"Study Kit for Friday's Math Test"` is one bundle's title). Owner ruled students do not redo finished lessons. | **Decided for O on `Bundles` naming**; **Needs the owner** on whether `Finished` is a closed bottom folder (O) or a left-rail group (N). Inside a numbered Bundle, keep N's collapsed milestone rows so order never breaks. |
| **9. Home `Your Progress` interaction** | Per-topic/class percentage rings; flips the tile in place for `All`; shows `0%` rows on First Visit (O 3.3, 3.4). | Single total donut on active Home; `Your Classes` quick list on First Visit (N 2.2). | Owner quote cited in O 3.4: *"percentages per topic; show finished; some interaction to show all."* | **Decided for O** on per-topic percentages + show finished + interactive All (merge fix: open a sheet instead of a cramped in-place tile flip, and show `Your Classes` on Day 1 instead of `0%`). |
| **10. Card back record & rarity tiers** | 3 custom facts + date + teacher face + conditional `"5 of 5 right first try"` + stronger foil when all right (O 6.2). | 3 custom facts + date + Official seal + 3 rarity tiers (`Earned`, `Foil Rare`, `Secret Gold`), no accuracy text (N 2.5). | Owner asked for 3 custom facts on the card back; no ruling on accuracy lines or multiple rarity tiers. | **Needs the owner.** Recommend O's clean Earned vs All-Right Foil with conditional `"5 of 5 right first try"`, and cut N's undefined 3 rarity tiers. |
| **11. Desktop lesson bubble persistence** | Bubble stays open in the tab bar when Sam visits Home or a class until `×` or finished (O 7.2). | Bubble retracts as soon as Sam switches to Home or School (N 2.6). | `CONFORMANCE.md` 2 specifies an attached lesson bubble with color dot and `×` close button. | **Decided for O.** A dedicated `×` button exists specifically so the lesson stays reachable while checking another page. |

---

## 3. Merged Recommendation Per Screen (Best of Both)

### 3.1 Onboarding: Teacher / School Link Arrival
Keep N's sign-up context pill (`Teacher A · Math (MTH-10A)` or `Joining Study Academy`) so the student trusts the link before creating an account.
On a direct class link, adopt O's invitation screen showing the real Math class tile, `Official School` badge, `MTH-10A` code, Teacher A's latest post quote, and one button `Join Math` directly under the card (bottom-pinned on phone).
After Circle Join, drop a direct class link straight into Math's Stream with zero "Your Other Classes" detour and zero starter lessons; run Grade -> Classes only on a school-wide link (auto-skipping Grade if a school has 0 or 1 grades).
On the Classes step, use N's bright mini-classroom cards (protected 56 px teacher portraits, visible `MTH-10A` codes, coloured ring selection) paired with O's rule that nothing unchosen is pre-ticked (`Skip for Now` / `Done`).
Add a compact in-app "Join Class?" sheet for already-signed-in students who tap a new teacher's link later in the term.

### 3.2 Onboarding: Friend's Link Arrival
Show Friend A's avatar and shared title right above the sign-up form, then open one focused share screen with Friend A's name printed once and their optional note.
Use N's raised 3D lesson tile (never a collector card, keeping cards strictly as earned rewards) showing an explicit `Official Syntax Lesson` or `Made With AI · Friend A` trust pill, or a short numbered lesson list if Friend A shared a bundle.
Adopt O's flow: `Start Lesson` launches immediately (with quiet `See What Syntax Is First` running Unit Circle Beats 1 and 2 and returning here), and ask `Does Your School Use Syntax?` once AFTER Sam finishes or closes the lesson.
Include N's clean recovery screen (`This Invite Link Expired` -> `Join Your School` / `Browse All Lessons`) for broken or outdated links.

### 3.3 Onboarding: Plain Visit Arrival (Welcome, Mode, Search, Starters)
Adopt O's single continuous Unit Circle stage built on `LessonGraph` physics across all 3 beats: Beat 1 `Drag the Point` (keep `Next` visible from start and support full keyboard arrows), Beat 2 `Find It Yourself` (`Where is sine 1/2?` with the dashed hint line), and Beat 3 `Earn the Card` (circle morphs into the card face and flips once).
For Mode and School Search, present the two modes clearly (`With My School` badged **Recommended** and `On My Own`, fitting 100% on a 390 px phone) or, if the owner approves O's folded single screen, anchor `On My Own` visibly above the phone keyboard so typing a missing school never hides it.
Allow School Search to match both school names and class codes (`MTH-10A`), never auto-focus the input on phone arrival, show `Official` badges with zero town subtext, and cut the Settings footnote.
Run `Pick a Few Lessons` ONLY on the On My Own path, with zero pre-checked items, 4 crisp starter tiles (Unit Circle first), and dynamic `Add These` / `Skip` button labels.
When replayed from Settings (`Show the Welcome Again`), exit cleanly back to Settings after Beat 3.

### 3.4 Onboarding: The Ending (All Arrivals)
Adopt O's stamped Official Seal (`STUDY ACADEMY · OFFICIAL SCHOOL ON SYNTAX` or `OFFICIAL SYNTAX LESSONS`) beside Sema, using the exact seal printed on official collector cards.
Assemble the real navigation bar in place (sliding down at the top on desktop, gliding up at the bottom on phone) so the stage morphs directly into the live app with zero cut and zero fake `Others` preview.
Auto-handoff cleanly on direct deep-links (pausing on hover/focus or reduced motion, with a crisp `Go` key available right away), landing directly on Math's Stream with Teacher A's Friday post gently glowing for 2 seconds, or on Home for general/solo paths.

### 3.5 Home (Owned by Designer O)
Adopt O's 12-column desktop Board fitting one viewport (`Welcome`, `Due Soon`, `Your Progress`, 2-row `Next Up`, conditional `Try Next`), O's strict 5-tier Next Up priority order, whole-tile clickable `Next Up` with zero internal `Continue` button, and O's Loading / Error / Offline states.
On a brand-new account with nothing joined, keep O's calm single centered tile (`Join Your School` Recommended + `Pick Some Lessons`), adding a `Browse All Lessons` link inside the picker so returning learners are never trapped in 6 starters.
On First Visit right after joining a school (0 steps done), replace O's three `0%` rows with N's `Your Classes` quick-jump rows so Day 1 feels welcoming and useful; switch to O's per-topic percentage rings as soon as Sam completes a step.
Have `All` on `Your Progress` open a clean centered sheet (instead of an in-place tile flip that traps nested scrollbars), and add the school crest prefix on `Due Soon` / `Next Up` whenever Sam belongs to 2+ schools.

### 3.6 The School Tab (School Bar, Class Tiles, Past Classes)
Use N's compact sticky school bar so `Study Academy` NEVER truncates on a 390 px phone: crest + full school name + Official check (zero town subtext) left, and strictly two 3D keys right (`[card glyph] Accolades` with unread dot on desktop / 40x40 icon key on phone, and `+ Add a Class` / 40x40 `+` key on phone).
Adopt O's calmer 3-column Google Classroom tiles (64 px overlapping teacher portrait, 1-line post snippet + time, amber `Due Friday` only when due within 7 days, unread dot top-left, `Copy Class Link` in `...`, shared-element morph into class header) while keeping N's non-wrapping `MTH-10A` code pill on the banner and a quiet 4 px progress track along the bottom when started.
Keep official checks strictly on official classes, mark student clubs with the community glyph + `Made by Student A`, and keep `Past Classes` as a closed 3D folder at the bottom.

### 3.7 Class Stream and Classwork
Adopt O's collapsible sticky class banner (`140 -> 64 px` desk, `112 -> 56 px` phone) with `Stream | Classwork` pinned beneath it (Stream default), using N's explicit 3-row phone header so `MTH-10A`, `Teacher A · Grade 10`, and `Update` never collide or wrap on 390 px.
Keep the one-tap copyable `MTH-10A` pill in the banner and give the `Update` button a clear reassurance line ("New work added; your progress is kept") when tapped.
In Stream, adopt O's amber due chip beside the post timestamp and N's 2-column desktop attachment grid where finished lessons drop their `Start ->` pill for a calm green `Done` label so remaining work stands out immediately.
In Classwork, adopt O's clean two-control toolbar (`Sort` with `Due Date`, `Teacher's Order`, `Topic`, `Newest` + `All Topics` sheet, zero chip walls) and closed `Finished` + `Archived` folders at the bottom.

### 3.8 Installed (and Solo Library)
Use N's clean single-row top bar (`My Lessons | Browse All` capsule, zero triple "Installed" repetition, expandable Search, `+ Add`, and `Accolades` only in On My Own mode), collapsing phone chrome to 2 rows so real lessons start immediately.
Adopt O's left-rail ordering and richness (**Bundles** first, auto-selecting the most recently opened bundle, then **By Subject**, then **Everything**, with maker face + standing + progress ring on each separated 3D tile) at N's wider 320 to 340 px width allowing 2-line titles so `"Study Kit for Friday's Math Test"` never clips.
In Subjects and `Everything`, fold finished lessons into O's closed `Finished` folder at the bottom (with card thumbnails linking to Accolades); inside a numbered Bundle, use N's compact 58 px collapsed done milestones so the teacher's numbered sequence (`1, 2, 3`) stays intact.
Adopt O's AI-made lesson flow (`Made With AI` chip, `Preview` button on first open with `Start Lesson` / `Not What I Wanted` -> `Remove` or `Change It in Create`, plus one-time `"Was this right?"` feedback), and define the phone swipe-down sheet specifically as the full vertical group switcher when Sam has many Bundles/Subjects.

### 3.9 Accolades and Cards
Keep strictly ONE raised 3D entry button (`[card glyph] Accolades` desk / 40x40 icon key phone, unread dot when new, zero nested count pill) on the School bar, Solo Library bar, and Profile, opening a wide gallery sheet with a calm `Earned` progress bar in the header.
Adopt O's Class Pockets (one per active class, `Installed` / `On My Own`, and `Past Classes` at the end) opening into a centered 300 px card carousel with `Back` tucking cards cleanly back into the pocket, plus N's calm 0-pocket empty state (`Your First Card Waits Here` + `Browse Official Lessons`).
Adopt O's true two-sided card back (three custom facts from `.syntax`, earned date, teacher face + class, conditional `"5 of 5 right first try"`, Official seal, graceful empty-facts fallback, Earned vs All-Right Foil with zero extra rarity tiers) and keep Circuits card art retired until replaced.
Keep taps on the card strictly flip-only, place `Flip Card` (primary) and `Open Lesson` (quiet) 3D buttons beneath the centered card for both locked and earned cards, and wire full keyboard controls (`Arrow` carousel, `Enter`/`Space` flip, `Esc` step back).

### 3.10 Desktop Tab Bar and Lesson Bubble
Keep Syntax's real desktop bar layout: `Syntax` mark + Main Capsule (`Home | [Crest] Study Academy`) + 10 px gap + standalone `Installed` capsule on the left; `Search` (auto-hidden on Installed/Library), `Create`, `Menu`, and round Sema `Profile` on the far right.
Adopt O's origin-truthful persistent lesson bubble: launching any lesson pops it out of its true parent (`Study Academy` or `Installed`) and keeps it alive when Sam visits Home or another tab until Sam clicks `×` or finishes the lesson.
Keep N's `1:1` GPU lockstep slide (`followerRef`), `180 px` max-width ellipsis with tooltip, and always-visible `22x22 px` `×` close target (so touch laptops and keyboard users are never blocked), with compact width shedding at 1024 to 1280 px when 2+ schools are joined.

### 3.11 Phone Navigation and Mobile Layouts
Use N's ONE unified glass bottom taskbar (`Home | [Crest] Study Academy | Installed | Profile`, zero separated orphan button beside the dock), tuned with compact horizontal padding so all 4 items fit visibly on a 390 px screen with 1 school (zero clipped `Profile`, zero `Study Acad...` truncation) and scroll smoothly with dynamic edge fades the moment a 2nd school is added.
Adopt O's floating open-lesson pill hovering cleanly **above** the bottom taskbar, anchored by a short stem over its parent tab (`Study Academy` or `Installed`), hiding smoothly whenever Sam is inside the active question player so `Check` / `Continue` owns the bottom edge.
Keep N's mobile anti-chrome discipline across every screen: 2-row Installed top, 3-row non-wrapping Class Banner, 40x40 px icon controls on the School bar, bottom-pinned onboarding primary buttons, and zero auto-focused search inputs on arrival.
