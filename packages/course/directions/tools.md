<!--
What each of Syntax's tools does, as the AI reads it: one section per tool, and the section is the
tool's description. `npm run directions` writes them into src/directions.ts, where actions.ts reads
them; a test fails if that file is stale or a tool has no section. Keep each to a line: all of them
together, with their inputs, must stay under 6.6 KB.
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

How to make a good course. Call it first, with no topic; then open the topics it names.

## read_kind

What a kind of page takes, with an example. Name several at once, with commas.

## check_course

Check a whole course without saving.

## create_course

Make a new course from its first lesson. Refused, with what to fix, if it would teach little.

## edit_course

Add lessons and pages, or change them. All the edits are made, or none.

## person_edit

Save the person's own edit to a page's words, made in the course card. Only the card calls it.

## undo

Undo your latest change, or the one at a version.

## redo

Redo your latest undo on a course, if you made no change since.

## undo_run

Take back every change of this run, newest first.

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

