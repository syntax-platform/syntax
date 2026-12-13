# The Data Under the Library and Classes: Today, and What Is Needed

Builder L, 2026-12-13. For Planner A and Planner B before GO on Piece 1, and for whoever builds the later pieces. Part 1 is what exists on `feat/library-v2` today (read from the code, and measured where a number matters). Part 2 is what the pieces need. Part 3 is the proposal: the shapes, where each thing is kept, the addresses, and the hard cases. Part 4 is the build order after GO. Part 5 is the questions only the planners can answer.

Placeholder data for prototypes and tests is in [sample-data.json](sample-data.json), made by [sample-data.mjs](sample-data.mjs) (run it to remake it; it refuses data whose references do not resolve). It holds three schools, 21 classes (one past), 63 courses (the eight real ones plus placeholders), and three people from [days.md](days.md): Ana (three schools, seven classes, one past class, a pin, a done mark, one assignment of their own), Ben (no school) and Cleo (eight courses, about to add Math 9). "Today" in it is 2026-12-14, so its due dates read the same every time.

## 0. In short

1. **There is one list of courses today, and nothing else.** No school, class, pin, due date, done mark or "why is this here" exists anywhere in the site or the server. The Library is "every course record on this device, minus the ones taken out" (`getSiteCourses`, `src/site/courses/index.ts`).
2. **The second tab can change its face without a new tab.** The address decides which tab is lit (N68), so the proposal gives each face its own address under the same tab: `/classes`, `/library`, `/library/<school>`, `/classes/<class>`. All of them are one mounted page, which is what the gather and spread movement needs: the same cover elements must exist before and after.
3. **Account sync of progress breaks at about 30 courses.** Measured: the Clerk copy (`syntax.site.progress.v1` and activity, in Clerk's `unsafeMetadata`) is refused above 7,200 characters, which a person reaches with 28 to 30 finished courses. Profile then says "Data is too large to sync" and nothing more is kept on the account. Ana's year (seven classes) gets there by spring. Planner A's section 9 ("everything is kept on the account") needs the course server's own store, not Clerk. Until it is on a host, Piece 1 works on the device, as everything does today.
4. **A device holds about 265 whole courses.** Measured: 5.2 million characters of `localStorage` in both Chromium 159 and Firefox 159, and an average course file is 19,584 characters. A school's library (54 courses in the sample, Planner A's example has 128) must therefore be browsed from light cards (about 160 characters each), and a whole course is fetched when it is opened or its class is added.
5. **Hundreds of covers already draw fast enough to filter.** Measured on today's Library with 400 covers: pressing All again takes 167 ms in Chromium and 292 ms in Firefox on a desk; 40 covers take 33 and 96 ms. The movement of 60 covers is a different question (Planner B, research section 5); I will measure Builder N's prototype with Chromium's CPU slowed four and six times, as a stand-in for a school laptop.
6. **Who a class is "by", and whether it is official, never comes from the class itself.** The check mark and the school come only from the school's entry (the owner's list). This is already the rule in `create-system.md` 3.3 and stays.
7. **Everything new is derived by plain functions from plain data** (what is due, what is done, what folds, the live line, which courses leave with a class), so every rule in Piece 1 sections 3.3, 4 and 6 gets a test with a fixed "today".

## 1. What there is today

### 1.1 Where things are kept on the device

| Key | What | Read by |
|---|---|---|
| `syntax.site.extensions.v1` | Every course and tool in the Library: `SiteExtensionRecord` with the whole course document (`doc`), `installedAt`, `source` (`file`, `link`, `sample`, `device`), `isSample`, and `serverId`, `serverVersion`, `pendingSave` for courses saved to the course server | `deviceStore.ts`, `getSiteCourses` |
| `syntax.site.progress.v1` | Per course id: `completedLessonIds`, `lastOpenedLessonId`, `lastOpenedAt`, `finishedAt` | every page, through `getSiteCourses` |
| `syntax.lesson.loop.v1` | Each lesson's place, page by page (`courseId/lessonId`) | the lesson |
| `syntax.site.library-left.v1` | Course ids taken out of the Library. Progress stays | `getSiteCourses` |
| `syntax.lesson-activity.v1`, `syntax.home.recency.v1` | Finishes by day; last opened per course | Home, Profile |
| `syntax.library.order.v1` | The Library's order: `active` (In Progress First), `recent`, `name` | Library |
| `syntax.library.last-count.v1` | How many covers to draw while loading | Library |
| `syntax.create.drafts.v1` | Courses being made by paste | Create |

All keys start with `syntax.`, so Download a Backup takes them all (`backupKeys.ts`). Sign out keeps them. Clearing account data removes the course keys and any key starting `syntax.library`, `syntax.welcome` or `syntax.extensions` (`clearAllLocalAccountData`). The demo copies a fixed list aside and puts it back (`DEMO_DEVICE_KEYS`, `accountState.ts`): **any new key must be added there, or the demo will leak into a real Library.**

A damaged list is put aside, not deleted (`setAside`), with a log line and a message. That is the pattern every new store follows.

### 1.2 The course shape

One shape (N70): the course core's `CourseDoc` (`packages/course/src/doc.ts`): `id` (lowercase words, at most 64), `name`, `description`, `facts`, `subject`, `author`, `colour` (13 names), `picture`, `levelSize`, `lessons[]` of `pages[]`. Everything a screen shows is worked out from it (`siteCourseFromDoc`). Syntax's own eight courses are files in `/courses`, always read fresh (N70 item 9).

Subjects are free text in the file; the site has four in use (Math, Computing, Data, Science). The sample adds English, History, Languages and Art, which the ring on Home and Profile groups by (`stats.ts`, "General" when missing).

### 1.3 How the Library and Home work them out

- `getSiteCourses()` reads every key above and returns `courses` (in the Library), `available` (Syntax's own not added), `allKnown`. It reads and parses everything again on every change event (`SITE_COURSES_EVENT`, activity, recency, demo, `storage`). With class copies on the device that is more documents parsed per event; to be measured, and cached by the stored text if it shows.
- The Library (`libraryModel.ts`) turns each into a `LibraryCourse` and derives one of three states: `finished` (every lesson done), `in-progress` (one done or one opened), `not-started`. The strip (All, In Progress, Not Started, Finished) appears from five courses up, and only with states that split the list. The order menu holds Subject and Order. The strip and the subject live in the address (`/library?show=finished&subject=Math`), the order on the device. There is no Hide Finished: Finished on the strip shows only finished; nothing shows "everything but finished".
- **The default order moves cards on their own.** `active` sorts in-progress courses by last opened, so opening a course moves it. Draft 2 keeps it for your Library; only the pockets on Classes never move (3.6 below).
- Home (`homeData.ts`) leads with the most recently opened unfinished course, else the newest not started, then one Next Up row of five. It knows nothing of dates.

### 1.4 The addresses and the tab

- Hash routes with wouter. `parseSiteRoute` (`frame/routeState.ts`) turns the address into `mainTab` (`home`, `library`), `phoneTab` (`home`, `library`, `profile`) and a `pageKey`. The address alone decides which tab is lit (N68).
- Home, Library and Profile are kept mounted after the first visit (`KeepAlivePane`), and each tab keeps its own scroll (`scrollByTabRef` in `SiteApp.tsx`). Only the exact path `/library` is the Library pane today; any other path is a fresh page.
- Leaving a course goes back to where it was opened, by label ("Library", "Profile", "Home"; `nextCourseOrigin`).
- `/library` is written by hand in about twenty places: the bar (`DesktopBar.tsx`, `PhoneFrame.tsx`), `tabIntent.ts`, `routeState.ts`, Home's links, the course page's back, Add's "added" landing (`/library?added=<id>`), the logo setting (`logoClickTarget: 'library'`), the not-here page and a demo mod. The tab's word "Library" is written in the bar and the phone frame.
- The Library's search is the top bar's field (`searchValue` in `SiteApp`), kept when going into a course and back.
- Mods can change four Library places (`library.grid@1`, `library.strip@1`, `library.card.cover@1`, `library.add-button@1`, `slots/targets.ts`). Keep their names working, or bump the version.

### 1.5 The account and the server

- **Clerk** keeps prefs, theme, sound, course progress and activity in one JSON object in `unsafeMetadata` (`cloudSchema.ts`, `clerkSync.ts`), refused above 7,200 characters (measured above: 30 finished courses). Courses themselves are not in it.
- **The course server** (`server/`, Hono, drizzle, Postgres; not on a host yet, STATE 1.3) keeps courses a signed-in person made (`courses`, `course_changes`, `course_members`, `runs`), makers' display names (`makers`) and published releases (`releases`, already keyed by `doc_type`, `doc_id`, `number`, so a class release fits without a new table). A course's server id is a UUID; its short id (`doc.id`) is unique per owner only. Published releases are readable without signing in (`/api/published/course/:id/:number?`). There are no schools, classes or "your library" tables.
- `serverCourses.ts` saves a person's made courses and fetches them on another device. That stays as it is.

### 1.6 What the Library tests check today

`src/site/__tests__/library.test.tsx` (17 cases), `home.test.tsx` (18), `frame.test.tsx` (14), and the frame and Home verify scripts. They pin the strip, the order, the empty, loading, failed and offline states, the added course, the tab marks and Back. They must keep passing for Ben, who has no class: his Library must not change at all except where Piece 1 says so (Add a Class beside Add a Course, Hide Finished in the menu).

## 2. What the pieces need from the data

Each owner ask, and what it needs underneath.

| Ask | Needs |
|---|---|
| **A school with its full library** | A school entry (name, mark, colour, grades, years) and, for each of its classes this year, the class and light cards for every course it uses. One answer, cached, readable offline. Your progress on any course you have shows on its card |
| **Classes inside schools** | A class document (topics, work, dates) and its place: which school lists it, for which year, and whether the school agreed (official) |
| **Several schools per person** | Your schools, in the order you added them, each with an optional grade. A class remembers which school you added it from |
| **Pinned items** | Pins on classes and courses, in the order pinned, kept per person |
| **Completed items, and hiding them** | "Finished" for a course (from progress, as today); "done" for an assignment (your own mark, kept per person); Hide Finished remembered per library |
| **Sorting** | Fixed orders that never move cards on their own: the maker's order in a class, the order you added things, name, newest, and grouping orders (By Class, Subject, Grade, Teacher) |
| **Assignments that go away when done** | An assignment with an optional date, a done mark, and a course that exists only for one assignment (`for`), which folds with it and is never on the wall |
| **The class and community symbol** | The standing of a class, worked out: official (the school's entry says who agreed), community (anyone's published class), yours (you made it, Only You until published). Never read from the class document |
| **Made in Syntax Create** | A class you made is a draft on the server (create-system 3.3, 4.3) with its own releases. On the Library it is a class whose standing is "yours". A course you made sits in Other Courses unless a class of yours uses it |
| **The Library changing into classes** | One flag worked out at first paint, with no flash: do you have a class, now or past. And the moment it first becomes true, recorded once |
| **Leaving and Past Classes** | A class can be left (with Undo) or put in Past by you or by the school year. Courses you never opened leave with it; started ones stay |
| **Updates** | The release you have, and the newer one waiting beside it, swapped whole on Update (classes.md 6, unchanged) |

## 3. The proposal

### 3.1 The objects

Everything below is plain JSON, checked with zod on the way in, like the course core.

**A school** (from the owner's list, read only on a device):

```ts
interface School {
  id: string                       // "example-academy"
  name: string                     // "Example Academy"
  mark: string                     // a drawn mark Syntax ships ("shield", "spark", "brackets"); a real school's own logo comes from the server, never this repository
  colour: CourseColour             // one of the 13 course colours
  grades: string[]                 // ["8", "9", "10", "11", "12"]; words, not numbers, so "Year 9" or "Junior" also fit
  years: { id: string; starts: string; ends: string }[]   // "2026-27", "2026-09-01", "2027-06-24"
  classes: { class: string; year: string; official?: { by: string } }[]   // which classes show under it, for which year, and who agreed
}
```

**A class** is `create-system.md` 3.3's `ClassDoc`, with three small additions the pieces need:

```ts
interface ClassDoc {
  schemaVersion: 1; kind: 'class'; id: string; name: string; subject: string
  grades: string[]; teacher?: string
  colour?: CourseColour                                  // new: the class's own colour (Planner B: "one colour per class"); left out, from the subject
  topics: { id: string; name: string; outdated?: boolean }[]   // new: a whole topic can step back (the sample's "Number Review")
  work: {
    id: string; topic: string; kind: 'course' | 'assignment'
    ref?: string                                         // "syntax:<id>", or "course:<server id>@<release>"
    title?: string; text?: string; due?: string          // due is a calendar day, "2026-12-18"
    outdated?: boolean
    for?: string                                         // new: this course exists for that assignment. It folds with it and is never on the wall (Planner A, section 4)
  }[]
}
```

**A course's card**, the light form a school's library is browsed from (about 160 characters):

```ts
interface CourseCard { ref: string; name: string; subject: string | null; colour: CourseColour; picture: string; lessons: number; by: string; updated: string }
```

**Your shelf**, everything about what you have that is not a course or progress. Small (Ana's is under 2,000 characters), so it is read in one go at first paint:

```ts
interface Shelf {
  v: 1
  schools: { id: string; grade?: string; addedAt: number; gone?: number }[]
  classes: {
    id: string; school: string | null                   // null: a class you made, or one shared by link with no school
    release: number                                      // the release on this device
    waiting?: number                                     // a newer release, downloaded and checked, waiting for Update
    addedAt: number
    past?: { at: number; why: 'year' | 'you' }          // Past Classes, and why
    gone?: number                                        // left; kept as a marker so another device does not bring it back
    state?: 'kept' | 'no-longer-updated' | 'removed'     // the maker stopped, made it private, or removed it (draft 2, section 9)
  }[]
  courses: { id: string; addedAt: number; gone?: number }[]   // courses you added yourself (today's Library list moves here, see 3.4)
  pins: { kind: 'class' | 'course'; id: string; at: number }[]
  marks: Record<string, { done: boolean; at: number }>  // "math-9/circles-circle-worksheet": your own done mark on an assignment
  own: { id: string; class: string; title: string; due?: string; text?: string; at: number }[]   // assignments only you see (create-system 4.5)
  views: Record<string, { order: string; hideFinished: boolean; grade?: string; at: number }>   // per library: "mine", "school:example-academy"; a school keeps its last grade (draft 2, 6.2)
  seen: { classesArrived?: number }                     // the first-class change was shown (Planner A 7.4), so never twice
}
```

Every entry carries a time, and a removal leaves a `gone` time instead of vanishing. That is what lets two devices be joined later without anything coming back from the dead or being dropped (3.7).

### 3.2 Where each thing is kept

| What | On this device | On the server, later |
|---|---|---|
| Your shelf | `syntax.library.shelf.v1` | `my_library`, one row per account, versioned |
| Your class copies (the release you learn from, and the one waiting) | `syntax.library.classes.v1`, by class id and release | `releases` with `doc_type = 'class'` (exists) |
| The courses those classes use | `syntax.site.extensions.v1` as today, `source: 'class'`, one record per course | `releases` (exists) |
| A school's entry and its cards | `syntax.library.schools.v1`, the last copy, for offline and instant opening | `schools`, `school_classes`, written only from the owner's account |
| Progress | `syntax.site.progress.v1` as today, by course id | `my_progress` (see 3.7) |
| Drafts of classes you make | Only while open in Create | `classes`, `class_changes` (create-system) |

All new keys start `syntax.library.`, so a backup takes them, clearing account data clears them, and they go in `DEMO_DEVICE_KEYS`.

**Why one record per course and not per release.** Progress is kept by course id, and an edited lesson keeps the place of every page that did not change (N70 item 2). If Math 9 pins release 3 of a course and Math Booster pins release 4, the device keeps release 4 and both classes open it; a class that pins an older release than the one on the device shows the newer one. The other way (two copies, two sets of progress) splits a person's work in two. To settle with the planners (5, question 6).

**Course ids on the device.** A community course's short id is unique only per maker (`slopes` by two people), so a class course is stored under its short id when free, and otherwise under the first free `<id>-2` (`courseIdToAdd`, which exists), with its server id beside it. A reference `course:<server id>@n` is found by server id, never by short id.

### 3.3 What is worked out, never stored

Plain functions, all in one module (`src/site/library/shelf/`), each tested with a fixed today:

| Function | Gives |
|---|---|
| `hasClasses(shelf)` | true when any class is there, now or past. Decides the tab's word at first paint |
| `standingOf(class, school)` | `official` (with who agreed), `community`, `yours`. From the school's entry and who made it, never from the class |
| `workState(item, progress, marks, today)` | `done` (a finished course, or an assignment you marked), `due` (`today`, `tomorrow`, a weekday, a date), `was-due` (up to 14 days late), `started`, `not-started`, `gone` (its course can no longer be found) |
| `liveLine(class, ...)` | Planner A section 3.3's table, in its order of what wins |
| `nextThings(class, ...)` | The three covers for the pocket: due soonest, then started, then not started, in the maker's order; finished only if nothing else |
| `wall(shelf, ...)` | The covers of your Library, exactly Planner A section 4's table: courses of current classes, anything ever started, anything you added or made; never a course `for` one assignment; never a past class's unopened course. Each with the classes it is in ("Math 9 and Math Booster") |
| `otherCourses(shelf, ...)` | Courses in no class you have now |
| `schoolLibrary(school, cards, progress, grade)` | Every course its classes use this year, each with the classes that use it, sorted and grouped |
| `leaveClass(shelf, id)` | The shelf after leaving, and which courses go (unopened, in no other class, not added yourself) and which stay (started: to Other Courses). The note's words come from this ("The 2 courses you started are in Other Courses") |
| `yearOver(school, today)` | Which classes have moved to Past by the school year |
| `order(list, view)` | The orders in 3.6 |

A "day" is the person's own calendar day (`toLocalDayKey`, which exists). Due "2026-12-18" means until the end of that day where the person is.

### 3.4 Today's Library, moved without a loss

Today's list (`syntax.site.extensions.v1` plus `syntax.site.library-left.v1`) becomes the shelf's `courses` the first time the shelf is read: each record becomes `{ id, addedAt: installedAt }`, each left id becomes `gone`. The extension records stay where they are, as the store of course documents. The old keys are kept untouched for one release, so going back to an older build loses nothing. Ben, with no class, sees exactly today's Library.

### 3.5 The addresses

One tab, four faces, each with its own address, so Back, links, the lit tab and scroll all work as they do today:

| Address | Face | Tab lit |
|---|---|---|
| `/classes` | Classes | second |
| `/classes/<class id>` | One class (Piece 1 draws it; Piece 4 decides what pressing work does) | second |
| `/library` | Your Library | second |
| `/library/<school id>` | That school's library | second |

- Pressing the second tab goes to `/classes` when `hasClasses`, else `/library` (Planner A section 2). The tab's word is "Classes" when `hasClasses`, else "Library", read from the shelf before the first paint, so it never flickers.
- `/classes` with no class shows `/library` (replacing the address, so Back does not bounce).
- The strip, subject and grade stay in the query as today (`?show=`, `?subject=`, `?grade=`), so old links like `/library?show=finished` keep working.
- **All four are one mounted page**, one `KeepAlivePane`, so moving between them is a change of state inside one React tree. The covers are the same elements, keyed by course id, before and after: that is what lets Builder N move them from where they are and turn them round halfway (Planner B, research section 5). A new page per address would destroy the covers and the movement with them.
- Each face keeps its own scroll (`scrollByTab` grows to `scrollByPlace`). Leaving a course goes back to the class or library it was opened from, by name ("Math 9", "Example Academy").
- Add's landing (`/library?added=<id>`), the logo setting and Home's links keep `/library`. The internal tab id stays `library`; only the word changes.

### 3.6 Orders and Hide Finished

| Library | Orders | Default | Hide Finished |
|---|---|---|---|
| Your Library | In Progress First, Recently Opened, Name, as approved (draft 2, 6.1) | In Progress First | Off; remembered |
| A school's library | By Class (your grade first, then subject, class and the class's own order), Newest, Name | By Class | Off; remembered per school, with its last grade |
| A class | The maker's order, by topic, with the next thing to do first (draft 2, 7) | (fixed) | By itself, topic by topic |
| Classes | Pinned, then each school in the order you added it, each class in the order you added it, then Made by You, then Other Courses | (fixed) | Past Classes closed |

- **Pins come first in the lists that have them, in the order they were pinned,** and never repeat further down.
- **Pockets never move on their own** (draft 2, 5.5). Your Library's In Progress First still moves a course to the front when it is opened, as today; draft 2 keeps it.
- The strip in your Library is not remembered (draft 2, 10): every visit starts on All. A school's grade is.
- Pressing the pile spreads the finished cards and turns Hide Finished off for that library (draft 2, 6.3).
- With Hide Finished on, the hidden count is worked out with the wall, so the pile (Planner B) always shows the right number, and is never shown when it would be zero.

### 3.7 The account, and two devices

What the server needs for Piece 1 (Planner A section 9's list), as routes:

| Route | Answers | Who |
|---|---|---|
| `GET /api/schools` | `{ id, name, mark, colour, grades }[]` | anyone |
| `GET /api/schools/:id` | The school, its classes this year (id, name, subject, grades, teacher, maker, official, topics, work) and a card per course reference. One answer: a school of 500 courses is about 80,000 characters before compression | anyone |
| `GET /api/published/class/:id/:n?` | A class release, as courses already are | anyone |
| `GET`, `PUT /api/me/library` | Your shelf, with a version | the person |
| `GET`, `PUT /api/me/progress` | Your progress by course id, merged | the person |

**Joining two devices** is per entry, never whole lists: the newer `at` wins for a pin, a mark, a view; a `gone` time beats an add made before it and loses to one made after; schools, classes and courses are joined by id. Nothing a person did on either device is dropped. Progress joins as it does today (`mergeRemoteCourseProgress`: finished lessons are the union, the later open wins).

**Why the server and not Clerk:** the Clerk copy stops at about 30 finished courses (0, item 3). The shelf alone would fit, but progress would not, and both must arrive together on a borrowed laptop (days.md, 8:55). Until the server is on a host, everything here is on the device, signed in or not, and the Library says nothing about accounts. Clerk keeps the prefs.

### 3.8 The hard cases

Every one has a message, a next step and a log line. Log names are the area's own (`library.`, `classes.`).

| Case | What the person gets | Log |
|---|---|---|
| The shelf cannot be read | It is put aside; the Library shows the courses on the device (from the extension records), and a notice: "Your classes could not be read on this device. Your courses and progress are safe." with **Try Again** | `library.shelf_unreadable` |
| The device is full while adding a class | Nothing is added. "This device is full, so Math 9 was not added. Free some space, then try again." | `classes.add_full` |
| A class release fails the course core's check | The old one stays, Update goes away until a good one comes | `classes.release_refused` |
| A course a class uses cannot be found (taken down, private) | Its cover says "No Longer Available" and does not open; progress stays | `classes.course_missing` |
| The same course in two classes | One cover on the wall, its line names both classes; one set of progress | none |
| A course you added yourself is also in a class you leave | It stays: you added it | none |
| Leaving a class, then Undo | The class, its place in the order, its pin and its unopened courses all come back | `classes.left`, `classes.left_undone` |
| Two devices: pinned on one, left on the other | Both happen: the class is left, its pin goes with it | `library.joined` |
| The school year ends while the page is open | Nothing jumps: the change shows at the next visit to Classes | `classes.year_over` |
| A school's entry fails to load | Offline: "You Are Offline" with the courses you already have. Otherwise: "Example Academy Did Not Load", **Try Again** | `library.school_failed` |
| Opened on a device with an old build | The old keys are still there (3.4); new keys are ignored by it | none |
| The demo | Placeholder schools exist only in the demo, and only from `sample-data.json`. Built without the demo there is no school | none |

## 4. Build order after GO

Small pull requests to `next` from `feat/library-v2` work, each built, tested and looked at in both browsers as the brief says. Builder N's components go in where marked.

1. **L1, the model.** `src/site/library/shelf/`: the zod shapes, the functions in 3.3, the move from today's list (3.4), and a test per rule with a fixed today. The placeholder schools from `sample-data.json` behind the demo. No screen changes.
2. **L2, the stores.** The three device stores with set-aside, logs, events, backup, the demo key list and clearing. `useShelf()` beside `useSiteCourses()`.
3. **L3, the addresses.** The four faces in 3.5 under one kept page, the tab's word, Back, scroll per place, leaving a course back to its class. Today's Library shown on all of them until the components arrive; every frame test kept.
4. **L4, the faces.** Builder N's pocket, wall, pile and school library, on L1 to L3's data, with the gather and spread movement. Measured with CPU slowed.
5. **L5, the first-class change** (Planner A 7.4), recorded once in `seen`.

The server routes in 3.7 are a separate pull request (server tests on PGlite), and only matter when the server is on a host.

## 5. Questions for the planners (each one changes the data)

Checked against draft 2 of `piece-1-library.md`. Answered by draft 2 and taken: your Library's order, a school's last grade, a removed class.

1. **The tab's word with only past classes.** Draft 2 section 3 says Classes. Then a person whose only classes are past sees "Classes" and a page that is one closed line. Keep it, or go back to Library when nothing is current?
2. **Pins:** draft 2 pins pockets. Can a course be pinned on your wall too? I assume not; the shelf allows it later without a change.
3. **Hide Finished in a school's library** hides what *you* finished there, the same as in your own? I assume yes.
4. **A school's library and past years:** this year's classes only (my assumption), or every year the school has?
5. **One copy per course or per release** (3.2). I propose one per course, the newest release you have, with one set of progress. Agree?
6. **"Your grade" in a school's library,** when nobody is asked: I propose the grade of the classes you added from that school, else All Grades. The remembered grade (draft 2, 6.2) wins once there is one.
7. **Signing out removes every copy from the device** (draft 2, 10). Today signing out keeps everything, and until the course server is on a host the device is the only full copy (Clerk stops at about 30 courses, section 0 item 3). Removing it then would lose a student's progress. I propose: remove copies at sign out only once the server holds the account's library and progress; until then sign out keeps them, as today.
8. **A course you finished in a class you then left:** Other Courses (my assumption), like a started one?
