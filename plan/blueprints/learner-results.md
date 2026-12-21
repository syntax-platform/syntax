# Blueprint: learner results, for the maker's AI

Status: draft for council (full council: it is new saved data and the most private thing the MCP carries). Built after the MCP's core tools work (N167). Part of [mcp-extension.md](mcp-extension.md) D7.

## 1. What it is for

A maker asks their AI "how is my course doing, and what should I fix?". The AI reads where learners stop, which pages they get wrong the first time, and which wrong answer they pick most, and turns that into edits. The owner: learner data goes to the model, not the teacher's screen.

What the model sees, inside `read_course`'s outline, only where something stands out:

```
Learners: 23 started, 15 finished (release 3).
Lesson 2 "Slopes": 19 started, 12 finished; most who stop, stop on page 4.
  Page 4: 41% right first time. Most picked wrong: "Four is the run. Divide the rise by it." (9 of 19)
```

With fewer than 5 learners on the release: `Learners: 3 so far. Results show from 5.` With none: `No learner results yet.`

### The three people

- **Learner**: nothing changes on their screen. What they did is sent with no name, and never their own words. Settings has one switch, Share How I Do With Course Makers, on at first, with one line saying what is shared.
- **Author**: gets a better course by asking their AI. No new screen (Create stays simple, N160).
- **Builder**: one table, one action to record, one function that counts. Nothing else to run.

## 2. What is sent, and what never is

When a page settles in a lesson (right, right after a miss, or the answer shown) the player sends one result:

| Field | What it is |
|---|---|
| `courseId`, `release` | Which published course and release. Only courses from the course server that the learner did not make. Syntax's own courses in `courses/` send nothing. |
| `lessonId`, `pageId` | Which page. Ids are made by the server and stay the same across releases. |
| `signature` | `pageSignature` of the page as the learner saw it, so results of a page that was later rewritten are not mixed with the new one. |
| `outcome` | `first`, `miss` or `shown` (the engine's `PageOutcome`). |
| `mistake` | The note the first wrong check showed, only if that exact text is written in the page's own input (a choice's hint or the page's hint). Otherwise empty. So it is always the author's words, never the learner's. |

When the learner leaves a lesson unfinished, one more: `{ courseId, release, lessonId, left: pageId }`.

Never sent: the learner's answers, anything they typed, their account id, their name, the time to the second.

The server stores a learner key instead of the account: the first 16 characters of HMAC-SHA256(server secret, account id + course id). It counts one learner once on a page, and cannot be joined across courses or turned back into the account.

## 3. Where it lives

- **Action** `record_results` in `packages/course/src/actions.ts`: signed-in learners only, up to 20 results a call, run through `door.ts` like every action. The player calls it with `callAction` when a page settles, without waiting; a failure is logged once per lesson and never shown to the learner (nothing they can do about it, and the lesson must not stop).
- **Table** `page_results` (`course_id`, `release`, `lesson_id`, `page_id`, `signature`, `learner_key`, `outcome`, `mistake`, `left`, `day`). One row per learner per page per release: a second try at the same page by the same learner replaces nothing (`on conflict do nothing`), so the first visit counts. `day` is the date only.
- **Counting** `readResults(courseId)` in `server/src/courses.ts`: counts on read. At our size (N149, about 20 people) no summary table is needed; if a course passes 10,000 rows the blueprint is reopened.
- **To the model**: `read_course` puts the lines of section 1 into the outline, under 600 bytes for ten lessons. Only pages under 60% right first time and the page where most stop are shown. `make-a-course`'s step 6 (improve) says how to turn them into edits.
- **Removing**: a removed course's rows go with it after its 30 days; a learner's Delete Everything cannot reach rows with no name on them, and the Settings line says so.

No new browser key. The switch is a field of the existing settings (`syntax.site.prefs.v1` and the account's `prefs`).

## 4. Unusual situations

| Situation | What happens |
|---|---|
| Offline, or the server refuses | The result is dropped; one log line per lesson. The lesson goes on. |
| The course was unpublished or removed | The action refuses with `not_published`; the player stops sending for that lesson. |
| A page was rewritten after release | Old results stay under the old signature and are not counted for the new page; the outline says `Page 4 was changed; results so far: 3.` |
| The maker plays their own course | Not recorded (the server knows the owner). |
| Fewer than 5 learners | Only the count is shown, so no single learner's answers can be read off. |
| A broken extension kind on the page | No outcome, nothing sent. |

## 5. Other ways, and why this one

- **A results screen in Create**: rejected by the owner.
- **Per-learner rows shown to the maker**: rejected; the maker needs patterns, not people.
- **Sending what the learner typed**: rejected; free text can hold anything, including who they are.
- **An analytics service**: rejected; the data would leave Syntax.
- **Keeping it in the account's Clerk data**: rejected; it is per learner, capped at 8 KB, and the maker cannot read it.
- **A summary table updated on each result**: rejected for now; counting on read is simpler at our size.

## 6. How it is proved

- Tests: `record_results` refuses a signed-out caller, the owner, an unpublished course, and a `mistake` that is not in the page's input; one learner counts once; the outline shows nothing under 5 learners; a rewritten page's old results are kept apart.
- A real session: two Dev accounts take a published course with wrong answers; the maker's AI calls `read_course` and gets the lines of section 1.
- The eval "improve from results" checks that the model fixes the page with the most picked wrong answer and leaves good pages alone.

## 7. Not yet known

- Whether 5 is the right floor; the council may ask for more.
- Whether a learner under 13 (the account's age) should send at all. Nothing sent names them, so this draft sends the same for everyone; the council decides.
