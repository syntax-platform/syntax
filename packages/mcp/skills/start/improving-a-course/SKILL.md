---
name: improving-a-course
description: Change a course that already exists. Use when somebody says a course is wrong, boring or too hard.
---

# Improving a course

Play the part they complain about before you change anything: people describe how a course feels, and the cause is on a page. Change only what they asked about, and send every field of a page you change.

## Bad and good

**Bad.** "It's boring", answered by rewording every text page. From a Java course ChatGPT made in Syntax, the lesson on loops had five text pages and three picks. New words on the same pages are still five pages of reading.

**Good.** Two of the text pages become one page where they change the loop's number and watch it run, and one pick becomes a number they type. Then say which pages changed.

## Find the cause

1. Call `read_outline`. It lists the lessons, the pages and Syntax's warnings, and gives the `version` you need later. If you don't know the course's id, call `list_courses` first.
2. Call `read_lesson` for the lessons they mean. Answer every question yourself twice: once correctly, and once as a beginner might.

| They say | Look for | Fix with |
| --- | --- | --- |
| It's boring | pages where they only pick from a list, or only read | a page where they move, build or run the main idea (`choosing-lesson-types`) |
| It's too hard | two new things on one page, or a word not yet explained | an easier question before it (`making-questions-harder`, `explaining-new-words`) |
| It's too easy | the answer on the page, or the same question with new numbers | ask it backwards, or leave out a step (`making-questions-harder`) |
| I don't get it | a reason that only repeats the answer | say what causes it (`explaining-the-answer`) |
| The hints don't help | replies that don't say what the learner did | say what their answer did (`replying-to-wrong-answers`) |
| It sounds like AI | praise, announcements, clever short lines | `fixing-the-writing` |
| This answer is wrong | the sum or the program | work it out again before you agree (`checking-the-answers`) |
| It jumps around | lessons that don't use the one before | change the order (`structuring-a-course`) |
| I forgot it all | nothing from earlier lessons comes back | `bringing-back-earlier-lessons` |
| The titles are boring | names that would fit any course | `writing-lesson-titles` |

If they only say "make it better", start with the first lesson and fix its biggest problem.

## Change it

Use `edit_course`. Put the version you read in `baseVersion`, and say in `summary` what you changed. If one edit is refused, none are saved.

This edit gives a page a real reason. Before, the reason only said "$12 \times 18 = 216$".

```json
{
  "ops": [
    { "op": "page.set", "args": {
      "lessonId": "boxes",
      "pageId": "keypad-2",
      "prompt": "How many pencils are in 12 boxes of 18?",
      "sameAs": "12 \\times 18",
      "form": "number",
      "mistakes": [{ "entry": "30", "say": "You added 12 and 18. There are 18 pencils in every one of the 12 boxes." }],
      "why": "Every box adds another 18 pencils, so 12 boxes are 18 added 12 times. Multiplying is the short way to do that.\n$12 \\times 18 = 216$"
    } }
  ]
}
```

**Send every field of the question, including the ones you didn't change.** If you leave out `mistakes`, the page is saved without its replies, and the answer tells you so. The picture in `before` stays unless you send a new one.

Other edits are `page.add`, `page.remove`, `page.move`, `lesson.rename`, `lesson.remove` and `lesson.move`. To add lessons, call `plan_course` with the course's id.

- When you change a number, change it in the reason and the replies too.
- If you get `stale_version`, the person has edited the course. Read it again and keep their changes.
- If you notice another problem, mention it and let them decide.

## Say what you did

Name the pages and what changed, so they can look:

> In Lesson 2, five of the seven questions were multiple choice. On page 3 you now build the fence yourself, and the last page asks for a number. I didn't change anything else.

`undo` takes back your last change if they don't like it.
