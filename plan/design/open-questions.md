# What still needs to be decided

Written 2026-12-13. Each question is one the work will reach soon and only the owner can settle. Each has a recommendation, so a one-word answer ("yes", "2", "skip") is enough. Questions an engineer can settle are at the end, already decided, and the orchestrator can overturn any of them.

The order is the owner's (N78): Home, the Library and the details, then the owner's approval, then the bug audit, then components and the trigonometry course, then the connect pages, then the MCP.

## For the owner

### 1. Paying for Syntax's own server

Your courses showing up on every device, and your AI reaching them, both need Syntax's course server running on the internet all the time. It is written and tested, and runs nowhere yet. A small host costs roughly 5 to 20 dollars a month.

**Recommendation: yes, a small paid host.** Your review machine is not a good place for it: it is for checking work, not for serving everyone's courses.

### 2. The trigonometry test

The first new component is for your upcoming trigonometry test. To build the right one, we need to know what is on the test and when it is.

**Recommendation: send the topic list or a photo of the review sheet, and the date.** Unless you say otherwise, we start with the unit circle: drag a point around it and watch sine, cosine and the angle change together. That is the idea most other trigonometry rests on.

### 3. Who can publish a course

An AI connected to Syntax can make and change your courses. Publishing makes a course visible to learners.

**Recommendation: only you press Publish.** An AI can get a course ready and tell you it is ready, but it cannot put it in front of anyone.

The owner has since said the AI "will handle publishing" and that what you make stays private until it goes to the community (2026-12-13). [agent-guide.md](agent-guide.md) reads that as: the AI does all the work of publishing, and one press from you makes it public.

**Settled 2026-12-13** in [create-system.md](create-system.md): the server refuses publishing from any AI or command line connection, and a person presses Publish in Syntax.

### 4. Taking back what your AI did

Today Undo takes back one change at a time. An AI can make thirty changes in one go.

**Recommendation: one button, "Undo What Claude Did"** (with the AI's own name), which takes back that whole session in one press. You can still undo one change at a time.

**Settled 2026-12-13** in [create-system.md](create-system.md), section 7.5: Undo What Claude Did takes back the whole run, across every course and class it touched.

### 5. A course that changes while someone is learning it

If you edit a lesson someone has already finished:

**Recommendation: it stays finished.** New pages are marked as new on the course page, and the learner can open them without redoing the lesson. Progress is never lost because a course changed.

The owner has since asked for an Update button, so changes never arrive by themselves (2026-12-13). [classes.md](classes.md), section 6, covers every case.

### 6. Who sees a course you make

**Recommendation: only you, until you share it.** Sharing gives a link. Anyone with the link can take the course, and nobody can change it unless you let them.

### 7. Giving Syntax to friends

**Recommendation: a friend can start the first lesson with no account.** Their progress stays on their device, and Syntax asks them to sign in when they want to keep it everywhere.

### 8. Which AI connects first

The Create button shows ChatGPT, Gemini and Claude.

**Recommendation: Claude first**, because it already lets people add an app like Syntax in its settings, then ChatGPT, then Gemini. All three marks stay on the button, and the connect page says plainly which ones work today.

### 9. People whose AI cannot connect

Some people, a 14 year old on a free plan for example, may have no AI that can connect. You have said Create should only help people connect, with nothing to copy and paste back.

**Recommendation: keep it that way for now.** The connect page says plainly what you need. We check every free plan before you give Syntax to friends, and come back to this only if a friend gets stuck.

### 10. The licence for the course format

The course format and its checker are in their own repository with no licence yet. Without one, nobody else's AI tool may lawfully build on it.

**Recommendation: MIT for the course format and its checker**, so any tool can write Syntax courses. This choice says nothing about the website, which stays as you decide.

### 11. The other course layouts

The course page shows only the Map now. The Board, Shelf and Big Next Lesson layouts are switched off and kept.

**Recommendation: after the bug audit, delete the ones you have not missed.** Unused code is still code to keep working.

### 12. Notifications

You said notifications look worse than they could, want the X on the left and better motion, and then that this can wait. Only the fix that makes them show in lessons is being done now.

**Recommendation: the rest of the notification work comes after the bug audit,** as one small job of its own.

### 13. What is in the profile menu

**Recommendation:** your name and picture at the top, then Profile, Settings, Your AIs (the apps you connected, each with a way to remove it), and Log Out at the bottom with its new circle line.

### 14. Accounts for students under 16

Clerk, the service Syntax's accounts run on, does not allow storing anything about a person under 16 unless Syntax holds proof that a parent agreed. That covers every account on Syntax, not only the school sign-in ([classes.md](classes.md), privacy).

**Recommendation:** classes work with no account, so any student can use them. Signing in, with the school or otherwise, asks "Are you 16 or older?" first and sends younger students to keeping things on their device. Ask your school, too, whether its Google admin allows Syntax for students under 18, before the school sign-in is switched on.

### 15. Which "community pages" to redesign

You said "use those community pages and redesign one". Nothing on the site is called that. The closest are Courses and Tools and Add, where courses and tools made by others arrive.

**Recommendation:** merge those two into one place called Add, in the Create trial's look, with Courses, Classes and Tools tabs. If you meant the community website on GitHub instead, say so and that is redesigned in the same look.

**Answered 2026-12-13:** the owner wants a mockup that combines the two. The designer makes it after the Library.

### 16. What to ask your school

Students can use classes with nothing from the school. Two things need it: signing in with a school account, and one day reading Google Classroom.

**Recommendation:** show them [classes-for-a-school.md](classes-for-a-school.md), one plain page, after you fill in who is responsible for Syntax and agree to its list of promises. Ask for the sign-in now. Ask for Google Classroom only once they have seen classes working.

### 17. Naming teachers who have not agreed

An unofficial class needs the teacher's name, or students cannot find it. The teacher may not know the class exists.

**Recommendation:** show the name the way students say it, with no photo or email, and say plainly that the teacher did not make or check it. Take a name off as soon as the teacher asks.

## Already decided here, unless the orchestrator objects

These are engineering choices. Each is in [mcp-data-layer.md](mcp-data-layer.md), with the pull request that carries it.

1. **The server works out keypad and tiles answers itself,** so an AI never has to write the worked answer by hand (pull request 3).
2. **An AI's undo and a person's undo stay apart,** and a whole AI session can be undone in one change (pull request 4).
3. **Two of your courses cannot share a short id.** The second is refused with a free one to use (pull request 6).
4. **When two edits clash, nothing is lost:** the website keeps your version as "Your Copy" beside the newer one and tells you so (pull request 9).
5. **The MCP is a thin layer on the server,** over the standard web transport, signing in the way the server already allows. An AI can ask to publish, and a person presses the button (pull request 11, open question 3).
6. **The server's document and change log stay the one truth.** The device copy is a copy, so the Library works offline and with no account.
