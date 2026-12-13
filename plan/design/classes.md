# Classes and the school sign-in

Written 2026-12-13 from the owner's message of that day, and reworked the same day after the owner saw the first mockup and asked how the Library and the classes should be separated. It plans one thing: a student adds their school's classes, and the Library shows them like a classroom. It covers the model, the school sign-in, the class pack the owner publishes, classes anyone can make, privacy for students under 18, and the pull requests a Codex builder takes, each with its check.

The mockup is [classes.html](classes.html). Open it as a file in a browser and press **Add Your Classes**. Adding `?state=classes` to the address starts with three classes, and `?theme=dark` starts in the dark. It is built from the parts of the Syntax Create trial the owner loves (branch `trial/create-space`): the raised keys, the raised cards with a grey hover line that go down when pressed, and the swipe sheet on a phone. The Library's course cards in it stand in for the current ones, because that page is being redesigned separately. The school, the teachers, the classes and the drawings are placeholders.

The owner's school is named only in the owner's message. Nothing about it goes into the repository: no name, no logo, no teacher. The placeholder is "Example Academy" with teachers "Teacher A" to "Teacher F".

## The model: one Library, with your classes on top

**A class is a group of courses with a teacher. So your classes are a shelf at the top of the Library, above all your courses.** Tap a class and it opens like a room: its picture, its teacher, its courses in order. There is no new tab, no mode, no switch and no setting that changes what the Library is. A person with no classes sees the Library exactly as it is, plus one small **Add Your Classes** key.

Why a 14 year old gets it at once: the first thing they see is a card for each class with its picture and teacher, which is what Google Classroom opens to. Under it is everything else they have, where it always was. Nothing is ever hidden, so there is nothing to find.

### How other apps handle two ways of seeing your things

From general knowledge of these apps, not measured:

- **Google Classroom** opens on a grid of class cards. A class is a room you go into. It has no second home to switch to.
- **Spotify** and **Steam** keep one library and put groups inside it: pinned things and collections sit at the top, everything else is below. Nobody has to choose which library they are in.
- **Apple Music** does have two places, but they hold different things: Library is yours, the other tabs are what Apple picked for you. Classes and courses are both yours, so that reason does not apply here.
- **Duolingo** switches between courses from a menu at the top, which works because you only ever study one at a time. A student has six or eight classes at once.

### The owner's ideas, judged

| Idea | Why it loses |
|---|---|
| Classes as a new tab beside Home and Library | The same course would live in two tabs, so "where is my course?" gets two answers. The tab would also sit empty for everyone who has no school. |
| A pop-up that swaps the Library for Classes, with a hidden way back | It asks a question before the person has seen either answer, and a hidden way back is a trap: one tap by mistake and half their courses are gone from sight. What was right in it is kept: the raised recommended button, the picture layout, **Add More Classes**, and a swipe-away sheet. |
| A mode in Settings, with left and right arrows | A setting nobody opens decides what a main page looks like. Arrows say "next", not "another view". |
| The first mockup's Classes and All Courses switch | It is a mode too, only smaller. It looked exactly like the progress filter beside it, and the progress filter vanished while it was on. |

### What was wrong with the first mockup

1. The switch above: two views to keep track of, and the progress filter disappeared.
2. Five steps before anything appeared. "Keep it on every device?" and "Are you 16 or older?" came before the person had a single class.
3. The pop-up had its own tabs, so there were three places to change classes.
4. A full window for a three-question form, on a desk.
5. Flat pill buttons and plain cards with initials: not the raised look, and no pictures.
6. A **Continue** button after one tap on a grade, and a Done page that only repeated what the person had just picked.
7. A made class started with no courses, so it looked broken.

## What the person sees

### Adding your classes

**Add Your Classes** in the Library opens a pop-up: a dialog in the middle on a desk, the swipe sheet on a phone. Three questions, one each:

1. **Find Your School.** A search box and the official schools, each with its mark, an **Official** label and its grades. A school that is not there yet says so, and points to **Make Your Own Class** at the bottom.
2. **Which Grade Are You In?** Four big numbers. One tap picks and moves on.
3. **Select Your Teachers.** A card for each teacher, under their subject, with the subject's picture. Tap the ones you have. The button counts: **Add 3 Classes**.

The pop-up closes straight to the Library, where the new class cards rise into place. No Done page. The back arrow goes back a question without losing anything, and the cross, Escape, a tap outside and a swipe down all close it.

### The Library with classes

- **Your Classes** first: a raised card for each class with its subject's picture, its teacher, how many courses it has and how far along they are. The school's mark and the grade sit beside the heading. The last card is **Add More Classes**.
- **All Your Courses** below: every course, with the same **All, In Progress, Not Started, Finished** strip as today. Adding a class adds its courses here too.

### Inside a class

Its picture with the subject and grade, the teacher, then the class's courses in the teacher's order. A class with nothing in it yet says "Teacher C has not added courses yet. They show up here when they do." At the bottom, **Leave This Class**. Leaving keeps the person's progress in every course, and says so.

### Changing it later

One place does it all. **Add More Classes**, and a **Classes** row in Settings, open **Select Your Teachers** with the person's teachers already picked: tap to add, tap again to take away, then **Save 4 Classes**. The back arrow reaches the grade and the school. Picking another grade starts the teachers again, because the classes are different.

### Making your own class

From the bottom of **Find Your School**: a name, then pick its courses from your Library. It appears in **Your Classes** beside the school ones, marked "Your class". To share it the maker signs in and gets a link. Anyone with the link sees the class name, the maker's shown name and its courses, and can add it without an account. Nobody ever sees who else added it.

### Keeping it on every device

Until the person signs in, the classes live on this device, and the line under the school's name says so, with a small **Sign In** key beside it. That key opens the school sign-in: "Are You 16 or Older?" with **Yes, Sign In With Example Academy** and **No**. **No** says the classes stay here and everything works the same. The question comes after the classes are in the Library, when the person can see what signing in is for.

## Signing in with the school

### What Clerk offers, and what it costs

Checked against Clerk's own pages on 2026-12-13.

| Way | What it does | What it needs | Cost |
|---|---|---|---|
| **A. Our own school button, then Clerk's Google sign-in** | A button with the school's mark starts the ordinary Google sign-in through Clerk's custom flow (`signIn.sso` with `oauth_google`, the route Clerk documents for `@clerk/react` v6). Syntax's own server then checks that the account's verified email is at one of the school's domains. | Nothing from the school. Syntax's own Google sign-in keys, which Clerk asks for in production anyway. | Nothing extra. Google sign-in is in every Clerk plan, and the free plan holds 50,000 monthly users. |
| B. Clerk Organizations with verified domains | Clerk itself puts everyone with a school email into the school's organization. | The "Enhanced" organizations add-on. Clerk's pages do not say whether domain matching works with Google sign-in, so it would need a trial. They do not mention organization logos either. | $100 a month ($85 a month paid yearly) on top of a paid plan. |
| C. Enterprise sign-in (Google Workspace, SAML) | The school's own Google directory signs students in. | The school's IT admin adds a record to the school's domain and sets up the connection. | The Pro plan ($25 a month, or $20 paid yearly) includes one connection; each further school is $75 a month. |
| D. Reading Google Classroom | Classes and teachers come from Classroom itself. | Google's review of the app and every school's admin approving it. It also means reading students' data. | Free in money, heavy in everything else. |

**Way A is the choice.** It is the only one that needs nothing from the school and costs nothing. The school's mark and name come from the class pack, so each new school is a new pack and no new set-up in Clerk. B pays $100 a month for a check Syntax's server does in a few lines. C needs an IT admin for every school and costs per school. D reads data Syntax has no need for.

What signing in gives today is small, on purpose: the person's classes follow their account to every device, and the school knows nothing new. Anything that would let a teacher see a student is outside this plan and would need its own design and the school's agreement.

### When the school check fails

- **The email is not at the school.** "This account is not an Example Academy account. Sign in with your school email, or keep your classes on this device." The person stays signed in to Syntax with their classes on the device.
- **Google refuses the sign-in.** Google's own admin help says: "Users designated as under 18 by the age-based access setting are blocked from using unconfigured third-party apps" ([Google Workspace admin help](https://knowledge.workspace.google.com/admin/getting-started/editions/manage-access-to-unconfigured-third-party-apps-for-users-designated-as-under-18), read 2026-12-13). The school's admin can allow Syntax, or allow every app that asks only for name, email and picture, which is all Syntax asks for. This needs checking with the owner's school before the button ships (see the privacy section). The message: "Your school has not allowed Syntax yet. Keep your classes on this device, and ask your school to allow Syntax."
- **An in-app browser.** Google sign-in does not work inside the browser of another app. The message says to open Syntax in the phone's own browser, with a **Copy Link** button.
- **The server cannot be reached.** The classes stay on the device, the line under the school's name says "Not saved to your account yet", and the save is tried again later.

Each of these writes a log entry with the pack id and the reason, never the email.

## Class packs

The owner said official teachers come "kind of like a course extension, but it's like a pack of courses ... it will have all my teachers' profiles". So a class pack is an extension, of a third kind beside courses and tools. The owner publishes and updates it like any extension. A pack is **official** when it is in Syntax's own list of official packs, which only the owner edits. Anyone else can make a pack too; it simply does not carry the Official label.

### What a pack holds

```ts
interface ClassPack {
  id: string                      // 'example-academy'
  school: {
    name: string                  // 'Example Academy'
    mark: string                  // a picture file in the pack, shown in a circle
    colour: string                // behind the mark when the picture is missing
    domains: string[]             // email domains the school sign-in accepts
  }
  grades: string[]                // ['Grade 9', 'Grade 10', ...], in order
  teachers: Array<{
    id: string
    name: string                  // as the teacher chose to be shown
    photo?: string                // only with the teacher's written agreement
  }>
  classes: Array<{
    id: string
    grade: string                 // one of grades
    teacher: string               // a teacher id
    subject: string               // 'Maths'
    courses: string[]             // course ids, in the order the class takes them
  }>
}
```

A class in Syntax is one teacher's subject for one grade. A teacher with two groups of the same grade is one class, because Syntax has no class lists and both groups see the same courses. The **Select Your Teachers** page lists classes as teacher cards under their subject, so a teacher with two subjects shows once under each.

The pack's courses are ordinary courses. Adding a class adds any of its courses that are not in the Library yet, the way an extension brings what it relies on ([extension-system.md](extension-system.md), 8.2). A course the pack names but cannot find shows on the class card as "This course is missing from the pack" with the pack's name, and is logged.

### The school's mark

A school's logo is the school's own material. Core Syntax ships only the placeholder. The real mark lives inside the school's pack, and goes in only with the school's permission. This keeps rule 6 of [AGENTS.md](../../AGENTS.md): the pack is the school's material, brought in by the school's leave, never Syntax's.

## The data it needs

### In the course core

`packages/course` gets the pack shape above, its JSON Schema and a checker in the style of the course checker: every problem, where it is, and what to write. A class naming a teacher who is not in the pack, a grade not in `grades`, two classes with one id, a domain that is a public email service such as `gmail.com`: each is one problem with its path. An AI or the CLI can then write a pack and check it before the owner publishes it, the same way courses are written.

### On the device

One stored value, `syntax.classes`, holding the pack id and version, the grade, the chosen class ids and the person's own classes (name, teacher name, course ids). No name, no email, no account id. It follows the same rules as saved progress: it is never lost on reload or on an update. When a pack is removed or a class disappears in a pack update, the choice is kept and the card says "This class is no longer in Example Academy's pack", with **Remove**.

### On the course server

Only for people who sign in. Two small tables:

- **`class_choices`**: one row per account, holding the same value as the device plus `school_pack` and `school_checked_at` when the school check passed. The email is never stored: the server asks Clerk for the account's verified primary email at the moment of the check, compares its domain, and keeps only the answer.
- **`shared_classes`**: a class someone made and shared. Its id, its maker's account, the class name, the teacher name, its course ids, the link's secret and when it was made. Reading one by its link needs no account. Who added it is never recorded.

### How it fits the data layer plan

[mcp-data-layer.md](mcp-data-layer.md) is about course documents and their change log. Classes do not touch it: a person's class choices are their own settings, saved last-write-wins with a time, like the rest of their account, and need no change log or undo. Three places meet:

- The pack checker joins the reference an AI writes from (data layer pull request 7), so an AI can write a pack as easily as a course.
- The server parts of this plan wait for data layer pull request 10, the server running somewhere the website can reach. Everything on the device does not wait.
- The MCP gets no class tools. If the owner later wants their AI to keep the school's pack up to date, a pack is written and checked like a course, so it needs no new kind of tool.

## Privacy for students under 18

1. **Clerk's terms forbid accounts for children under 16** without proof of a parent's consent: "Customer shall not send or store in the Service any personal information of any end user under the age of 16", except "with evidence of verifiable parental consent" (Clerk's terms, updated 2026-10-01). This applies to every Syntax account, not just the school sign-in, and is listed for the owner in [open-questions.md](open-questions.md) as item 14.
2. **So classes never need an account.** Everything in this plan works on the device, with nothing personal in it: a pack id, a grade and some class ids. A student of any age gets all of it.
3. **The school sign-in is for students 16 and older.** It asks first, and **No** keeps everything on the device with no sign-in. The answer is not stored.
4. **Syntax never reads Google Classroom**, never asks Google for more than the email and name every Google sign-in gives, and never shows one student to another. Teachers in a pack are adults who agreed to be listed, by the name they chose.
5. **A shared class shows only** its name, its teacher name and its courses. Nobody sees who added it.
6. **Before the school button goes live**, the owner checks two things with the school: whether its Google admin allows Syntax for students under 18, and whether the school wants Syntax listed at all. Until then the button stays behind a switch that is off, and the rest ships without it.

## "Courses, tools, and add", and "community pages"

The owner said "the courses, tools, and add thing massively need to be improved" and "we also do need to use those community pages and redesign one".

**What those are on `next`.** "Courses and Tools" is the screen at `#/settings/extensions` (`src/site/settings/ExtensionsPage.tsx`): what is added, with on, off and remove. "Add" is `#/add` (`src/site/settings/AddPage.tsx`): the list to add from, search, and importing a file or a link. Both are tabs beside Settings on a desk and a phone. Nothing on `next` is called a community page. The nearest are those two screens, which is where things the community makes arrive, and the `syntax-community` site on GitHub Pages, which lists community work.

**The recommendation.** Read for sense, the owner means: take the design that worked in the Create trial and use it to redesign one of the places where people add things. So the two screens become **one place, Add**, in the Create trial's look: a full window layer on a desk and a tall sheet on a phone, with three tabs, **Courses**, **Classes** and **Tools**. Each tab shows what is already added at the top, with its switch and **Remove**, and what can be added below. Importing a file or link is a row at the end of each tab. The Classes tab opens this plan's pop-up. Settings keeps one row that opens it.

That redesign is its own design job with its own mockup before any code, because it replaces two working screens. This plan's pop-up is built so it can move into that place unchanged. If the owner meant the `syntax-community` site instead, the same look applies there; the open question is item 15 in [open-questions.md](open-questions.md).

## The pull requests, in order

Each is small, has a check, and is reviewed against this plan. Pull requests 1 to 6 need no server and can start now. 7 to 9 wait for data layer pull request 10.

### 1. The class pack in the course core

The shape, its JSON Schema and `checkClassPack` in `packages/course`, exported beside the course checker.

**Check:** Vitest cases for a good pack and one case per problem in "In the course core", each returning exactly one problem with its path and what to write. `npx tsc -b` and `npm test` pass.

### 2. Class choices on the device

`src/site/classes/` with the stored value, its reader and writer, and what happens when a pack or class goes missing. Log entries for each unusual case.

**Check:** unit tests for reading an old or broken value (it falls back to no classes and logs once), a removed pack, a class dropped in an update. A Playwright reload keeps the choices.

### 3. The placeholder pack in the samples

"Example Academy", with four grades and six teachers, shown only with `VITE_SYNTAX_SAMPLES=1`, as the six sample courses are.

**Check:** the pack passes `checkClassPack`; a build without the samples switch has no official school.

### 4. The Classes pop-up

The three questions, the same flow opened for changing, and **Make Your Own Class**, as the mockup shows. Built from the Create trial's raised keys and cards once they are in `src/site/ui`, and the site's own dialog and swipe sheet. Opened from the Library, from Settings' **Classes** row, and at `#/library?classes=add`. The **Sign In** key is present but behind an off switch.

**Check:** the walk-through in Chromium and Firefox at 1440x900 and 390x844, light and dark, side by side with the mockup. Finished with the keyboard alone: focus starts in the pop-up, stays in it, and lands on the first new class when it closes. Escape and a swipe down close it. On a phone the search box does not open the keyboard by itself. Only `transform` and `opacity` animate (N41), and reduced motion removes the slides.

### 5. Your Classes in the Library

The shelf above **All Your Courses**, the class cards with their pictures and progress, **Add More Classes**, the line with the school and where the classes are kept. With no classes the Library is unchanged but for the **Add Your Classes** key. It fits into the Library as the other redesign leaves it.

**Check:** Library tests with and without classes, and the progress strip working the same in both. Screenshots at both sizes in both themes. A scroll trace at 4x CPU slowdown with Paint near 0 on a Library with eight classes.

### 6. Inside a class

The class page at `#/library/class/<id>`: the picture, the teacher, the courses in order, the empty and missing states, **Leave This Class**.

**Check:** opening and leaving a class by address and by tap; Back returns to the Library at the same place; leaving keeps every course's progress.

### 7. Class choices on the server, and the school check

The two tables, `GET` and `PUT /api/classes/mine`, and the school check, which reads the verified email from Clerk at that moment and keeps only the answer.

**Check:** server tests for a matching domain, another domain, an unverified email and a missing pack; a test that reads the tables and finds no email in them.

### 8. Sign In With the school

The button with the pack's mark, the age question, Clerk's Google sign-in through its custom flow, the school check, and every failure message above. The switch turns on only after the owner's check with the school.

**Check:** with Clerk's development test accounts, a school address passes and another address shows its message; the age question's **No** never opens Google; the in-app browser message shows in an emulated in-app browser.

### 9. Sharing a class you made

Signing in to share, the link, adding a shared class without an account.

**Check:** a second browser with no account opens the link, adds the class and sees its courses; the server holds no record of who added it.

The redesign of Add, in "Courses, tools, and add", is planned and mocked up separately before any of its code.

## What this plan does not do

- Teachers seeing their students, assignments, marks or due dates. Syntax is not a class list.
- Reading Google Classroom.
- Moving a student up a grade at the end of the year. The student changes their grade in Your Classes.
- Accounts for students under 16. That waits for the owner's answer to item 14 in [open-questions.md](open-questions.md).
