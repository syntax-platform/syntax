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

Syntax makes interactive courses that people learn from by doing. Use it when somebody wants to learn or teach maths, computer science or SNC2D science, has a test or an assignment in one, or wants to change a course they have. Only maths, computer science and SNC2D science can be made now, going by what would be learned: percentages in a shop are maths, the history of computers is not computer science. For a new one of another type no tool is needed: the person is told so kindly and offered one of these, near what they like. A course that exists can get more lessons, whatever its type. A course is made for one person, so when they have named only a subject, Syntax first gives questions to ask them, and the course waits for their reply. For a test, a class or an assignment, the question is for the task sheet and the assignment itself, both pasted or attached; one that cannot be read is pasted. The course teaches them to do the work and never does it for them. A reply reaches Syntax when it begins with @Syntax, so a question to the person ends by asking for that. Then it is planned, and written one lesson at a time; each answer says what comes next, until every required unit and lesson is saved. Resume with the course ID alone. When a next unit comes back, plan it on that same course. For how the subject is taught, call guide with teaching-code or teaching-maths. The lessons belong in Syntax, where the person plays them, and not in the chat. Syntax refuses work that would teach little and says which parts to change and send again. Only the person decides to publish a course.

## Tools

- list_courses: List the person's courses and the ones shared with them. Gives the courseId that the other tools take.
- guide: How a subject is taught. For a code course, call this with topic teaching-code, or with the language, such as java. For maths, teaching-maths. plan_course already gives what a new course needs; this is for more while writing.
- read_outline: Read a course's lessons and pages with their ids, its warnings and its version. Take courseId from list_courses. Use it before edit_course.
- read_lesson: Read one whole lesson, with every page. Take lessonId from read_outline. Not needed for a lesson written in this chat.
- plan_course: Start or resume a course. New courses cover maths, computer science or SNC2D science. Send only subject, topic, level, learner and request, and no lessons. Wait for an answer if asked. Otherwise send the plan with the key. Include courseId to resume.
- write_lesson: Write the requested lesson with its pages. Use nextLessonId as lessonId. Repair refused pages before continuing. If nextUnit is present, plan it in the same course.
- edit_course: Change lessons and pages that exist. Take the ids and baseVersion from read_outline. All the edits are made, or none. For new lessons use plan_course, then write_lesson.
- undo_run: Take back all that was done to a course from here in one day, in every chat. A course made that day goes too. Take runId from the answer to the change. For one change use undo.
- publish_course: Publish a course the person has allowed you to publish. Send shownName, the name they want shown on it. If they have not allowed it, give them the link, where they can press Publish themselves.

## With the teaching

Keep required future outcomes in units. When nextUnit arrives, plan it in the same course. If interrupted, resume with the courseId.
