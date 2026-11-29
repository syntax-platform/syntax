# Course model and player phases

**Version** 1. **Source** `packages/lesson/src/model.ts` and `packages/lesson/src/builders.ts`. **Decisions** 16, 17, 45; spec 09 sections 3.2 and 3.3, spec 04 sections 3 and 6.2. **Test** `packages/lesson/test/contracts.test.mjs` ("builders fill defaults", "the default attempt policies match the original player").

- A course is units of lessons (`defineCourse`, `unit`, `lesson`). The name, description, icon and cover live only in `syntax.json`, so they are never written twice.
- `syntax build` resolves `lesson({ id })` to `src/lessons/<id>.ts` or `src/lessons/<id>/index.ts`.
- A lesson is pages, then checks (`defineLesson`). A page is `page({ id, blocks })` or `problem({ id, prompt, answer, explanation, ... })`. There is no other way to make a page.
- The builders only fill defaults and never throw. `syntax check` validates, so one typo cannot hide the rest.
- Problem phases are `answering`, `retry`, `correct`, `incorrect` and `revealed`. The default policies come from the original player:
  - Lesson pages allow 3 attempts and offer "Why?" after 2 misses (`GeoLessonPlayer.tsx:700-707`, `:949`).
  - Checks allow 1 attempt.
  - The S0.5 player is checked against the original with the parity harness.
- `LessonSnapshot`, where a learner is, is saved separately from completion (DECISIONS 45). Completion only moves forward. A block whose version or props changed drops only its own saved state.
