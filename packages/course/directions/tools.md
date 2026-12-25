<!--
What each of Syntax's tools does, as the AI reads it: one section per tool, and the section is the
tool's description. `npm run directions` writes them into src/directions.ts, where actions.ts reads
them; a test fails if that file is stale or a tool has no section. Keep each to a line: all of them
together, with their inputs, must stay under 8 KB.
-->

## list_courses

Your courses and ones shared with you.

## read_course

Read a whole course. For long ones, read_outline and read_lesson.

## read_outline

A course outline: lessons, pages (id, kind, task), warnings.

## read_lesson

One lesson whole, with every page.

## list_kinds

The kinds of page there are, a line each.

## guide

How to change a course. A new one needs only plan_course.

## read_kind

Every field of a kind of page. plan_course shows what a lesson needs.

## check_course

Check a whole course without saving.

## plan_course

Start here for any new course, or to add lessons to one (send courseId). Type first: only maths and computer science can be made now. For any other do not call this: say so kindly and offer one of these near what they like, never the same course under another type. Call it first with only subject, topic, level, learner and request: the answer says how to teach it and gives a key. Then again with the key, level, name, goal and lessons.

## write_lesson

Write one planned lesson with all its pages. The answer gives the next lesson to write.

## create_course

Make a new course from its first lesson. plan_course is the better way: it says how the subject is taught.

## edit_course

Change lessons and pages that exist. All the edits are made, or none. For new lessons use plan_course, then write_lesson.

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

