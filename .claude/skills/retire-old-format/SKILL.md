---
name: retire-old-format
description: Retire something Syntax still accepts in an old form (an address, a saved setting, an API or MCP request shape, an MCP tool, an AI connection format) with an announced, fixed cut-off date, then delete it once the date has passed. Use for any change that stops Syntax accepting an old thing, and when retiring.test.tsx fails because a cut-off date has passed.
---

# Retire an old format

Syntax never lets old code drag on. Everything it stops accepting is announced, shown to people, switched off by its date, and then deleted. The full page is [docs/running/old-formats.md](../../../docs/running/old-formats.md).

## When this applies

Any change after which Syntax will no longer accept something it accepts today:

- an address or link shape;
- a browser key or setting that an earlier build saved;
- an API request or answer shape;
- an MCP tool or argument;
- an AI connection or token format.

Never use it for learning progress or course files. Every older shape of those is read forever. A learning key in `src/site/core/storage/saved.ts` can't be marked `retiring`.

If nobody outside Syntax's own code can hold the old thing yet, delete it outright and skip the steps.

## Steps

1. **Write only the new.** Change every place that writes the old shape so it writes the new one. Search for every writer: links Syntax builds, the Community website, the AI card, the server's answers.
2. **Add an entry** to `packages/course/src/retiring.ts` with:
   - `title`
   - `change`: what changes, without the date
   - `step`: the one step to take
   - `announced`: today
   - `cutOff`: fixed. One month by default, three months when an outside AI or program depends on it, never more than six.
   - `after`: what people are told after the cut-off
   - `upgrade`: where the code is
3. **Upgrade until the date.** Where the old thing is read, upgrade it to the new one while `isCut(RETIRING[id])` is false. From the cut-off, stop: refuse it or ignore it.
   - **Browser:** call `tellRetired(id)` from `src/site/core/retiring.ts` so the person is told once.
   - **Server route:** start it with `oldWayIn(c, id)` from `server/src/retiring.ts`. It adds the `Deprecation` and `Sunset` headers before the date and refuses with 410 after it.
   - **Browser key:** mark its line in `saved.ts` with `retiring: '<id>'`.
4. **Nothing else to wire.** The Home card and What's New's **Changing Soon** read the list by themselves.
5. **Test** the upgrade before the cut-off and the refusal from it, passing `now` rather than waiting for the date.
6. **Update the table** under "Now" in `docs/running/old-formats.md`.

## On the date

Nothing needs doing on the day: the date switches the old thing off. From the cut-off, `src/site/__tests__/retiring.test.tsx` fails. The next pull request deletes:

- the code that reads the old thing;
- its `oldWayIn` or `tellRetired` call;
- its tests;
- its entry in `retiring.ts`;
- its row in the docs table.

A browser key stays named in `saved.ts` without `retiring`, so an older browser's copy is never mistaken for something else. Never move a cut-off date to make the test pass.
