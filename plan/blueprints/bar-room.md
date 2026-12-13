# Blueprint: room in the top bar, and the mark that gives it up last

## Purpose

The owner, 2026-12-13: "It shouldn't be s/dev. It should just remove the syntax part. Whether it's dev, beta, or stable, only that rainbow word appears. And then if it gets smaller than that, it's still too small. Then that second word disappears completely. Prioritizing the right with the tab, that tab nav stuff: this should compact first."

So the top bar gives up room in a fixed order, and the mark (the word "Syntax" with the channel's rainbow word, such as "Dev") gives it up last, a word at a time, with a smooth change and never an overlap.

## What the person sees

- **At every width the bar has today, the whole mark shows.** "Dev" used to be hidden on a desk window 830px wide or less; it is back, because the measurements show there is room for it at every width down to 640. On a phone it fits at 320 now that Create is in the menu (#425).
- **The order, when the bar is short of room:**
  1. The right side and the tabs. At a desk the gaps narrow from 830px down (as before), and the Settings tabs scroll instead of pushing into Search. On a phone Search gives up its spare room, never its 44px button.
  2. The mark drops "Syntax": it fades where it stands, and the rainbow word slides into its place.
  3. Narrower still, the rainbow word fades too, and the mark is gone. It can no longer be reached by keyboard then.
- **Stable** has no rainbow word, so it goes from "Syntax" straight to nothing. It never shows a single letter, which the owner ruled out. A rainbow "Syntax" on Stable is the owner's wish for much later, not part of this.
- Room coming back plays the same steps backwards.
- Today the steps can only be reached when something adds to the bar, such as an extension's button in its place at the end of the bar. Larger browser text does not reach them on a phone, because the mark is drawn in pixels there.
- **Motion:** opacity and transform only. "Syntax" fades in 160ms; the rainbow word slides in 300ms and fades in 220ms. With reduced motion every change is instant.

## Files

| File | Why |
|---|---|
| `src/site/components/SyntaxMark.tsx` | `useMarkRoom`: decides how much of the mark fits and writes it on the mark. |
| `src/site/frame/frame.css` | The three states and their motion; the order in which the bar gives up room; "Dev" back on narrow desk windows. |
| `src/site/__tests__/syntax-mark-room.test.tsx` | The three states, growing back, and Stable. |

## How it works

- `useMarkRoom` reads the width of each word once they exist and whenever one changes (the font arriving), and the room the bar gives the mark, with one `ResizeObserver`. It never reads sizes in an animation or a scroll.
- It writes `data-room` (`all`, `second` or `none`) and `data-from` (the state before) on the mark, `--mark-shift` (how far the rainbow word moves) and the mark's `flex-basis`: the width of both words, so the mark always asks for its full room and can grow back.
- In `second`, "Syntax" leaves the row (`position: absolute`, where it stood) and fades, and the rainbow word stands at the start of the mark; an animation slides it there from its old place. It is moved by layout, not only by a transform, because Firefox does not draw letters clipped from a gradient once the box they are laid out in lies outside the mark.
- The order of giving up room is flex weights: on a phone Search's slot has the spare room and a 44px least width; at a desk the Settings tabs have a far larger weight than the mark.

## Edge cases

- A label other than Dev and Beta, such as "Create" in the Create area: the same rules, since the hook measures whatever words are there.
- The font arriving late: the words' own sizes change, the observer fires, the state is right again.
- No `ResizeObserver` (old browsers, tests): the mark stays whole, as before.
- While the rainbow word fades to nothing (220ms), it passes behind the Search button that has taken its place.

## Other ways

1. **"S Dev" as a step** (the first mockup): the owner ruled it out.
2. **Container queries in CSS alone**: a container cannot take its width from its own words, so each label's width would have to be written into CSS by hand, per font and browser. Rejected for the measured hook.
3. **Moving the rainbow word over "Syntax" with a transform only**: simplest, and right in Chromium, but Firefox does not draw it.
4. **Hiding "Dev" by window width**, as before: it hid the channel while there was room, and could not respond to what is really in the bar.

## Against the original

The mark's look, size and rainbow are unchanged; only what happens when room runs out is new. The original's header was not compared side by side.
