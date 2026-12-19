# One list of saved keys

Step 1 of [arch/PLAN.md](../arch/PLAN.md), decision N101. A part others build on: the demo and Delete Everything read it.

## What it is for

To name, once, every key Syntax saves in the browser, with what kind of thing it holds, so the demo and Delete Everything work out their lists from it instead of keeping their own. It is not a storage wrapper: each module still reads and writes its own key as today.

## Files

- `src/site/core/storage/saved.ts`: the list and three small functions.
- `src/site/core/storage/saved.test.ts`: the scan and the demo rule.
- `src/site/account/accountState.ts`: `DEMO_DEVICE_KEYS` becomes the list's learning keys; `demoKeys()` scans storage for every learning family, not one hard-coded prefix.
- `src/site/core/sync/clerkSync.ts`: `clearAllLocalAccountData` removes the learning and screen keys from the list instead of four name prefixes. Its calls that reset settings and send change events stay.

## `saved.ts`, in order

1. `type SavedGroup = 'learning' | 'settings' | 'screen' | 'device'`, each with one line:
   - **learning**: what the learner did or made. The demo puts it aside and back. Delete Everything, and a different person signing in on this device, remove it.
   - **settings**: the person's preferences. Carried through the demo. Delete Everything puts theme, sound and Sema back to the defaults through their own functions, as before; the Home arrangement is kept, as before.
   - **screen**: a screen's memory of this person (the welcome they saw). Delete Everything removes it. The demo leaves it.
   - **device**: belongs to this device or this build, not to a person (sign-in caches, Dev switches, extension safety, problem reports). Nothing here removes it.
2. `SAVED: readonly { key: string; group: SavedGroup; family?: true }[]`, grouped by `group`, each entry one line. `family: true` means the key is the start of many keys (`syntax-flow-added:`, `syntax.problem.v1.`).
3. `groupOf(key: string): SavedGroup | null`: the group of a single key or of the family it starts with. A key's `.unreadable` copies (made by `setAside`) have the group of the key.
4. `keysOf(group: SavedGroup): string[]`: the single keys of a group, in list order.
5. `storedKeysOf(group: SavedGroup): string[]`: the single keys of the group plus every key now in `localStorage` that belongs to one of its families. Reading storage can throw (blocked site data): it then returns the single keys.

## The rules

- **Never drop a learning key.** Leaving the demo refuses a copy that names a key not in the list (`leaveDemo`), and the person would be stuck in the demo. The test holds the twelve keys the demo put aside before this change and fails if any leaves the learning group.
- **The demo only grows.** Adding learning keys is safe: leaving the demo only puts back the keys its copy names.
- **The scan.** The test reads every `.ts` and `.tsx` file under `src/` except tests, finds each quoted `syntax.` text, and fails with the file and the text when it is neither a key in the list nor the start of a family. `syntax.hello`, a message name, is the one exception, written in the test with its reason.

## What changes for a person

- The demo now also puts aside the dragged course order, Community's sort and the AI lesson marks, which it used to leave changed on the person's own device.
- Delete Everything, and a different person signing in on this device, now also remove the Create drafts, the dragged course order, the list of courses taken out of the Library, "has had a course", the AI lesson marks and the old flow marks. Before, those were left for the next person.
- Nothing else. No key is renamed and no stored value changes.

## Groups, decided key by key

- learning: `syntax.site.extensions.v1`, `syntax.site.progress.v1`, `syntax.lesson.loop.v1`, `syntax.lesson-activity.v1`, `syntax.home.recency.v1`, `syntax.site.library-left.v1`, `syntax.installed.order.v1`, `syntax.create.drafts.v1`, `syntax.library.order.v1`, `syntax.library.community-order.v1`, `syntax.library.last-count.v1`, `syntax.search.recent.v1`, `syntax.profile.v1`, `syntax.site.had-course.v1`, `syntax.v3.aiPreviewed.v1`, `syntax.v3.aiFeedback.v1`, family `syntax-flow-added:`.
- settings: `syntax.site.prefs.v1`, `syntax.site.sound.v1`, `syntax.color-mode.v1`, `syntax.home.layout.v1`.
- screen: `syntax.welcome.entry.v1`, `syntax.welcome.return.v1` (Delete Everything removed every `syntax.welcome` key before; kept so; `syntax.welcome.tab.v1` lives in the tab's own session storage and is a device key).
- device: every other key, listed.

## Tested by

- The scan, and the twelve old demo keys (above).
- `groupOf` on a single key, a family member, an `.unreadable` copy and an unknown key.
- The demo: start it with each learning key set, leave it, and find each back as it was; an older copy that names only the twelve old keys is still accepted.
- Delete Everything removes a Create draft and a family member and keeps a device key.
- The existing account, demo and sync tests pass unchanged.

## Other ways it could have been written

- **A storage wrapper** that every module calls (`saved.get('progress')`). It would also own reading and writing, but it means touching about fifty files, several of them screens being remade this week, for the same three lists. Later, if a module needs it.
- **Keep the three lists and add a test that they agree.** Still three places to edit, and the test would have to know the rules anyway.
- **Group by name prefix** (`syntax.site.*` is learning). The names were never chosen for that: `syntax.site.prefs.v1` is a setting and `syntax.library.order.v1` sits beside it.

## The original

The original app has no demo and no Delete Everything of this kind, so there is nothing to match. The demo's own behaviour (N47, the account states in `accountState.ts`) is kept, with more of the person's data protected.
