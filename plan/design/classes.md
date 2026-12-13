# Classes and the school sign-in

Written 2026-12-13 from the owner's message of that day. It plans one thing: a student adds their school's classes to Syntax and the Library shows them like a classroom, sorted by class and teacher. It covers the school sign-in the owner asked for, the class pack the owner publishes, classes anyone can make, privacy for students under 18, and the pull requests a Codex builder takes, each with its check.

The mockup is [classes.html](classes.html). Open it as a file in a browser, press **Add a Class** and go through it. It is built only from the parts of the Syntax Create trial the owner liked (branch `trial/create-space`): the full window layer on a desk, the tall sheet on a phone that a swipe down closes, the sliding tabs, the rows with a round mark and a chevron, the numbered steps and the pill buttons. Nothing in it is new. The school, the teachers and the classes in it are placeholders.

The owner's school is named only in the owner's message. Nothing about it goes into the repository: no name, no logo, no teacher. The placeholder is "Example Academy" with teachers "Teacher A" to "Teacher F".

## What the person sees

### Adding a class

1. **The way in.** The Library has an **Add a Class** button beside its strip, and Settings has a **Classes** row. Both open the same pop-up, with two tabs: **Add a Class** and **Your Classes**. On a desk the pop-up fills the window with a back arrow, as Create does. On a phone it is the tall sheet: drag it down or press the cross to close it.
2. **Choose Your School.** One row for each official school, with the school's mark, its name, an **Official** label and how many grades and teachers it has. Below is **Make Your Own Class**, for a study group, a club, or a school that has no pack yet.
3. **Keep It on Every Device?** Two rows. **Sign In With Example Academy** uses the student's school Google account and says "For students 16 and older". **Keep It on This Device** needs no account, and says that nothing about the person leaves the browser. A note under them says what signing in tells Syntax and what it never does: Syntax never reads Google Classroom and never sees other students.
4. **Pick Your Grade.** The grades the school's pack lists, two to a row, for example Grade 9 to Grade 12. **Continue** is off until one is picked.
5. **Select Your Teachers.** The classes for that grade, grouped under their subject. Each row is a teacher with their mark, their name and "Grade 9 Maths". A row is picked or not, like a checkbox. The button counts: **Add 3 Classes**. With nothing picked it reads **Pick a Teacher** and is off.
6. **Done.** "3 Classes Are in Your Library", the school and how it is kept, the grade and the teachers, then **Edit Classes** and **Open Library**.

The four dots at the top say where the person is, and **Back** steps back one page without losing what was picked.

### The Library in class mode

Once a class is added, the Library's strip changes from **All, In Progress, Not Started, Finished** to **Classes** and **All Courses**.

- **Classes** shows one card for each class, in the subject's colour: the class ("Grade 9 Maths"), the teacher's name and mark, then the class's courses. A class with no courses yet says "No courses yet. Your teacher can add some." A course card opens the course as it always does.
- **All Courses** is the Library exactly as it is today, strip and all.
- The **Add a Class** button becomes **Edit Classes**.

Without a class, nothing in the Library changes. Class mode is never on by default.

### Changing it later

**Your Classes** lists the school, the grade and the teachers as numbered steps, each with **Change**. Change opens that page of the flow with what was picked already filled in. Each class has **Remove**. **Leave** takes the school and all its classes away and the Library goes back to normal. The person's progress in every course stays, because progress belongs to the course, not the class.

### Making your own class

**Make Your Own Class** asks two things: **Class Name** and **Your Name as Its Teacher**. The class appears in the Library at once, kept on the device. It starts with no courses; the maker adds courses to it from the Library. To share it the maker signs in, and then gets a link. Anyone who opens the link sees the class name, the teacher name and its courses, and can add it to their own Library without an account. Nobody ever sees who else added it.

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
- **The server cannot be reached.** The classes stay on the device, the row says "Not saved to your account yet", and the save is tried again later.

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

A class in Syntax is one teacher's subject for one grade. A teacher with two groups of the same grade is one class, because Syntax has no class lists and both groups see the same courses. The **Select Your Teachers** page lists classes, labelled by their teacher, so a teacher with two subjects shows twice.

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
2. **So classes never need an account.** Everything in this plan works on the device, with nothing personal in it: a pack id, a grade and some class ids. A student of any age gets the whole class mode.
3. **The school sign-in is for students 16 and older.** The row says so, and pressing it first asks one question, "Are you 16 or older?", with **Yes** and **No**. No leads back to **Keep It on This Device**, with no sign-in. The answer is not stored.
4. **Syntax never reads Google Classroom**, never asks Google for more than the email and name every Google sign-in gives, and never shows one student to another. Teachers in a pack are adults who agreed to be listed, by the name they chose.
5. **A shared class shows only** its name, its teacher name and its courses. Nobody sees who added it.
6. **Before the school button goes live**, the owner checks two things with the school: whether its Google admin allows Syntax for students under 18, and whether the school wants Syntax listed at all. Until then the button stays behind a switch that is off, and the rest of class mode ships.

## "Courses, tools, and add", and "community pages"

The owner said "the courses, tools, and add thing massively need to be improved" and "we also do need to use those community pages and redesign one".

**What those are on `next`.** "Courses and Tools" is the screen at `#/settings/extensions` (`src/site/settings/ExtensionsPage.tsx`): what is added, with on, off and remove. "Add" is `#/add` (`src/site/settings/AddPage.tsx`): the list to add from, search, and importing a file or a link. Both are tabs beside Settings on a desk and a phone. Nothing on `next` is called a community page. The nearest are those two screens, which is where things the community makes arrive, and the `syntax-community` site on GitHub Pages, which lists community work.

**The recommendation.** Read for sense, the owner means: take the design that worked in the Create trial and use it to redesign one of the places where people add things. So the two screens become **one place, Add**, in the Create trial's look: a full window layer on a desk and a tall sheet on a phone, with three tabs, **Courses**, **Classes** and **Tools**. Each tab shows what is already added at the top, with its switch and **Remove**, and what can be added below. Importing a file or link is a row at the end of each tab. The Classes tab is this plan's pop-up. Settings keeps one row that opens it.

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

The flow and the Your Classes tab, as the mockup shows, built from the Create trial's parts and the site's shared parts in `src/site/ui`. Opened from the Library's **Add a Class** and Settings' **Classes** row, and at `#/library?classes=add`. The school sign-in row is present but behind an off switch.

**Check:** the walk-through in Chromium and Firefox at 1440x900 and 390x844, light and dark, side by side with the mockup. Finished with the keyboard alone, Escape closes it, a swipe down closes the phone sheet, reduced motion removes the slides. Only `transform` and `opacity` animate (N41).

### 5. The Library in class mode

The **Classes** and **All Courses** strip, the class cards, the empty and missing states, **Edit Classes**.

**Check:** Library tests for the strip with and without classes; screenshots at both sizes in both themes; a scroll trace at 4x CPU slowdown with Paint near 0 on a Library with six classes.

### 6. Making your own class, on the device

**Make Your Own Class**, adding courses to it from the Library, removing it.

**Check:** a made class survives reload; an empty name keeps the person on the page with the field focused and a message.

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
