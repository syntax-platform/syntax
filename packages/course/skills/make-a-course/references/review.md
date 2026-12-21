# Step 4: Review

After each lesson you write, look at it as a learner would: `read_course` with its `lessonId`, and its teaching notes from your last answer. Judge it on six points:

| Point | Passes when |
|---|---|
| **Teach then do** | No two teach pages in a row; each idea is used on the next page. |
| **Traps** | Each question tests one real mistake, and a learner who has the idea gets it right. |
| **Feedback** | Every wrong answer names its mistake; every question says why its answer is right. |
| **Variety** | The kind fits what the learner does; at least two kinds; the right answer is not always the longest or in one place. |
| **Words** | Short, plain, your own (`write-pages`' file `course-voice`). No dashes as punctuation, no filler. |
| **Fit** | Code fits its figure and runs as you say; nothing is cut off; a page fits on a phone. |

Write yourself one line: "Lesson 2: passes, but page 5's choices give the answer away." Then fix what fails in one `edit_course` (`page.set` for a page, `lesson.write` only when most of it fails). Fix once, then go on. Never remove a lesson to start again; never tell the person the review happened unless they ask.
