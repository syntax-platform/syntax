<!--
What each of Syntax's tools does, as the AI reads it: one section for each tool. Keep each to a line: all of them
together, with what they take, must stay under 8 KB, because every conversation is sent them before it begins.
-->

## list_courses

Your courses and ones shared with you.

## read_course

Read a whole course. For long ones, read_outline and read_lesson.

## read_outline

A course outline: lessons, pages (id, kind, task), warnings.

## read_lesson

One lesson whole, with every page.

## list_lesson_types

The lesson types there are, a line each.

## guide

Optional advice by topic or lesson type.

## read_lesson_types

Fields and example for a page type.

## check_course

Check a whole course without saving.

## plan_course

Start here for any new course. Resume with courseId alone. Only maths, computer science and SNC2D science can be made now. First send subject, topic, learner, level and request. Wait if asked. Otherwise return the key with the plan.

## write_lesson

Use nextLessonId as lessonId. Repair refused pages. Follow nextUnit with plan_course.

## create_course

Make a new course from its first lesson. plan_course is the better way: it says how the subject is taught.

## edit_course

Change saved work using ids and baseVersion from read_outline. All edits succeed together. Plan new lessons with plan_course.

## person_edit

Save the person's own edit to a page's words, made in the course card. Only the card calls it.

## undo

Undo your latest change, or the one at a version.

## redo

Redo your latest undo on a course, if you made no change since.

## undo_run

Take back all you changed in one course in one day. A course made that day goes to Removed.

## allow_publish

The card only: the person lets the AI publish this course, once, within 30 minutes.

## publish_course

Publish, once the person allowed it in the card. Send shownName.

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

