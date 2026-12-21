---
title: Retiring Old Formats
description: How Syntax stops accepting an old address, saved setting or connection: announced, shown, switched off on a fixed date, then deleted.
---

Sometimes Syntax stops accepting an old way of doing something: an old address, a setting an earlier build saved, an older request shape, an MCP tool or a kind of AI connection. Old code is never left to drag on. Each one goes through four steps, and the date decides when.

1. **Announce.** Add an entry to `packages/course/src/retiring.ts` with a fixed cut-off date.
2. **Warn.** Until that date, everyone sees it:
   - Home shows one calm card at the top saying what changes, the exact date and the one step to take. Several entries share the same card. Closing the card is remembered until the list changes.
   - What's New, on every channel, lists it under **Changing Soon**.
   - A server answer that used the old way carries the standard `Deprecation` (RFC 9745) and `Sunset` (RFC 8594) headers.
   - Until the cut-off, the old thing still works and is upgraded where it can be.
3. **Cut off on the date.** The date itself is the switch, and nobody has to do anything on the day. From 00:00 UTC on the cut-off:
   - the server refuses the old way with a plain message and the next step (`oldWayIn` in `server/src/retiring.ts`);
   - the browser stops upgrading it, and tells the person once what to do.
4. **Delete.** From the cut-off, `src/site/__tests__/retiring.test.tsx` fails until a pull request deletes the code that reads the old thing and its entry. There is no way to keep an entry past its date.

## How long

- **One month** by default.
- **Three months** when an outside AI or another program depends on it, such as an MCP tool or a connection format.
- **Never longer than six months.** A test checks this.

Stable had no real users when this began, so the first entry got one month.

## What never retires

Learning progress and course files. Every older shape of those is read forever (`src/site/core/storage/saved.ts`, `packages/course/src/upgrade.ts`). In `saved.ts` a key that is being retired is marked `retiring`; marking a learning key that way is a type error, and a test checks it too.

## Now

| Entry | What changes | Announced | Cut off |
|---|---|---|---|
| `older-channel-key` | The Beta choice the first Beta build saved under `syntax.channel.preferred.v1` moves to `syntax.channel-preference.v1` at start-up. From the cut-off the old key is only deleted. | 2026-12-21 | 2027-01-21 |

Old `#/` addresses were removed outright on 2026-12-21. Syntax had no real users yet, so there was nothing to announce.

## AI connections that stopped working

This isn't retiring a format, just clearing data that can't be used. An AI connection with no token left that still works can never be used again: its AI has to connect again whatever happens. Once a connection like that has also gone unused for 14 days, the server removes it (`removeDeadConnections` in `server/src/oauth.ts`, every hour) and logs `connection.removed_dead`. For 14 days afterwards, the **Your AI** screen says the AI was removed and offers **Connect Again** or **Dismiss**.

The skill `retire-old-format` has the same steps for an agent.
