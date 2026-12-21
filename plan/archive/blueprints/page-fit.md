# Pages that fit the window

One rule for every screen that can fit in the window: it does, at its best size, and past that it scrolls. Decisions: N171, and N173 for the Library's covers. Home is the model (`home-board.md`, N87, N117).

## What was wrong

The owner: "why can I scroll on my library page when it could fit all on my page, with nothing clipping, just a small bit of resizing? ... like in Sign In, why is it scrolling?"

Measured on `feat/trunk-unified` (82e58466e), Chrome:

- **Library with one shelf** (three courses in Continue) at 1280x720: 743 pixels in a 720 window. It scrolled 23 pixels, all of it the frame's margins (32 above, 48 below) that Home does not have (24 and 24).
- **Create Account** at 1280x800: the column is 862 pixels (Dev, with its extra "Testing signing in?" line) or 794 (a real build) for 800. The 72 pixels above and 32 below and the 24 between parts stayed the same in every window, so a short window scrolled for want of spacing it did not need.
- **Create Account** on a 390x844 phone: 936 for 844, for the same reason.

What already fits and is not changed: Home at every size `scripts/check-home-fits.mjs` checks; Sign In at 1440x900, 1280x720 and 390x844; the three welcome steps at 1280x720 and 390x844; the empty Library; Page Not Found.

## The rule

1. **A page that can fit is drawn for the window.** Its outer spacing is the least that still looks calm, and it is centred with `safe center`, so it sits in the middle when there is room and starts at the top, uncut, when there is not.
2. **Space gives way first, never words or controls.** A margin or gap that should shrink in a short window is one `clamp(least, share of the window's height, best)`: the best size in a tall window, the least in a short one, in `dvh` so a phone's browser bars are counted. Pictures give way only where a page holds a known amount (Home's Board, the Sign In picture beside the form, which is the window's height).
3. **Past the least, the page scrolls** as an ordinary page. Nothing is hidden to make a page fit (`overflow: hidden` is never the way), nothing scrolls sideways, and no script measures the page to size it.

A page whose content grows without end (a Library past its least cover size, Community, Settings, What's New, a course) is a page that scrolls; rule 2 still keeps its spacing calm, and it is not squeezed to fit.

## Where it applies

| Screen | How it fits | Least size it fits at |
|---|---|---|
| Home | its own Board (`home-board.md`), unchanged | as `check-home-fits.mjs` |
| Library | the frame's margins are Home's: 24 above and below on a desk; short sections share a shelf, and the covers shrink to fit the window's height for that many shelves and rows (N173) | the States "Library: Full" (three sections on two shelves): 1440x900 and 1280x720, covers no smaller than 120 pixels (136 on a phone) |
| Sign In, Create Account | the column's spacing follows the window | Create Account, a real build: 1280x780 and 390x844; Sign In: 375x667 |
| Welcome steps, Page Not Found, the empty Library | already fit; nothing to change | 1280x720, 390x844 |
| Profile | not changed (the owner wants it exactly as it is) | |

## Files

- `src/site/frame/SiteFrame.tsx`: the main column's class names. `/library` gets `sx-site-main sx-site-main-fit`, beside Home's `sx-site-main-home`. The class follows the route, not the page, because Home, the Library and Profile stay mounted side by side (`KeepAlivePane`), so a page's own class would reach the others.
- `src/site/frame/frame.css`: `.sx-site-main-fit`, from 640 wide: `padding-block` of `--sx-space-6`. On a phone the frame's own margins stay, because the bottom one is the tab bar's room.
- `src/site/welcome/welcome.css`: `.sx-wel` and `.sx-wel-column`. The space above is `clamp(60px, 7dvh, 72px)` (60 keeps the Back to Landing link, 12 to 56 from the top, clear of the name under it), below `clamp(16px, 3dvh, 32px)`, between the parts `clamp(12px, 2.3dvh, 24px)`. The shares are chosen so Create Account fits a 390x844 phone. In a 900 window they are 63, 27 and 21; on a desk the column is centred, so only the gaps show, 3 pixels closer than before.
- `src/site/library/yours.ts`: `packShelves` puts sections side by side, trying every way to cut them and keeping the fewest rows, then the fewest shelves, then the evenest.
- `src/site/library/YoursView.tsx`: passes the counts to CSS (`--library-columns`, `--library-shelves`, `--library-rows`, `--library-widest`).
- `src/site/library/library.css`: `.sx-library-groups` is a size container. The cover is `min(by width, max(by height, least))`, where by width is from `100cqi` and the columns, and by height is from `100dvh` less what sits above (`--library-above`), the section heads and gaps, over the rows. When even the least size cannot fit, one `clamp()` turns the height limit off, so the covers stay whole and the page scrolls.
- `src/site/home/`: not changed.

## Key lines and edges

- The class is chosen in the one place that already chooses Home's and a lesson's, so there is one list of how the main column is shaped.
- `safe center` is already on the desk sign-in column; the phone column is at the top, as before.
- The Library's covers give way to the window's height, knowing how many shelves and rows there are (N173). This replaces the first version, which kept the covers' size because a height cap that does not know the count shrinks one shelf that already fits and still cannot fit three.
- The States "Library: Full" was 1234 pixels in a 900 window; with sections sharing shelves and covers of 171 pixels it is 900. At 1280x720 the covers are 120. On a 390x844 phone the least size cannot fit, so the covers stay whole (161) and the page scrolls.
- Reduced motion, sound and keyboard: nothing moves or is pressed differently.
- Widths: nothing here changes a width, so nothing can scroll sideways.

## Other ways, and why not

- **Shrink everything by one unit of the window's height, as Home's Board does.** Right for Home, whose content is fixed. On a list it would make every cover smaller as the list grows, which is the squashing the owner rejected.
- **Measure the page in a script and shrink until it fits.** It reads layout on every resize, can loop, and is a second way to size a page.
- **Elastic margins on every page.** It would move Profile, which the owner wants kept exactly, and gains nothing on pages that scroll anyway.
- **A large Continue row above the rest.** It could never fit with other shelves; Last Played is a pill on its cover instead.

## Against the original

The original has no Library of this shape and its sign-in screen was Clerk's own; there is nothing tuned there to match. Home is unchanged and is checked as before.

## Proof

- `npx tsc -b`, `npm test` (the frame's class: `site-main-fit.test.tsx`).
- In Chrome, the page's height against the window and its width against the window's: Library (one shelf; the States "Library: Full"), Sign In and Create Account, Home, at 1440x900, 1280x800, 1280x720 and 390x844, light and dark. Numbers in the pull request.
- `scripts/check-home-fits.mjs` for Home.
