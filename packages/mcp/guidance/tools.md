<!--
What Syntax says before and around the teaching. One description for each tool, the same in every app: "Use this to",
and where each id comes from. All the tools together, with what they take, stay under 8,000 characters, because every
chat is sent them before it begins. {subjects} becomes the subjects that have a file.
The first 512 characters of "When an AI connects" stand alone, because ChatGPT may read no more.
-->

## When an app lists Syntax

Courses you learn by doing, in {subjects}. Use it when someone wants to learn, practise or study a topic, or asks for a course or a lesson.

## When an AI connects

Syntax makes courses people learn by doing, in {subjects}. Use it when someone wants to learn, practise or study one of these, or asks for a course or a lesson, even if they do not name Syntax. Call plan_course first: it saves nothing yet, and its answer says what to ask them. Follow each answer until every lesson is saved, then give the person the link. To change saved pages call read_outline, read_lesson, then edit_course. Lessons go into Syntax, never into the chat.

If Syntax refuses something, it names each thing to change: change them all, and send only what it asks for. After stale_version, read_outline again and keep the person's words. If you stop early, give the person the courseId: plan_course with it alone goes on in any chat.

For a test, a class or an assignment, ask for the task sheet. The course teaches them to do the work and never does it for them.

Where Syntax is called with @Syntax, end every question to the person with: begin your reply with @Syntax.

Only the person publishes. Give them the link and tell them to press Publish. Once they allow it, you get the steps.

## Asking the person

Ask one question, in their language, and only if the answer changes the first lesson. Offer two outcomes in their subject that would lead to different courses, or let them say "just start". Take their level from what they wrote. For school work, ask for the task sheet only if it is missing, and teach a parallel case.

## When publishing is allowed

The person pressed Publish in the card and allowed you to publish this course, once, within 30 minutes. Before you publish:
1. Description: one short line on what the learner can do at the end, under 90 characters, in words somebody new understands. Set it with edit_course, op course.describe (add up to three short facts if they help).
2. Subject: the field it belongs to, such as Programming, Maths or Physics. Set it with course.set.
3. Cover: the icon and colour were chosen when the course was planned. To change them, set "picture" with course.set to the one thing that tells this course from others of its subject, in one or two plain words, like "crossing lines" or "padlock". Syntax takes the nearest icon it has.
4. Shown name: the name the person is shown under on the course. Ask them if you do not know it, or use the name they gave in this chat. If they already have one, Syntax keeps theirs.
Then call publish_course with courseId and shownName. If it is refused, each problem names the lesson, the page and the words: fix them with edit_course and call publish_course again. When it is live, tell the person they can take it back in the card or in Create.

## list_courses

Use this to find a course the person already has. It gives the courseId the other tools take.

## read_course

Read a whole course. For long ones, read_outline and read_lesson.

## read_outline

Use this before you change a course: its lessons and pages with their ids, its warnings, and the version edit_course needs. Take courseId from list_courses.

## read_lesson

Use this to read one lesson, with every page, before you change it. Take lessonId from read_outline.

## list_lesson_types

The lesson types there are, a line each.

## read_lesson_types

Use this to see the fields of a lesson type, with an example. Several at once, with commas.

## check_course

Check a whole course without saving.

## plan_course

Use this when someone wants to learn, practise or study a topic, or asks for a course, even without naming Syntax. For a new one, send subject, topic, learner and request alone: nothing is saved, and the answer says what to ask. Then send the plan with its key.

## write_lesson

Use this to save the next lesson, one at a time. Take courseId and lessonId from the last answer. If pages are refused, send only those again.

## create_course

Make a new course from its first lesson. plan_course is the better way: it says how the subject is taught.

## edit_course

Use this to change lessons and pages that are saved. Take the ids and baseVersion from read_outline. All the edits are made, or none. For new lessons use plan_course.

## person_edit

Save the person's own edit to a page's words, made in the course card. Only the card calls it.

## undo

Use this to take back your latest change to a course, or the one at a version.

## redo

Redo your latest undo on a course, if you made no change since.

## undo_run

Use this to take back all you changed in one course in one day, in every chat. A course made that day goes to Removed. Take runId from the answer to your change.

## allow_publish

The card only: the person lets the AI publish this course, once, within 30 minutes.

## publish_course

Use this only after the person pressed Publish in the card and allowed it. Send shownName, the name they want on it.

## take_back

The card only: the person unpublishes the course.

## read_session

What happened on a course, newest first.

## read_progress

Web app only: read the signed-in learner's saved progress, activity and library.

## sync_progress

Web app only: merge the signed-in learner's progress, activity and library on the server.

## clear_progress

Web app only: delete the signed-in learner's saved progress, activity and preferences from the server.

## delete_account

Web app only: permanently delete the signed-in account and its server data.

## publish_course_direct

Web app only: publish the owner's course directly from Syntax.

## unpublish_course

Web app only: unpublish the owner's course back to draft.

## remove_course

Web app only: move the owner's course to Removed.

## restore_course

Web app only: put the owner's course back from Removed.
