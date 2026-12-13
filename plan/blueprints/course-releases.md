# Publish a numbered course

Follow [step 12](../design/create-build-order.md) and [the public rules](../design/create-system.md). Learners can open a fixed numbered copy or the newest one. A later edit never changes a release.

- In the course core, publicCheck walks the document and returns problems with paths and fixes. Check contact details, links, names and post length. Allow links to the configured site and the checked picture field in page content. Reuse the same check on the maker name and release note.
- In server/src/app.ts keep the owner and person checks. A signed-in person can read and set their own maker name. Never expose the account id on a public route. Keep the old learner address.
- In server/src/courses.ts publish on the course queue. Lock the maker row for the daily count across courses and the course row for numbering. Check the draft, name and note before writing. Save the release, listing and latest copy in one transaction. Announce only after commit. Twenty successful publications per person per UTC day. Return the reset time when full.
- In server/src/db/schema.ts and migration 0003 add makers, releases, a publisher and date index and the listing flag. Preserve each old published copy as release one. The old schema has no publish date, so use the course's last saved time.
- Test the migration, personal access, refusal paths, newest and fixed reads, overlapping writes and the daily boundary. Run the course and server checks. No screens or changes to draft editing.
