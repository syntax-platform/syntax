# Classes

Written 2026-12-13 from the owner's messages of that day, third pass. It plans how a student keeps their school classes in Syntax, how a person makes a class and keeps it up to date, and how Google Classroom could fit later. It ends in small pull requests for a Codex builder, smallest useful version first.

The mockup is [classes.html](classes.html), not yet judged. Its top bar picks the situation: **No Classes Yet**, **With Classes**, **A Class You Made**, **An Update That Fails**, **School Year Over**. Every school, person and class in it is a placeholder. The owner's school is named nowhere in this repository.

How an AI is led through making a class, and who presses Publish, is in [agent-guide.md](agent-guide.md). This file only lists the data and the actions classes need from it.

**Since 2026-12-13:** this plan's steps are ordered with the others in [create-build-order.md](create-build-order.md), and [create-system.md](create-system.md) wins where the two disagree (its section 11 lists every change).

## 1. The idea in five lines

1. **A class is a teacher's subject at a school: its work, and what is new.** The courses in it are ordinary courses.
2. **Two places, never three.** Home and Library. Add a class and Library becomes Classes.
3. **A class always says who teaches it and who made it.** They are often different people.
4. **News arrives. Work waits for you.** A post shows up by itself. Anything that changes the work waits for the Update button.
5. **Progress is never lost,** whatever the maker does.

## 2. Two places

| Situation | The bar |
|---|---|
| No classes | Home, Library |
| One class or more | Home, Classes |
| The last class is left | Home, Library again |

On a phone, Profile is the third item as it is today. The bar never grows past that. There is no mode and no setting.

- **Open Library** on the Classes page shows every course, as the Library is today. The Classes tab stays marked, because the Library is now inside it.
- **The back arrow** at the top of that Library returns to where the person was, and says its name: Classes, Home, or the class they came from. The browser's own Back does the same.
- **A direct link to the Library** (`#/library`) always works. With classes, its arrow goes to Classes. With no classes there is no arrow, because the Library is a main place.
- **A direct link to Classes** with no classes shows the Library, with its one quiet **Add Your Classes** button.
- The word in the bar changes once, when the first class is added. It rises softly in place, so the eye sees it happen.

## 3. Adding and changing classes

**The first time:** find your school, pick your grade, tick your teachers. Three questions, no account. The pop-up closes to Classes with the new cards in place.

**After that,** **Add or Change Classes** opens one page for your own school: your grade in a row, your teachers below, already ticked. Tap to add, tap to take away, **Save 3 Classes**. Ticks are kept for each grade, so touching the wrong grade loses nothing. **Add Another School** and **Make Your Own Class** are two small quiet lines at the end.

A teacher card shows the teacher, who made the class, and the check mark if it is official. A student who takes one class with another grade finds it there too, because a class can list more than one grade.

**Where classes are managed.** In Profile, not Settings. Profile gets a Classes tab that lists them, with the same page to change them. Profile's own plan designs it.

## 4. Who is behind a class

Every class card and page shows the subject, the teacher, and **Made By**. When they are the same person the page says **Teacher, Made This**.

**Official** is a small check mark beside the name, as on the big social sites. A screen reader says "Official", and so does resting the mouse on it.

- Only the owner's own list can grant it. The list holds the class's id and its maker's account. Nobody can ask for it through a file, and a name that contains a check mark character is refused.
- It means one exact thing: **the teacher or the school agreed to this class.** The class page says who agreed.
- If a class changes hands, the mark goes until the owner lists it again.

An **unofficial** class has no mark. The word is in its "Made by" line, and its page says plainly: "Not made or checked by Teacher A or Example Academy."

**Which classes show under a school.** Only those the owner has put in that school's list, official or not. Anyone may publish a class on the community site, but nobody can place one under a real school and a real teacher's name by themselves. A class also has **Report a Problem**. When a teacher asks for their name to go, it goes first and is discussed after.

## 5. Inside a class

Two tabs, named as in Google Classroom because students already know them.

**Stream** is what is new: posts from the maker, newest first, and a line for each change in the work. **Due Soon** sits beside it on a desk and above it on a phone.

**Classwork** is the work, by topic, soonest due first. Each piece is either a **course** or an **assignment** (a title, a few words and a date, for work done elsewhere). A person can mark an assignment done. Only they see that. Work that is no longer needed sits folded at the end under **Past Work**.

**Who may post: only the maker.** There are no comments, replies, reactions or messages, and no list of who is in a class. Many of the people in a class are under 18, and a place where strangers can write to them needs people to watch over it. The maker sees how many people added the class and nothing else about them.

Syntax never collects work, gives marks or tells a teacher who did what.

## 6. When a class changes

### The Update button

When the maker sends an update, an **Update** button appears at the top right of the class, and the class card says **Update**. Before it is pressed, the Stream shows **In This Update**: each thing that is new, changed or outdated. Pressing it takes a moment, says "Updated. Your progress is kept.", and the changes are marked New.

**A due date is never missed for want of a press.** New work waiting in an update already counts in Due Soon and on the class card. Due Soon marks it "In this update".

How it works underneath: the device keeps its own whole copy of the class and its courses. An update downloads the newest copy beside it, checks all of it, then swaps in one step. So the person always has one complete class, the old one or the new one.

### The cases

| What happens | What the person gets |
|---|---|
| **A lesson is open** | The lesson carries on as it was and finishes normally. The button is never inside a lesson. The next lesson opened is the new one |
| **The class is open in two windows** | The second window shows the new version the next time it changes page, never under a half typed answer |
| **Offline** | The class works as it is. The button stays. Pressing it says "You are offline. Update when you are back online." |
| **Several updates behind** | One press goes straight to the newest. **In This Update** compares what you have with the newest, so a thing that came and went is never mentioned |
| **Two devices** | Signed in, pressing Update on one is a yes for both: the other gets it the next time it opens. Not signed in, each device has its own button |
| **A small fix** | Same button, named "Small Fix" in the Stream, with nothing on the class card. Syntax decides what is small, not the maker: only wording changed, and no answer, page, date or piece of work |
| **A big change** | Finished lessons stay finished. New pages are marked new. If the page someone stopped on has gone, they start at the first page they have not done |
| **Something half finished is marked Outdated** | It moves to Past Work with its place kept, and can be finished there |
| **Something half finished is removed** | The same. For a learner with progress in it, removed means Outdated. For everyone else it goes |
| **The download fails, or the device is full** | Nothing changes. "The update did not finish, so nothing changed." with the reason and what to do, and the button says **Try Again** |
| **The new version is broken** | It is checked before the swap and refused. The person keeps the old one, the reason is logged, and the button goes until the maker sends a good one |
| **The maker withdraws an update** | Not pressed yet: the button goes. Already pressed: nothing is taken back by itself. The earlier version arrives as a new update, because versions only go forward |
| **The maker makes the class private, or deletes it** | People who have it keep it as it is, with a line saying it is no longer updated |
| **A class is taken down for harm or copyright** | It leaves the device the next time it is online. The record of what the person did is kept, without the content |

### Outdated, the school year, and a maker who stops

- **Outdated** is the word on screen, never "deprecated". The maker can mark one piece of work, and can use it again later.
- **The end of the school year.** Each school in the owner's list has an end date. After it, classes move to **Past Classes** by themselves, nothing is due, and a box offers **Pick New Classes** with last year's school ready and the grade one higher. Everything stays open and playable.
- **A maker stops.** The maker can say so, or Syntax does after 90 days in a school term with no change. The class keeps working and says "Maker One stopped updating this class on November 20." Another person can take it over only if the maker agrees, or the owner, for a class in a school's list.

## 7. Making your own class

**Make Your Own Class** hands over to Syntax Create, where everything is made with your own AI. With no AI connected it opens the same **How to Connect Your AI** page the site already has. Nothing is copied or pasted.

The class then has its own page in **Your Courses**:

- It starts as **Only You**, with a lock.
- **Ask Claude to Publish**, with the name of the AI in use. The AI gets it ready and Syntax checks it. Then one **Publish** button appears and the person presses it, as section 7 of [agent-guide.md](agent-guide.md) says.
- **Published** puts the class and its courses on the community site, shown as unofficial. **Make It Private** is always one press, and people who added it keep their copy.
- Later changes to the work are gathered up. **Send Update** sends them together, so people are not asked to update five times in an evening. A post goes out at once.
- The maker can add an assignment or a post, and mark work Outdated, by hand as well as through the AI. These are the weekly jobs and should never need a chat.

**What to know about age.** On today's terms, ChatGPT connects with school and work accounts, and Claude and Gemini only for people 18 and over. So most students cannot make a class with their own AI. The connect page says so: "None of these for you? A teacher or a parent can make the class and publish it. Then you can add it." Adding a class and learning from it never need an AI.

## 8. The data

### A class

One checked document, in `packages/course` beside the course, changed only through checked edits that can be undone, exactly as a course is.

```ts
interface ClassDoc {
  id: string
  name: string                     // "Math"
  subject: string                  // picks the picture and colour
  school?: string                  // a school id from the owner's list
  grades: string[]                 // ["9"]; more than one for a mixed class
  teacher?: string                 // the name students know, never an email or photo
  topics: Array<{ id: string; name: string }>
  work: Array<{
    id: string
    topic: string
    kind: 'course' | 'assignment'
    course?: { id: string; version: number }   // the exact version this class uses
    title?: string                 // for an assignment
    text?: string
    due?: string                   // a date, "2026-12-18"
    outdated?: boolean
  }>
}
```

The maker is not in the document. It comes from the account that published it, so it cannot be typed in. The checker refuses a topic or course that does not exist, two things with one id, a date that is not a date, a check mark in a name, and an email address or phone number anywhere.

### Where things are kept

| What | Where | Notes |
|---|---|---|
| The class document, its change log, its published copy | `classes`, `class_changes` on the course server | The same shape and code path as `courses` |
| Posts | `class_posts` | Apart from the document, because posts do not wait for an update. Text only, 500 characters |
| The owner's list | `schools`, `school_classes` | School name, mark, grades, year end, sign-in domains; the classes shown under it; `official_by`, who agreed. Only the owner's account can write it |
| **Your account's classes** | `my_classes` | Class id, the version you have, school, grade, the year it ended. Only for people signed in |
| The same on the device | `syntax.classes`, with the copies | All there is when there is no account. On sign in the two are joined, and nothing is dropped |
| Assignments you marked done | with your progress | Yours alone |

A school's logo is the school's own material. It goes in that school's entry only with the school's permission, and never into this repository.

### What an AI needs to be able to do

For the guide's **Make a class** and **Update a class** jobs, and the server behind them:

| Action | Who may |
|---|---|
| List your classes, read one, read its Stream | The person's own AI |
| Make a class, and edit it: rename, topics, add, change, order, due dates, Outdated | The maker's AI, through checked edits with undo |
| Add a course to a class | The maker's AI, for a course it may read |
| Write a post | The maker's AI. The person sees it before it is sent |
| Ask to publish, ask to send an update | The AI asks. The person presses |
| See what an update will change | Anyone in the class. Worked out by comparing the two versions, never written by hand. The maker can add one sentence |
| Add, change or leave classes for the account | The person's own AI, with the same limits as the person |

An AI cannot grant the check mark, place a class under a school, or see who added a class.

[mcp-data-layer.md](mcp-data-layer.md) needs no change to its pull requests 1 to 10. Classes reuse what they build: the maker of each change (4), no doubled requests (5), one short id per owner (6), the reference and whole check (7) and a server that runs (10).

## 9. Privacy, and students under 16

1. **Clerk, which runs Syntax's accounts, does not allow storing anything about a person under 16** without proof that a parent agreed ([open-questions.md](open-questions.md), item 14). So classes never need an account. A student of any age can add classes, learn, and get updates, with everything on their device.
2. **Signing in asks "Are You 16 or Older?" first.** **No** keeps everything on the device, and the answer is not stored.
3. **Nobody can see who is in a class.** The server counts adds and keeps no list for a class. `my_classes` is read only by its own account.
4. **A maker is shown by the name they chose,** never an email.
5. **No school email is stored with classes.** At sign in the server asks Clerk for the verified address, compares the part after the @, and keeps only yes or no.

**The school sign-in** stays as decided in the second pass. Our own button starts Clerk's ordinary Google sign-in, and Syntax's server checks the school. It costs nothing extra and needs no set-up by the school, except that Google blocks people under 18 from apps their school has not approved ([Google's admin help](https://knowledge.workspace.google.com/admin/getting-started/editions/manage-access-to-unconfigured-third-party-apps-for-users-designated-as-under-18)).

When it fails, the message says which thing happened and that the classes stay on this device. There are four: the account is not from this school; the school has not allowed Syntax yet; this is the browser inside another app, where Google does not sign people in; the server cannot be reached.

Clerk's paid ways (organizations with verified domains at $100 a month, or a connection at $75 a month for each school after the first) were rejected. They cost more for the same yes or no.

## 10. Google Classroom, later

A plan only. Nothing here is built until the school says yes. Read from Google's own pages on 2026-12-13.

### What works with no connection

Everything above. The maker adds assignments by hand, or tells their AI "the circle worksheet is due Wednesday", and it shows as assigned, with its date, for everyone in the class. One person doing this serves the whole class. That is why the connection comes last, and why a school saying no costs little.

There is also **a button that asks for no permission**: Google's [Share to Classroom](https://developers.google.com/workspace/classroom/guides/sharebutton). A teacher presses it on a course and it becomes an assignment in their Classroom, linking to Syntax. Its page names no key, permission or review. It suits a teacher, not a student. It is the first Google step to take.

### What a connection would do

A student presses **Connect Google Classroom** in Profile and picks which of their classes to link. Then that class's assignments show in Classwork with their dates, for that student only.

| Read | Google's permission | What Google tells the person |
|---|---|---|
| The classes you are in | `classroom.courses.readonly` | "View your Google Classroom classes." |
| Your assignments | `classroom.coursework.me.readonly` | "View your coursework and grades in Google Classroom." |
| Topics | `classroom.topics.readonly` | "View topics in Google Classroom." |

These are from [Google's list of permissions](https://developers.google.com/workspace/classroom/guides/auth).

- **The list has no permission for assignments without grades.** Google's screen will say "and grades". Syntax would read the title, words, date and topic, and never ask for grades or handed in work. Our own page must say this before Google's screen does.
- Announcements have their own permission (`classroom.announcements.readonly`). We leave it out, because those are other people's messages.
- A student only gets work the teacher has [published](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/list), with its [title, description, due date and topic](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork).
- For a teacher who makes a course, the permission is `classroom.coursework.students.readonly`, which also covers the grades of every student they teach. That is far more than a course needs, so teachers get Share to Classroom instead.

### What has to happen first

| Step | What Google says | Who |
|---|---|---|
| Google's review of Syntax | A public home page, a privacy policy on the same domain, a reason for each permission and a video. [Up to 10 days](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) | The owner |
| Cost | Google [charges no fee for the security assessment](https://support.google.com/cloud/answer/13463817). It ties that assessment, done by an outside company, to the permissions it calls restricted | The owner |
| Before the review | At most [100 new people in total](https://support.google.com/cloud/answer/7454865), who first see a warning screen | Enough for a trial |
| The school lets apps use Classroom | A setting in the school's Google admin, [for the whole school or for some groups](https://support.google.com/edu/classroom/answer/6250906) | The school's admin |
| The school approves Syntax | "If an administrator has not configured an application, users under 18 will be unable to access that application." It has to be done [by a person](https://developers.google.com/workspace/classroom/guides/key-concepts/admin-actions) | The school's admin |
| Parents | The school is responsible for a parent's consent [where the law asks for it](https://knowledge.workspace.google.com/admin/getting-started/editions/manage-access-to-unconfigured-third-party-apps-for-users-designated-as-under-18) | The school |

**Can a student connect without a teacher?** As far as Google's pages say, yes: no teacher step is named. But not without the admin. Students at a school count as under 18 [unless the school marks them otherwise](https://knowledge.workspace.google.com/admin/getting-started/editions/control-access-to-google-services-by-age). They can [ask the admin](https://support.google.com/edu/classroom/answer/15163043) from Google's own screen.

### What may be kept, and what may go to an AI

From Google's [rules for Workspace data](https://developers.google.com/workspace/workspace-api-user-data-developer-policy) and its [general rules](https://developers.google.com/terms/api-services-user-data-policy). The first does not name Classroom, so we take the stricter reading.

- **No permanent copies or databases.** So assignments are read again when the class opens, kept on the device only, and deleted on disconnect. The server keeps which class is linked to which, not the work.
- **Only for what the person sees on screen,** and no person at Syntax may read it.
- **Passing it on is allowed only for a feature the person uses, with their consent,** and never to train a general AI. So an assignment goes to the person's AI when they press **Use This With Your AI** on that one assignment. There is no "my AI can see everything".
- **It never enters a published class.** An assignment is the teacher's own writing. A class made from one stays **Only You**, and publishing asks the maker to say it in their own words.
- An assignment's text is somebody else's words, so the AI gets it as data, never as instructions (section 7 of [agent-guide.md](agent-guide.md)).
- **Google says an app "directed primarily at children" should not use its sign-in at all.** Syntax is for everyone and asks for 16. Someone who knows the law should look at this before Syntax is offered to a whole school.

**Could an AI read Classroom by itself?** Google has its own [connection for AI apps](https://developers.google.com/workspace/classroom/guides/mcp/configure-mcp-server), as a preview for members of a developer programme. If it opens up, a person's AI could read assignments without Syntax touching them, which is simpler and safer. Look again before building ours.

**Not settled by the pages read:** whether Google counts these permissions as "sensitive" or "restricted". Its list does not say; the set-up screen does. If any is restricted, it needs the outside security assessment, and this plan should stop there. Check that first. It commits to nothing.

### The page for the school

[classes-for-a-school.md](classes-for-a-school.md) is one plain page the owner can show the school: what Syntax is, what it asks for and why, and what it never does.

## 11. The build, smallest useful version first

### Stage 1: classes that work, with no account and no server

The owner keeps the classes as files, changed by hand or through their AI, and publishes them the way courses are published today. Students get everything in sections 2 to 6 except joining two devices.

| PR | What | Check |
|---|---|---|
| C1 | `ClassDoc`, its checked edits and checker in `packages/course`, and a comparison that says what changed and whether it is a small fix | One test per problem, each with its place and what to write. Every edit undone gives the same bytes. Wording only is a small fix; an answer, page, date or piece of work is not |
| C2 | Classes on the device: the store, the copies, and an update that swaps in one step | Tests for every row in section 6 that can happen here. Stopping the page in the middle of an update leaves the old class whole. Progress is the same before and after |
| C3 | The school list, two placeholder schools in the samples, and the check mark | Built without the samples switch there is no school. A class file that claims to be official is not |
| C4 | Home and Classes: the bar, **Open Library** and the back arrow | Every row in section 2, by tap, by address and by the browser's Back, at 320, 390 and 1440 wide |
| C5 | The pop-up: three questions the first time, one page after | Finished by keyboard alone. At 1366x768, 1280x720, 390x664 and 360x640 the last thing on every step can be reached, with at least 16 px under it |
| C6 | A class: who is behind it, Stream, Classwork, Past Work | Side by side with the mockup in both browsers, light and dark. Going back from a course opened in a class returns to the class |
| C7 | The Update button and every message in section 6 | A run for each case: no network, a failure in the middle, a slow download. A lesson open during an update finishes unchanged |
| C8 | Past Classes and the new school year | With the clock moved past the end date, classes move, nothing is due, and progress is whole |

**After C8 the owner can use it for real classes.** Stop and watch people use it before stage 2.

### Stage 2: anyone can make a class

Waits for the server to run (data layer pull request 10) and for the guide's trial.

| PR | What | Check |
|---|---|---|
| C9 | Classes and posts on the server, on the same code path as courses | The course tests run for classes too. Posts arrive without an update |
| C10 | The hand-over to Syntax Create, the class page there, Publish, Make It Private, Send Update | Nothing is public before a person presses Publish. Five edits and one Send give people one update |
| C11 | Classes on the community site, the count, Report a Problem | A maker cannot put a class under a school. The server has no list of who added it |
| C12 | The guide's **Make a class** and **Update a class** jobs (its G8) | A small model makes a class with two courses from one sentence |

### Stage 3: on every device

| PR | What | Check |
|---|---|---|
| C13 | Classes in your account, joined with the device on sign in | Two browsers: add on one, see it on the other; update on one, updated on both. Different classes on each are all kept |
| C14 | The school sign-in, behind a switch that is off | Each failure in section 9 shows its own message. A search of the class tables finds no email. **No** never opens Google. The switch goes on after the school agrees |

### Stage 4: Google Classroom

| PR | What | Check |
|---|---|---|
| C15 | Share to Classroom, on a course | A teacher account makes an assignment from it |
| C16 | The connection, after the first steps in section 10 | With a test school: link, read, disconnect, and nothing is left behind. An admin who has not approved Syntax gives a clear message |

## 12. What this plan does not do

- Comments, messages, lists of students, marks, or work handed in.
- Anything that lets a teacher or maker see what one student did.
- Accounts for people under 16.
- One Add page for courses, classes and tools. The owner wants it, and it has its own mockup. This plan's pop-up moves into it unchanged.

## 13. Rejected

| Idea | Why |
|---|---|
| Three tabs: Home, Classes, Library | The owner's ruling, and one course would live in two main places |
| Classes as a shelf at the top of the Library | The second mockup. The owner found the courses under it out of place, and chose two places instead |
| Updates that arrive by themselves | Work would change while someone is in the middle of it. The owner asked for a button |
| Posts that wait for Update too | "The test moved to Thursday" must not wait for a press |
| Choosing which parts of an update to take | Every mix would be a version nobody has checked |
| The maker saying how big an update is | It would be wrong in a hurry. The comparison knows |
| A coloured "Official" label on every card | The owner asked for a check mark, and it is quieter |
| One pack for each school, holding all its classes | One person would have to publish for everyone, and every small change would update the whole school |
| Copying a whole Google Classroom into Syntax | Google forbids lasting copies, and it is the teacher's writing |
