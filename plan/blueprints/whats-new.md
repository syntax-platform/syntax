# Blueprint: What's New

## Purpose

Syntax's changelog (DECISIONS N90): the latest update in a sheet that opens once after an update, and every update on the What's New page (`#/whats-new`), which the menu opens.

## What the person sees

A sheet titled What's New (DECISIONS N97). The newest update alone: its date ("19 December 2026"), then short groups ("Home", "Profile"), each a few points with a bold lead and one plain sentence. A lead that has a place to go is a link, which closes the sheet. At the foot, always in view: See All Updates, which closes the sheet and opens the What's New page, and Close.

The page: the title What's New, the line "Every change to Syntax, newest first.", then a timeline. Each update has its day on the left with a dot on a line joining the days (the newest a filled dot and the word Latest), and its parts in a card on the right. On a desk the day stays in view while its card scrolls; on a phone the day sits above its card. Opening the page counts as having seen the newest update. On a phone it is a bottom sheet that closes with a swipe down; on a desk a centred dialog 560 wide. Reduced motion is the shared sheet's.

## Files

| File | Why |
|---|---|
| `src/site/whatsNew/changes.ts` | The entries. Add one at the top for each update a learner would notice. |
| `src/site/whatsNew/whatsNewState.ts` | The open state (a tiny store, so the menu can open it), the seen key `syntax.whats-new.seen.v1`, and `whatsNewIsDue`. |
| `src/site/whatsNew/WhatsNew.tsx`, `whatsNew.css` | The sheet, and the styles of the sheet and the page. |
| `src/site/whatsNew/Update.tsx` | One update's parts and its day, drawn the same in the sheet and on the page. |
| `src/site/whatsNew/WhatsNewPage.tsx` | The page, loaded with its own file. Its address and phone title are in `SiteApp.tsx` and `frame/routeState.ts`. |
| `src/site/frame/SiteFrame.tsx` | Mounts it once, allowed to open by itself only on Home. |
| `src/site/frame/SiteMenu.tsx` | The What's New row, which opens the page. |

## Key lines

- `whatsNewIsDue(storage, wasHereBefore)`: false when the seen id is the newest; when nothing is seen and the device never had a lesson, it marks the newest seen and says false; a storage error says false.
- Closing marks the newest seen; a failure to save logs `whats_new.seen_not_kept`.
- The automatic open waits `OPEN_AFTER_MS` (1200) after Home mounts, and is cancelled if Home is left first.

## Tests

`whats-new.test.tsx`: due once per update and only for someone who was here before; opens after the wait, closes with Escape and stays closed; never opens by itself where it may not, and opens from a request.
