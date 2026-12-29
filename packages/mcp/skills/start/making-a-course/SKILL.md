---
name: making-a-course
description: Make a course in maths, computer science or SNC2D science. Use when someone wants to learn, practise or teach.
---

# Making a course

Only these can be made now: maths, computer science and SNC2D science. A saved course can continue in any subject.

Find out what the learner wants to do and what they can already do. Use the material they gave you. Ask one question if the answer would change where to begin. If they want to start, choose a small first task.

## Bad and good

**Bad.** "Cover all the terms in the chapter." There is no way to tell whether the learner can use them.

**Good.** "Given two phone plans, find when they cost the same and decide which costs less after that." The last decision exposes a learner who can solve the equations but cannot interpret the result.

## Start a course

Call plan_course with subject, topic, learner, level and request. If asked for more context, wait for the learner. Otherwise read the advice, choose a final task and work backwards. Use `structuring-a-course` if the steps are unclear. Return the key and plan to plan_course.

For school work, respect the method, notation and evidence in the supplied material. Have them practise on a different case. Leave their assignment to them.

## Write a lesson

Use `structuring-a-lesson` for the teaching and `choosing-lesson-types` for how to answer. Pick the smallest task that shows whether the learner can make the decision. Use read_lesson_types if you need a field. Write the lesson in Syntax with write_lesson, using the courseId and nextLessonId as lessonId.

Repair a refusal before continuing. Only send the changed pages when Syntax asks for a repair, with the indicated page numbers. When nextUnit arrives, plan it with the same courseId and that unit name. Finish only when no lesson or required unit remains. Give the person the link and say what they can try. Publishing is their choice.

## Changing a course

Use read_outline and read_lesson before edit_course. Keep the current baseVersion and change only what was requested. To resume unfinished work, get the courseId from list_courses and call plan_course with it and no lessons.
