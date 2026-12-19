# Blueprint: What's New

## Purpose

Syntax's changelog in a sheet (DECISIONS N90): opens once after an update, and from the menu at any time.

## What the person sees

A sheet titled What's New (DECISIONS N97). The newest update alone: its date ("19 December 2026"), then short groups ("Home", "Profile"), each a few points with a bold lead and one plain sentence. A lead that has a place to go is a link, which closes the sheet. At the foot, always in view: See All Updates, which shows the older ones and scrolls to them, and Close. On a phone it is a bottom sheet that closes with a swipe down; on a desk a centred dialog 560 wide. Reduced motion is the shared sheet's.

## Files

| File | Why |
|---|---|
| `src/site/whatsNew/changes.ts` | The entries. Add one at the top for each update a learner would notice. |
| `src/site/whatsNew/whatsNewState.ts` | The open state (a tiny store, so the menu can open it), the seen key `syntax.whats-new.seen.v1`, and `whatsNewIsDue`. |
| `src/site/whatsNew/WhatsNew.tsx`, `whatsNew.css` | The sheet and its entries. |
| `src/site/frame/SiteFrame.tsx` | Mounts it once, allowed to open by itself only on Home. |
| `src/site/frame/SiteMenu.tsx` | The What's New row. |

## Key lines

- `whatsNewIsDue(storage, wasHereBefore)`: false when the seen id is the newest; when nothing is seen and the device never had a lesson, it marks the newest seen and says false; a storage error says false.
- Closing marks the newest seen; a failure to save logs `whats_new.seen_not_kept`.
- The automatic open waits `OPEN_AFTER_MS` (1200) after Home mounts, and is cancelled if Home is left first.

## Tests

`whats-new.test.tsx`: due once per update and only for someone who was here before; opens after the wait, closes with Escape and stays closed; never opens by itself where it may not, and opens from a request.
