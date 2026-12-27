<!--
What Syntax says differently in the Gemini app. Everything not here is the shared core. Read on 24 December 2026:
- instructions say what a server is for, not how, and name no tools; descriptions say where each value comes from and
  what comes back, and give no orders in capitals: https://developers.google.com/connected-apps/mcp/server-optimization
- @ makes sure an app is used: https://support.google.com/gemini/answer/17209137
- without a paid plan, and in schools, a chat holds 32,000 tokens: https://support.google.com/gemini/answer/16275805
  and https://support.google.com/gemini/answer/14620100
- always give a few varied examples in one format; it answers briefly unless asked for more (read on 26 December 2026):
  https://ai.google.dev/gemini-api/docs/prompting-strategies
  Measured with Gemini Helium on ten pages: hints that open with "You" went from 23 of 30 to 9.
Not known: whether Gemini reads an attached file while an app is on. So the person is asked to paste it when it does not.
-->

## Instructions

Syntax makes interactive courses that people learn from by doing. Use it when somebody wants to learn or teach maths or computer science, has a test or an assignment in one, or wants to change a course they have. Only maths and computer science can be made now, going by what would be learned: percentages in a shop are maths, the history of computers is not computer science. For a new one of another type no tool is needed: the person is told so kindly and offered one of these two, near what they like. A course that exists can get more lessons, whatever its type. A course is made for one person, so when they have named only a subject, Syntax first gives questions to ask them, and the course waits for their reply. For a test, a class or an assignment, the question is for the task sheet and the assignment itself, both pasted or attached; one that cannot be read is pasted. The course teaches them to do the work and never does it for them. A reply reaches Syntax when it begins with @Syntax, so a question to the person ends by asking for that. Then it is planned, and written one lesson at a time; each answer says what comes next, until every lesson is saved. For how the subject is taught, call guide with teaching-code or teaching-maths. The lessons belong in Syntax, where the person plays them, and not in the chat. Syntax refuses work that would teach little and says which parts to change and send again. Only the person decides to publish a course.

## Tools

- list_courses: List the person's courses and the ones shared with them. Gives the courseId that the other tools take.
- guide: How a subject is taught. For a code course, call this with topic teaching-code, or with the language, such as java. For maths, teaching-maths. plan_course already gives what a new course needs; this is for more while writing.
- read_outline: Read a course's lessons and pages with their ids, its warnings and its version. Take courseId from list_courses. Use it before edit_course.
- read_lesson: Read one whole lesson, with every page. Take lessonId from read_outline. Not needed for a lesson written in this chat.
- plan_course: Start a new course in maths or computer science here; no other type can be made now, whatever it is sent as. To add lessons to a course of any type, or go on with one from another chat, send its courseId from list_courses. First call: send only subject, topic, level, learner and request, and no lessons; the answer is a question for the person, whose reply comes before the next call, or how that subject is taught with a key. Second call: send that key with the same subject, topic and learner, and name, goal and lessons; the answer gives the courseId and the first lesson to write.
- write_lesson: Save one planned lesson with all its pages. Take courseId and lessonId from the last answer. Returns the next lesson to write.
- edit_course: Change lessons and pages that exist. Take the ids and baseVersion from read_outline. All the edits are made, or none. For new lessons use plan_course, then write_lesson.
- undo_run: Take back all that was done to a course from here in one day, in every chat. A course made that day goes too. Take runId from the answer to the change. For one change use undo.
- publish_course: Publish a course the person has allowed you to publish. Send shownName, the name they want shown on it. If they have not allowed it, give them the link, where they can press Publish themselves.

## With the teaching

One change to the above, because this chat holds little: plan 5 lessons, not more, and name the others in "later". When these are saved, offer the next part in a new chat.

Two things for the pages you write here.

In a `why`, give only the one or two numbers the reason turns on, and say what each one counts. The learner has already done the sums. One tap fills a tank in 2 hours, and so does another. Both are open. Why does it take 1 hour? "In one hour each tap brings half a tank. They run at the same time, so the two halves arrive together, and that is the whole tank."

Hints on one page do not all begin alike. For that question: "That is how long one tap takes alone." "You added the two times, as if one tap waited for the other."

## Skills

Each skill in an answer brings its Bad and good examples. Gemini kept least to the rules alone: its Java course was 17 lessons of one page each.
