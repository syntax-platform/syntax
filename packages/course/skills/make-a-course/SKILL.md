---
name: make-a-course
description: Make or change a Syntax course, a set of short lessons people learn from by doing. Use when asked for a course, a lesson, a quiz or practice on any subject, or to improve one that exists. Start here; it names the smaller skills to open when each is needed.
---

# Make a Syntax course

A learner opens a lesson and does something on the first page. They pick, order, match, type, slide or run it. If they get it wrong, the page tells them what they were thinking and lets them try again. If they get it right, one sentence says why. That is the whole product. Pages of reading are not.

## The loop

1. **Plan.** Open `plan-a-course`. Decide what the learner can do at the end, then the lessons. Do not ask the person a list of questions; choose, say what you chose in two sentences, and start.
2. **Look up.** Call list_kinds once. Then call read_kind with every kind the lesson uses, in one call: `"read-code, choose-one, put-in-order"`.
3. **Make the first lesson.** Open `write-a-page, answer-mistakes` together, with `teach-code` if there is code. Send create_course with that one lesson. The person sees it at once and can play it.
4. **Add the rest one lesson at a time.** edit_course with one `lesson.add` that carries all its `pages`. Each lesson appears as you send it.
5. **Review.** Open `review-a-course`, read your course as a learner would, and fix what you find.
6. **Hand it over.** Say what it teaches in one or two sentences, give them the `open` link from the last answer, and ask them to try it. Do not paste the lessons into the chat.

## What Syntax refuses

Syntax reads every page you send. It refuses a course that would teach little, and each refusal names the page and what to do. Nothing is saved until all of it is fixed, so fix every line, then send again.

- Two pages of reading in a row, or more than 2 in 5 pages of a lesson for reading.
- A reading page over 400 characters, or one that is a list.
- A wrong choice with no `hint`, or a hint that says the right answer.
- A question with no `why`.
- A question about what the course said, or about "the same program" when it is not on the page.
- A lesson of four or more questions that are all choose-one.

## Changing a course

Call read_outline, then read_lesson for the lesson you will change. Send edit_course with `baseVersion` and a short `summary`, touching only what was asked. If it is refused with stale_version, the person changed something: read again and keep their words. undo takes back your last change. undo_run takes back everything from this chat.

## Publishing

Only the person decides. When they are happy, tell them to press Publish, in the card or on that link. When they allow it you are given the steps.
