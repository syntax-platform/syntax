# Glue bugs

Real bugs only. Each fixed one has a test that failed first. The map is in [glue.md](../design/glue.md).

## Fixed

| What went wrong for a person | Fix |
| --- | --- |
| Two quick saves to the account could make two copies, or land the older one last. | Saves wait their turn and carry their base version. |
| An edit made offline was never sent. | Marked as waiting, sent when back online or at sign-in. |
| A change made on another device never arrived. | Newer server versions are brought in. |
| Signing out mid-download left that account's courses here. | Late replies from an old session are dropped. |
| A removed course came back at the next sign-in. | Removed courses stay out. |
| One damaged course hid the whole Library. | The rest show. The damaged one is kept. |
| A damaged course list, progress map or draft list blocked every later Add, finish or save, for good. | It moves to its own `.unreadable` key, kept and backed up, and saving works again. |
| Editing one Create draft could lose another, or one it could not read. | One checked read per edit. Unknown entries are kept. |
| The demo mixed its drafts and answers with real ones. A full device could lose real work on the way in or out. | All of it is copied aside and put back. A failed start undoes itself. |
| A restore that failed halfway could lose work. | It undoes only what it wrote. |
| Older backups with look-alike keys could not be restored at all. | Those keys are skipped and the rest restores. |
| An edited course counted deleted lessons and could show as finished. | Only current lessons count. |
| Create offered Open for a course no longer in the Library. | It reads the Library itself. |
| Private replies could be kept offline and shown to the next person on the device. | They are never cached. |
| A broken mod could stop later mods from loading. | It is set aside alone. |
| A cut-off request to the server could undo the latest change. | Refused with a reason. Bodies over 8 MB are refused too. |
| A tab that said hello twice stayed as a ghost. Stopping one room service silenced the others. | One join per socket. Each service removes only its own listeners. |
| Closing an older lesson tab undid newer work. Clearing data mid-lesson brought it back. | The lesson saves on leaving only if nothing else changed the save. |

## Found, not yet fixed

- When the account copy changed elsewhere (409), or the person is only a viewer (403), this device's edit waits forever and the Library shows nothing about it. Planned fix: keep both, saving this device's work as "(Your Copy)".
- If the reply to the first save of a course is lost, the next sign-in saves it again as a second course. Planned fix: the server returns the existing course when the same one is sent again.
- A course saved before versions were kept can have an edit that was never sent. The next sync skips it without saying so.
- Delete Account Data leaves the person's courses on the course server, and drafts and lesson places on this device.
