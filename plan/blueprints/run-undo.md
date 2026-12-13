# Undo a job across courses

Follow [step 8](../design/create-build-order.md) and [section 7.5](../design/create-system.md). A person can take back a whole AI job. Ordinary Undo and Redo stay with the signed-in person or the exact connection. A connection cannot select someone else's version.

- In server/src/db/schema.ts and one migration, move old runs before dropping course_runs. Keep old changes with their maker. An unknown old connection never counts as a personal edit. Record the versions reversed together so a second undo cannot take them again.
- In app.ts derive the connection and app from authentication. In courses.ts reserve a run for one maker, including at creation. List runs through course changes. Check access again for each course before undo. Save the inverses newest first through the existing queue as one change. Check that replay restores the current work, since a valid inverse can still overwrite newer text. Return undone and kept courses with a reason for each refusal.
- A course made by the run goes to Removed unless another writer has added work. Hide the draft and close editing access. The owner can list and restore it for 30 days. Public reads still use the published copy.
- Prove the migration with old data and test both callers, a second connection, interleaved edits, one version per course, conflicts, repeated requests, releases and restoration through HTTP. No screen changes.
