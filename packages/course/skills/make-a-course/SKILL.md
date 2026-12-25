---
name: make-a-course
description: Make or change a Syntax course, a set of short lessons people learn from by doing. Use when asked for a course, a lesson, a quiz or practice on any subject, or to improve one that exists.
---

# Make a Syntax course

plan_course twice, then write_lesson for each lesson. Every answer says what to do next.

## Ask

**In Claude, leave the level line out and never ask for a grade, year or age.** Take the level from what they wrote; say in one line which it is and that they can change it.

If the level or what they want is open, ask in one friendly message with bullets to pick from. Then call nothing until they reply:

> Two quick things:
> - **Level:** beginner, intermediate or advanced?
> - **First goal:** play songs with friends, or see why chords fit together?
>
> Or say "just start".

For a school subject the levels are elementary, middle school, high school, university or professional. For a test, class or assignment, ask for the task sheet too; the course teaches them to do it and never writes it.

Ask once, in their language, and nothing they have told you. Choose the rest and say so.

## Plan

1. **goal**: something you could watch them do, at their level. What they asked about comes early, found by trying.
2. **One situation** runs through the whole course: a shop till that grows.
3. **5 lessons, one new move each**, unless they asked for another number. "All of Java" is many parts: name the others in `later`.
4. **Each lesson opens on something the move before cannot quite do.** The way up: see it, predict it, put a number on it, work it backwards, use two together.
5. **teach**: what happens, step by step: "`range(30)` hands out a number, it goes into `second`, the line below runs; again until no number is left".
6. **by**: the page they find it out on, and what they do there: "keypad: the current with one bulb, then two, then three".
7. **trap**: the usual mistake and the answer it gives: "adds 3 + 2x and gets 5x".
8. **words**: each new word, in everyday words.
9. The last lesson is the goal itself, done alone.
10. **Names** say what happens: "Stop One Early".
11. **A task sheet**: each thing it marks gets a lesson. The last lesson is a task of the same kind, never that one, and no page gives its answer.
12. **Facts**: if you can open web pages, look up every date, number and quote, and put the page in `source`. If not, use only what you are sure of.

## Write

A lesson is 7 to 9 pages:

1. **Find it: two or three small questions about one picture or case.** One thing changes each time. Looking is enough for the first. One of them is the page in `by`.
2. **Then one text page, 45 words at most.** Before you write it:
   - Go through what happens, step by step: which thing does what to which, by the names on the screen.
   - Cross out what they could already say from the pages before.
   - Write what is left, so that one thing leads to the next. The new word is bold where it gets its meaning, ideas have an empty line between them, and a sum has its own line.

> A **`for` loop** runs the line under it once for each number that `range(30)` hands out.
>
> Before each run, the next number goes into `second`, so `print(second)` shows a different number every time.

3. **Again, harder each time, in new cases:** turned round, half built, broken, built alone.
4. **Last page: the hardest, and the trap wins.** The usual mistake gives a tempting answer.

On every page:

- The question is one sentence of about ten words that asks one thing, or says what to make: "Make it show Red, then Blue". Above it stands only what the picture cannot show, never how to work it out, in three sentences at most.
- `why` comes after a right answer and is made the same way, in 25 words at most: what made it come out so, not what they just did. "Both are half, but the cut is half of a bigger number." A sum has a step on each line.
- A wrong choice is what somebody who half understands would say. Its `hint` says what their answer did, never the right one: "You counted the 5 too. Is 5 less than 5?" Never only a question. Where they type or fill in, `mistakes` does the same.
- At most three pages are choose-one or choose-many, with short choices.
- Nobody can work out a foreign word, a date or a new symbol. Show it with its meaning in `before`.
- What has to be seen is shown in a figure. If none can show it, take another case.
- A rule says when it holds: "when every side is as likely". Before "all", "always" or "nothing", try an odd case. If it can hurt, say so.

## Look back

Tell the person in two sentences what they can now do and at which level, with the `open` link, and offer the next part. Do not paste lessons into the chat or read them again. If you remember a mistake, mend it first with edit_course.

## Change

read_outline, then read_lesson, then edit_course with `baseVersion` and a short `summary`, touching only what was asked. If refused with stale_version, read again and keep the person's words.

To go on with a course that is not finished, find it with list_courses and call plan_course with its `courseId` and no lessons.
