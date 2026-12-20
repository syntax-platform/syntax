# Where Syntax keeps work

Audit starting point, next at 1750614c. N67 and N70 take priority over the older Canvas plan.
A star means two places can answer the same question. The following describes the starting behaviour.
The [bug ledger](../research/glue-bugs.md) records changes to it.

## Browser inventory

Names below include their version. Prefix each dotted name with `syntax.` unless stated.
Local storage is for the origin, shared by tabs and accounts. It works offline.
Except where noted, a missing, blocked or unreadable value gives the fallback in the table.
Writes replace one whole value. A blocked or full write usually leaves the old value and the
screen may keep a newer one in memory. Two tabs can each read yesterday's list and overwrite
each other. A storage event arrives in the other tab after the write. It cannot prevent this.
Keys with a different version suffix are ignored. There is no general migration or check for
a newer format inside the same key. Backups can carry keys the current app does not read.

| Local name | Who writes and reads it | Fallback and exceptions |
| --- | --- | --- |
| account.v3 * | account.ts caches the Clerk user for the account display | No account. Clerk settles identity separately. |
| sign-in.form-height.v1 | SignInWindow measures and reuses form heights | Measure again |
| demo.active.v1 * | accountState sets and watches the flag in other tabs | Off. A module variable also holds it. |
| demo.left.v1 | Leaving by menu tells startup to skip automatic demo | No opt out |
| demo.device-backup.v1 * | startDemo copies raw values and leaveDemo puts them back | No usable copy. The wrapper says version 1 but leave reads keys directly. |
| site.extensions.v1 * | deviceStore installs, updates, enables, repairs and removes. getSiteCourses and Settings read | Empty array. Checks outer fields only. Writes return success or failure. |
| site.library-left.v1 * | Remove marks ids and install unmarks. Demo list reads | Empty set. Separate write from install. |
| site.progress.v1 * | Open, finish, merge and delete update by course id. Course lists, Profile and sync read | Empty map. Deduplicates finished ids. |
| lesson-activity.v1 * | activityStore records day, course and lesson for charts, streak and sync | Empty. Reads a legacy array and a records wrapper, writes version 1. |
| home.recency.v1 * | activityStore tracks first day, last finish and last opens for Home and courses | Empty dates and map |
| lesson.loop.v1 * | Lesson loop saves page answers and place, reopens by course and lesson | Fresh attempt. Page identity and contents matter after edits. |
| site.had-course.v1 * | Welcome rule remembers ever having a course. Startup HTML also reads | False |
| library.order.v1 | Library saves and reads sort | Active |
| library.last-count.v1 * | Library remembers the size for loading | No remembered count |
| search.recent.v1 | Search saves, clears and reads recent choices | Empty. Local event on change. |
| site.prefs.v1 * | Settings writes choices including onboarding and Sema. Startup, sound and sync consume preferences | Defaults, only selected fields go to Clerk |
| site.sound.v1 * | Settings and sync write, sound controls read | On unless false |
| color-mode.v1 * | Theme and sync write, startup and site read | Legacy then system |
| `mpm2d-brilliant-theme-v1` (no prefix) * | Theme mirrors explicit modes and clears on system | No override. Outside the backup prefix. |
| create.ai | Create remembers the chosen app | No choice |
| create.drafts.v1 * | Draft store starts, saves, removes, undoes and lists. Flow edits. Watches other tabs. | Empty. Bad entries skipped. Unreadable list blocks writes. Failed saves overlay disk in memory. |
| `syntax-flow-added:<draft id>` (no prefix) * | CourseFlow stores JSON to decide Add or Update | No known copy. Independent of actual removal or replacement. |
| mods.inflight.v1 | Registry writes active work, reads on boot to detect a hang | No suspect. Shared even across healthy tabs. |
| mods.quarantine.v1 | Registry records and checks mods to skip | Empty. A blocked write cannot protect the next load. |

Session storage is per tab, survives reload and works offline. Missing or blocked storage loses the hint.
Sign-in reads and remembers `sign-in.tab.v1`. Create writes and reads `create.handoff` and
`create.return` for the trip out and back. Registry sets and reads `mods.safe-mode.v1` to bypass
mods in this tab. Library, Search, Settings (including Add) and Welcome read optional
`library.preview-mode`, `search.preview-mode`, `settings.preview-mode` and `welcome.preview-mode`
set by preview tooling. Otherwise they use real state. No app-owned IndexedDB store was found.
Clerk manages its own session. The token getter, channel choice, audio, logs and open panels are in memory.

The service worker uses Cache Storage, `syntax-shell-<build>`. Activation retires old shell caches.
Navigation tries the network then cached HTML then an offline page. Assets prefer cache.
Other same-origin GETs in scope also go through the cache at this revision. This includes replies
that can change with the account. Cache failure is separate from local storage failure.

Mods register by id in memory against named targets. Part chooses a replacement or the original.
Render failures fall back through a boundary. Registry tracks work across render and a stability
heartbeat, reads unfinished work on boot and can quarantine it. This is recovery in the same
JavaScript thread. It cannot interrupt a loop. Safe mode and quarantine are distinct from enabling
an installed extension in Settings.

## How a course moves

1. Create keeps the ask, chosen AI, marks and edit history in a draft. The message reader turns
   pasted lines into a document, keeping good pages and naming omissions. Flow applies checked
   edits with undo. Add or Update hands the document to CreateApp, which installs and requests a
   server save. Draft, last-added JSON, installed document and remote document are separate *.
2. Add reads a .syntax, .syntaxcourse or JSON file. Versioned courses go through upgrade and
   check with the site's kinds. Older descriptions become documents through docFromLegacy.
   Tools also use this installer. After a course from a file or a link is kept, Create's same
   server save is asked. Canvas protocol 1 accepts a saved course from its configured
   frame, checks it, calls the installer, and asks that same server save. This bridge is
   separate from the server live room. There is no website WebSocket client in this checkout.
3. Welcome, Add and the course page can install a catalogue course. An official copy uses the
   current bundled file ahead of its saved copy *. Demo has synthetic courses and activity.
   Installation normalises the id, replaces by id, preserves the original install time and
   server link, writes and clears the left marker. Record labels repeat document fields *.
4. getSiteCourses combines installed records, progress, recency, available files and demo data
   by id. useSiteCourses refreshes on local events and other tabs' storage events. Library
   filters and sorts, Search includes lessons, Home selects what to continue, Profile counts
   enabled courses. Finished counts intersect saved ids with current lessons. The chart uses
   the earliest matching activity day, falling back to finish, open or today. Streak uses days.
5. An open writes progress and recency separately *. A finish writes completed ids, timestamps,
   activity and recency separately *. Replays can add days. A course edit can remove a lesson
   while its saved id and finish date survive. The page loop is a separate save *.
6. Remove drops the installed record and marks it left. Progress remains for re-add by id.
   Disabling keeps the record. Deleting a saved row and removing an installation are distinct.
   The remote list can still contain a removed course. Draft undo reinserts at its former index.
7. Search exports all local keys beginning with syntax as a version 1 string map. Profile checks
   the wrapper, asks, replaces matching keys, announces changes and reloads. Rollback depends on
   a complete snapshot and working storage. Session data, cache and server data are outside it.

## Accounts and devices

- Signed out, work stays on the device. With Clerk configured the bridge waits for auth and user,
  warns after ten seconds and delays clearing cached identity during redirects. Explicit sign-out
  clears timers and identity. It leaves the same local work accessible to the next person *.
- On sign-in the bridge leaves demo, caches identity and joins local work to the signed-in user.
  A different user triggers another join. No owner on the local keys distinguishes two users.
  The token getter separately starts course sync. In-flight work can outlive the initiating user.
- Demo on Dev or local copies extensions, progress, activity, recency, sort, count, recent searches
  and had-course, then removes them and sets active. Leave restores strings or absence. Settings
  carry through. Drafts, loop and left markers are outside that copy. Other tabs watch the flag.
- Clerk unsafeMetadata.syntaxCloudV1 * holds v1, updatedAt, theme, sound, selected preferences,
  progress and activity. A missing or rejected version starts a push. Remote preferences win,
  completions and activity are unioned, newer open wins and existing finish is preferred.
  Fingerprints ignore updatedAt. A local change schedules a push after 2.2 seconds. Manual sync
  forces one. Offline skips it. Old activity is trimmed before an oversized push is skipped.
  Two devices can each replace metadata. There is no server-side merge or deletion marker.
- Delete Account Data clears that metadata first when signed in, then installations, progress,
  activity, recency, searches, selected prefixes and preferences on this device. It does not
  delete the Clerk identity, course database, drafts, page loop or another device's copy.
- Course sync uploads non-sample documents without a server id, lists owned and shared courses,
  then checks and installs unknown server ids. Linked records skip download. Updating sends
  course.replace, a missing remote can lead to create. No durable pending edit or base version.
  The fetch timeout is ten seconds. Local work is usable when no server or token is configured.

## Server

Migration 0000 creates the following Postgres tables. PGlite uses the same schema. A missing
course or missing access returns 404. Reads and writes require the database. A database error
can fail a request, and the caller may lose a reply after commit. A restart loses rooms and
queues. Schema changes require migrations, independent of course schema and change version.

| Table | Writers and readers |
| --- | --- |
| courses * | Create writes owner, checked document and version 1. Edit, undo and redo advance it. Owner sets link and publishes a separate snapshot read publicly. List, read and room use the current row. |
| course_changes * | Creation and edits write operations, inverse, actor and version in the document transaction. History, undo, redo and catch-up read them. |
| course_members * | Owner sets a role or removes a person. Lists, request guards and live rooms resolve owner, membership and link. |
| course_runs * | Changes can start a run. Its starter updates status and summary. Run list and change history share a run id. |
| oauth_clients | Registration writes app and return addresses. Approval and exchange read them. |
| ai_connections | Approval records a grant. Authentication, list and removal use it. |
| oauth_tokens | Approval and exchange issue hashed codes and tokens. Exchange consumes and rotates. Authentication checks access. Revocation and periodic cleanup retire them. |

The HTTP app checks Clerk or a connection, then course role. Reference, page check and published
reads are public. A per-course promise queue orders edits and publish in one process. A conditional
version update protects concurrent edits across processes. A room checks Clerk and role, holds
events during catch-up, sends ready and missed versions, then broadcasts committed events and
presence. A tab must reauthenticate before expiry and catch up after gaps. No offline editor queue.
Shutdown asks rooms, sockets, HTTP and database to close in that order.

## Repair criteria

Keep readable and unfamiliar saved bytes when a write fails. Treat unreadable and empty as
different states. Read once for a change, preserve unrelated records, and announce only a committed
change. Prefer the installed document over another copy. Associate asynchronous work with the
person who started it. Use current lesson ids for counts. Keep the existing course checker and
database transaction as the boundaries. Prove each change with a failing example before editing.
