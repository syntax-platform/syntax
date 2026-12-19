# Council on the data layer plan (N101)

Five seats, chosen for this decision from `plan/PROCESS.md` section 3: a small AI (3), the maintainer a year from now (6), reliability (7), simplicity (8) and the sceptic (19). Each judged the first draft of [PLAN.md](PLAN.md) and returns the form section 3 asks for.

**How it was run, plainly:** the owner limited the team to one Claude agent and Gemini Neon helpers ("dont run that many subagents combine so like one claude, two agy"), and Gemini Neon had no quota left on 2026-12-19 (it resets about 22 hours later). So the five seats were written by the lead, one at a time, each from its seat only, and every finding was checked against the code before it was counted. That is weaker than five independent critics. An independent council of five, on the revised plan, is owed on the board for when Neon is back.

## Seat 3: a small, cheap AI building a course with this

**Verdict:** change.

**Most serious:** if `edit_course` takes `ops: unknown[]`, I am told nothing about which edits exist or what each takes, so my first call fails and the error tells me only "bad input". The case: I want to rename a lesson. I see a tool `edit_course` with an `ops` array of anything. I guess `{ "op": "rename", "lesson": "intro" }`. Refused.
**Fix:** the action's input schema must carry the real list of edits, built from `listOps()` in the course core, so the tool list shows `lesson.rename` and its arguments.

**Others:**
2. A `bad_input` answer must say the path and what to send (zod gives the path; the plan says so; keep it).
3. Action names in `snake_case` and edit names in `dot.case` (`page.move`) are two styles, but each is consistent in its own list and both are what MCP clients expect. Keep.

## Seat 6: the maintainer a year from now

**Verdict:** change.

**Most serious:** a test that "reads every `'syntax.` text" will be fooled by keys that are made, not written out: `syntax-flow-added:<id>`, `syntax.problem.v1.<id>` and the `.unreadable` copies `setAside` makes. The case: someone adds `` `syntax.course-notes.${id}` ``; the scan sees `syntax.course-notes.` and nothing matches.
**Fix:** the list holds families by prefix as well as single keys, and the scan matches a literal against both.

**Others:**
2. Putting the server's actions in the course core makes the core know about servers. It is a list of shapes with no server code, and the core is already what the server, the CLI and the website share; a new package would need its own build, its own install and its own place in CI for one file. Accept, as a separate entry point (`@syntax-platform/course/actions`) so a reader of the core's index never meets it.
3. Answer schemas checked at run time on the website add a parse on every call for a drift the tests can catch. Keep answer schemas, but check them in the server's tests, not on every call.

## Seat 7: reliability, and saved progress never lost

**Verdict:** change.

**Most serious:** step 5 (store a course only as its document) breaks a tab still running the older build. The case: the update reaches one tab; another tab, or a phone with the old app in its cache, still runs the previous code. That code accepts a course record only if it has a non-empty `name` (`isStoredExtension` in `deviceStore.ts`). New records without `name` are set aside as unreadable in the old tab: the learner's newest course disappears there until it updates. Nothing is deleted (the old code keeps unreadable records when it writes), but the Library shows less than it should.
**Fix:** drop step 5. Today every write already takes the name and the other copies from the document (`installSiteExtension`), so they cannot disagree with it except in records from before documents were stored, which are read through `docFromLegacy` as before. The gain was tidiness; the cost is a real failure.

**Others:**
2. The demo's list grows. Leaving the demo only puts back keys its copy names (`restoreKeys`), so a demo started before the update and left after it leaves the new keys as the demo set them, for example the dragged order. Acceptable: those are screen choices, not progress, and the next demo starts clean.
3. Leaving the demo refuses a copy that names a key not in the list (`leaveDemo`, "Invalid demo copy"). If a key is ever taken out of the list, every older demo copy is refused and the person is stuck in the demo. The list must never drop a learning key while a copy could name it. Write that into the blueprint and test it.

## Seat 8: simplicity

**Verdict:** keep, with one cut.

**Most serious:** two new ideas (the action list and the door) where the server could validate inside each function of `courses.ts`. Written out, that version puts a zod parse and a role check at the top of eleven functions and leaves the MCP with nothing to list. The action list is the one thing the MCP needs, and the door is the one place that uses it. Keep both; they replace the checks now spread across `app.ts`.

**Others:**
2. Step 6 (the starter course as a file) removes an odd idea, a course written as code, at the cost of a second folder glob. Keep, but last.
3. "Not now" is right to leave the folding of "last opened" and "finished" for later.

## Seat 19: the sceptic

**Verdict:** change: do less.

**Most serious:** the owner's goal is the MCP. Of the seven steps, only 2, 3 and 4 serve it directly. The case for step 1 must stand on its own.
**Answer, checked:** it does. The demo today names one key twice and leaves three kinds of the person's data unprotected (MAP.md, "Account and settings"), and Delete Everything uses a third list. Those are bugs a learner can meet, and one list removes the cause.

**Others:**
2. Step 5 should go (agrees with seat 7).
3. Step 7 must not rewrite the owner's words in AGENTS.md.

## The tally and what changed

Verdicts: 1 keep, 4 change, 0 reject. Every serious finding showed its case, and each was checked against the code.

Changes made to the plan:
1. `edit_course` takes the real list of edits from the course core (seat 3).
2. The saved list holds prefixes; the scan matches both (seat 6).
3. The actions are a separate entry point of the course package; answer schemas are checked in tests, not on every call (seat 6).
4. Step 5 is dropped (seats 7 and 19).
5. The list never drops a key an older demo copy may name, written into the blueprint with a test (seat 7).

Accepted and not acted on: seat 7's point 2 (screen choices left from a demo across the update), seat 3's point 3 (two naming styles).

Ideas a builder must learn: before 0 new; after 2 (the action list, the door) and 1 rule (a new saved key goes in the list). The revision added none.
