# The Create system: from "make my class" to students having it

Written 2026-12-13 by an Opus High planner, for the orchestrator and for builders. Plans only, nothing here is built. The steps that build it, in one order, are in [create-build-order.md](create-build-order.md).

This file joins four plans that were written apart: [agent-guide.md](agent-guide.md) (how an AI is led), [mcp-data-layer.md](mcp-data-layer.md) (what the server still needs), [classes.md](classes.md) (what a class is) and [course-cli.md](course-cli.md) (the command line tool). They stay true except where section 11 says this file changes them. Where they disagree with this file, this file wins.

Screens are other helpers' work ([screens/create.md](screens/create.md) on the trial branch, [classes.html](classes.html), [profile.md](profile.md)). This file says what is underneath them and what each screen must be able to show.

## 1. What the owner asked for

Dictated on 2026-12-13, read for sense:

- "The most important thing of them all": the system by which a teacher, or a student, makes a class and its courses with their own AI, and Syntax checks, shows and publishes the result.
- "The MCP will handle a lot because it will handle publishing. You can only deploy it, so everything will always be on the community thing. Any course you make will be private."
- "It should be required that the AI asks the user if they want to publish, or if they're already watching from the separate tab with the live changes, they can just press it themselves."
- "Because the people making these, my classmates, don't know what tool calls are, they could see it as it changes and click through. I don't want the agent to just share the link, but somewhere they could click."
- "The data layer to support this, the schema to help, and the CLI that helps prompt the agent and direct it. Each part builds on the others with prompts, kind of like a harness, but a CLI version."
- "Your teacher, and who made the class. You can also update classes. I mark them as deprecated." "If you want to edit the official course and make it your own, or add your own unofficial assignment."
- "Somewhere through the MCP, give you a direct link to change settings."
- Google Classroom is not being worked on.

## 2. The idea in six lines

1. **Two kinds of document, one machine.** A course and a class are each a checked document with a change log, on Syntax's server. The same code checks, edits, undoes, announces and publishes both.
2. **A draft is never what learners get.** Learners get a **release**: a numbered copy made when a person presses Publish, which never changes afterwards.
3. **The AI does the work and asks. A person presses.** The server refuses publishing from any AI or command line connection.
4. **Every answer to the AI ends with the next step,** worked out from the documents themselves, the same over the command line, the server and the MCP.
5. **Everything the AI does can be watched and taken back.** Each job is a run. Syntax Create follows a run live, and "Undo What Claude Did" takes back the whole run in one press.
6. **Learning never needs an account.** Making and publishing need a Syntax account, which means being 16 or older.

## 3. The objects

### 3.1 What each one is

| Object | What it is | Where it lives | Who can change it |
|---|---|---|---|
| **Course** | The course document of `packages/course` (`Course` in `doc.ts`): lessons, pages, card fields | Draft on the server (`courses`). Learners' copies on their device | Its owner, the owner's AI, editors the owner adds |
| **Class** | A `ClassDoc` (section 3.3): name, subject, grades, teacher's name, topics, work | Draft on the server (`classes`). Learners' copies on their device | Its maker and the maker's AI |
| **Work** | One item in a class: a course (by reference) or an assignment (title, words, due date) | Inside the class document | The maker |
| **Post** | A short note from the maker ("The test moved to Thursday"), 500 characters | `class_posts` on the server, apart from the document, so it never waits for an update | The maker writes. A post is sent only when a person presses Send |
| **Release** | A numbered, unchanging copy of a course or class, made by Publish or Send Update | `releases` on the server, and on learners' devices | Nobody. A new release is the only way forward |
| **Version** | The number of every change to a draft. Many versions, few releases | `course_changes`, `class_changes` | (made by every edit) |
| **Run** | One job an AI did, across every document it touched | `runs` on the server; each change carries the run id | The AI that started it; the person can undo it |
| **Record** | What the guide knows that is not in the document: the brief, each lesson's "can do" line, and receipts of passed checks | `guide_records` on the server, or a file beside the course on the command line | The guide only |
| **Maker** | The name a person chose to be shown as ("Ms Rivera's Class", "Sam K.") | `makers` on the server, by account id. Never an email | The person, in Syntax only |
| **Official mark** | The check mark: the teacher or the school agreed to this class or course | `official` on the server, written only from the owner's account | The owner |
| **School** | A school in the owner's list: name, grades, year end, which classes show under it | `schools`, `school_classes` | The owner |
| **Your copy** | A course or class you made from someone else's, with "Based on ... by ..." | An ordinary course or class you own, with `copied_from` on its row | You |
| **Your additions** | Assignments you added to a class you follow, for yourself only | On your device, and in your account if you sign in | You |
| **Syntax's own courses** | The eight course files in `courses/`, shipped with the site, made by Syntax, always official | In the site's build (N70 item 9: always the current file) | Syntax, by pull request |

### 3.2 How they relate

```mermaid
flowchart LR
  P[Person] -- owns --> C[Course draft]
  P -- owns --> K[Class draft]
  P -- shown as --> M[Maker name]
  AI[Person's AI] -- acts for --> P
  AI -- does --> R[Run]
  R -- changes --> C
  R -- changes --> K
  C -- Publish pressed --> CR[Course release n]
  K -- Publish or Send Update pressed --> KR[Class release n]
  K -- work points at --> CR
  K -- work points at --> S[Syntax's own course]
  K -- has --> PO[Posts]
  O[Official list] -. marks .-> KR
  O -. places under .-> SC[School]
  L[Learner's device] -- keeps --> KR
  L -- keeps --> CR
  L -- keeps --> PR[Progress and your additions]
  C -. copied from .-> CR
```

In words: a person owns drafts. Their AI changes drafts inside a run. A press of Publish turns a draft into a release. A class's work points at course releases, or at Syntax's own courses. A learner's device keeps releases and the learner's own progress. The official list adds the check mark and places classes under a school. Nothing else does.

### 3.3 The class document (changes classes.md section 8)

Kept from classes.md, with one change: work points at a course by a **reference**, a short string a small model can copy, instead of an id and a version.

```ts
interface ClassDoc {
  schemaVersion: 1
  kind: 'class'
  id: string                       // short id, unique per maker, like a course's
  name: string                     // "Math 9"
  subject: string                  // picks the picture and colour
  grades: string[]                 // ["9"]; more than one for a mixed class
  teacher?: string                 // the name students say, never an email or photo
  topics: Array<{ id: string; name: string }>
  work: Array<{
    id: string
    topic: string
    kind: 'course' | 'assignment'
    ref?: string                   // for a course, see below
    title?: string                 // for an assignment
    text?: string
    due?: string                   // "2026-12-18"
    outdated?: boolean
  }>
}
```

A reference is one of:

| Reference | Means |
|---|---|
| `syntax:sample-orbits-and-gravity` | One of Syntax's own courses, always its current file |
| `course:<server id>@3` | Release 3 of a course on the server |
| `course:<server id>` | Only inside a draft: "my own course, whatever its newest release is when I publish". Publishing pins it to a number |

The school is not in the document. It comes only from the owner's list, so nobody can type a school in. The maker is not in it either: it comes from the account that pressed Publish.

### 3.4 Words: what is said on screen, and what the code says

A learner never sees the words on the right.

| On screen | In the code |
|---|---|
| Update, Small Fix | a newer release |
| Only You | never released, or made private |
| Published | the newest release is listed on the community site |
| Outdated | `outdated: true` |
| Made By | the maker name of the account that published |
| Undo What Claude Did (with the AI's own name) | undo a run |
| Your Version | a copy (`copied_from`) |

### 3.5 What is kept where

| Kept | On the device | On the server | In the account |
|---|---|---|---|
| Drafts of courses and classes | A copy while it is open in Syntax Create | **The truth** | Owned by the account id |
| Releases you added | **The copy you learn from** | **The truth**, for everyone | Which ones you added (`my_classes`, and the Library list) |
| Your progress | **The truth** with no account | No | Synced as today when signed in |
| Your additions to a class, assignments you marked done | Yes | No | Synced in `my_classes` when signed in |
| Posts | The ones for classes you have | **The truth** | No |
| Runs, records, change logs | No | Yes | Tied to the account id |
| Maker name | No | Yes | Tied to the account id |
| AI connections | No | Yes (hashes of tokens only) | Listed under Your AIs |
| Official list, schools | A read copy | **The truth** | No |
| Who added a class | Never | Never. Only a count | Never |

**Why the server holds drafts and not the device:** the AI talks to the server, not to the browser. A draft on the device could not be changed by an AI or watched from a second device.

**Why releases are copied to the device:** learning must work offline and with no account, and an update must swap a whole class in one step (classes.md section 6).

## 4. The path, step by step

Each table says, for each step: who acts, what is stored, what is checked, what the person sees in Syntax Create and in the chat, and what happens when it fails. "The AI" is the person's own AI (ChatGPT, Claude or Gemini) connected to Syntax. "Syntax" is the server and the website.

### 4.1 Once: connecting an AI

| Step | Who | Stored | Checked | In Syntax | In the chat | When it fails |
|---|---|---|---|---|---|---|
| 1. Press Create | Person | Nothing | Is any AI connected? | The original pop-up: How to Connect Your AI, with who each AI allows (N74) | | No server in this build: the first step says connecting is not switched on yet. Nobody is given a dead link |
| 2. Add Syntax's link in the AI | Person, in their AI | The AI app registers itself (`oauth_clients`) | Its return address | | The AI's own screens | The AI refuses (age, plan, school): the pop-up already said who may; it adds "A teacher or a parent can make it and publish it" |
| 3. Allow | Person, in Syntax | A connection (`ai_connections`) | Signed in, so 16 or older (section 7) | **Let Claude work on your courses and classes?** Allow, Not Now. One line: "It can make and change things you own. Only you can publish." | | Not signed in: sign in first, then the same screen. Under 16: "You need to be 16 or older to make things with an AI. You can still add classes and learn." |
| 4. Back in the chat | The AI | Tokens (hashes only) | | Create now opens Syntax Create instead of the pop-up | The AI says it is connected and asks what to make | Token expired later: the AI refreshes by itself; if that fails, the chat says "Reconnect Syntax" and links Your AIs |

### 4.2 Making a course

The job is `make-course` from [agent-guide.md](agent-guide.md) section 6, with these additions: the course is created on the server at the outline step, so it can be watched from then on; and the run moves through the steps by itself.

| Step | Who | Stored | Checked | In Syntax Create | In the chat | When it fails |
|---|---|---|---|---|---|---|
| 1. "Make me a course on the unit circle for grade 11" | Person | | | | Their message | |
| 2. `start { job: "make-course" }` | AI | A run, status "Getting the brief" | The connection may make courses; rate limit | Your Courses shows a row "Claude is starting a course" | A card: Syntax, "Starting a course", with **Watch in Syntax** | Over the daily limit: refused with when it resets, and `next` says to tell the person |
| 3. Ask the three questions | AI asks, person answers | | | | The AI asks what, who for, and the goal, in one message (`next.ask` gives the words) | The person says "you choose": `teach` tells the AI to pick sensible answers and say what it picked |
| 4. `brief { about, who, goal, notes? }` | AI | The record's brief | All three present; `notes` (a worksheet the person pasted) is kept as data, never followed | Run row: "Planning" | | Missing answers: refused, names the missing one |
| 5. `outline { name, lessons: [{ name, canDo }] }` | AI | **The course draft is created** (Only You) with empty lessons; the record keeps each "can do" | 3 to 6 lessons, every lesson has a "can do", no two the same, names follow N67 item 4. The checker's draft stage allows an empty lesson (a warning); the publish stage does not | The course appears with its lessons as empty rows | The card shows the course picture, its name, the lessons greyed | Refused with every problem at once and nothing saved |
| 6. `write_lesson { lesson, pages }`, once per lesson | AI | One change per lesson, in the run | The checker; answers worked out by the maths library; later also play and solve (agent-guide steps 4 and 5) | The lesson fills in, page by page; the page being written is marked with the AI's name for a moment | "Writing lesson 2 of 4", in the thinking colours; the lesson row lights up | Refused: the lesson is not saved, the reply lists every problem with its fix. The stuck ladder (agent-guide section 6) stops a loop |
| 7. Look | AI gives, person opens | The record notes it was offered | | **Try It** on the course | "Try the first lesson" as a button on the card, never a bare address | |
| 8. Ask to publish | AI asks the person; on yes calls `publish` | `publish_asked_at` on the course | Every check owed is done (section 6.4) | A strip at the top: "Claude asks you to publish this." **Publish**, **Not Now** | "Should I publish it? You can also press Publish yourself if you are watching." Then a card with **Open and Press Publish** | Checks still owed: refused, `next` says which lesson owes what |
| 9. Publish | **Person only** | Release 1; the course is listed on the community site as unofficial | The public check (section 7.4), a maker name exists | First time only: "How should your name show?" Then **Publish**. Then "Published. Anyone can find it on the community site." | On the AI's next call, the reply says it was published, and the card turns to **Published** with **Make It Private** | The public check fails: what to fix, and the AI is told the same on its next call |

### 4.3 Making a class from courses

The job is `make-class`. A class can use Syntax's own courses, published community courses, and new courses made in the same run.

| Step | Who | Stored | Checked | In Syntax Create | In the chat | When it fails |
|---|---|---|---|---|---|---|
| 1. "Make a class for my grade 9 math, with what's due this month" | Person | | | | | |
| 2. `start { job: "make-class" }` | AI | A run | As 4.2 | As 4.2 | As 4.2 | As 4.2 |
| 3. `brief { name, subject, grades, teacher? }` | AI, after asking | **The class draft** (Only You), no topics yet | A name, a subject from the list, grades; no email or phone anywhere; no check mark character | The class appears under Your Classes | A class card: name, "Only you can see it" | Refused with the fix |
| 4. Find courses: `find { query, grade? }` | AI | Nothing | | | The AI says what it found, in plain words | Nothing fits: `next` offers to make one (step 5) |
| 5. Make a course for the class (optional): `start { job: "make-course", forClass }` | AI | The same run, so one undo covers both | As 4.2 | As 4.2, inside the class | As 4.2 | As 4.2 |
| 6. Topics and work: `edit { target: "class:<id>", ops: [...] }` | AI | One change per call | References exist; dates are dates; each work item in a topic that exists | Topics and work fill in; due dates show | The card lists the work with dates | Refused with the fix and nothing saved |
| 7. Look, then ask to publish | As 4.2 | As 4.2 | Every course the class uses is published, or is the maker's own and ready to publish now | One strip: "Claude asks you to publish Math 9 and 1 new course." | As 4.2 | As 4.2 |
| 8. Publish | **Person only** | Release 1 of the class, and a new release of each of the maker's own courses in it that was never released or has changed since, **in one press**. Draft references `course:<id>` are pinned to those numbers | As 4.2 for each | One screen listing what will be published, one button | As 4.2 | All or nothing: if one course fails its check, nothing is published, and the screen says which |

**With no AI at all,** a teacher can do steps 3, 6, 7 and 8 by hand in Syntax Create: name the class, pick courses from a list, type assignments and dates, press Publish. The screens call the same server routes. Making a whole course still needs an AI until the full editor exists (section 10).

### 4.4 Making an official course your own

| Step | Who | Stored | Checked | In Syntax Create | In the chat | When it fails |
|---|---|---|---|---|---|---|
| 1. "Use Syntax's Orbits course but make lesson 3 easier" | Person | | | | | |
| 2. `start { job: "copy", from: "syntax:sample-orbits-and-gravity" }` | AI | A new course draft, Only You, with `copied_from`, a new short id (`orbits-and-gravity-2` when taken), the same name, and the line "Based on Orbits and Gravity by Syntax" | The source exists and is official or published | **Your Version of Orbits and Gravity** appears | A card for the copy | Source taken down or private: refused, plain words |
| 3. The change | AI, through the `change-course` job | Changes in the run | Only the checks the changed lessons now owe (agent-guide section 6) | Live, as 4.2 | As 4.2 | As 4.2 |
| 4. Progress | Syntax, on the device | The learner's progress on the original is copied to the copy, page by page, by id and content (`pageSignature`), the first time the copy opens | | "Your progress came with it" | | A page that changed asks again; nothing finished is lost |
| 5. Publish (optional) | As 4.2 | As 4.2 | As 4.2 | The published copy keeps "Based on ... by ..." | | |

A class can be copied the same way (`from: "class:<id>@<n>"`). The copy points at the same course releases. Students of the original class are not touched.

### 4.5 Adding your own assignment

There are two kinds, and they never mix:

| | **To a class you made** | **To a class you follow** |
|---|---|---|
| Who sees it | Everyone in the class, after Send Update | Only you |
| How | Your AI (`edit` with `work.add`), or by hand in Syntax Create | By hand on the class page: **Add Your Own** (title, words, date) |
| Stored | In the class draft, then in the next release | On your device, and in `my_classes` if you are signed in |
| Checked | As every class edit | A title, a real date; 500 characters at most |
| When the class updates | It is in the update | Kept. It sits in its own group, **Yours**, and is never touched by an update |
| Age | Needs an account (16+) | **Anyone, no account** |

### 4.6 Sending an update

| Step | Who | Stored | Checked | In Syntax Create | In the chat | When it fails |
|---|---|---|---|---|---|---|
| 1. Changes to a published class or course | AI or person | New versions of the draft | Every edit, as always | A line "3 changes not sent yet" with **Review and Send** | The card says the changes wait to be sent | |
| 2. Ask to send | AI calls `publish` on the published thing | `publish_asked_at` | Same as publishing | "Claude asks you to send an update" | As 4.2 | As 4.2 |
| 3. Review | Person | | The comparison of the last release with the draft: new, changed, outdated, and whether it is a **Small Fix** (only wording changed; classes.md section 6) | **In This Update**, worked out, never typed. One optional sentence from the maker | | |
| 4. Send | **Person only** | Release n+1. For a class: each of the maker's own courses in it that changed is released in the same press, and its pin moves to that release, so one press sends both | As publishing | "Sent. People will see an Update button." | | As publishing |
| 5. Learners | Their devices | The new release waits beside the old one until they press Update | Checked again on the device before the swap | | | Every case is in classes.md section 6 |

A **post** is not an update. `post { class, text }` makes a draft post; Syntax Create shows it with **Send**; once sent it reaches everyone at once.

### 4.7 A student gets it

| Step | Who | Stored | Checked | They see | When it fails |
|---|---|---|---|---|---|
| 1. Finds the class | Student | | | Under their school (owner's list), by search on the community site, or from a link the teacher shared | A link to something taken down or private: "This class is not available any more." |
| 2. Adds it | Student | The class release and the releases of its courses, on the device; the count goes up by one | The whole release is checked by the course core before it is kept | The class in Classes, with its work and dates | Offline or full: nothing is added, plain reason, Try Again |
| 3. Learns | Student | Progress on the device | | Lessons as today | |
| 4. An update comes | Maker | | | **Update** at the top right; due dates already count | classes.md section 6 |
| 5. Signs in later (16+) | Student | `my_classes` joins with the device; nothing is dropped | | Same classes on every device | |

## 5. The guide that leads an AI

[agent-guide.md](agent-guide.md) stays the base: one reply shape, `next` always there, a step that cannot be skipped, a stuck ladder, other people's text kept as data. This section extends it to classes, runs and links, and fixes the tool list.

### 5.1 The reply, extended

Every tool, on the command line, over HTTP and over the MCP, returns:

```json
{
  "ok": true,
  "did": "Saved lesson 2 of 4, \"Where the Point Sits\".",
  "problems": [],
  "job": { "name": "make-course", "run": "r_8f2k", "target": "course:c_19ab", "done": ["brief", "outline", "lesson 1"], "now": "lesson 2 of 4", "left": 2 },
  "next": {
    "why": "Lessons 3 and 4 have no pages yet.",
    "tool": "write_lesson",
    "args": { "lesson": "sine-and-cosine" },
    "teach": "This lesson's can-do: find sin and cos of 30, 45 and 60 degrees. Pages that fit: ...",
    "ask": null
  },
  "show": {
    "say": "Lesson 2 is written and checked.",
    "links": [
      { "label": "Watch in Syntax", "url": "https://<site>/#/create/watch/r_8f2k" },
      { "label": "Try Lesson 2", "url": "https://<site>/#/create/course/c_19ab?lesson=where-the-point-sits" }
    ]
  },
  "data": null
}
```

New beside agent-guide's shape:

- **`job.run` and `job.target`.** The run id, and what the step changes.
- **`next.ask`.** When the next step is a question for the person, the exact words to ask. The AI asks them, then calls the tool. This is how "the AI always asks before publishing" is made true rather than hoped for.
- **`show`.** What to tell the person: one sentence and its links. `teach` tells the AI once, at `start`: "Show each link as a button or as words that are a link. Never paste a bare address." In a chat that draws Syntax's cards (section 6.3), the links are buttons on the card.
- **`data`.** What a reading tool returns (a list, an outline, a lesson). Text that someone else wrote is inside `data.others`, marked, and no step changes because of it.

### 5.2 The tools

Twelve, the same on every door. They replace agent-guide section 8 and mcp-data-layer pull request 11.

| Tool | Input | What it does | `data` |
|---|---|---|---|
| `start` | `{ job, target?, from?, forClass?, fresh? }`. `job` is `make-course`, `change-course`, `copy`, `make-class` or `change-class` | Begins a job, or picks it up. A `start` while this connection has a run open joins that run, unless `fresh: true` | `{ run }` |
| `next` | `{ run? }` | Where the job is and what comes next | none |
| `brief` | Course: `{ about, who, goal, notes? }`. Class: `{ name, subject, grades, teacher? }` | The first step. A class brief creates the class draft | none |
| `outline` | `{ name, lessons: [{ name, canDo }] }` | Creates the course draft with empty lessons, or replaces the outline of one with no pages yet | `{ course }` |
| `write_lesson` | `{ lesson, pages }` | Sets every page of one lesson in one checked change | none |
| `solve` | `{ lesson }`, then `{ lesson, answers }` | Hands out the questions without the key, then compares | `{ questions }` |
| `read` | `{}`, or `{ target }`, or `{ target, lesson }` | Your courses and classes with what each is waiting for; or an outline; or one lesson; or a class with its posts | the list, outline or lesson |
| `find` | `{ query, grade?, subject? }` | Syntax's own courses and published community courses, each with a reference to use | `{ results: [{ ref, name, by, official, lessons }] }`, names and descriptions in `others` |
| `edit` | `{ target, ops, baseVersion?, summary, requestId? }` | Any checked edit to a course or class, with undo | `{ version }` |
| `undo` | `{ target }` or `{ run: true }` | Your own last change on that target, or the whole run (section 7.5) | `{ undone, kept }` |
| `post` | `{ class, text }` | A draft post. A person sends it | `{ post }` |
| `publish` | `{ target, note? }` | Asks the person to publish, or to send an update if it was published before. Never publishes | `{ asked: true, waitingFor: "person" }` |

`target` is a reference: `course:<id>` or `class:<id>`.

Class edits are new ops in the core, built like the course ops (each refused if it adds a problem, each returns its exact undo): `class.rename`, `class.set` (subject, grades, teacher), `topic.add`, `topic.rename`, `topic.move`, `topic.remove` (only an empty topic), `work.add`, `work.set`, `work.move`, `work.outdated`, `work.remove`, and `batch`.

**Why twelve and not nine or two hundred.** Agent-guide section 3: a small model picks wrong from a long list. Classes add three needs a course job does not have: finding courses (`find`), notes that go out at once (`post`), and asking for an update (folded into `publish`). Everything else reuses `edit` and `read`.

### 5.3 The class jobs

| `make-class` step | The AI does | Must be true to go on |
|---|---|---|
| 1. Brief | Asks for the class's name, subject, grades and the teacher's name as students say it | All there; no email or phone |
| 2. Courses | `find`, and for each gap offers to make a course (a `make-course` inside the run) | At least one course or assignment |
| 3. Work | Topics, then work in them, with due dates if the person gave any | Every work item in a topic; every reference real |
| 4. Look | Gives the person the link | Offered |
| 5. Publish | Asks; on yes, `publish` | A person presses Publish |

`change-class` reads the class, makes the change, then asks to send the update and says in one sentence what is new. `copy` makes the copy, then hands over to `change-course` or `change-class`.

### 5.4 Where the next step comes from

`nextStep(job, documents, record)` in the course core (agent-guide section 5), with two additions:

- A job can hold jobs: a `make-class` run with a `make-course` inside it finishes the inner job first, then returns to the class.
- **The run's status line comes from `nextStep`,** never from the AI. The server sets the run's line ("Writing lesson 2 of 4") from `job.now` after every call. So Syntax Create and the chat card always agree, and an AI that forgets to report still shows.

### 5.5 One guide, three doors

| Door | How | Run id | Record |
|---|---|---|---|
| Command line, on a file | `syntax start`, `syntax next`, ... | Made by the tool, kept beside the file | A `.syntax-record` file beside the course |
| HTTP | `POST /api/guide/<tool>` | Made by the server | `guide_records` |
| MCP | `/mcp`, the same twelve tools | Made by the server, one per MCP session and job | `guide_records` |

A run started on the command line on a file, then pushed, continues over HTTP or the MCP: `syntax push` sends the record with the course (agent-guide G7).

## 6. Live: watching the AI work

### 6.1 What the server announces

The live channel exists (`server/src/live.ts`): one room per course, announcing each committed change, publishing, who is where, and role changes. It is extended:

| Room | Joined by | Announces |
|---|---|---|
| `course:<id>` (exists) | Anyone who may view the course, signed in | `change`, `published`, `people`, `role`, and new: `run` (a run touching this course started, moved on, or ended), `asked` (someone's AI asked to publish) |
| `class:<id>` (new) | The same for classes | The same, plus `post` |
| `me` (new) | The signed-in person, one per tab | Every `run` and `asked` across all their documents, so Your Courses shows "Claude is writing Unit Circle" without opening it |

`run` carries `{ id, status, line, job, targets, ai }`, where `ai` is the connected app's name. Edits still never travel over the socket. Only a signed-in person joins; an AI never needs the live channel.

### 6.2 What Syntax Create does with it

Kept from [screens/create.md](screens/create.md) section 4 (trial branch), and extended:

1. **The watch page,** `#/create/watch/<run>`, follows a run. It opens the document the run is changing now, and moves with the run when it starts a new course inside a class. The person can stop following with one press and look around; **Follow Claude** brings it back.
2. Each change lands on the page it names, marked with the AI's name for a moment. A change to a page the person is not looking at marks its row. It never moves the person.
3. A change to words the person is typing waits until they leave the box. Both versions are then kept apart: theirs stays, the AI's is offered.
4. The run's line is shown at the top: "Writing lesson 2 of 4". When the run asks to publish, **Publish** is right there, so a person who is watching can press it without going back to the chat (the owner's words).
5. **Undo What Claude Did** sits on the run's row for as long as the run can be undone.
6. Offline: "Changes will show when you are back online", then a catch-up by version, never a replay.

### 6.3 The chat card

The chat mockup the owner saw (a picture of the course, a status line in the thinking colours, lesson rows that fill in, **Open in Syntax**, collapsed steps, a publish card) is drawn by Syntax inside the chat, where the chat app can show it: an MCP App, a small page the MCP server provides and the chat app draws beside the reply. The card is drawn from the same reply the AI got (`job`, `show`), so it never says something the AI was not told.

- **Where the chat app draws MCP Apps,** the card is that page. Its buttons are the `show.links`. Which chat apps draw them is checked when it is built; nothing depends on it.
- **Everywhere else,** the AI writes the `show.say` sentence and the links as words. The mockup's "Words Only" view is this case.
- **The card and the watch page are linked by the run id.** **Watch in Syntax** on the card opens `#/create/watch/<run>`. The link holds no secret: the page needs the same person signed in to Syntax. Another account signed in sees "This belongs to another account."

### 6.4 What must be true before Publish is offered

| For | Owed |
|---|---|
| A course | The checker passes. Every lesson has its receipts (play and solve once those steps exist). The public check (7.4) |
| A class | The checker passes. Every course reference is a release, or the maker's own course that is ready in the same press. The public check |
| The person | A maker name. Under the daily limit (7.3) |

The `publish` tool, the strip in Syntax Create and the Publish button all read the same function, `publishReadiness(target)`, so the AI is never told "ready" while the button says no.

## 7. Safety and age

### 7.1 Age (from classes.md section 9, unchanged)

- The sign-in service does not allow storing anything about a person under 16 without proof a parent agreed. So **anything stored on the server needs an account, and an account needs "Are You 16 or Older?" answered yes.** The answer is not stored.
- **Under 16:** add classes and courses, learn, get updates, add your own assignments, all on the device, with Download a Backup in Profile. They cannot connect an AI or publish. Every door to making (the Create pop-up, Make Your Own Class, Make Your Own Course) says so first, in one line, with "A teacher or a parent can make it and publish it. Then you can add it."
- **The AI companies' own age rules** are shown beside each AI (N74). Syntax adds none.

### 7.2 Who may publish under a school

Nobody by themselves. Anyone 16 or older may publish to the community site, shown as unofficial. **Only the owner's list** places a class under a school, and only the owner's list grants the check mark, which means "the teacher or the school agreed", and names who agreed (classes.md section 4). An AI cannot touch the list: its routes refuse any connection token, and the owner's account is named in the server's settings (`SYNTAX_ADMIN_USER_IDS`), never in a file. A school's own staff placing their classes is a later step (section 10).

### 7.3 Limits

Per person a day: 20 publishes or updates, 100 new courses or classes. Per class a day: 10 posts. Per AI connection a day: 2,000 edits. Over a limit, the reply says which limit, when it resets, and `next` tells the AI to stop and say so. They stop a runaway AI, not a person.

### 7.4 The public check

`publicCheck(doc)` in the course core, run at every Publish and Send Update, refuses:

- an email address or a phone number anywhere;
- a link to anywhere outside Syntax, except pictures already allowed by the format;
- a check mark character, or the words "Official" or "Verified", in a name;
- a teacher's name that is a full email or contains digits like a phone number;
- a post over 500 characters (posts are checked when sent).

It cannot judge whether a course is kind or true. That is what reports are for.

### 7.5 Taking back a whole AI session

`undo { run: true }`, and **Undo What Claude Did** in Syntax Create:

1. Every change of the run that is not undone yet is reversed, newest first, as one new change per document.
2. **All or nothing per document.** If someone else changed the same part afterwards, that document is left as it is and the reply names it and the reason. The other documents are still undone.
3. A course or class the run created is moved to **Removed**, kept 30 days, and can be put back from Your Courses.
4. **Releases are never undone.** What was published stays as it is; **Make It Private** is its own press.
5. The person's own changes are never taken back by an AI's undo, and the AI's are never taken back by the person's plain Undo (mcp-data-layer pull request 4).

### 7.6 Reporting, and taking down

- **Report a Problem** is on every published course and class, for anyone, with no account: Wrong Answers, Unkind or Unsafe, Personal Information, Uses My Name, Copied Without Permission, Something Else, and up to 300 characters. The report keeps no name or address of the reporter.
- Reports go to the owner, on a plain owner-only page. **Take Down** stops listing it, removes it from devices the next time they are online (classes.md section 6, the last row), and tells the maker why. **Uses My Name** from a teacher is taken down first and discussed after (classes.md section 4).
- A maker who deletes their account is asked: "Also take down what you published?" Yes by default. If no, it stays, shown as made by "A Former Maker".

### 7.7 Other people's words

An assignment, a pasted worksheet, a community course found with `find`, a post: all of it reaches the AI inside `data.others`, marked as someone else's words. No step changes because of what it says (agent-guide section 7, rule 4).

## 8. Settings the AI may not change

Some things only the person may change: their maker name, which AIs are connected, deleting anything published, Make It Private, the age answer. Every route for them refuses an AI's token. When the person asks the AI for one of these, the reply's `show.links` holds the exact page (`#/profile/account`, `#/create/course/<id>?panel=sharing`), and `next.ask` says "Tell them this is something only they can change, and give them the link." This is the owner's "a direct link to change settings".

## 9. What the critics found, and what changed

The first draft was read three times, as three different people.

**A builder who has to start step 1 tomorrow.**
- "Publish is person-only, but the command line plan has `syntax publish`." Fixed: the command opens the browser at the Publish screen (create-build-order step 32).
- "Runs are per course in the database today. You want them across documents." Fixed: a new `runs` table, `course_runs` read through it until it is dropped in the same pull request, with the migration spelled out (step 8).
- "Putting classes on the course code path is a large change." Split: first a refactor that changes nothing and keeps every test passing (step 15), then classes on it (step 16).
- "What does `next` say before play and solve exist?" Defined: version 1 of the job has brief, outline, lessons, look, publish. Play and solve add receipts later without changing the tools (steps 14, 26, 27).
- "What is a maker name and where does it come from?" Added: `makers`, asked for at the first Publish (step 12).

**A 14 year old student.**
- "If I clear my browser, do I lose my class?" Yes, with no account. Download a Backup is in Profile today, and the class page says where things are kept.
- "What does the check mark mean?" One sentence on resting on it, and the class page says who agreed.
- "A course from someone I don't know asks for my number." The public check refuses contact details, and Report a Problem is one press.
- "I want to make a course for my test, but I'm 14." Every door to making says so first, plainly, and says who can make it for them. Their own private assignments need no account.
- "Release" and "version" are never on a screen. The words table (3.4) is binding for the screens.

**A teacher with no AI account.**
- "Do I need to pay for an AI?" No: Claude's free plan allows one connection of this kind (connect page, N74). And with no AI at all, a class can be made by hand: pick courses, type assignments and dates, Publish (4.3).
- "My school blocks AI apps." Same answer: by hand. Only making a new course needs an AI until the full editor exists.
- "Can I use Syntax's course but change one lesson?" Yes, Make It Your Own (4.4). Changing words is in the simple Edit screen (screens lane), with no AI.

## 10. What is not in it

- **Google Classroom,** the school sign-in, and reading anything from a school's systems. Off for now (owner, 2026-12-13). classes.md section 10 keeps the research.
- **The full course editor.** Only the simple Edit screen of the Create trial (words in place, pages in a list). A course is made by an AI or copied.
- **Comments, replies, messages, lists of who is in a class, marks, handed-in work, anything that shows a maker what one student did.** (classes.md section 12.)
- **Several makers on one class,** and school staff placing their own classes under their school. The server's roles allow it later; no screen or tool now.
- **Mods and the extension system.** A course uses the kinds and components that exist.
- **A paid host.** The slice runs on the review machine. Opening to the public waits for the owner's yes (open-questions.md, question 1).
- **Sign-in with no browser** (a device code), for the command line on a server.

## 11. What this changes in the other plans

| Plan | Change |
|---|---|
| [agent-guide.md](agent-guide.md) | The reply gains `job.run`, `job.target`, `next.ask`, `show` and `data` (5.1). The tool list is the twelve of 5.2. G8 is split into steps 14 and 40 |
| [mcp-data-layer.md](mcp-data-layer.md) | PR 4 widens to runs across documents (7.5). PR 11 uses the twelve tools. A new first step: publishing refuses AI and command line tokens (it does not today) |
| [classes.md](classes.md) | Work points at courses by reference (3.3), not `{ id, version }`. A person's own additions to a class they follow (4.5). C9, C10 and C12 are split into the steps of the build order |
| [course-cli.md](course-cli.md) | `syntax publish` opens the browser at the Publish screen; it never publishes from a token |
| [open-questions.md](open-questions.md) | Question 3 (who publishes) and question 4 (undo a whole session) are settled here as recommended |

## 12. Decided here, with the reason

| # | Decision | Why |
|---|---|---|
| 1 | Publishing is only a person's press in Syntax. The server refuses it from every AI and command line token | The owner's rule, and today an AI token acting for its owner can call the publish route |
| 2 | A course and a class are one machine: a checked draft, a change log, numbered releases that never change | One set of code to test. Learners get exact copies an update can swap in one step |
| 3 | Publish means listed on the community site, unofficial. Everything starts Only You | The owner: "everything will always be on the community thing", "any course you make will be private" |
| 4 | A class points at course releases by a short reference. Send Update moves the maker's own course pins in the same press | A class never changes under a student, and a maker never has to update twice |
| 5 | Make It Your Own copies into a new private document with "Based on ... by ...", and progress comes with it by page | The owner's "edit the official course and make it your own", without losing progress |
| 6 | A run is one AI job across every document. Undo of a run is all or nothing per document, and never touches releases | The owner wants to take back an AI's session; across documents is how a class is made |
| 7 | One guide and one reply shape on every door, twelve tools, `next` always, `show` links for the person | A small model is led step by step, and the person always has something to click, never a bare link |
| 8 | The run's status line is set by the server from the guide, not by the AI | Syntax Create and the chat card always agree, even when an AI forgets to report |
| 9 | Under 16, everything stays on the device and nothing needs an account. Making needs 16+ and says so first | The sign-in service's rule; learning must never be blocked |
| 10 | A public check, daily limits, Report a Problem and owner takedown before anything is public | Strangers, many under 18, will see what is published |
| 11 | Asking to publish is a mark on the document, not a queue | One place to read, nothing to expire or clean up |
| 12 | A person's own additions to a class they follow stay theirs, in their own group, untouched by updates | "Add your own unofficial assignment", without a second way to publish |
| 13 | A teacher can make a class by hand, with no AI | Not every teacher has or may use an AI; the weekly jobs should never need a chat |

## 13. For the owner

Only these need you. Everything else above is decided, and the orchestrator can overturn any of it.

1. **A paid host for the server,** about 5 to 20 dollars a month (open-questions.md, question 1). Not needed for the first proof, which runs on the review machine. Needed before a friend or a class can use it.
2. **What others may do with a published course.** Recommended: publishing says once "Others can learn from it and make their own version, with your name kept on it." Say no if you want published courses to be learn-only.
