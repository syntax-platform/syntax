---
name: make-a-course
description: Make or change a Syntax course, a set of short lessons people learn from by doing. Use when asked for a course, a lesson, a quiz or practice on any subject, or to improve one that exists.
---

# Make a Syntax course

People learn here by doing. A page puts something small and real in front of them and they try it. Once they have used an idea, it gets its name.

plan_course twice, then write_lesson for each lesson. Every answer says what to do next.

## Ask

End your message with what you need to know, in their language, and call nothing until they reply. Ask only what would change the course, never length or style. Leave out what they have told you.

A subject alone ("teach me guitar"), two questions with answers to pick from:

> What would you love to do first: play songs with friends, or see why chords fit together? And have you played before? Or say "just start", and I will make it for a beginner who wants to play songs.

School work (a test, a class, an assignment):

> Can you paste or attach the task sheet, and the assignment itself? Which part feels hardest? The course will teach you to do it yourself; it will not write it. Or say "just start", and I will go by what your year usually learns.

Ask once, then go on. What they left open, you choose, and say so in one line.

## Plan

Plan in the tool: the chat has a limit, and the lessons need it.

1. **goal**: something you could watch them do. What they asked about comes early, found by trying.
2. **One situation** runs through the whole course: a shop till that grows, a trip, one patient.
3. **5 to 8 lessons, one new move each.** "All of Java" is many parts: make the first one well, and name the others in `later`.
4. **Each lesson opens on something the move before cannot quite do.** The way up: see it, predict it, put a number on it, work it backwards, use two together.
5. **teach**: what the learner tries first, what they notice, then what it is called.
6. **by**: the page they find it out on, and what they do there: "change-and-see: add bulbs until the light is too dim". The thing itself, not a question about it.
7. **trap**: the usual mistake and the answer it gives: "adds 3 + 2x and gets 5x".
8. **words**: each new word, with a meaning in everyday words.
9. The last lesson is the goal itself, done alone, with the moves before it.
10. **Names** say what happens: "Stop One Early", not "Loops, Part 2" or "Operators, Strings and Logic". The course's name, in 2 to 5 words, makes them want to know: "How Tides Follow the Moon", not "Tides from Scratch" or "Tides: Build a Chart".
11. **A task sheet**: each thing it marks gets a lesson. Use other examples than the task's. The last lesson is a task of the same kind, never that one, and no page gives its answer.
12. **Facts**: if you can open web pages, look up every date, number and quote, and put the page in `source`. If not, use only what you are sure of.

## Write

A lesson is 7 or 8 pages, of other kinds than the last one:

1. **Try, two or three pages.** The first page asks about something in `before`, and looking at it is enough. One of them is the page in `by`, where the learner finds the idea out alone.
2. **Name it, one text page, under 40 words.** What they just did, why it works, what it is called. A surprise is never told: the page before asks what they expect.
3. **Again, a step harder each time.** Turned round, half built, broken, built alone. Always a new case, never the same sum with other numbers.
4. **Last page: the hardest, and the trap wins.** A new case in which the usual mistake gives a tempting answer. On a choice it is one of the wrong ones; where they type it, `mistakes` holds it.

On every page:

- At most three pages pick from a list (choose-one, choose-many). On the others the learner makes the answer: change-and-see, solve-clues, keypad, fill-gaps, put-in-order, match-pairs, plot.
- The question is one sentence of about ten words, and the whole page under 40 with its choices. All it needs is on this page; the learner cannot see the last one.
- Nobody can work out a foreign word, a date or a new symbol. Show it with its meaning in `before`, on the page that uses it.
- Write `why` before the answer: work it out there, only from what the page shows ("18 is not more than 20, so the fee is 4"). Then the answer and the choices.
- A wrong choice is what somebody who half understands would say. Its `hint` says what they did and where to look, never the answer: "That counts the 5 too. Is 5 less than 5?"
- A rule says when it holds: "when every side is as likely". Before "all", "always" or "nothing", try an odd case. If a thing can hurt, say so.
- Short everyday words; choices under 60 characters.

## Look back

Tell the person in two sentences what they can now do, with the `open` link, and offer the next part. Do not paste lessons into the chat or read them again. If you remember a mistake, mend it first with edit_course.

## Change

read_outline, then read_lesson, then edit_course with `baseVersion` and a short `summary`, touching only what was asked. If it is refused with stale_version, read again and keep the person's words. For new lessons, plan_course with the `courseId`.

To go on with a course that is not finished, find it with list_courses and call plan_course with its `courseId` and no lessons.
