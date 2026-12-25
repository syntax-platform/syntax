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

Ask once. Whatever they reply, go on. What they left open, you choose, and you say in one line what you chose.

## Plan

1. **goal**: something you could watch them do.
2. **One situation** runs through the whole course: a shop till that grows, a trip, one patient. Each lesson moves it on.
3. **6 to 12 lessons, one new move each.** Two moves are two lessons. A lesson needs only the ones before it.
4. **teach**: what the learner tries first, what they notice, then what it is called.
5. **trap**: the usual mistake and the answer it gives: "adds 3 + 2x and gets 5x".
6. **words**: each new word, with a meaning in everyday words.
7. Every fourth lesson mixes the ones before. The last is the goal itself, done alone.
8. **Names** say what happens: "Stop One Early", not "Loops, Part 2".
9. **A task sheet**: each thing it marks gets a lesson. Use other examples than the task's. The last lesson is a task of the same kind, never that one, and no page gives its answer.
10. **Facts**: if you can open web pages, look up every date, number and quote, and put the page in `source`. If you cannot, use only what you are sure of.

## Write

A lesson is 7 to 9 pages in this shape:

1. **Try, two or three pages.** The first page asks. The thing asked about stands in `before`, and looking at it is enough to answer. Then the same question with one thing changed.
2. **Name it, one text page, under 40 words.** What they just did, why it works, what it is called.
3. **Again, a step harder each time.** Turned round, half built, broken, built alone.
4. **Last, where the trap wins.** A new case in which the usual mistake gives a tempting answer. That answer is one of the wrong ones.

On every page:

- Nobody can work out a foreign word, a date or a new symbol. Show it with its meaning in `before`, on the page that uses it.
- The question is one sentence of about ten words. All it needs is on this page; the learner cannot see the last one.
- On half the questions the learner makes the answer: keypad, fill-gaps, put-in-order, build-from-tiles, plot, write-code.
- A wrong choice is what somebody who half understands would say, and about as long as the right one. Its `hint` says what they did and where to look, never the answer: "That counts the 5 too. Is 5 less than 5?"
- `why` is the reason, with what is on this page in it: "18 is not more than 20, so the fee is 4."
- Short everyday words. No talk about the course or the lesson.
- Before you send it, answer every question yourself from what is on the page. Could a second answer be right?

## Look back

Read the first and the last lesson with read_lesson, as the learner, answering before you look at `answer`. With edit_course, mend what is wrong, what a second answer also fits, and any word nobody explained.

Then tell the person in two sentences what they can now do, with the `open` link, and offer the next part. Do not paste lessons into the chat.

## Change

read_outline, then read_lesson, then edit_course with `baseVersion` and a short `summary`, touching only what was asked. If it is refused with stale_version, read again and keep the person's words. For new lessons, plan_course with the `courseId`. undo takes back your last change, undo_run everything from this chat.
