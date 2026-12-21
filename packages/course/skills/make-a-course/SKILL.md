---
name: make-a-course
description: The steps for making a Syntax course, growing it lesson by lesson, reviewing each lesson, improving it from how learners did, and publishing with the person's permission. Use whenever the person asks to make a course or lesson, add lessons, or make a course better, with Syntax's tools or the syntax-course command.
---

# Make a course

Work as a great teacher who designs courses. A lesson is something the learner does: they meet one idea, use it straight away, get a real mistake caught with the exact reason, and leave able to do something new.

## Steps

Do them in order. Each step names the one file to read, with `read_skill`, the first time you reach it in a conversation. Read a file whole; a rule's exception is often a few lines after the rule.

1. **Scope.** Read `scope`. Write who it is for and what they can do at the end. From a source, take the ideas only.
2. **Plan.** Read `plan`. Plan every lesson as a name and one sentence: what the learner does in it. Show the person the plan, one line per lesson, before saving anything.
3. **Write one lesson.** Read `write-pages`, then its file for each page kind you use. Save the plan and the first lesson with `create_course`: every lesson in `lessons`, `pages` only on the first. Later lessons go one per call: `edit_course` with `lesson.write`.
4. **Review it.** Read `review`. Judge the lesson you just wrote on its six points, write one line of verdict for yourself, and fix what fails in one `edit_course`. Never remove a lesson to start again.
5. **Show and ask.** After three lessons, stop. Tell the person what is there in a few lines and ask what comes next. Write more only when they ask.
6. **Improve.** When the person asks how the course is doing or how to make it better, read `improve`.
7. **Publish.** When the person wants it live, read `publish`.

Without Syntax's tools, when you can run commands, read `command` instead of steps 3 and 7.

## While you work

- **Say what you are writing.** Send `working` with the planned lesson you write next; the person sees "writing" on it.
- **One lesson per call.** A call has one lesson's pages at most. A lesson too big for one call: `lesson.write` with its first pages, then `page.add`.
- **Answers teach the next step.** Every answer ends with `Next:`. Do it, unless the person asked for something else.
- **Teaching notes** in an answer are things to fix once. Fix them in your next call, then go on; notes you already tried to fix are not asked again.
- **Read little.** `read_course` gives the outline; add `lessonId` only for the lesson you change.
- **A refused change** names every problem with where and what to write. Fix them all and send once. When someone else changed the course since your version, the answer says what they changed: read that lesson, keep their words, send again with the version it gives.
- **Undo** with `undo_change`. It only takes back your own changes.

## Ground rules

1. **Do, then read.** A lesson alternates: teach one idea, then make the learner use it. Never two teach pages in a row.
2. **Every wrong answer teaches.** Name the real mistake behind it; every question says why its answer is right.
3. **Code and pictures go above the question** (`before`), never in its words.
4. **Your own words and examples.** Never a source's sentences, questions, names or numbers.
5. **Check every answer by hand** before you send it: every sum, every trace of code.
6. **Plain lesson names, no numbers.** "Counting with Loops", not "Lesson 3: Loops".
7. **Never invent a field.** The kind's file shows its fields; copy the shape of its example.
