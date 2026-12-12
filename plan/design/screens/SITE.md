# The site map

Status: first draft, 2026-12-05. One writer's position (U1). Not reviewed. Every screen file must agree with this file, so this file is attacked first. Changed four times on 2026-12-06: after the owner's ruling of about 00:42 (the Library is one even collection, and hierarchy belongs on Home), after a check of the rules (`reviews/rules-check.md`), after the judge's record of the first two screens (`reviews/judge-home-library.md`, section 3), and after a walk of its five journeys by a reviewer who did not write it (`reviews/map-walk.md`, answered in `reviews/map-walk-answers.md`). The place first called "You" is "Profile" since that walk.

Letters and numbers in brackets, such as (U5) or (P18), are rows of the owner's requirements register. "12-05 21:13" is the owner's message of that time. Words in quotation marks are the exact words on a screen.

## 1. What this map rests on

Three things were looked at, and they do not weigh the same.

1. **What the owner has said.** The register, read in full, and the messages of 2026-12-05.
2. **Two earlier builds of Syntax, both walked on a desk (1440 wide) and a phone (390 wide), signed out.**
   - **The original**: the app the owner shaped by hand first. It has the lessons, the course page and the lesson page.
   - **The Dev site**: the later build. It has no courses of its own, but the owner changed its frame, home, profile and settings by hand after the original. Where the two differ, Dev is the later statement of what the owner wanted. Its extension system is not a model for anything. Only what a person sees and does on its screens counts.
3. **The first draft of the Library that the owner liked** (12-05 21:13: "This is already quite good", "it's our own and I like what you did", "I really like your courses thing").

## 2. The screens

Ten screens. "How often" is how often a learner who uses Syntax several times a week sees it.

| Screen | Address | What it is for | Who comes, from where | How often | Rows behind it |
|---|---|---|---|---|---|
| **Home** | `/` | Gets you into your next lesson in one tap, and puts your courses in order of what comes next. | Everyone, on opening Syntax. From the mark, or the Home tab. | Every visit | U5, U6, U11, P19, 12-06 00:42 |
| **Welcome** | `/` in Home's place, until the person has a course on this device. From the moment they have one, started or not, Home shows, and Home's lead is that course's first lesson with the word "Start". Home then stays, even if every course is later removed. `/welcome` at any time after, where the lead reads "Continue" for a person already in that course. | Gets a newcomer into a first lesson in one tap, with no account. | A person with no course on this device. From a link someone sent, or the address. | Once | U5, P3, P11, P23, E19 |
| **Library** | `/library` | Holds every course you have as one even collection, to sort through and open. | A learner looking for a course they have, or adding one. From the Library tab. | Most visits | U6, U20, U26, P19, E19, 12-05 21:13, 12-06 00:42 |
| **Course** | `/course/<course>` | Shows one course's lessons in order and gets you into the right one. | From a course in the Library, on Home, in Search or on Add. From a link someone sent. | Most visits | U6, P14, P20, E19 |
| **Lesson** | `/course/<course>/lesson/<lesson>` | Holds a lesson with nothing else on screen, and at its end marks the finish and sends you on. This map covers only the frame around the lesson and the screen at its end. | From the lead on Home or on Welcome, from the lead at the top of the Course page, from a lesson in the Course page's list, from a lesson found in Search, and from "Next lesson" at a lesson's end. The Library has no way straight into a lesson. | Every visit | 12-05 21:13, U1 |
| **Search** | No address of its own: it is the field at the top of every screen. On the Library it narrows the collection where it stands. Anywhere else it opens a list under the field. | Finds a course, a lesson or a setting by name without taking you off the page you are on. | Anyone who knows what they want. The field, or Ctrl K. | Weekly | U18, 12-06 00:42 |
| **Profile** | `/profile` | Shows how your learning is going, who you are signed in as, and what is saved on this device. | A learner checking progress, signing in, or clearing data. From the Profile button or the Profile tab. | Weekly | U14, U15, P17, P18 |
| **Settings** | `/settings` | Changes how Syntax looks, sounds and behaves, and how Sema looks. | Someone who wants something different. From "Settings" on Profile, or Search. | Rarely | U9, U10, U19, U22, E20 |
| **Extensions** | `/settings/extensions` | Lists every course and tool added to Syntax on this device, to turn off, remove or repair. | Someone managing what they have, or sent here by a notice that something was turned off. From the Extensions tab beside Settings. | Rarely | U7, E12, E13, E14, E19 |
| **Add** | `/add` | Finds a course or tool and adds it: from the list, from a file, or from a link. | A learner who wants a new course. From "Add a course" on the Library, "See all" on Home, or the Add tab beside Settings. | Monthly | U7, E8, E15, E18, E19, P15, P22 |

Home, Library and Profile are the three places always in reach, and the search field is on screen with them. Course, Lesson and Add are entered from them. Settings, Extensions and Add sit side by side as one area (section 5).

### Dialogs, sheets, menus and notices

| Name | Kind | What it is for | Opened from | Rows |
|---|---|---|---|---|
| **Sign in** | Dialog | Signs you in or makes an account. | "Sign in" on Profile, and nowhere else. | P17, P23, U14 |
| **Look before adding** | Sheet (a panel from the bottom on a phone, a centred panel on a desk) | Shows what a file or link holds before it is added: its name, its author, what it is, what comes with it. For a tool, it also says where the tool will appear. Its filled button is "Add and start", with "Add" beside it in a neutral tint. | Add, after a file is chosen or a link is pasted. A tool's row on Add. | E8, E15, E18 |
| **Delete progress** | Dialog | Asks once before saved progress is deleted for good. | "Delete" on a row of "Saved on this device" on Profile. | P18 |
| **Restore a backup** | Dialog | Asks once before a backup file replaces what is on this device. | "Restore from a backup" on Profile. | P17 |
| **Course menu** | Menu behind a "More" button | "Add to Library" (for a course the person does not have), "Copy link" and "Remove from Library". | The Course page. | P18 |
| **Notice** | A small message, top right on a desk, top of the screen on a phone | Says one thing that just happened, with at most one action ("Undo", "Start", "See why", and for a tool just added, "See it", which opens the tool's row on Extensions). | Adding, removing, a tool being turned off, going offline. | E12, E14 |
| **Not here** | A page inside the frame | Says there is nothing at this address and offers Home, the Library and Search. | A wrong or old address. | P3 |
| **Started without extensions** | A strip under the bar on every screen | Says Syntax could not start with its extensions, so it started without them. Leads to Extensions. | Syntax, on a failed start. | E13 |

There is no first-visit dialog, no menu behind the person's picture, and no confirmation before leaving a lesson. Section 4 says why.

## 3. The two earlier builds, and which the map follows

| Screen | The original has | The Dev site has | The map follows |
|---|---|---|---|
| The frame, desk | Mark with a small Sema beside it. Tabs Home and Library, replaced by a course's own tabs inside a course and by Settings, Plugins, Community Hub in the settings area. Sound button, colour mode button, Sign in or the person's picture with a menu, and a three-line menu. | Mark with no Sema. A "Back to Library" bubble on every screen but Home and Library. The same tabs, replaced by Settings, Extensions, Community Hub in the settings area. A search field with "Ctrl K". Sound, colour mode, Sign in, three-line menu. | Dev, with four things taken out: the sound button, the colour mode button, the Sign in button and the three-line menu. The mark opens Home. On both builds it opens the Library unless the setting is changed. Home now carries the next lesson, so it is the better place to land. |
| The frame, phone | The desk bar squeezed. Icons without words. No tabs at the bottom. | Five tabs at the bottom, icons only: Home, Library, Extensions, Community Hub, Profile. | Neither. Three tabs with words on one floating bar: Home, Library, Profile. The search field is at the top (U6, U16, 12-06 00:42). |
| Home | "Welcome!", a count with a lightning mark, the current course with its next two lessons and "Start". A wide pill that reads like a search box. | "Welcome back, Ada" with Sema beside it. "Quick Search" and "Community Hub" buttons. Four tiles that repeat the navigation. No next lesson. | Dev's greeting and Sema. The original's next lesson and one-tap start. Neither's count card or tiles, and no count of days in a row: that is on Profile. |
| The first visit | A dialog in two steps: Sema says hello, then "Pick your look". | The same dialog. | Neither. No dialog (section 4). |
| Library | One small card per course on shelves by subject. Pin. A filter All, Official, Community. Buttons to the hub and to "Manage plugins & packages". | "0 apps". Sections for courses, extension screens, documents and embedded extensions. | Neither. Only the courses the person has, as one even grid of covers that is narrowed, ordered and searched in place (12-06 00:42). |
| Course | A card about the course, a winding path of round lesson marks, and a floating "Start" card that covers the path on a phone. | Nothing. Dev has no courses of its own. | The original's two parts (about the course, its lessons), as a plain list. No floating card. |
| Lesson frame | Full screen. Close, a progress bar, three tool buttons, one wide button at the bottom. | Nothing. | The original's frame. What is inside it is being remade elsewhere. |
| Search | None. | A panel opened by Ctrl K, a field in the bar, an icon on a phone. Finds places and commands. | Dev's, widened to courses, lessons and things to add. |
| Profile | "Guest learner", three "Sign in" buttons on one screen, four numbers, a sync card, a list of courses, a "Workspace" card. | Four numbers, a year of activity as a grid of days, a bar chart of sessions, a sync card, and "Saved Course & Tool Data" with a delete button for each. No "Workspace" card. | Dev (the grid, deleting data), without the bar chart. The original's progress for each course. |
| Settings | One long page: appearance with theme packs, four tools to switch on and off, pen settings, Sema, sounds, a welcome tour. | Appearance with a reset button beside each of three settings, Sema, sound, backup, a welcome tour. | Dev. Backup moves to Profile, beside the data it backs up. |
| Managing and finding | A Plugins page and a Community Hub page that list the same things. | An Extensions page with four address fields, and a Community Hub page. | Neither. Extensions lists only what you have. Add lists what you could add. A thing added while the person is on Add keeps its place, marked "Added", and pressing it opens it. It leaves the list the next time Add is opened. The notice shows as well (U7, E19). |

## 4. What this map does not build

### From the original and from Dev

| Not built | Where it was | Why |
|---|---|---|
| The three-line menu | Both | The owner dislikes a hidden menu, and on Dev it holds the same places as the bar and the home tiles: three routes to one place on one screen. Everything in it now has one home. |
| Sound and colour mode buttons in the bar | Both | Two controls on every screen for something changed once. They live in Settings, and Search can do both by name. The colour mode follows the device until the person changes it. |
| A "Sign in" button in the bar | Both | The eye should land on the learner's next step, not on a sign-in. Syntax works signed out. Sign-in is offered once, on Profile. |
| Sema in the bar, and Sema roaming the screen when the learner is idle | The original | The owner took both out by hand on Dev. Sema keeps a place on Home, on Welcome, at a lesson's end and in empty places. |
| The first-visit dialog | Both | Two taps before anything can be learned. Its second step asks for a choice the device has already made. |
| A menu behind the person's picture | Both | It adds a tap to the commonest reason to press the picture, which is to see one's own progress. The owner liked its layout and not its finish, twice (U13). "Add another account" is gone with it (U14). |
| A course's own tabs in the bar | The original | On a phone they were three icons without words. Whether a course can have sections of its own is not decided. The frame leaves room and designs nothing. |
| Theme packs | The original | No themes (E20). Light and dark remain as "Color mode". |
| Tool switches inside Settings | The original | The same four tools could be switched on two different screens. Tools are switched on Extensions only. |
| Pin, and the filter All, Official, Community | The original | The Library opens on "In progress first", and one control changes the order. Who made a course is on its Course page, not on its card. |
| Shelves by subject holding one card each | The original | A box around a single card. A course's subject is on its Course page, not on its card. In the Library the subjects are words on the strip that narrows the collection. |
| The count card on Home ("0", a lightning mark, "Ready to start?") | The original | A number with nothing to say on most days. Home has no count of days in a row. It is on Profile. |
| The four tiles on Home | Dev | They repeat the bar. |
| Documents and extension screens in the Library | Dev | Courses live in the Library. Nothing else does. |
| Four address fields on one page ("Native manifest URL", "Install from URL" twice) | Dev | One field: "Paste a link". Syntax works out what the link holds. |
| A hub page inside the app | Both | The community's list of courses and tools appears on Add. It is not a second place with its own bar, filters and install buttons. |
| The bar chart of sessions on Profile | Dev | It shows the same days as the grid above it. |
| "Lessons mastered", "Overall progress" as a percentage | The original | One way to say progress: "4 of 16 lessons". |
| A page that silently shows the Library for a wrong address | Both | A person who followed a bad link should be told. |

### Screens doing two jobs, and two screens doing one

- **Two screens doing one job, removed:** Plugins and Community Hub (both list what exists, both add). Settings and Plugins (both switch tools). Backup in Settings and saved data on Profile (both about your data). Home's course picker and the Library (both switch courses).
- **One screen doing several jobs, split:** Dev's Library (courses, extension screens, documents, embedded extensions). The original's Settings (the app, one course, four tools, Sema, themes). The hub's detail page, which was both the page about a course and the place to add it.
- **The liked Library draft** does two jobs: the learner's courses, and "Find more". The owner was unsure "Find more" belongs there. This map moves the full list to Add, and nothing of it stays on the Library. The Library shows only courses the person has, and its one way to the rest is the button "Add a course". New courses are shown as covers in two places: on Home, in the row "Try next", where the owner liked "recommended stuff" (U5), and on Add. The owner said on 12-05 22:30 that a sentence ("Looking for something new? Find a course") "can be massively improved", so on Home the way to more courses is shown as courses, not as a sentence. (An earlier version of this map kept one row on the Library, "More courses", with "See all". It was taken out on 12-06 after the judge's record: the owner doubted the row, and the ruling of 00:42 makes the Library the person's own collection.)
- **One screen in this map still holds more than one thing: Profile.** Progress, the account, and what is saved here. It stays one screen because the owner asked for deleting data "at the bottom of the profile" (P18) and because all three answer one question: what does Syntax know about me?
- **The Course page serves two people with one layout:** the learner who has the course, and the person deciding whether to add it. One job (show this course), two states.

## 5. The frame: what is on screen everywhere

### Three frames that were weighed

**A. The steady bar.** One bar that never changes: the mark, Home, Library, a search field, a Profile button. Settings, Extensions and Add are a row of three on the Settings page itself. On a phone, tabs at the bottom.
- For: the same places stay in the same spot on every screen, which RULES.md rule 7 asks for.
- Against: the owner asked twice, in their own words, for the tabs to be replaced by the settings sections on entering Settings, with a "Back to Library" bubble before them (U7, U9), and kept that on Dev.

**B. The bar that follows you.** The ends of the bar never change: the mark on the left, search and Profile on the right. The middle shows the tabs of the area you are in: Home and Library in the main area, and a back bubble with Settings, Extensions and Add in the settings area. On a phone, tabs at the bottom that never change.
- For: it is the owner's own design, asked for twice and kept on Dev. It gives "one place to manage everything" its own clear area without putting it in the main tabs (U6, U7).
- Against: RULES.md rule 7 lists "a top bar whose tabs change from page to page" as broken. And the owner's last word on the swap as built was that it was "pretty bad and ... very broken": the idea was wanted, the finish was not.

**C. A rail down the left side** on a desk (Home, Library, Search, Profile, with a course's lessons under it), and tabs at the bottom on a phone.
- For: room for many places, and a course's lessons always in view.
- Against: Syntax has three places and a search field, not fourteen. A rail takes width from the lesson, which is the product. It means two frames to design and keep alike. The owner accepts a left rail only "if done far better" and hated the last one (U12). Both of the owner's own builds use a bar.

A fourth, Dev's five phone tabs (Home, Library, Extensions, Community Hub, Profile), was not weighed: the owner ruled it out (U6: Extensions and Community do not belong in the main tabs).

**Chosen: B.** The owner's words decide it. The cost named in rule 7 is kept small in three ways: only the middle of the bar ever changes, it changes in exactly two cases (the settings area, and a course's name appearing as a third tab), and each change is one short movement that says where you went. If reviewers find the swap cannot be made calm, A is the fallback and nothing else in this map changes.

### The frame on a desk

One bar across the top. It has the page's own background, with no line, shadow or colour under it. It stays at the top while the page scrolls. Left to right:

1. **The mark.** The word "Syntax" with its semicolon. It opens Home. Spoken: "Syntax, go to Home". (A setting can make it open the Library instead, because the owner asked for that setting and its reset button, U19.)
2. **The tabs.** In the main area: "Home", "Library". They sit together in one outlined capsule, and the current one is marked from the first moment the page appears (U11) by a raised pill behind its word. When the choice changes, the pill slides to the new tab. This is the owner's ruling of 12-05 22:30: "I told you I didn't like the underline thing for the Home Library. I told you I like the outlined version". A line under the word is not drawn anywhere, and Settings offers no choice of style: the owner's ruling of 12-05 22:30 is newer than the request for a choice (U10).
   - **With a course open**, a third tab appears after "Library": the course's name, marked as current. The owner's words: "home, library, then course" (U6). A long name is cut with an ellipsis at the width of about twenty letters. It goes when the course is left.
   - **In the settings area** (Settings, Extensions, Add) the two tabs are replaced by: a back bubble, a small gap, then "Settings", "Extensions", "Add". The bubble is an arrow and the name of the screen the person was on when they entered the area: "Profile", "Library", "Home" or a course's name. It keeps that name however many of the three sections they visit. A lesson is never that screen. A person who arrived by a link gets "Home".
   - On Profile and on the Not here page, "Home" and "Library" show and neither is marked. On Welcome, "Home" is marked.
3. **Search.** A field on the right of the bar: a lens, the word "Search", and the hint "Ctrl K" ("⌘ K" on a Mac). Pressing it, or the keys, puts the cursor in it. It never opens a screen of its own. On the Library the field reads "Search your Library", and typing narrows the collection where it stands: it matches only the person's own courses, and nothing else on the page moves. One quiet line after the last cover, "Search all of Syntax", hands the same letters to the wider list. It is the one hand-over. On any other screen, a list of matches opens under the field and the page behind stays as it was.
4. **Profile.** A round button at the far right. Signed in: the person's picture, or their first initial. Signed out: a plain outline of a person. It opens Profile, and wears a ring while Profile is open. On a desk the word "Settings" sits at the right of Profile's title line, where the phone has it in its top bar. Spoken: "Profile", or "Profile, signed out".

Nothing else is in the bar. The middle of the bar never holds more than four tabs, and the mark, search and Profile never move.

### The frame on a phone

A phone is any screen narrower than a small tablet held upright (about 640 wide). It gets its own frame, not the desk bar squeezed.

**At the top**, a short bar that stays in place while the page scrolls under it:
- On Home, Welcome, Library and Profile: the mark at the left, then the search field, which takes the rest of the width. Profile also has one action, the word "Settings". Welcome has the three bottom tabs, with Home marked.
- On every other screen: a back arrow at the left, spoken as "Back to" and the place's name, then the screen's name. At most one action at the right (Course has "More"). A person who arrived by a link gets "Back to Home". The search field is not shown here, except on Add, where it takes the place of the screen's name, because Add is where things are found. There, typing narrows Add's list where it stands.

**At the bottom**, three tabs, each an icon with its word under it, in this order:

| Tab | Opens | Notes |
|---|---|---|
| **Home** | Home | The home of the app. First, at the left. |
| **Library** | Library | Stays marked while a Course page is open. |
| **Profile** | Profile | Last, at the right, under the thumb of a right hand. |

- The three sit on **one rounded bar that floats above the page**. It runs from the left gutter to the right gutter, as wide as the page's content, and each tab has a third of it, so nothing is squeezed. The bar, the Library's strip and the covers then share one width. The page scrolls behind it and fades out just above it. These are the owner's rulings of 12-06: "The bottom nav thing could be massively improved for mobile, like on Maps", and then, of the first try, "better but pretty squished horizontally ... Could be spread out a bit more" (`RULES.md` rule 6).
- The current tab is marked by **the same raised pill as the desk tabs**. The pill fills its tab, less a small inset, and slides to the tab that is pressed. Its icon is filled and its word is stronger. The others are outlines.
- **Search is not a tab and never takes the bar's place.** A first try turned the bar into a search field at the bottom of the screen and replaced the page with results. The owner's word on it: "the search thing is probably the worst. It just breaks your whole flow". The field is at the top, and the page a person is on stays under it.
- There is room below the bar for the phone's own home bar.
- The tabs never change, on any screen. They are hidden in exactly two cases: while a lesson is open, and while the keyboard is up.
- Pressing the tab you are already on returns that place to its top.
- In the settings area the three sections are a row of three under the screen's name, with the current one marked. The bottom tab that was marked on the way in stays marked: Library for someone who pressed "Add a course" there, Profile for someone who pressed "Settings" there. If no tab led here (Search, a notice, a link), Profile is marked.

### Where things live

- **Search**: one field, at the top of the screen on a desk and on a phone, and Ctrl K on any keyboard. There is one search. No page has a second search field of its own. On the Library it reads "Search your Library" and finds only the person's own courses, with "Search all of Syntax" as the one way on to everything else. On a list it narrows that list where it stands; a collection of five things or more also has one strip above it that narrows by state or subject (`RULES.md` rule 15), and the strip is not a second search.
- **Sema**: not in the bar, and never walking across the screen: the owner took both away on Dev. Sema has a place beside the greeting on Home, on Welcome, at the end of a lesson, in empty places and on the Not here page, and can be dressed in Settings. At most one Sema is on a screen, and never over the content. What Sema does inside a lesson belongs to the lesson.
- **The account**: on Profile. "Sign in" appears there once, and nowhere else. The Library says nothing about signing in. There is no account menu and no way to hold two accounts at once (U14).
- **Sound and colour mode**: in Settings, and by name in Search.
- **Notices**: top right on a desk (E12), under the top bar on a phone. One at a time. Each goes after a few seconds unless it carries an action, and can be dismissed by a press or a swipe. A notice never covers the bar, the bottom tabs or the primary action.
- **A lesson**: takes the whole screen. No bar, no tabs. The lesson's own top row has a close button at its left, which is the way out: it returns to the screen the lesson was opened from, and to the Course page for a person who arrived by the lesson's address. The same row has a way to turn the lesson's sounds off, because Settings cannot be reached from inside a lesson. At the end of a course's last lesson there is no "Next lesson": the end leads back to the course and shows one course to try.

### The frame's own states

- **Loading the first time**: the bar and, on a phone, the tabs appear at once in their final places, with the page's shapes below. The current tab is already marked.
- **Signed out**: the Profile button is an outline. Nothing else in the frame differs.
- **Offline**: one quiet strip under the bar: "You're offline. Courses on this device still work." It goes when the connection returns.
- **Started without extensions**: one strip under the bar: "Syntax couldn't start with your extensions, so it started without them." with one action, "See extensions" (E13). Depends on the extension system.
- **A page fails**: the bar and tabs stay and work. The page area says what failed and offers "Try again" and "Go Home".
- **A wrong address**: the Not here page, inside the frame. "There's nothing at this address." Then "It may have moved, or the link may be wrong." Then "Go Home", "Open your Library", and the search field.

### Moving through the frame

- **Keyboard order**: a "Skip to content" link first, then the mark, the tabs, search, Profile, then the page.
- **Keys**: Ctrl K (⌘ K) opens Search anywhere outside a lesson's answer field. Escape closes whatever is open on top. Left and right arrows move between tabs when a tab has focus.
- **Focus** is one ring in the accent colour, the same on every control. **Hover**, with a mouse only, is a tint on the item itself. **Pressed** is a slight shrink. Nothing stays lit after a tap.
- **Motion**: changing between Home, Library and Profile slides the new page in a short way from the side it lies on (Home is left of Library, which is left of Profile). Entering the settings area, the two tabs draw aside and the back bubble and three section tabs arrive from the right, as one movement of about a quarter of a second. Leaving reverses it. Under reduced motion every one of these is an instant change.
- **A screen reader** hears the bar as "Main", the phone tabs as "Main", the settings sections as "Settings sections", and the current place announced as current.

## 6. How a person moves

Taps are counted from the moment Syntax is open. Typing a word counts as nothing. Choosing a file in the device's own picker counts as one.

### 1. A first visit, to the first answered question

1. Opens Syntax. **Welcome** shows: Sema, "Learn by doing.", and one first course as the lead, with the word "Start".
2. Tap 1: the lead. The **Lesson** opens on its first page. The course is now in the Library.
3. Tap 2: the first answer, if the lesson opens on a question. (On the original the first lesson opens on a page with no question, so its first answer was three taps after "Start". How a question is answered belongs to the lesson.)

**One tap to be in a lesson. No account, no dialog, no choices first.** The original took three (two steps of a dialog, then "Start"). Dev took six, because a course had to be added first. *Depends on a decision not yet made: which course a newcomer is offered.*

### 2. Coming back, to the next lesson

1. Opens Syntax. **Home** shows "Welcome back, Ada" (signed out: "Welcome back") and the lead: the next lesson, with the word "Continue".
2. Tap 1: the lead, anywhere on it. The **Lesson** opens on the page where they stopped.

**One tap.** At the end of that lesson, "Next lesson" is one more. From the Library it is two: the course's cover opens its Course page, and the button at the top of that page opens the next lesson. The Library is for finding a course, and Home is for carrying on.

### 3. Finding and adding a course

| Way in | Steps | Taps to have it | Taps to be learning |
|---|---|---|---|
| From Home | "Try next": tap a course (1). **Course** page. "Add and start" (2). | 2 | 2 |
| By its name | Search (1), type, tap the result (2). **Course** page. "Add and start" (3). | 3 | 3 |
| By looking around | Library (1), "Add a course" (2). **Add**. Tap a course (3). **Course** page. "Add and start" (4). | 4 | 4 |
| From a link someone sent | The link opens the **Course** page. "Add and start" (1). | 1 | 1 |
| From a file | Library (1), "Add a course" (2), "Choose a file" (3), the file (4). **Look before adding**. "Add and start" (5). | 5 | 5 |
| By pasting a link | Library (1), "Add a course" (2), "Paste a link" (3), paste. **Look before adding**. "Add and start" (4). | 4 | 4 |

The original needed four taps and a sign-in. Nothing here needs an account. Searching by name from the Library is one press more than from anywhere else: the Library's own search finds only courses the person has, and "Search all of Syntax" hands the letters on. The file route is the longest, and its look is kept: looking before adding is the one step that protects a learner from a file that is not what it claims (E15). A person who only wants to have a course, and not to start it, has a way on each route: "Add" beside "Add and start" on the sheet, and "Add to Library" in a Course page's "More" menu. A course added that way shows at once. On Add it keeps its place, marked "Added". On Home it stands under "Not started", or is the lead when nothing is in progress. *Depends on decisions not yet made: what the list on Add is and who keeps it, and what Syntax can tell about a file before it is added.*

### 4. Looking at one's own progress

1. Tap 1: **Profile**. This week, the year of days, and the courses in progress, each with its "4 of 16 lessons". With more than a few, "See all" opens the Library, so the account and what is saved on this device are never pushed far down the page.

**One tap**, on a desk and a phone alike. Signed in, on the original and on Dev's desk, it was two (the person's picture, then "Profile" in its menu). Signed out there is no picture: the original has no route to the page at all, and Dev's desk reaches it only through Search. Progress in one course is also on its card in the Library, and lesson by lesson on its Course page.

### 5. Fixing something in settings

Example: turning the sounds off.

1. Tap 1: **Profile**. Tap 2: "Settings". **Settings**. Tap 3: the "Sounds" switch.

**Three taps.** Or by name: Search (1), type "sound", "Turn sounds off" (2). On a desk with a keyboard: Ctrl K, "sound", Enter, and no taps.

On a desk this journey got longer: on the original and on Dev, sound was one tap in the bar. On a phone it did not: the original's phone bar had no sound button (three taps and a long scroll), and Dev's had neither button (two taps, through its menu). This map accepts the desk's two extra taps: the switch is set once, Search does it in two, a lesson's own top row can quiet a lesson, and two buttons leave every screen. It is listed in section 11 for the reviewers to attack.

Example: a tool was turned off because it stopped working. The notice's "See why" (1) opens **Extensions** with that tool's row open. "Turn on" (2). **Two taps.**

## 7. The words

One word for each thing. A screen file that needs a word not in this list adds it here first.

### Things

| The word | What it means | Never |
|---|---|---|
| **Syntax** | The whole thing. | "the app", "the platform", "your workspace" |
| **course** | A set of lessons on one subject, made by one author. | "package", "app", "module", "class", "extension" (to a learner) |
| **unit** | A named group of lessons inside a course. Shown only when a course has more than one. | "level", "chapter", "section", "module" |
| **lesson** | One sitting: a few minutes, with a beginning and an end. | "exercise", "activity", "session" |
| **page** | One screen inside a lesson. "Page 3 of 9". | "step" (a step is one part of a problem solved in steps, inside the lesson), "slide", "card" |
| **tool** | Something that works inside your courses: a drawing space, a video walkthrough. | "plugin", "widget", "add-on", "app", "engine" |
| **extension** | The one word for anything added to Syntax: a course is one, a tool is one. Used where things are managed and by people who make them. A learner sees "course" and "tool". | **"plugin"** (the owner's rule, N1), "package", "mod", "add-on" |
| **author** | Who made a course or a tool. Written "by Syntax" or "by" and a name. | "publisher", "creator", "developer", "Official", "Community" as a label |
| **Home** | Where Syntax opens. | "Dashboard", "Start", "Workspace", "Overview" |
| **Library** | Your courses. | "My courses", "Shelf", "Collection" |
| **Search** | The one way to find anything. | "Quick Search", "Command palette", "Commands", "Find" (as a name) |
| **Profile** | Your progress, your account, your data. The owner's own word for the place. | "You", "Account", "Me", "Guest learner" |
| **Settings** | How Syntax looks, sounds and behaves. | "Preferences", "Options", "Workspace settings" |
| **Extensions** | The screen that lists everything added to Syntax on this device. | "Plugins", "Installed packages", "Manage" |
| **Add** | The screen where a course or tool is found and added. | "Community Hub", "Store", "Shop", "Marketplace", "Catalogue", "Browse" |
| **Sema** | Syntax's companion. A name, never translated or explained. | "mascot", "assistant", "bot", "companion" as a label |
| **progress** | Which lessons are finished and where you stopped. | "data" (alone), "state", "save file" |
| **this device** | Where progress is kept. | "local storage", "locally", "the browser", "cloud sync" |
| **a backup** | One file holding everything saved on this device. | "export", "workspace backup" |
| **Color mode** | Light or dark. Options: "Match device", "Light", "Dark". | "theme", "appearance" |
| **days in a row** | How many days running you finished a lesson. | "streak" |
| **notice** | A small message about something that just happened. Never named on screen. | "toast", "notification", "alert" |

### Actions

| The word | When | Never |
|---|---|---|
| **Start** | Open a course's first lesson. On Welcome it also adds that course. | "Begin", "Launch", "Open" |
| **Continue** | Open the lesson you stopped in, where you stopped. | "Resume", "Keep going", "Open course" |
| **Review** | Open a lesson, or a course, you have finished. | "Redo", "Replay", "Practice again" |
| **Next lesson** | At a lesson's end. | "Continue" (it means something else), "Onward" |
| **Add** | Put a course or tool into Syntax. In a Course page's menu it reads "Add to Library". A thing just added reads "Added". | "Install", "Download", "Get", "Import", "Enable" |
| **Add and start** | Add a course and open its first lesson in one press. | "Install and open" |
| **Remove** | Take a course or tool out. Progress is kept. | "Uninstall", "Delete" |
| **Delete** | Only for progress and data, and only when it cannot be undone. | "Clear", "Reset", "Wipe", "Remove" |
| **Turn on / Turn off** | A tool. | "Enable / Disable", "Activate" |
| **Reset** | Put one setting back to how it came. | "Restore default", "Revert" |
| **Sign in / Sign out** | The account. One button does both signing in and making an account. | "Log in", "Login", "Sign up", "Register" |
| **Download a backup / Restore from a backup** | Everything saved on this device, as one file. | "Export", "Import" |
| **Try again** | After something failed. | "Retry", "Reload" |
| **See all** | The way to the rest of a list. | "View all", "More", "Show more" |
| **Search your Library** | The words in the search field while the Library is open. There it finds only courses the person has. | "Search courses", "Filter", "Find in Library" |
| **Search all of Syntax** | The one hand-over from the Library's search to the wider list, with the same letters. | "Search everywhere", "More results", "Global search" |
| **Back to ...** | With the name of the place: "Back to Library". | "Back" alone, "Return", "Exit" |
| **Close** | The way out of a lesson, a panel or a dialog. Spoken; drawn as a cross. | "Exit", "Quit", "Dismiss" |

### How things are written

- Counts carry their words: "4 of 16 lessons", "1 lesson", "40 courses", "6 of 40 courses", "No courses yet". Never "4/16", "25%", "0 apps".
- Time is how people say it: "about 5 minutes", "2 days ago", "Tue 24 Nov". Never "5m", "00:05:00".
- Sentence case everywhere: "Your courses", "Saved on this device". Capitals only for names: Syntax, Sema, Home, Library, Search, Profile, Settings, Extensions, Add, and the names of courses and lessons.
- No full stop on a heading, a button, a label or a single short line. A message of two sentences has both.
- No exclamation marks. No ampersands. No "please", "simply", "just", "oops", "sorry", "successfully". No emoji in the frame.
- A long name is cut with an ellipsis after one line in a list and two lines on a card. The full name is spoken and shows on hover.

### The voice

Syntax talks like a good teacher sitting beside you: plain, short and specific. It says what is true and what to do next. It never sells, never fusses, never blames, and never performs being happy.

| Right | Wrong | Why |
|---|---|---|
| "Welcome back, Ada" | "Welcome back, Ada! 🎉 Ready to crush it today?" | A greeting is enough. Nothing is being sold. |
| "Right Triangles" over "Analytic Geometry, lesson 5 of 16" (the words on Home's lead) | "Continue your learning journey" | It names the thing. The learner knows where the lead goes. |
| "This course didn't load. Try again" | "Oops! Something went wrong. Error: ChunkLoadError" | It says what failed in words a person uses, and what to do. |
| "Your progress is saved on this device." | "Data is persisted to local storage and is not synced to the cloud." | It says where, in words that need no explaining. |
| "No courses yet", then "Every course you add is kept here." | "Your library is empty! Why not explore our amazing catalogue of courses?" | It says why the place is empty and gives one next step. |

Three more habits, each with its wrong form:

- **Say what happens, not what you might lose.** "Removing keeps your progress." Not "Are you sure? This action may affect your data."
- **Speak to the person, about the thing.** "You finished Right Triangles." Not "Lesson completed successfully."
- **Sema speaks rarely, in the first person, and in the same plain voice.** "I'm Sema." Not "Hi there, I'm Sema, your friendly learning buddy!"

## 8. What is the same on every screen

### How a course is shown

One thing identifies a course wherever it appears: **its cover**. A cover is wider than it is tall (four units wide to three high), in the course's own colour, with the course's own picture. Covers come in sizes, never in other shapes. (An upright, book-shaped cover was tried in the second Library page, which the owner rejected on 12-05 22:30; the cover here is the one from the page they preferred.)

**The owner's rulings of 12-05 22:30 govern every form below.** A card is the thing you press: "Why put the Continue button before you could just click on the thing?" And a card says little: "I hate how much text you add on actual courses." So a course is its cover, its name, and at most one short quiet line, and it carries no button (`RULES.md` rules 3 and 14).

| Form | What it holds | Where |
|---|---|---|
| **Cover alone** | The cover. | Beside a lesson's name at a lesson's end. |
| **Row** | A small cover, the name, and one quiet line. The whole row is pressed. An action sits at the right only where it does something other than open the row ("Remove", "Delete"). A row under "Saved on this device" for a course no longer in the Library says so in its one line, and pressing it offers to add the course back with its progress. | Search, Extensions, "Saved on this device" on Profile. |
| **Card** | The cover, with a thin progress line along its foot once the course is started. When the course is finished the line is full, and a small round tick sits in the cover's top right corner. Under the cover the name, at most two lines. Under that one quiet line of words, only when it says something about the learner: "4 of 16 lessons". A course not yet started has no such words, and a finished one has its tick and no words. Nothing else is on a card: a course's subject and who made it are on the Course page. No button. The whole card is pressed and opens the Course page. Every card is the same size and shape, on every screen and at every count. | Library, the rows under Home's lead, and the courses on Profile. Five in a row on a desk. On a phone, two in a row in the Library, and on Home one sideways row with the third card cut by the screen edge. |
| **Small card** | The card for a course the person does not have yet: the cover and the name, nothing else. The same size as a card. A course added while the person is on Add keeps its place there and gains one quiet line, "Added". Pressing it opens its Course page. | "Try next" on Home, and Add. Five in a row on a desk. On Home on a phone, one sideways row with the third card cut by the screen edge. |
| **Lead** | The one large thing that opens a lesson. A large cover, the lesson's name, one quiet line with the course's name and the lesson's place in it ("Analytic Geometry, lesson 5 of 16"), and one filled word: "Continue" or "Start". The whole lead is one control and opens the lesson. The filled word is its label and has no press of its own. On Home the word never reads "Review", because a finished course never leads there. *The filled word is under review in round 1 (`RULES.md` rules 3 and 14).* | Home, Welcome, the top of the Course page. |

**A collection is even. Hierarchy among a learner's courses belongs on Home** (the owner's ruling of 12-06 00:42; `RULES.md` rule 15). An earlier version of this section gave the Library three groups in three sizes, after the owner said of a flat grid "it just feels overwhelming, it's just all the same". The owner then saw that version and ruled against it: a Library is a collection, like albums, and the hierarchy belongs on Home. So the two screens divide the work:

| Screen | How a learner's courses are shown | What tells them apart |
|---|---|---|
| **Library** | One even grid of cards, all the same size and shape. No groups and no headings. | Marks on the cover (the progress line, the tick), one strip above the grid that narrows it ("All", "In progress", "Not started", "Finished", then the subjects), one control that orders it ("In progress first", "Recently opened", "Name"), and the search field, which narrows it in place. |
| **Home** | In order of what comes next, in two sizes: the lead for the next lesson, and the ordinary card for everything under it (the other courses in progress, then courses not yet started or courses to try next). Finished courses are not shown. The lead is the course in progress that was opened last. With none in progress, it is the course not yet started that was added last, with "Start". With every course finished there is no lead: a short message stands in its place, over "Try next". | Size and order. Home shows a few courses, never all of them, and sends the rest to the Library. |

The strip is drawn like the tabs: one outlined bar, the current choice marked by the same raised pill, which slides. It scrolls sideways. Where there is more to one side, a glass arrow floats at that end. A word that passes under the glass changes as a whole (it dims or frosts over) and is never cut by a hard edge. With four courses or fewer there is no strip and no order control, because there is nothing to sort. The cards are the same size at every count, from one course to four hundred.

One count says how many courses are showing: "40 courses", and "6 of 40 courses" when the strip or typed letters have narrowed the grid. It stands beside the title on a desk and on its own line on a phone.

Rules that hold for all five:
- The course's colour appears only on that course's cover and progress line. Never on the frame.
- The whole card or row is pressed and leads to the Course page. The lead is pressed as a whole too, and leads into a lesson. Nothing that opens carries a button of its own.
- A course with no picture gets a plain cover in its colour with its first letter. A course with no colour gets a neutral one.

### How progress is shown

- **In words**: "4 of 16 lessons". Always with its words. Never a percentage, never a bare fraction.
- **As a line**: thin, in the course's colour, along the foot of the course's cover, on a clear band so the picture never crosses it. Its words sit in the one line under the name. When the course is finished the line is full, and a tick sits in the cover's top right corner.
- **On a lesson in a list**: one of four marks, each with a spoken name. Finished (a tick). In progress (a half-filled circle, with "Page 3 of 9"). Next (a ring in the accent colour). Not started (an empty circle). Nothing is locked: every lesson in the list is pressed, and opens that lesson.
- **Inside a lesson**: one bar in the lesson's top row, filling page by page.
- **Across days**: a grid with one square per day, on Profile only.
- **The lead's word says the state**: "Start" (nothing done) or "Continue" (a lesson in progress, or lessons left). On Home it never reads "Review", because a finished course never leads there. At the top of a Course page whose lessons are all done, it reads "Review". Cards have no button; their line and their tick say the state.

### How an empty place looks

One short line that says why it is empty, one line that says what to do, and one next step. The three are centred in the room the place has, under a small drawing of ours in the page's own outline, with one stroke of the accent and no fill of it (`RULES.md` rule 1). Sema may be that drawing, on the screens named in section 5. The next step is never a button the page already shows (U20). The owner's ruling of 12-06 00:42 is why these are drawn and not only written: of the first try, the other states were "horribly designed".

- Library, with no courses: "No courses yet", then "Every course you add is kept here.", and the one button "Add a course". The title line then does not repeat that button.
- Library, with nothing found: "No course matches "trigonometry"", then "It may be one you don't have yet.", and "Search all of Syntax", which opens the wider list with the same letters. Offline, when that step cannot work: "Check the spelling, or try a shorter word.", and "Clear search". Inside a filter: "Nothing in Finished matches "geo"", then "2 of your other courses do.", and "Show all matches".
- Library, when it did not load: "Your courses didn't load", then "Nothing is lost. They are still saved on this device.", and "Try again".
- Search away from the Library, before typing: recent places.
- Profile, before any lesson: "Finish a lesson and your days show up here.", with one next step, the first lesson. The line about signing in sits below it.
- Extensions: "Nothing added yet" and "Add a course".

### How loading looks

The shapes of what is coming, in the neutral tint, in their final places. Nothing jumps when the real thing arrives. No spinner on a page. The only spinner is inside a button that has been pressed and is working. A count line says "Loading your courses" in place of the count.

### How an error reads

Three parts, in this order: what failed, in plain words. What is still fine, if anything. What to do, as one or two actions.

- "This course didn't load. Try again"
- "Can't reach the list right now. Your courses still work. Try again"
- "This file isn't a Syntax course. Choose another file"

Never a code, never a file name, never "Something went wrong", never an apology. The frame stays and works. The detail a developer would want goes to the log, not the screen.

### How a button is worded

- A verb, or a verb and its thing: "Continue", "Add a course", "Delete progress". Two words where two will do, four at most.
- It says what will happen, not "OK", "Yes", "Submit" or "Confirm". A dialog's buttons are the action and "Cancel": "Delete progress" and "Cancel".
- **At most one filled control in a view**, in the accent colour, for the most likely next step. A collection has none, and a message state on a collection has a neutral button. Where a message stands in the lead's place, as on Home, its button takes the place and the shape of the lead's filled word, so there is still one (`RULES.md` rule 3). The same action elsewhere on that screen is drawn in a neutral tint, same size and shape. Quiet actions are text with an icon.
- A button that deletes for good is never filled and never first. It says what it deletes.
- An icon alone is used only for close, back, search and more, and still has a spoken name.

### Signed out, and offline

- **Signed out** is a normal way to use Syntax. Everything works. It is mentioned in one place only: Profile ("Sign in to keep your courses and settings on every device"). The Library says nothing about it. *What signing in keeps is the list of your courses and your settings. Progress stays on each device (P17). The words must not promise more.*
- **Offline**: courses already on this device open. Anything that needs a connection says "Needs a connection" in place and its button is disabled. The strip under the bar says the rest. Adding a course from a file needs no connection, because the file is already on the device. *Depends on the extension system.*

## 9. The order to perfect the screens in

The frame comes first because every screen sits in it. Then the screens a learner sees most, then the ones that depend on decisions not yet made.

| Wave | Screens | Why here | Reviewed together |
|---|---|---|---|
| 0 | **This file**: the frame, the words, the patterns | Every screen file has to agree with it. A change here after wave 1 costs every screen. | Alone, by a full round of seats. |
| 1 | **Library**, **Home** | The owner has reacted to the Library three times, so it is the fastest to get right and sets the course card every other screen uses. Home is seen on every visit, shares the card, and now carries the hierarchy the Library gave up. "Find more" is settled between these two. | Together: one reviewer takes both. |
| 2 | **Course**, **Lesson** (the frame and the end) | The path into learning. They share the list of lessons and the "Next lesson" hand-off. The Lesson frame must be agreed with whoever rebuilds the lesson itself, so it needs to start early. | Together. |
| 3 | **Welcome**, **Search** | Welcome reuses Home's lead and needs the Course page to exist. Search reuses the row. Both are short. | Together with a re-read of Home. |
| 4 | **Profile**, **Settings** | Further from learning, and they share how a setting row and a data row look. Profile carries the owner's most detailed asks (the activity view, deleting data). | Together. |
| 5 | **Add**, **Extensions**, and the sheets and dialogs | Most of what they show depends on the extension system, which is not designed. Perfect the words and the hierarchy now. Expect to revisit them. | Together. |

Build order follows the same waves: a built Library and Home are the first new things the owner can open.

## 10. What depends on decisions not yet made

Each of these is designed here as what the person sees. What is underneath is not assumed.

| On screen | What is not decided |
|---|---|
| The list on Add | What the list is, who keeps it, and whether anyone checks what is on it (P15, P16). |
| "Look before adding" | What Syntax can tell about a file or link before adding it: what is inside, what it changes (E15). |
| "Comes with" and "Works with" on a Course page | How a course carries the tools it needs, and how an author names tools that go well with it (E8, P20). |
| A tool turned off with a notice, "Started without extensions" | How Syntax notices that an extension has stopped working, and what "turned off" means (E12, E13, E14). |
| "Update" on a row of Extensions | Whether updates happen on their own or are offered (P21). The map shows nothing about updates until that is decided. |
| A course's name as a third tab, and whether a course may add tabs of its own | What a course is allowed to put in the frame. |
| A tool having a screen of its own | Whether a tool is only ever inside a course. The map assumes it is. |
| The course a newcomer is offered on Welcome, and "Try next" on Home | Which courses exist at launch and who chooses the three. |
| The words under "Sign in" | Whether progress will ever follow the account. Today it does not (P17). |
| The address of a lesson | Whether a lesson's address can be shared before the course is in the reader's Library. The map sends them to the Course page. |
| The first answered question in two taps | Whether the newcomer's first lesson opens on a question. The count holds only if it does. |
| Giving a course to someone else, and a link from someone else | Two things, both for the work on courses that come from outside Syntax, and neither given a route here. How a course that is on no list is passed on: as a file, or as a link that says where it comes from. Until that is decided, "Copy link" on such a course has nothing to open. And how much a person sees before adding: today a file is looked at first, and a link that is pressed is added in one press with no look. |
| Adding a course a second time | Whether a newer file replaces the course, and what happens to progress. |
| Signing out on a shared device | What signing out does to the courses and progress on the device. |
| What is new in Syntax | Whether Syntax tells a person what changed, and where. |
| The name of the Add screen | "Add" is a screen and a button, which breaks "one word for each thing". The new name is not chosen (section 11, item 5). |

## 11. Where this map could be wrong

These are the writer's own doubts, for the reviewers to press on.

1. **The tabs that change in the settings area** (frame B). Chosen on the owner's words against RULES.md rule 7. If the movement cannot be made calm on a real page, fall back to frame A. The map walk adds two facts. Rule 7 allows five destinations in a bar, and in the settings area this bar has six beside the search field: the mark, the back bubble, three sections and Profile. And on both builds the bubble always reads "Back to Library", so a bubble that names where the person came from is new.
2. **Sound and colour mode leave the bar.** On a desk this is the one journey that got longer: both builds have both buttons in the desk bar, and no word of the owner's was found about them either way. On a phone it costs nothing: the original's phone bar had no sound button, and Dev's had neither. So it is open on a desk only.
3. **No menu behind the person's picture.** The owner said twice that they liked its layout. This map gives one tap to progress in exchange.
4. **"Profile", not "You". Settled on 12-06.** This map first called the place "You". The map walk found that every time the owner names it the word is "profile", that the owner said "I like the Profile button" of a page shown to them, and that both earlier builds say "Profile". So the tab, the page, the address and the word list say "Profile".
5. **"Add" as the name of a screen.** It is a verb. It was chosen because every noun for that place ("hub", "store", "catalogue") names a second destination, which the owner called a mess. The fallback is "Add a course". The map walk settles against the bare word: "Add" is then both a screen and a button, and a person presses "Add" on the screen called "Add". The new name is not chosen. "Add a course" leaves out tools, which the screen also holds. The owner's own remembered word for that section, "courses", collides with the Library. Until it is chosen the screen keeps the name "Add" in this map.
6. **"Page" for one screen of a lesson.** It may collide with the lesson team's own word. It was chosen over "step" because the owner's plan already uses "step" for part of a problem.
7. **Tools are nearly invisible to a learner.** They appear on a Course page, on Add and on Extensions. If tools matter more than that to the owner, Home or the Library needs a place for them.
8. **No welcome tour.** The owner had "Welcome tour" in every menu of both builds. This map has no tour because there is no dialog to replay. Settings keeps "See the welcome page again".
9. **Two navigation styles** (U10). Settled on 12-06: the underline goes, and the setting with it. The owner ruled on 12-05 22:30 that the outlined capsule with the sliding pill is the one they chose, and said they did not like the underline. That is newer than the request for a choice. One fact the owner should hear: on the Dev site as it runs today the underline is the default, and the outlined pill is the other choice.
10. **Extensions and Add are two screens.** The settled choice is one place for managing and finding, with no split between a page and a hub. Here they are two sections of one area: what you have is on Extensions, what you could add is on Add. One thing may be in both for a moment: a course just added keeps its place on Add, marked "Added", until Add is next opened, so that nothing a person has just pressed vanishes from under them. The map walk leaves this doubt open and adds one fact: a course can be removed in two places, the Course page's menu and Extensions. If review reads that as the old split, they merge into one screen with two headed groups, "On this device" and "More to add".
11. **Screens with no filled button.** RULES.md rule 3 allows at most one filled control in a view, and none on a collection. Profile, Settings and Extensions are screens for reading and adjusting, and this map gives them none, so that a sign-in or a switch never takes the eye. If review finds one of them needs a first thing to press, that screen's file names it.
12. **Dev was first walked without courses.** It adds a course with no account, and it has since been walked with one. Its home page does not change when a course is added, so the next lesson on Home is read from the original alone. Its Library shows the course as one card, pressed whole, with no button.
