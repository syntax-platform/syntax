<!--
Every word of a tool the model reads, except the skills: one `## tool` section each. The first paragraph is
the tool's description. Each `- next.<case>.<host>:` line is a Next: line, word for word, chosen by what
happened and whether the host draws the course card (card) or not (text); {braces} are filled in.
`npm run directions` writes src/directions.ts; a test fails when it is stale.
-->

## read_skill

A Syntax skill, or one of its files: how to make a course well. Call it with start-here first, unless its text is already in this conversation.

## list_courses

The person's courses: name, lessons, pages, draft or published, last change.

- next.some.any: Next: read_course for the one the person means. Never guess an id.
- next.none.any: Next: offer to make one. Read make-a-course first.

## read_course

A course's outline: every lesson (planned or written) with its pages a line each, teaching notes and how learners did. With lessonId, that lesson's pages whole, to change them. Never the whole course at once.

- next.outline.any: Next: change it with edit_course, baseVersion {version}.

## create_course

Makes a course: its name, its goal, every lesson planned, and the first lesson written. Read make-a-course first, and post your plan to the person before you call this.

- next.more.card: Next: write the next planned lesson, "{lesson}", with edit_course lesson.write (lessonId {lessonId}, baseVersion {version}). The course shows in the card; do not paste it.
- next.more.text: Next: write the next planned lesson, "{lesson}", with edit_course lesson.write (lessonId {lessonId}, baseVersion {version}). Tell the person they can open it in Syntax: {link}
- next.done.card: Next: review the lesson (make-a-course, file review), then tell the person it is ready to try in the card.
- next.done.text: Next: review the lesson (make-a-course, file review), then tell the person it is in Syntax: {link}

## edit_course

Changes a course with checked edits, all or none: write a planned lesson, rewrite a page, add, move, rename, describe. One lesson's pages per call at most. Read write-pages before writing pages.

- next.more.card: Next: review this lesson (make-a-course, file review), then write "{lesson}" (lessonId {lessonId}, baseVersion {version}). {left} planned lessons left.
- next.more.text: Next: review this lesson (make-a-course, file review), then write "{lesson}" (lessonId {lessonId}, baseVersion {version}). {left} planned lessons left.
- next.stop.any: Next: review this lesson (make-a-course, file review). That makes three: stop and ask the person what comes next.
- next.done.card: Next: review this lesson (make-a-course, file review). Every lesson is written: tell the person it is ready to try in the card.
- next.done.text: Next: review this lesson (make-a-course, file review). Every lesson is written: tell the person it is in Syntax: {link}
- next.notes.any: Fix these teaching notes once with edit_course (baseVersion {version}), then go on.
- next.stale.any: Next: read_course for the lessons named, keep the other person's words, and send your edits again with baseVersion {version}.

## undo_change

Takes back your own latest change to a course, or every change of yours since toVersion. Never anyone else's.

- next.any.any: Next: tell the person what you took back, in a line.

## show_course

Shows a course in the card without changing it; without courseId, the person's courses. Use it when the person wants to see or try a course.

- next.any.card: Next: say one line about it; the card shows the rest. Do not paste the course.
- next.any.text: Next: tell the person they can open it in Syntax: {link}

## publish_course

Publishes a course for everyone, once the person allowed it by pressing Publish under the course in this chat. Read make-a-course, file publish, first.

- next.done.any: Next: tell the person it is live at {link}, and that they can take it back in the card or in Syntax.
- next.notallowed.card: Next: tell the person: press Publish under the course in this chat, then Allow. Do not call this again until they have.
- next.notallowed.text: Next: tell the person to publish it in Syntax, in Create.

## read_account

Who is signed in: the name shown on their published courses, how many courses they have, the AIs connected.

## edit_settings

Changes a setting of the person's account. Today that is shownName: the name shown on their published courses. Change it only when the person says so.
