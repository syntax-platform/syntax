# Save every made course to the signed-in account

This is a leaf part. Nothing else imports it. The blueprint and the code land in the same pull request.

## What it is for

When a person who is signed in keeps a course they made, that course is saved to their Syntax account through the course server, the same way Create already does. Canvas, later, reads and changes courses only through that server (`plan/design/canvas-in-syntax.md` section 3 item 9). Connecting a course here means attaching it to the signed-in account. It is not Connect Your AI.

It is not for Syntax's own catalogue courses, Welcome's first lesson, Create drafts that have not been added to the Library, a new store, Clerk metadata, or building Syntax Canvas.

## Files

- `src/site/settings/AddPage.tsx`: after a course from a file or a link is kept on this device, ask `saveCourseOnServer` to save the same record.
- `src/site/canvas/CanvasLayer.tsx`: after a `course.saved` message is checked and kept on this device, ask `saveCourseOnServer` to save the same record. The layer stays unmounted. This change does not remount it.
- `src/site/__tests__/canvas-layer.test.tsx`: the Canvas save cases.
- `src/site/__tests__/made-course-account-save.test.tsx`: the file and link cases.
- `plan/design/glue.md`: the "How a course moves" lines for Add and Canvas, so they match Create.

No new export. `saveCourseOnServer` in `src/site/courses/serverCourses.ts` stays the one save.

## Order inside each changed caller

Keep the Library copy first, as today. Then, without holding the screen, call `void saveCourseOnServer(record)` with the record `installSiteExtension` returned. Create already does this in `src/site/create/CreateApp.tsx`.

## Key steps

1. The person keeps a made course: Add from a file, Add from a link, or a `course.saved` message from Canvas.
2. The course is checked and written on this device. If that write fails, nothing is sent to the server.
3. If the kept item is a course, `saveCourseOnServer` runs. It already does nothing when this build has no course server, nobody is signed in, the record is a sample, or the record has no document.
4. A failed server save is logged by `saveCourseOnServer`. The Library copy stays. The next sign-in or return online retries through `syncCoursesWithServer`, which already runs from `src/site/core/auth/clerkAuth.tsx`.
5. Catalogue adds on Welcome, Add, and the course page stay as they are. Those records are Syntax's own courses (`isSample`), and `saveCourseOnServer` leaves them alone.

Edge cases: signed out, no course server, a refused save, a tool rather than a course, a second keep of the same course (the record already holds `serverId`, so the save replaces the server copy).

## Depends on

`installSiteExtension`, `saveCourseOnServer`, the session token, and `VITE_SYNTAX_SERVER_URL`. Nothing new may depend on these callers.

## Tests

- Canvas: signed in, with a course server, a `course.saved` course is posted and the device record gets `serverId`. Signed out, the Library copy stays and the server is not called.
- Add from a file: signed in, with a course server, the kept course is posted and the device record gets `serverId`. Signed out, the Library copy stays and the server is not called.
- Add of a catalogue course does not post that course.

## Other ways

- Save inside `installSiteExtension`. That would also catch later callers, but the device store would import the server module that already imports the device store, and every test install would grow a network call.
- Wait until the next sign-in. A person already signed in would keep the course only on this device until they signed in again, so a second device would not see it.

Calling `saveCourseOnServer` at the two keep paths that still skip it is the same idea Create already uses, with no new name.

## Original

The original has no course server. Side by side does not apply. The match is Create's own save on this branch.

## Product study

Nothing.
