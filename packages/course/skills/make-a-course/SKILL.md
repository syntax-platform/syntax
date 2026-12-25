---
name: make-a-course
description: Make or change a Syntax course, a set of short lessons people learn from by doing. Use when asked for a course, a lesson, a quiz or practice, or to improve one that exists.
---

# Make a Syntax course

plan_course twice, then write_lesson for each lesson. Every answer says what to do next.

## Type first

Only these can be made now: maths and computer science. Settle it before you ask anything, by what they would learn: percentages in a shop are maths, the history of computers is not computer science.

A course that exists stays open, whatever its type. For any other new one, call nothing. Say so kindly and offer one you can make, near what they like:

> Syntax can't teach guitar yet. How about fractions, through why some notes sound good together?

Never send it as another type: what they like may be the setting, never what the course teaches.

## Ask

**In Claude, leave the level line out and never ask for a grade, year or age.** Take the level from what they wrote; say in one line which it is and that they can change it.

If the level or what they want is open, ask in one friendly message with bullets to pick from. Then call nothing until they reply:

> Two quick things:
> - **Level:** beginner, intermediate or advanced?
> - **First goal:** make a small game, or sort a list of your own?
>
> Or say "just start".

For a school subject the levels are elementary, middle school, high school, university or professional. For a test, class or assignment, ask for the task sheet too.

Ask once, in their language, and nothing they have told you. Choose the rest and say so.

## Plan

1. **goal**: something you could watch them do, at their level. What they asked about comes early.
2. **One situation** runs through the whole course: a shop till that grows.
3. **5 lessons, one new move each**, unless they asked for another number. "All of Java": name the other parts in `later`.
4. **Each lesson opens on something the move before cannot quite do.** The way up: see it, predict it, put a number on it, work it backwards, use two together.
5. **teach**: what they try first, what they notice, then its name.
6. **by**: the page they find it out on, and what they do there: "keypad: the current with one bulb, then two, then three".
7. **trap**: the usual mistake and the answer it gives: "adds 3 + 2x and gets 5x".
8. **words**: each new word, in everyday words.
9. The last lesson is the goal itself, done alone.
10. **Names** say what happens: "Stop One Early".
11. **A task sheet**: each thing it marks gets a lesson. The last lesson is a task of the same kind, never that one, and no page gives its answer.

## Write

The questions explain; the text page says it once. A lesson is 7 to 9 pages:

1. **Find it: two or three small questions about one picture or case.** One thing changes each time, and it can be the same question again. Looking is enough for the first. One of them is the page in `by`.
2. **Then one text page: what is true of every case, and what they saw that makes it so.** About 25 words in two short sentences, one thought in each, as they could say it to a friend. Not their sum again: they have just done it. If the plan has a new word for it, say the word here. Add no other name.
3. **Again, harder each time, in new cases:** turned round, half built, broken, built alone.
4. **Last page: the hardest, and the trap wins.** The usual mistake gives a tempting answer. On a choice it is one of the wrong ones.

On every page:

- The question is one sentence of about ten words that asks one thing, or says what to make: "Make it show Red, then Blue". Above it stands only what the picture cannot show, never how to work it out, in three sentences at most. The learner cannot see the last page.
- `why` comes after a right answer, so write it first. Give the reason with what stands on this page, about 25 words, one thought a sentence: "Both bulbs draw from the same battery, so their currents add: 4 A and 1 A make 5 A."
- A wrong choice is what somebody who half understands would say. Its `hint` says what their answer did, never the right one: "You counted the 5 too. Is 5 less than 5?" Never only a question. Where they type or fill in, `mistakes` does the same.
- At most three pages are choose-one or choose-many, with short choices. On the others they make the answer.
- A number they type is worked out, not read off the page: a total, what is left after a change.
- Show a new symbol with its meaning in `before`.
- A rule says when it holds: "when every side is as likely". Before "all", "always" or "nothing", try an odd case.

## Look back

Tell the person in two sentences what they can now do and at which level, with the `open` link, and offer the next part. Do not paste lessons into the chat or read them again. If you remember a mistake, mend it first with edit_course.

## Change

read_outline, then read_lesson, then edit_course with `baseVersion` and a short `summary`, touching only what was asked. If refused with stale_version, read again and keep the person's words.

To go on with a course that is not finished, find it with list_courses and call plan_course with its `courseId` and no lessons.
