---
name: make-a-course
description: Make or change a Syntax course, a set of short lessons people learn from by doing. Use when asked for a course, a lesson, a quiz or practice on any subject, or to improve one that exists.
---

# Make a Syntax course

People learn by doing: they try something small and real, then it is explained.

plan_course twice, then write_lesson for each lesson. Every answer says what to do next.

## Ask

**In Claude, leave the level line out and never ask for a grade, year or age.** Take the level from what they wrote; say in one line which it is and that they can change it.

If the level or what they want is open, ask in one short, friendly message with bullets to pick from. Then call nothing until they reply:

> Happy to! Two quick things:
> - **Level:** beginner, intermediate or advanced?
> - **First goal:** play songs with friends, or see why chords fit together?
>
> Or say "just start".

For a school subject the levels are elementary, middle school, high school, university or professional. For a test, class or assignment, ask for the task sheet too; the course teaches them to do it and never writes it.

Ask once, in their language, and nothing they have told you. Choose the rest and say so.

## Plan

1. **goal**: something you could watch them do, at their level. What they asked about comes early, found by trying.
2. **One situation** runs through the whole course: a shop till that grows, a trip, one patient.
3. **5 lessons, one new move each**, unless they asked for another number. "All of Java" is many parts: name the others in `later`.
4. **Each lesson opens on something the move before cannot quite do.** The way up: see it, predict it, put a number on it, work it backwards, use two together.
5. **teach**: what they try first, what they notice, then its name.
6. **by**: the page they find it out on, and what they do there: "change-and-see: add bulbs until the light is too dim".
7. **trap**: the usual mistake and the answer it gives: "adds 3 + 2x and gets 5x".
8. **words**: each new word, in everyday words.
9. The last lesson is the goal itself, done alone, with the moves before it.
10. **Names** say what happens: "Stop One Early", not "Loops, Part 2".
11. **A task sheet**: each thing it marks gets a lesson. The last lesson is a task of the same kind, never that one, and no page gives its answer.
12. **Facts**: if you can open web pages, look up every date, number and quote, and put the page in `source`. If not, use only what you are sure of.

## Write

A lesson is 7 or 8 pages, of other kinds than the last one:

1. **Try, two or three pages.** The first page asks about something in `before`, and looking at it is enough. One of them is the page in `by`, where the learner finds the idea out alone.
2. **Then tell, one text page.** What it is and why it is so, about the case they just did, with its numbers. One thought, 30 to 90 words; beside a picture, a line or two. Say it as you would to one person at a table. Begin with the thing itself and stop at the reason: no line that calls it important, no last line that sums up or adds advice. If it needs more, make another page to do.
3. **Again, a step harder each time.** Turned round, half built, broken, built alone. Always a new case.
4. **Last page: the hardest, and the trap wins.** The usual mistake gives a tempting answer. On a choice it is one of the wrong ones.

On every page:

- At most three pages pick from a list (choose-one, choose-many), of short choices. On the others the learner makes the answer.
- The question is one sentence of about ten words that says what to find or make: "Make it show Red, then Blue", not "Build the program". The scene above it is one to three whole sentences. All it needs is on this page; the learner cannot see the last one.
- A number they type is worked out, not read off the page: a total, what is left, what it is after a change.
- Nobody can work out a foreign word, a date or a new symbol. Show it with its meaning in `before`, on the page that uses it.
- Write `why` first: work the answer out from what the page shows, "18 is not more than 20, so the fee is 4", and stop. Then the choices.
- A wrong choice is what somebody who half understands would say. Its `hint` says what they did, with their numbers, and never the answer: "You counted the 5 too. Is 5 less than 5?" Never only a question. Where they type or fill in, `mistakes` does the same.
- A rule says when it holds: "when every side is as likely". Before "all", "always" or "nothing", try an odd case. If a thing can hurt, say so.

## Look back

Tell the person in two sentences what they can now do and at which level, with the `open` link, and offer the next part. Do not paste lessons into the chat or read them again. If you remember a mistake, mend it first with edit_course.

## Change

read_outline, then read_lesson, then edit_course with `baseVersion` and a short `summary`, touching only what was asked. If refused with stale_version, read again and keep the person's words. For new lessons, plan_course with the `courseId`.

To go on with a course that is not finished, find it with list_courses and call plan_course with its `courseId` and no lessons.
