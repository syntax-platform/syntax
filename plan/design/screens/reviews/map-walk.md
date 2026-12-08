# The map walk: five journeys, walked on both versions and on the map

Status: whole. Review of the map of every screen (`SITE.md`), 2026-12-06, by a reviewer who did not write it. Awaiting the writer's answers.

Sections, in order: summary, the five journeys, the twelve doubts, journeys the map does not have, where the map contradicts the owner, what the map must change, all findings ranked, what was not checked, what was assumed.

## Summary

I did each journey for real on the original app (called "the reference build" here) and on the Dev site, signed out, on a desk and on a phone. Then I walked each one on the map, using only what the map says each screen holds.

**How many journeys hold**

- Two of the five hold exactly as the map tells them: coming back to the next lesson, and looking at your own progress.
- Two hold on their main route and fail on a side route or a count: the first visit, and fixing something in settings.
- One does not hold: finding and adding a course. Three of its five ways in have a gap.

**The three most serious problems**

1. **Search stops dead on the Library.** The map has one search field. On the Library it only narrows the person's own courses. So a person standing on the Library who types the name of a course they do not have, or types "sound" to find a setting, is told "No course matches" and offered nothing else. The same word typed on Home would have found it. The Library is the screen the map itself says is for "adding one".
2. **"I added it. Where is it?"** Two rules in the map hide a course a person has just added. The Add screen "lists only what you could add", so the course leaves that screen the moment it is added and only a small notice is left. And the first-visit page stays in Home's place "until a first lesson has been started", so a person who has courses but has not started one opens Syntax to a page that does not show them. The owner has been angry about exactly this before: "I add but I don't see the course anywhere in the UI."
3. **A course that is not on Syntax's own list cannot be passed on.** A teacher can bring a course in from a file. Nothing in the map says how that teacher gives it to a class: "Copy link" has nothing to point at. And the map is uneven about trust: a file is looked at before it is added, a link someone sent is added in one tap with no look.

**The one thing the map gets most right**

One tap from opening Syntax to being in a lesson, with no dialog and no account. I measured three taps on the reference build and six on the Dev site for a newcomer. For someone coming back, the reference build took one tap and the Dev site had no way at all from its home page. The map keeps the best of the first and fixes the second.

**The ten findings that matter most** (each is set out with its case under its journey)

| No. | Finding | Kind |
|---|---|---|
| W1 | Search on the Library ends in "No course matches" for a course to add and for any setting. | Stuck |
| W2 | A course added on the Add screen leaves that screen at once. Only a notice remains. | Stuck |
| W3 | The first-visit page shows in Home's place for anyone who has courses but no lesson started on this device. | Stuck |
| W4 | A link to a course that is not on the list is not defined. A course from a file cannot be shared. | Stuck |
| W5 | The map never says where "Close" in a lesson leads, or what the end of a course's last lesson offers. | Missing step |
| W6 | On the Add screen a course is a row with an "Add" button in one section and a card with no button in another. The tap count depends on which. | Longer |
| W7 | Pasting a link is a sixth way in. The map's table counts five. | Missing step |
| W8 | "Sound was one tap in the bar" is true on a desk only. On a phone neither version has that button. | Claim not reproduced |
| W9 | "The bar offers five things at most" is not true of the map's own bar: six with a course open, seven in the settings area. | Claim not reproduced |
| W10 | The first-visit button has three names in three sections: "Start learning", "Start", and the action "Add and start". | Wording |

Seventeen more findings, mostly smaller, are under the journeys and the doubts, and all twenty-seven are ranked near the end. Every one has an exact change under "What the map must change".

## Journey 1. A first visit, to the first answered question

**Verdict: holds on its main route.** One tap to be in a lesson is real and is far better than both versions. Three things around it are not said.

| | Reference build, desk | Reference build, phone | Dev, desk | Dev, phone | The map, both |
|---|---|---|---|---|---|
| Taps to be in a lesson | 3 | 3 | 6 | 6 | 1 |
| Taps to the first answered question | 6 | 6 | 9 | 9 | 2, "may be" 3 |
| Needs an account | No | No | No | No | No |

### What I did

- **Reference build.** A dialog covers the home page. "Continue" (1). A second step, "Pick your look", with "Start learning" (2). The dialog closes onto the home page, where "Start" (3) opens the lesson. The first page is a thing to drag, with no question: "Continue" (4). Then the first question: an answer (5), "Check" (6). Pressing "Skip" on the dialog saves one tap. On a phone the bar is icons with no words, and the lesson said "Loading course…" for about a second.
- **Dev.** The same dialog: "Continue" (1), "Get started" (2). The home page has nothing to learn. Its largest button is "Community Hub" (3). There, "Install" on the one course (4). A panel asks "Install Growing Patterns v1.1.0?", says "This code runs with the same browser access as Syntax", shows an ID, a long address and a long string of letters and digits, and its button is "Install native package" (5). Then "Open" (6) and the lesson is open. "Continue to question" (7), an answer (8), "Check answer" (9). A newcomer would stop at the panel.

### The map's claims, checked

- "The original took three (two steps of a dialog, then 'Start')". **Reproduced:** 3, on a desk and a phone.
- "Dev could not do it at all without adding a course first". **Reproduced,** and it can be done: 6 taps, with no account.
- "Tap 2: the first answer". **Not reproduced on either version.** See W12.

### Findings

**W3. The first-visit page is shown to people who are not on a first visit. (Stuck.)** The map shows Welcome in Home's place "until a first lesson has been started on this device". Three people have courses and no lesson started here:
- Someone who added a course from the Add screen and did not press the notice's "Start". Next day they open Syntax. They see Sema, "Learn by doing." and one course that is not the one they chose. Their own course is one tab away and nothing says so.
- Someone who signs in on a second device. The map says signing in brings "the list of your courses and your settings" and that "progress stays on each device". So they have six courses and no lesson started here. Home is replaced by the newcomer's page.
- Someone who deletes their progress on You. The map does not say whether Welcome comes back.

The test should be "this device has no course", not "no lesson started".

**W11. The map never says what frame Welcome has. (Missing step.)** Section 5 gives a phone two top bars: one for "Home, Library and You", one for "every other screen" with a back arrow. Welcome is neither. If it has no tabs, a newcomer who does not want the one course offered has no way to another. If it has tabs, the map should say that the Home tab is marked and that the Library, empty, offers "Start with one of these". The same gap holds for a person who arrives by a link on a phone: the Course page has a back arrow "Back to" a place, and the map names that place only for the settings area ("Home").

**W12. The count to the first answer cannot be promised by the map. (Claim not reproduced.)** The map counts tap 2 as "the first answer". On both versions the first lesson opens on a page with no question, then needs an answer and a "Check": three more taps, not one. Whether a lesson opens on a question is a fact about the course a newcomer is given. Section 10 lists that course as not decided. The count belongs there as a condition on the choice: the newcomer's first lesson opens on a question.

**W10. One button, three names. (Wording.)** Section 6 calls the Welcome button "Start learning". Section 8 says the lead on Welcome carries "Continue" or "Start". Section 7 defines "Add and start" as "Add a course and open its first lesson in one press", which is exactly what this button does ("The course is now in the Library"). Pick one. "Start learning" is not in the map's own list of actions.

### Edges

- **Nothing on the device, and offline.** A first visit needs a connection to open Syntax at all. If the first course is not shipped inside Syntax, "Start learning" needs one too. Section 8's "Needs a connection" covers it. Holds.
- **A phone in one hand.** The button is the lead's button and rule 6 keeps it above the fold. Holds.
- **"/welcome at any time after".** The map keeps this address and a setting, "See the welcome page again". For someone on lesson 7 of that course, what does its button do? "Start" means "open a course's first lesson". The map should say the button reads "Continue" for them, or drop the address.

## Journey 2. Coming back, to the next lesson

**Verdict: holds.** One tap, as the map says, and I measured the same on the reference build. Two steps just after it are not written.

| | Reference build, desk | Reference build, phone | Dev, desk | Dev, phone | The map, both |
|---|---|---|---|---|---|
| From opening Syntax | 1 | 1 | Cannot from Home. 2 by the Library | Cannot from Home. 2 by the Library | 1 |
| From the Library | 2 | 2 | 1 | 1 | 2 |
| Reopens where you stopped | Yes | Yes | No, at the start | No, at the start | Yes |

The map counts "from the Library" from a person already standing on the Library. Counted from opening Syntax it is 3 on the reference build and on the map.

### What I did

- **Reference build.** I stopped in the middle of a lesson and opened the app again. The home page's button had changed from "Start" to "Continue". "Continue" (1) reopened the lesson on the page where I stopped, with my answer still there. From the Library: the course's cover (1) opens its page, and the button there (2) opens the lesson. That button says "Resume", with "Start over" beside it. On a phone that button sits on a card that floats over the path of lessons and hides part of it, as the map says.
- **Dev.** After adding a course and beginning its lesson, the home page did not change at all. It still said "Welcome to Syntax" over four tiles, and did not name the course. So there is no one-tap way back. The Library showed "1 app" and one card for the course. The whole card is pressed, there is no button on it, and it opens the lesson directly, at its first step and not where I stopped.

### The map's claims, checked

- "One tap". **Reproduced** on the reference build.
- "From the Library it is two". **Reproduced** on the reference build, counted from the Library.
- "The Dev site has ... no next lesson" (section 3). **Reproduced, and now with a course added,** which the writer could not do. See doubt 12.

### Findings

**W5. The map never says where "Close" leads. (Missing step.)** The lesson's "close button ... is the way out" (section 5). Out to where? On the reference build "Close" always lands on the course's page, even for a person who came from the home page. The map has three ways into a lesson (Home, Welcome, the Course page) and names no way back from any. It matters on a phone: the bottom tabs are hidden in a lesson, so the place Close leads decides which tab is marked when they return. One line settles it: Close returns to the screen the lesson was opened from, and to the Course page for a person who arrived at the lesson by its address.

**W13. The end of the last lesson is not written. (Missing step.)** "At the end of that lesson, 'Next lesson' is one more." There is no next lesson after the last one in a course. The Dev site's one-lesson course ended with "Lesson complete" and "Review lesson" and no way on. The map's Lesson screen "marks the finish and sends you on" and does not say where. It should: to the course's page when the course is finished, with one other course to try.

**W14. What Home's lead shows when the next course is not obvious. (Missing step.)** Section 8 says Home has "the lead for the next lesson". Three cases are not said:
- Two courses in progress: which one leads? The reference build let me switch the leading course on its home page in one tap. The map sends the other course's card to its Course page, so the second course is always two taps. That is a fair price, but the rule for which course leads (the one opened last) is not written anywhere.
- Every course finished: section 8 says "Finished courses are not shown" on Home, and that the lead's button can say "Review (all done)". Both cannot be true on Home.
- Courses added but none started: the lead says "Start" for which one?

**W15. The Lesson's "from" column names the Library, and the Library cannot start a lesson. (Wording.)** Section 2 says a person reaches a Lesson "From 'Start' or 'Continue' on Home, Library or Course". Section 8 says a Library card has no button and "opens the Course page". Welcome, which does start a lesson, is missing from the same line.

### Edges

- **Two courses.** Above, W14.
- **Forty courses.** Home "shows a few courses, never all of them". How many is not said. This belongs to the Home file, and the judge has that file, so I only note it.
- **Offline.** Courses on the device open, by section 8. Neither version says anything at all when the connection drops, so the map's strip is new and welcome. Holds.
- **Signed out.** No difference. Holds.
- **One hand.** "Continue" is the lead's button. Holds.

## Journey 3. Finding and adding a course

**Verdict: does not hold.** Two of the five ways in work as written (from Home, and from a link to a course on the list). Three have a gap, and there is a sixth way the table leaves out.

Desk and phone gave the same counts on both versions, so each cell is one number. "To have it" is the tap after which the course is the person's. "Learning" is the tap after which a lesson is open.

| Way in | Reference build | Dev | The map: to have it | The map: learning |
|---|---|---|---|---|
| From Home | Cannot. The home page offers no other course. | 3, then 4 | 2 | 2 |
| By its name | Cannot. There is no search. | Cannot. Search finds only what is already added. | 3 | 3 |
| By looking around | 4 taps reach a course's page and its button. Adding then asks for an account. | 4, then 5 | 3 | 4 |
| From a link someone sent | The address opens the course's page. 1 to learning, for a course already there. | Not walked | 1 | 1 |
| From a file | 4 taps to hand over the file | 4 taps to hand over the file | 5 | 6 |
| By pasting a link | Not walked | 5, then 6 | Not in the table | Not in the table |

### What I did

- **Reference build.** Its two courses are already there on a first visit, and both are built in. Signed out, there is nothing left to add: the list shows "Open" on both courses and "Installed" on every tool, and no screen offers to remove a built-in course. So adding from the list cannot be walked there. What I could walk: the Library tab (1), "Community Hub" (2), a course's card (3), which opens a page about the course with the button "Open course" (4). The source says the same button reads "Sign in to add" for a course a signed-out person does not have. By file: the three-line menu (1), "Plugins" (2), "Import file" (3), the file (4). A file that is not a course got this line on the page: "schemaVersion: Invalid input: expected 1".
- **Dev.** Its list holds one course and one tool, and a signed-out person can add both. From the home page: "Community Hub" (1), "Install" (2), the panel's "Install native package" (3). The row stays where it was and its button becomes "Open" (4). By looking around: the Library tab (1), "Community Hub" (2), "Install" (3), the panel (4), "Open" (5). By file: the Library tab (1), "Extensions" (2), "Upload .syntax" (3), the file (4). A file that is not a course got "invalid zip data". By a pasted link: the Library tab (1), "Extensions" (2), the first of four address fields (3), "Review native package" (4), "Install native package" (5). "Open" would be 6; I did not press it in that walk.
- **Search on Dev.** It opens as a panel over the page. Typing the added course's name found it. Typing the name of the tool I had not added found nothing about that tool. So on Dev a person cannot find something new by its name.

### The map's claims, checked

- "The original needed four taps and a sign-in." **Half reproduced.** Four taps: yes, I counted four to a course's own button by way of the list. The sign-in: I could not walk it, because nothing on the reference build is left to add. It is in the source ("Sign in to add").
- "Nothing here needs an account." Holds on the map. It already held on Dev, which the map does not say.
- "The file route is the longest." On the map, yes. On both versions the file route and the list route cost about the same.
- The map's words for a bad file ("This file isn't a Syntax course. Choose another file") are plain where both versions print a raw fault. No finding. It is a claim that checks out.
- Both versions keep an added course in the list, with its button changed to "Open". The map removes it from the list. See W2.

### The map, walked on paper

- **From Home.** Home has the row "Try next" (sections 4 and 8). A small card opens the Course page (section 8). The Course page's button for a person without the course is "Add and start" (section 7). Each press is named and each leads where the map says. **Holds, at 2.**
- **By its name.** Holds from Home, at 3. Fails from the Library (W1) and has no field at all on six of the phone's screens (W20).
- **By looking around.** The press named in the table, "'Add' on a course's row", is on a row. Section 8 says a course on Add is a small card with "nothing else" on it, and a card carries no button. So the thing I must press is not on that screen as section 8 draws it (W6). The judge has listed this row of section 6 as a change. I have not read that change.
- **From a link.** Holds at 1 for a course on Syntax's list. Not defined for any other course (W4).
- **From a file.** Every press is named. Holds at 5 and 6. One of the six is not needed (W17).

### Findings of journey 3

**W1. Search stops dead on the Library. (Stuck.)** Section 5: "On the Library, typing narrows the collection where it stands." Section 2: on the Library search "narrows the collection"; "anywhere else it opens a list". Step by step:
1. A person on the Library wants a course on trigonometry, which they do not have. They press the field at the top and type "trigonometry".
2. The grid empties. The page says "No course matches 'trigonometry'", "Check the spelling, or try a shorter word." and "Clear search".
3. The course exists, and is on the Add screen. Nothing on this page says so. The same word typed on Home would have listed it, by section 6.
4. The same happens for "sound". On the Library the one search cannot find a setting. On every other screen it can.

The judge has listed the nothing-found words of section 8 as a change. If that change adds matches from the list of courses to add, this agrees with the judge for courses. It still needs a rule for settings and places. The rule I would write: on the Library, search narrows the grid, and under the grid it lists what else matches, headed "More courses" and "Settings".

**W2. A course leaves the Add screen the moment it is added. (Stuck.)** Section 3: "Add lists only what you could add." Section 6: "'Add' on a course's row (3). The notice's 'Start' (4)." A person presses "Add". By the map's own rule the row is now gone from this list. What is left is one notice, which a swipe dismisses. If they miss it, the course is on no part of the screen they are looking at. The owner's words on this exact case: "I add but I don't see the course anywhere in the UI. Something is deeply wrong in the system." Both versions keep the row and change its button to "Open". The map should do the same: the row stays for as long as the person is on Add, and its "Add" becomes "Start".

**W4. A link to a course that is not on the list is not defined. (Stuck.)** A person adds a course from a file. Its Course page has a "More" menu with "Copy link" (section 2). They send the link to a friend. The friend's Syntax has never seen this course, and it is on no list. What does the friend see? The map has no answer. By its own rules it would be the Not here page: "There's nothing at this address." So the menu offers a link that cannot work. Either "Copy link" is left out for such a course and "Download this course as a file" takes its place, or the map says a link carries where the course comes from.

**W16. A file is looked at before adding. A link someone sent is not. (Stuck, by trust.)** The map keeps the file route long on purpose: "looking before adding is the one step that protects a learner from a file that is not what it claims". A pasted link also opens "Look before adding". A link that is clicked opens the Course page, where "Add and start" adds it in one tap. A link from a stranger is no safer than a file from a stranger. Choose one: the Course page is the look for everything (then a file opens the Course page too, and the sheet is not needed for courses), or a link to a course that is not on Syntax's own list shows the sheet first.

**W20. On a phone the Add screen has no search at all. (Stuck on a phone.)** Section 5, on a phone: on every screen but Home, Library and You, "the search field is not shown". And "no page has a second search field of its own". Add is the screen "where a course or tool is found". With forty things on its list, a person on a phone can only scroll, or go back to Home to search. On a desk the field is in the bar on every screen. The phone's Add screen should carry the same field in its top bar.

**W6. On Add a course is a row in one section and a card in another. (Longer.)** Section 6 presses "'Add' on a course's row". Section 8 lists Add under the small card: "the cover and the name, nothing else", pressed whole, opening the Course page. As a card the route is: Library (1), "Add a course" (2), the card (3), "Add and start" (4). That is 4 to have it and 4 to be learning, not 3 and 4, and it never uses the notice. As a row it breaks the owner's ruling that a card is the thing you press. The card route is the better one. The table should use it. **Agrees with the judge** that this row of section 6 changes.

**W7. Pasting a link is a way in, and the table leaves it out. (Missing step.)** Section 2 says Add takes a course "from the list, from a file, or from a link". Section 4 gives it one field, "Paste a link". Section 6 counts no such route. By the map it would be: Library (1), "Add a course" (2), the field (3), paste, the sheet's "Add" (4), the notice's "Start" (5). On Dev the same job took 5 taps to have it and offered four fields to choose from.

**W17. The file route makes a person press twice to start. (Longer.)** "Add" (5) on the sheet, then the notice's "Start" (6). The sheet is already a full stop where the person has read what the file holds. Its button can be "Add and start", with "Add" beside it in the neutral tint. That is 5 to be learning, and the same change takes one tap off the pasted link.

**W18. From a Course page the only way to have a course is to start it. (Longer.)** A person lining up three courses for the term, from links or from search, gets a lesson opened three times and must close each one. The Add screen's row had a plain "Add"; the Course page has only "Add and start". Put "Add to Library" in the Course page's "More" menu, or beside the lead's button in the neutral tint.

### Edges of journey 3

- **A first visit with nothing.** The Library's empty state offers four courses. The judge has changed those words, so no finding.
- **Forty courses.** On the Library this is the judge's file. On Add: W20.
- **Offline.** The list says "Can't reach the list right now. Your courses still work. Try again". A file is already on the device, so adding from a file should work offline. The map does not say. One line would settle it.
- **Signed out.** Nothing needs an account. Holds, and it already held on Dev.
- **One hand.** "Add a course" sits on the Library's title line, at the top of a phone, the hardest place for a thumb. That placement belongs to the Library file, so I only note it.
- **A course the person already has.** A link to it opens the Course page in its other state, with "Continue". Holds.

## Journey 4. Looking at one's own progress

**Verdict: holds.** One tap on a desk and on a phone, and it is the same tap for a person signed out. Neither version does that.

| | Reference build, desk | Reference build, phone | Dev, desk | Dev, phone | The map, both |
|---|---|---|---|---|---|
| Signed out | Cannot. No control leads there. | Cannot. | 2, and only through Search | 1 | 1 |
| Signed in | 2 (from the source, not walked) | 2 (from the source) | 2 (from the source) | 1 | 1 |

### What I did

- **Reference build, signed out.** I looked for a way to the page about me. The bar has "Sign in", which opens a dialog asking for a name and a handle. The three-line menu has Settings, Plugins, Community Hub and Welcome tour. Neither the home page nor the Library has a control that names a profile, progress or an account. The page exists, and I could only reach it by typing its address. It showed "Guest learner", "Sign in" three times on one screen (the bar, the top of the page, the sync card), four numbers, and a list of courses.
- **Dev, signed out.** On a phone: the last of five bottom tabs, a person's outline with no word (1). On a desk: nothing in the bar, and nothing in the three-line menu, leads there. The only way is Search: the field (1), type "profile", the result "Open Profile & Activity" (2). The page showed four numbers, a year of days as a grid, a chart of sessions, and, once I had finished a lesson, a row under "Saved Course & Tool Data" with "1 / 1 lesson complete" and "Delete data".
- **Progress in one course** is in other places on the reference build with no extra tap: the home page says "0 of 16 lessons completed", the Library card says "0/16 lessons", and the course's page has rings.

### The map's claims, checked

- "On the original and on Dev's desk it was two (the person's picture, then 'Profile' in its menu)." **True only for a person signed in.** There is no picture when signed out. Signed out, the reference build has no route at all and Dev's desk has one only through Search. The map's own rule is that signed out "is a normal way to use Syntax", so the sentence understates what the map fixes. The source of both versions does show the menu behind the picture: Profile, Settings, Sign out.
- "One tap, on a desk and a phone alike." Holds on the map: the round button at the far right of the bar on a desk, the You tab on a phone.

### Findings

**W9. "Five things at most are offered at once" is not true of the map's own bar. (Claim not reproduced.)** Section 5 says so right after listing the bar. Count what section 5 itself puts there:
- Main area: the mark, Home, Library, search, You. Five.
- With a course open: the mark, Home, Library, the course's name, search, You. Six.
- In the settings area: the mark, the back bubble, Settings, Extensions, Add, search, You. Seven.

Rule 7 counts destinations in a bar and allows five. Either the sentence goes, or it says what is counted: at most five tabs in the middle of the bar.

**W19. On a desk, "Settings" on You has no stated place. (Missing step.)** On a phone the map says where it is: "You also has one action, the word 'Settings'", in the top bar. On a desk, section 2 says Settings is reached "From 'Settings' on You", and nowhere says where on You it sits. You is a long page: this week, a year of days, every course, the account, what is saved. If "Settings" is at its foot, journey 5's second tap is below a long scroll. Say it once: "Settings" is on You's title line, at the right.

**W21. With no lesson finished, You opens on a sign-in. (Wording, and it bends a rule.)** Before any lesson the map gives You one line: "Finish a lesson and your days show up here." What is left on the page for a signed-out newcomer is "Sign in to keep your courses and settings on every device" and an empty list of saved data. Section 4 took the sign-in out of the bar so that "the eye should land on the learner's next step, not on a sign-in". On an empty You it lands on the sign-in. The empty You should lead with the one next step it has: the first lesson.

### Edges

- **Forty courses.** You lists "every course's '4 of 16 lessons'". Forty rows sit above the account and the saved data, which the owner asked for "at the bottom of the profile". The map does not say what happens past a few courses. A line is needed: You shows the courses in progress and a "See all" to the Library.
- **Offline.** Nothing on You needs a connection except signing in. Holds, by section 8.
- **A person who has deleted progress.** "Delete" on a saved row, one dialog. Holds. See W3 for what Home then shows.
- **One hand.** The You tab is at the right, under the thumb of a right hand, as the map says. On a desk the button is at the far right of the bar. Holds.

## Journey 5. Fixing something in settings

Example, as in the map: turning the sounds off.

**Verdict: holds on its tapped route. One claim about the two versions is wrong, and it changes the argument.**

| | Reference build, desk | Reference build, phone | Dev, desk | Dev, phone | The map, both |
|---|---|---|---|---|---|
| Sounds off, shortest way | 1 | 3 | 1 | 2 | 3 by tapping, 2 by Search |
| Sounds off, through the settings page | 3 | 3 | 3 | 3 | 3 |
| With a keyboard and no taps | No search to do it with | No search to do it with | Not tried | Not tried | Ctrl K, "sound", Enter |

### What I did

- **Reference build, desk.** A speaker button is in the bar. One tap.
- **Reference build, phone.** There is no speaker button in the phone's bar: it has a colour mode button, "Sign in" and the menu. So: the three-line menu (1), "Settings" (2), the switch (3). The switch is on one long page, 2,837 pixels down a screen that shows 844 at a time. Three taps and a long scroll.
- **Dev, desk.** A speaker button in the bar. One tap. Through the settings page: the menu (1), "Settings" (2), the switch (3), which is just below the first screenful.
- **Dev, phone.** The phone's top bar has neither the speaker nor the colour mode button: it has search, "Sign in" and the menu. The menu itself has a line "Sound On", so: the menu (1), "Sound On" (2). Two taps.
- **Search on Dev** found "Mute Sound Effects" for the word "sound". So the map's by-name route already exists on Dev.
- **The back bubble.** On both versions the bubble in the settings area says "Back to Library" whatever the person came from. I entered from the home page and it still said Library.

### The map's claims, checked

- "On the original and on Dev, sound was one tap in the bar." **True on a desk. Not true on a phone.** It was 3 on the reference build's phone and 2 on Dev's. See W8.
- "This is the one journey that got longer." **On a desk only.** On a phone the map's 3 equals the reference build's 3, and its Search route (2) equals Dev's 2.
- "The owner had both buttons in both builds." **On a desk.** On Dev's phone, which is the later statement of what the owner wanted, both buttons were already out of the bar.
- "The notice's 'See why' (1) opens Extensions with that tool's row open. 'Turn on' (2)." Could not be checked on either version: I did not break a tool. On paper each press is named. Holds.

### Findings

**W8. The map argues against itself with a count that is wrong on a phone. (Claim not reproduced.)** The map puts this journey in its own list of doubts because "sound was one tap in the bar" and is now three. On a phone it never was one tap. That matters for doubt 2: the map's choice costs two taps on a desk and nothing on a phone. The sentence in section 6 should say so.

**W22. "A phone's own volume keys cover the urgent case" is not a safe thing to lean on. (Claim not checked, and likely wrong in one common case.)** The urgent case is a phone in a quiet room. On many phones the side switch and the volume keys do not quiet sound that a web page plays. I did not test this on a real phone, so it is not a measured finding. The map should not rest a choice on it. What it can rest on is its own Search route, which is 2 taps on a phone, and the fact that a person inside a lesson has the lesson's own controls.

**W23. A person inside a lesson cannot reach the sound switch without leaving. (Stuck, for a moment.)** Sounds play in lessons. A lesson "takes the whole screen. No bar, no tabs." So no You button, no search field. The map says Ctrl K "opens Search anywhere outside a lesson's answer field", which helps a person with a keyboard and nobody on a phone. A learner whose phone chirps in class must close the lesson, press You, press "Settings", press the switch, then find the lesson again: five presses. The map hands everything inside a lesson to the lesson's own file. It should hand this over by name: the lesson's top row needs a way to quiet it.

**W24. The back bubble's name is new, and the map does not say what it does after moving about. (Missing step.)** Both versions always say "Back to Library". The map says the bubble names "the place the person came from: 'You', 'Library' or 'Home'". Two cases are not said:
- A person goes You, Settings, then the Extensions section, then Add. Does the bubble still say "You"? It should, and the map should say the bubble keeps the place the person entered the area from, however many sections they visit.
- A person opens Settings from Search while on a Course page. The three names do not include a course. The map should add: the bubble can name any screen outside the area, and a lesson is never one of them.

**W25. In the settings area on a phone, the tab that stays marked is not said for three ways in. (Missing step.)** The map says the bottom tab "that was marked on the way in stays marked": Library after "Add a course", You after "Settings". A person who arrives from Search, from the notice's "See why", or from a link has no tab "on the way in". Home's "See all" would leave Home marked on the Add screen, which reads oddly but follows the rule. Give the area one fallback: if no tab led here, You is marked.

### Edges

- **Signed out.** Settings work the same. The map's Settings are kept on the device. Holds.
- **Offline.** Nothing in Settings needs a connection. Holds.
- **One hand.** You (bottom right), then "Settings" (top right of a phone), then a switch. The second press is at the top of the screen. On a tall phone that is a stretch. The by-name route has the same problem: the search field is at the top, by the owner's ruling. No change proposed. It is the cost of that ruling.
- **A first visit.** A newcomer who wants dark mode before starting: Welcome, then where? See W11. If Welcome has no You tab, they cannot reach Settings at all until they have started a lesson.

## The writer's twelve doubts

For each: what I saw on the two versions, what the owner said, and whether that settles it. Nothing here is settled on taste. Eight are settled, two are settled in part, two stay open.

| No. | The doubt | Verdict |
|---|---|---|
| 1 | Tabs that change in the settings area | Settled in part |
| 2 | Sound and colour mode leave the bar | Settled on a phone, open on a desk |
| 3 | No menu behind the person's picture | Settled for the map, on taps |
| 4 | "You" as a name | Settled against: "Profile" |
| 5 | "Add" as the name of a screen | Settled against the bare word. The new name is open |
| 6 | "Page" for one screen of a lesson | Settled for the map |
| 7 | Tools are nearly invisible | Open |
| 8 | No welcome tour | Settled for the map |
| 9 | Two navigation styles | Settled: the underline goes |
| 10 | Extensions and Add are two screens | Open |
| 11 | Screens with no filled button | Settled for the map |
| 12 | Dev was walked without courses | Settled: it can be, and I did |

**1. The tabs that change. Settled in part.** That the tabs change is settled: both versions do it, the owner asked for it twice and kept it on Dev. Whether the movement can be calm is not settled by anything I saw, and cannot be on paper. It needs one built page. Two facts for that trial. On both versions the bubble always says "Back to Library", so the map's named bubble is new (W24). And on the reference build a course swaps the tabs too, for its own three, which on a phone are three icons with no words.

**2. Sound and colour mode. Settled on a phone, open on a desk.** On Dev's phone, the owner's later build, both buttons were already out of the bar. On the reference build's phone the sound button was out. So on a phone the map agrees with what the owner built, and costs nothing (W8). On a desk both versions have both buttons, the map costs two taps, and I found no word from the owner about them either way. That half stays open.

**3. No menu behind the picture. Settled for the map, on taps.** The menu on both versions holds Profile, Settings and Sign out (from the source; I did not sign in). With the map, progress goes from 2 taps to 1, and Settings and Sign out stay at 2. Nothing gets longer. Signed out, neither version has a picture or a menu at all, and the reference build has no way to the page. The owner liked the menu's layout. That is about its look, and is not something a walk can weigh.

**4. "You". Settled against. Use "Profile".** Every time the owner names this place, the word is "profile": "The profile page: massively improve", "at the bottom of the profile", "I love its profile page", and, on 12-05 at 22:30, of a page shown to them, "I like the Profile button". Both versions say "Profile" on the tab, in the menu and in Search. The map lists "Profile" under words never to use. The owner's word outranks the map, and the map names "Profile" as its own fallback.

**5. "Add". Settled against the bare word.** The map's rule is "One word for each thing". "Add" is in its table of things (a screen) and in its table of actions (a button). On the map a person presses "Add" on the screen called "Add", and a screen reader hears "Add" as one of three "Settings sections". That breaks the map's own rule, so the bare word fails. What replaces it is open. "Add a course" leaves out tools, which the screen also holds. The owner's own list of these sections, from memory, was "settings, extensions, courses".

**6. "Page". Settled for the map.** The reference build, shaped by the owner's hand, already says "Page 2 of 8" on a course's page, and "Previous page" inside a lesson. Dev's sample course uses "step" for both things at once: "Step 2 of 3" for the screen, and "Step 1 / 3" under it for part of the problem. That is the exact collision the map feared. One check remains: the lesson team's own word, which I did not read.

**7. Tools. Open.** On Dev a tool gets a card in the Library and a screen of its own. On the reference build tools are switches on two pages and buttons inside a lesson. The owner's "The library shows you albums" keeps tools out of the Library, which agrees with the map. But whether a tool can have its own screen is not decided (section 10), and until it is, the map has no route for using a tool after adding one. See the missing journeys.

**8. No welcome tour. Settled for the map.** The tour on both versions is two steps: Sema says hello, then "Pick your look". Nothing in it teaches. The map's Welcome has the hello, and the device picks the look. So there is nothing to replay. I found no word from the owner about the tour. One cost: a newcomer who wants the other look. See W11.

**9. Two navigation styles. Settled: the underline goes, and the setting with it.** The owner, 12-05 22:30: "I didn't like the underline thing". Rule 7 now says "A line under the word is not used". That is newer than the request for a choice (11-28). The map still leaves the underline as a possible second style, which contradicts the rule it must agree with. One fact the owner should hear: they said of the outlined style "That's why I made it the default". On the Dev site as it runs today the default is the underline. The outlined pill is the other choice. I switched it on and it looks as the map describes.

**10. Extensions and Add. Open.** The old split was real: on the reference build both pages list the same eight things, and both can add. The map's two screens share nothing, which removes that. But the strict rule has a cost I walked into: a course vanishes from Add when added (W2). Two screens with that rule relaxed, or one screen with two groups, both answer the owner's complaint. The evidence does not choose.

**11. No filled button. Settled for the map.** The doubt quotes the rule as it used to be. Rule 3 was rewritten after the owner's ruling: "A view has at most one filled, accented primary action, and a view that is a shelf of things to open has none." None is allowed. The map's own section 8 still says "One filled button on a screen" and should say "at most one".

**12. Dev with courses. Settled.** Dev adds a course with no account, so I saw it full. Its home page does not change: no course is named, and there is no next lesson. So the map's Home lead rests on the original alone, as the map says. Its Library says "1 app" over one card: the name and one line. The whole card is pressed, it has no button, and it opens the lesson. That is the owner's later ruling, already built. Its profile lists the course under saved data with "Delete data". And one thing the map misses:

**W26. The greeting has no signed-out form. (Missing step.)** The map's Home says "Welcome back, Ada". Signed out there is no name, and signed out is "a normal way to use Syntax". Dev says "Welcome to Syntax" when it has no name and "Welcome back" with one. The map should give the words: "Welcome back" alone.

## Journeys the map does not have

Seven journeys a real person would make, with no route, or half a route, on the map.

**M1. A teacher brings in a course that already exists.** The owner raised this one. The owner's picture of the teacher: "They'll just install the syntax tool". Walked on the map:
1. The teacher has the course as a file. Library (1), "Add a course" (2), "Choose a file" (3), the file (4), "Add" (5). It is in the teacher's Library. This part works.
2. Now thirty students need it. The Course page offers "Copy link". The course is on no list, so the link has nothing to open (W4). The map has no "give this course to someone".
3. The teacher fixes a mistake and has a new file. Does adding it again replace the old one? Does a student's progress survive? The map shows "nothing about updates until that is decided".
4. If what the teacher has is not a Syntax course at all (slides, a worksheet), the map says "This file isn't a Syntax course. Choose another file". That is a dead end for the one person who most needs a next step. It should say where a Syntax course comes from.

**M2. Opening one particular lesson.** A teacher says "do lesson 5 tonight". On the reference build every lesson on a course's page is pressed, and the home page lists the next two as buttons. On the map a Lesson is reached only "From 'Start' or 'Continue'". The Course page shows the lessons "in order", with marks, and "nothing is locked", but the map never says a lesson in that list is pressed. Search finds "a lesson" by name and the map does not say what pressing it opens.

**M3. Using a tool after adding it.** A tool's row on Add opens the sheet, then "Add". The notice's actions are "Undo", "Start" and "See why", and none fits a tool. The tool is then listed on Extensions and nowhere a learner goes. On Dev a tool gets a card and a screen of its own. The owner asked for the opposite of silence here: after adding, the thing is "easy to find again". The sheet should say where the tool will appear, and the notice should lead to its row.

**M4. Moving to a second device.** Sign in on the new device: the list of courses and the settings arrive. Progress does not, by the owner's own choice. So every course reads as not started, and the person thinks their work is lost. The pieces exist on You ("Download a backup", "Restore from a backup"), on two devices, and the map never joins them or says a word at the moment of signing in. See also W3: this person is shown the newcomer's page.

**M5. Two people, one device.** A family tablet, or a classroom set. Signed out is normal and progress is kept on the device, so the second person opens the first person's lessons, half done. The map has "Sign out" as a word and no line on what it does to what is on the device, and no way to start clean short of "Delete" on every row.

**M6. Removing a course, and getting it back.** Removing works: the Course page, "More", "Remove from Library", and "Removing keeps your progress." Then the kept progress shows as a row under "Saved on this device". Pressing that row opens the Course page, whose button says "Add and start". For a person with nine lessons done, "start" is the wrong word, and for a course that came from a file there is nothing to add it back from. One more thing: a course can be removed in two places (the Course page's menu, and Extensions), which is the "two screens doing one job" the map set out to end.

**M7. Finding out what is new in Syntax.** The owner said of a site they admire: "I love how it shows updates to the UI, with the commits and the popups". The map has no place for it: no notice, no page, no line in Settings. It may not belong in the first build. It belongs in section 10, as a thing not decided, so that it is not lost.

## Where the map still contradicts the owner

The six rulings named in my brief, each checked through the whole map.

| The owner's ruling | In the map |
|---|---|
| The Library is an even collection | Kept in sections 2, 3 and 8. **Two leftovers in section 4** say otherwise. |
| Hierarchy belongs on Home | Kept in section 8. The rule for which course leads is missing (W14). |
| The tabs are the outlined capsule with a sliding pill | Kept in section 5. **One leftover:** the underline is still held as a possible second style. |
| Search never takes the bar's place | Kept. A new fault of the same kind is W1: on the Library, search ends the person's flow with nothing. |
| The phone's bottom bar is spread wide | The map says "nearly the full width ... with a small even gap". **Agrees with the judge**, who has already changed it to gutter to gutter. |
| A card is the thing you press, with no Continue button | Kept in section 8. **Two leftovers:** sections 2 and 6. |

The leftovers, quoted:

1. **Section 4:** "The Library orders courses by when they were last opened." Section 8 gives the Library an order control whose first choice is "In progress first". The owner's words behind that control: finished courses "grouped at the bottom", or an order by what the person may want "to resume".
2. **Section 4:** "Who made a course is written on it." and "The subject is a word on the card." Rule 14, which is the owner's ruling, says a card carries "no subject label ... no author". Section 8's card has a name and one line.
3. **Section 5 and doubt 9:** the underline "is kept only as a possible second style in Settings". Rule 7 says "A line under the word is not used."
4. **Section 2, the Lesson row:** "From 'Start' or 'Continue' on Home, Library or Course." There is no such button on the Library (W15).
5. **Section 6:** "'Add' on a course's row". Section 8 makes a course on Add a card with no button (W6). **Agrees with the judge.**
6. **Section 8:** "One filled button on a screen". Rule 3 was rewritten after the owner's ruling to say at most one, and none on a shelf of things to open. The Library is such a shelf.

Two more, outside the six:

7. **The name "You".** The owner says "profile" every time, and said "I like the Profile button" of a page shown to them. See doubt 4.
8. **W27. The mark opens Home on the map. On both versions it opens the Library.** Both have the setting "Clicking the Syntax logo opens: Library / Home", with Library chosen on a fresh visit. The map turns the default round and section 3 does not record it. The method says a difference from the owner's builds is written down with its reason. The reason is good (Home now carries the next lesson). It should be written.

## What the map must change

Each change names the section, quotes the sentence as it stands, and gives the sentence as it should be. They are ranked: first what leaves a person stuck, then missing steps and longer journeys, then claims that did not check out, then wording and the owner's rulings. Where the judge has already listed a change, I say so and do not repeat it.

### A. So nobody is stuck

**1. (W3) Section 2, the Welcome row.**
- As it stands: "`/` in Home's place, until a first lesson has been started on this device. `/welcome` at any time after."
- Should be: "`/` in Home's place, while this device has no course. `/welcome` at any time after, where the button reads "Continue" for a person already in that course."

**2. (W1) Section 5, the frame on a desk, item 3.**
- As it stands: "On the Library, typing narrows the collection where it stands, and nothing else on the page moves. On any other screen, a list of matches opens under the field and the page behind stays as it was."
- Should be: "On the Library, typing narrows the collection where it stands, and nothing else on the page moves. Under the collection it lists whatever else matches, under the short headings "More courses" and "Settings", so a search on the Library never ends with nothing when the thing exists. On any other screen, a list of matches opens under the field and the page behind stays as it was."

**3. (W2) Section 3, the row "Managing and finding".**
- As it stands: "Neither. Extensions lists only what you have. Add lists only what you could add (U7)."
- Should be: "Neither. Extensions lists only what you have. Add lists what you could add. A thing added while the person is on Add keeps its place until they leave, marked as added, and pressing it opens it (U7, E19)."

**4. (W4, W16, W18) Section 2, the dialogs table, two rows.**
- As it stands: "| **Course menu** | Menu behind a "More" button | "Copy link" and "Remove from Library". | The Course page. | P18 |"
- Should be: "| **Course menu** | Menu behind a "More" button | "Add to Library" (for a course the person does not have), "Copy link" (only for a course whose link others can open) and "Remove from Library". | The Course page. | P18 |"
- As it stands, under "Look before adding", opened from: "Add, after a file is chosen or a link is pasted. A tool's row on Add."
- Should be: "Add, after a file is chosen or a link is pasted. A tool's row on Add. A link someone sent, when the course is not on Syntax's own list."

**5. (W20) Section 5, the frame on a phone, at the top, second bullet.**
- As it stands: "At most one action at the right (Course has "More"). The search field is not shown here."
- Should be: "At most one action at the right (Course has "More"). The search field is not shown here, except on Add, where it takes the place of the screen's name, because Add is where things are found."

**6. (W5, W13, W23) Section 5, "Where things live", the lesson.**
- As it stands: "**A lesson**: takes the whole screen. No bar, no tabs. The lesson's own top row has a close button at its left, which is the way out."
- Should be: "**A lesson**: takes the whole screen. No bar, no tabs. The lesson's own top row has a close button at its left, which is the way out: it returns to the screen the lesson was opened from, and to the Course page for a person who arrived by the lesson's address. The same row has a way to turn the lesson's sounds off, because Settings cannot be reached from inside a lesson. At the end of a course's last lesson there is no "Next lesson": the end leads back to the course and shows one course to try."

**7. (W11) Section 5, the frame on a phone, at the top, first bullet.**
- As it stands: "On Home, Library and You: the mark at the left, then the search field, which takes the rest of the width."
- Should be: "On Home, Welcome, Library and You: the mark at the left, then the search field, which takes the rest of the width. Welcome has the three bottom tabs, with Home marked. On any other screen a person who arrived by a link gets "Back to Home"."

### B. Missing steps, and journeys longer than they need be

**8. (W6, W7, W17) Section 6, journey 3, the table.** The first of these agrees with the judge, who has already listed this row. My wording, if it helps:
- As it stands: "| By looking around | Library (1), "Add a course" (2). **Add**. "Add" on a course's row (3). The notice's "Start" (4). | 3 | 4 |"
- Should be: "| By looking around | Library (1), "Add a course" (2). **Add**. Tap a course (3). **Course** page. "Add and start" (4). | 4 | 4 |"
- As it stands: "| From a file | Library (1), "Add a course" (2), "Choose a file" (3), the file (4). **Look before adding**. "Add" (5). The notice's "Start" (6). | 5 | 6 |"
- Should be: "| From a file | Library (1), "Add a course" (2), "Choose a file" (3), the file (4). **Look before adding**. "Add and start" (5). | 5 | 5 |"
- A row to add: "| By pasting a link | Library (1), "Add a course" (2), "Paste a link" (3), paste. **Look before adding**. "Add and start" (4). | 4 | 4 |"

**9. (W14) Section 8, the table of two screens, the Home row.**
- As it stands: "Finished courses are not shown."
- Should be: "Finished courses are not shown. The lead is the course opened last. With courses added and none started, it is the one added last, with "Start". With every course finished there is no lead, and Home opens on "Try next"."

**10. (W15, M2) Section 2, the Lesson row, and section 8, "How progress is shown".**
- As it stands: "From "Start" or "Continue" on Home, Library or Course."
- Should be: "From "Start" or "Continue" on Home, Welcome or Course, from a lesson in the Course page's list, and from "Next lesson" at a lesson's end."
- As it stands: "Not started (an empty circle). Nothing is locked."
- Should be: "Not started (an empty circle). Nothing is locked: every lesson in the list is pressed, and opens that lesson."

**11. (W19) Section 5, the frame on a desk, item 4.**
- As it stands: "It opens You, and wears a ring while You is open."
- Should be: "It opens You, and wears a ring while You is open. On a desk the word "Settings" sits at the right of You's title line, where the phone has it in its top bar."

**12. (W24, W25) Section 5, the settings area, on a desk and on a phone.**
- As it stands: "The bubble is an arrow and the name of the place it returns to, which is the place the person came from: "You", "Library" or "Home". A person who arrived by a link gets "Home"."
- Should be: "The bubble is an arrow and the name of the screen the person was on when they entered the area: "You", "Library", "Home" or a course's name. It keeps that name however many of the three sections they visit. A person who arrived by a link gets "Home"."
- As it stands: "The bottom tab that was marked on the way in stays marked: Library for someone who pressed "Add a course" there, You for someone who pressed "Settings" there."
- Should be: the same sentence, then: "If no tab led here (Search, a notice, a link), You is marked."

### C. Claims that did not check out

**13. (W8, W22) Section 6, journey 5.**
- As it stands: "This is the one journey that got longer. On the original and on Dev, sound was one tap in the bar. This map accepts it: the switch is set once, a phone's own volume keys cover the urgent case, and two buttons leave every screen."
- Should be: "On a desk this journey got longer: on the original and on Dev, sound was one tap in the bar. On a phone it did not: the original's phone bar had no sound button (three taps and a long scroll), and Dev's had neither button (two taps, through its menu). This map accepts the desk's two extra taps: the switch is set once, Search does it in two, a lesson's own top row can quiet a lesson, and two buttons leave every screen."

**14. (W12) Section 6, journey 1, step 3, and section 10.**
- As it stands: "Tap 2: the first answer. (How a question is answered belongs to the lesson, so this may be two taps.)"
- Should be: "Tap 2: the first answer, if the lesson opens on a question. (On the original the first lesson opens on a page with no question, so its first answer was three taps after "Start". How a question is answered belongs to the lesson.)"
- A row to add to section 10: "| The first answered question in two taps | Whether the newcomer's first lesson opens on a question. The count holds only if it does. |"

**15. Section 6, journey 4.**
- As it stands: "On the original and on Dev's desk it was two (the person's picture, then "Profile" in its menu)."
- Should be: "Signed in, on the original and on Dev's desk, it was two (the person's picture, then "Profile" in its menu). Signed out there is no picture: the original has no route to the page at all, and Dev's desk reaches it only through Search."

**16. (W9) Section 5, the frame on a desk.**
- As it stands: "Nothing else is in the bar. Five things at most are offered at once."
- Should be: "Nothing else is in the bar. The middle of the bar never holds more than four tabs, and the mark, search and You never move."

**17. (Doubt 12) Section 11, item 12.**
- As it stands: "**Dev was walked without courses.** Its home and library were only ever seen empty, so how the owner wanted them to look when full is read from the original and from the liked draft."
- Should be: "**Dev was first walked without courses.** It adds a course with no account, and it has since been walked with one. Its home page does not change when a course is added, so the next lesson on Home is read from the original alone. Its Library shows the course as one card, pressed whole, with no button."

**18. (W27) Section 3, the row "The frame, desk", last column.**
- As it stands: "Dev, with four things taken out: the sound button, the colour mode button, the Sign in button and the three-line menu."
- Should be: the same sentence, then: "The mark opens Home. On both builds it opens the Library unless the setting is changed. Home now carries the next lesson, so it is the better place to land."

### D. Wording, and the owner's rulings

**19. (W10) Section 6, journey 1, and section 8, the Lead row.**
- As it stands: "one first course, and the button "Start learning"" and "Tap 1: "Start learning"."
- Should be: "one first course, and the button "Start"" and "Tap 1: "Start"."
- Section 8 then holds as written. Section 7's "Start" gains a clause: "Open a course's first lesson. On Welcome it also adds that course."

**20. Section 4, two rows.**
- As it stands: "The Library orders courses by when they were last opened. Who made a course is written on it."
- Should be: "The Library has one control that sets its order (section 8). Who made a course is written on its Course page."
- As it stands: "A box around a single card. The subject is a word on the card."
- Should be: "A box around a single card. The subject is a choice in the strip above the grid."

**21. (Doubt 9) Section 5, the frame on a desk, item 2, last sentence.**
- As it stands: "A line under the word is not the default and is not drawn anywhere in this map; whether it survives at all as a second style in Settings (U10) is for the Settings file to settle."
- Should be: "A line under the word is not drawn anywhere, and Settings offers no choice of style: the owner's ruling of 12-05 22:30 is newer than the request for a choice (U10)."

**22. (Doubt 11) Section 8, "How a button is worded".**
- As it stands: "**One filled button on a screen**, in the accent colour, for the most likely next step."
- Should be: "**At most one filled button on a screen**, in the accent colour, for the most likely next step. A screen that is a shelf of things to open has none (`RULES.md` rule 3)."

**23. (Doubt 4) Section 7, the table of things, and every place the name appears.**
- As it stands: "| **You** | Your progress, your account, your data. | "Profile", "Account", "Me", "Guest learner" |"
- Should be: "| **Profile** | Your progress, your account, your data. | "You", "Account", "Me", "Guest learner" |"
- The address `/you` becomes `/profile`. The tab reads "Profile", which the owner has seen and liked.

**24. (Doubt 5) Section 7, the table of things.**
- As it stands: "| **Add** | The screen where a course or tool is found and added. |"
- Should be: a name that is not also a button. I do not settle which. "Add a course" is the map's own fallback, and it leaves out tools. The writer should choose, and the rule "one word for each thing" should hold after the choice.

**25. (W26) Section 6, journey 2, step 1.**
- As it stands: "**Home** shows "Welcome back, Ada" and the next lesson, with "Continue"."
- Should be: "**Home** shows "Welcome back, Ada" (signed out: "Welcome back") and the next lesson, with "Continue"."

**26. (W21) Section 8, "How an empty place looks".**
- As it stands: "You, before any lesson: "Finish a lesson and your days show up here.""
- Should be: "You, before any lesson: "Finish a lesson and your days show up here.", with one next step, the first lesson. The line about signing in sits below it."

**27. (M3) Section 2, the Notice row.**
- As it stands: "Says one thing that just happened, with at most one action ("Undo", "Start", "See why")."
- Should be: "Says one thing that just happened, with at most one action ("Undo", "Start", "See why", and for a tool just added, "See it")."

**28. (M1, M4, M5, M7) Section 10, four rows to add.**
- "| Giving a course to someone else | How a course that is on no list is passed on: as a file, or as a link that says where it comes from. |"
- "| Adding a course a second time | Whether a newer file replaces the course, and what happens to progress. |"
- "| Signing out on a shared device | What signing out does to the courses and progress on the device. |"
- "| What is new in Syntax | Whether Syntax tells a person what changed, and where. |"

**29. (M6) Section 8, the Row form.**
- As it stands: "An action sits at the right only where it does something other than open the row ("Remove", "Delete")."
- Should be: the same sentence, then: "A row under "Saved on this device" for a course no longer in the Library says so in its one line, and pressing it offers to add the course back with its progress."

## All twenty-seven findings, ranked

- **A person is left stuck (7):** W1 search on the Library, W2 the course that leaves Add, W3 the first-visit page for people with courses, W4 a link to a course on no list, W16 a sent link is added with no look, W20 no search on the phone's Add screen, W23 no way to quiet a lesson from inside it.
- **A step is missing, so a person hesitates or a builder must guess (9):** W5 where Close leads, W11 the frame of Welcome, W13 the end of the last lesson, W14 which course leads on Home, W19 where "Settings" sits on a desk, W24 the back bubble after moving about, W25 the marked tab in the settings area, W7 pasting a link, W26 the greeting signed out.
- **A journey is longer than it need be (3):** W6 row or card on Add, W17 two presses to start after a file, W18 a course cannot be added without starting it.
- **A claim in the map did not check out (4):** W8 sound was never one tap on a phone, W9 five things in the bar, W12 the first answer in two taps, W22 the volume keys.
- **Wording, or a difference not written down (4):** W10 one button with three names, W15 "Start" on the Library, W21 the empty profile opens on a sign-in, W27 the mark's default.

Plus seven journeys the map does not have (M1 to M7), and eight leftovers from rulings the owner has since changed.

## What I did not check

1. **Nothing signed in.** My brief was signed out only. So the menu behind the person's picture, and the count of two taps to progress, are read from the source of both versions and were not walked.
2. **No real phone.** The phone walks were a 390-wide screen with touch, in a desktop browser. So I did not test volume keys, the phone's own home bar, or reach with a real thumb. W22 says so.
3. **One browser, light mode.** Dark mode and other browsers were not walked.
4. **Adding a course on the reference build.** Not possible signed out: its two courses are already there and nothing else is on its list. The sign-in it asks for is read from its source.
5. **Forty courses.** The reference build has two courses and Dev has one. Every "forty" edge is walked on the map only.
6. **A link someone sent, on Dev.** Not walked. Dev has no page for a course, and I did not try the address of a course not yet added.
7. **A tool that stopped working, and a start without extensions.** I did not break anything on either version, so the notice "See why" and the strip were walked on the map only.
8. **The keyboard-only route** (Ctrl K, a word, Enter) was not tried on Dev.
9. **Movement.** I looked at still pictures. I did not time the swap into the settings area or watch the pill slide, so doubt 1 stays half open.
10. **Three Dev counts are worked out, not pressed.** "From Home" (3, then 4) is my first-visit walk less its two dialog taps. On "by looking around" I pressed four taps to have a tool, and saw the "Open" button without pressing it. The same holds for the last tap of the pasted link.
11. **The second course on the reference build.** After "Start" it showed a fault. The cause is the way I reached the build, not the app, so it is not a finding. Its lessons were not walked.
12. **The lesson team's word for one screen of a lesson** was not read, so doubt 6 has one check left.
13. **The judge's files.** I did not read the Library file, the Home file, the drafts or any other review, as my brief told me. Where I write "agrees with the judge" I am going by the list of the judge's changes that I was sent, not by the judge's text.
14. **Pictures.** I saved 110 screenshots and looked at seven with the seeing tool. The rest of the evidence is the words read from each page and the place and size of each control.

## What I assumed

- **Counting.** As the map counts: from the moment Syntax is open. Typing counts as nothing. Choosing a file counts as one. Scrolling counts as nothing, and I say where a scroll was long.
- **A first visit** is a browser started fresh with nothing stored. Each walk began that way.
- **The two versions as they were on 2026-12-06.** The reference build as it is served, with its two courses already there. The Dev site as it was live that day.
- **"Holds"** means: every press is named on its screen in the map, the map says where it leads, the word matches the map's own list, and the count is right.
- **The owner outranks the map, and the newest word wins.** Every owner message is dictated, so I read for sense and built nothing on one odd word.
- **A finding about a screen the judge already holds** (the Library's and Home's own layout) is noted in one line and left to the judge.

Notes, the scripts for each walk, their logs and the screenshots are in this review's scratch folder, named W.
