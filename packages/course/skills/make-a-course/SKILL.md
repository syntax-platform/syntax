---
name: make-a-course
description: Make or change a Syntax course, a set of short lessons people learn from by doing. Use when asked for a course, a lesson, a quiz or practice on any subject, or to improve one that exists. Start here; it names the smaller skills to open when each is needed.
---

# Make a Syntax course

A lesson shows one small thing, says what it means in plain words, and has the learner use it at once. A wrong answer gets a reply about that mistake. Then the next small thing. That is the whole product.

## A new course

1. **plan_course** with the subject, the topic and the learner. The answer is how that subject is taught, often with a good order of lessons. Do not ask the person a list of questions; choose, and say what you chose.
2. **plan_course** again with the key from that answer, a name, a goal and the lessons. A weak plan comes back with what to change.
3. **write_lesson** for the first lesson. The person sees it at once and can play it. The answer holds the next lesson: write it, and so on to the end of the plan.
4. **Look back.** After the last one you are told how to review it. Do that, and mend with edit_course.
5. **Hand it over.** One or two sentences on what it teaches, the `open` link, and an offer to make the next part. Do not paste lessons into the chat.

Make one part well, 6 to 12 lessons, before the next. A huge subject in one go is thin everywhere.

## Changing a course

Call read_outline, then read_lesson for the lesson you will change. Send edit_course with `baseVersion` and a short `summary`, touching only what was asked. If it is refused with stale_version, the person changed something: read again and keep their words. For new lessons, call plan_course with the `courseId`, then write_lesson. undo takes back your last change, undo_run everything from this chat.

## Publishing

Only the person decides. When they are happy, tell them to press Publish, in the card or on that link. When they allow it you are given the steps.
