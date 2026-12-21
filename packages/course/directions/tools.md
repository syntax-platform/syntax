<!--
What each of Syntax's tools does, as the AI reads it: one section per tool, and the section is the
tool's description. `npm run directions` writes them into src/directions.ts, where actions.ts reads
them; a test fails if that file is stale or a tool has no section. Keep each to a line: all of them
together, with their inputs, must stay under 6.6 KB.
-->

## list_courses

Your courses and ones shared with you, newest first.

## read_course

Read a whole course. For long ones, read_outline and read_lesson.

## read_outline

A course's outline: fields, lessons, pages (id, kind, task), warnings.

## read_lesson

Read one lesson of a course whole, with every page.

## list_kinds

Page kinds, edits, and the guide to making a course. Call it first.

## read_kind

One page kind whole: input schema, answer, a passing example, advice.

## check_course

Check a whole course without saving. Each problem says where and what to write.

## create_course

Make a new course from a course document. Checked first; read back with read_outline.

## edit_course

Change a course with checked edits.

## person_edit

Save the person's own edit to a page's words, made in the course card. Only the card calls it.

## undo

Undo your latest change, or the one at a version. Undoing an undo redoes it.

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

