# Saving a Canvas Course to the Account

A course that arrives from Syntax Canvas is kept on this device, as it is today, and then saved to the signed-in person's account through `saveCourseOnServer`, the same path Create already uses. The study app and Syntax Canvas then share that one record on the course server.

This is not for putting a course document, LessonGraph source or a large lesson dump into Clerk metadata (`syntaxCloudV1`). It is not for a new store, database or bucket. It is not for renaming anything. It is not for restyling Connect Your AI, editing Doop, or changing Canvas itself.

## What the person sees

The Library still gets the course at once, so a reload on this device still finds it.

When they are signed in and this build has a course server, the notice says the course is in the Library and on their account.

When nobody is signed in, the notice says the course is in the Library on this device, and to sign in to keep it on the account.

When this build has no course server, the notice says the course is in the Library on this device, and that this version of Syntax cannot keep it on the account.

When they are signed in, this build has a course server, and the save does not finish, the notice says the course is in the Library on this device, and to try again in a moment to keep it on the account.

A course that fails the check, or that this device cannot keep, still uses the notices already there. Those notices do not change.

No notice names a server.

## Files

| File | Why |
|---|---|
| `plan/blueprints/canvas-course-account-save.md` | This plan. |
| `src/site/canvas/CanvasLayer.tsx` | After a Canvas course is kept on the device, save it with `saveCourseOnServer` and tell the person where it lives. |
| `src/site/__tests__/canvas-layer.test.tsx` | Prove the Library copy, the account save, and the three cases that keep only the device copy. |

No new module. `saveCourseOnServer` already exists and already writes the same record Create writes. CanvasLayer is a leaf: nothing else imports this save.

## What CanvasLayer does

The message handler stays the one that already hears `course.saved`. After `validateExtensionPayload` and `installSiteExtension` succeed, it does not stop at the Library notice.

It then:

1. Reads `courseServerUrl()`. If that is null, tell the person the course is on this device and this version cannot keep it on the account. Stop.
2. Reads `getSessionToken()`. If that is null, tell the person the course is on this device and to sign in to keep it on the account. Stop.
3. Calls `saveCourseOnServer` with the record `installSiteExtension` just returned. That function already posts a new course, or replaces one that already has a server id, and already retries later if the save fails.
4. If `saveCourseOnServer` returns an id, tell the person the course is in the Library and on their account.
5. If it returns null, tell the person the course is on this device and to try again in a moment.

The Library install stays first and stays even when the account save does not run. A failed check still refuses the course and does not call `saveCourseOnServer`.

The handler may finish the account save after the message event returns. The Library copy does not wait on the network.

## Depends on

- `saveCourseOnServer`, `courseServerUrl` in `src/site/courses/serverCourses.ts`
- `getSessionToken` in `src/site/core/auth/sessionToken.ts`
- `installSiteExtension`, `validateExtensionPayload` as CanvasLayer already uses them
- `notify` as CanvasLayer already uses it

Nothing new may depend on CanvasLayer.

## Tests

In `src/site/__tests__/canvas-layer.test.tsx`:

- A checked `course.saved` still adds the course to the Library. A broken course still does not. This is the test already there.
- Signed in, with a course server: after `course.saved`, the fake server holds that course, and the Library still holds it.
- Signed out, with a course server: the Library holds the course, and the fake server is not called.
- No course server: the Library holds the course.
- Signed in, with a course server that refuses the save: the Library still holds the course.

Each of the last four also checks the notice the person is shown.

## Other ways

1. Write the course into Clerk metadata. Rejected: N70 says the sign-in profile holds no courses, and a course document can exceed that store.
2. Invent a second save beside `saveCourseOnServer`. Rejected: Create already saves through that one path, and a second path would drift.
3. Skip the Library copy and keep only the account record. Rejected: the Library must work offline and for a person with no account, which `serverCourses.ts` already states.

## The original

The original has no Syntax Canvas layer. There is nothing of the original to match. The proof is the tests above, plus `npx tsc -b`, `npm test` and `npm run build`.

Nothing is taken from the private product study.
