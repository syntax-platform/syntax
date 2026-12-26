---
name: make-it-faster
description: Find why something in Syntax is slow and prove the fix with numbers from before and after. Use for lag, jank, slow page changes, stutter while scrolling or dragging, a slow first load, a growing download, or when the Speed check on a pull request says slower.
---

# Make it faster

No fix without a number before and a number after, from the same computer in the same run. Never make something faster by
taking away a feature, a movement or a look.

1. **Build both.** `npx vite build --outDir <folder>/before` on `main`, the same to `<folder>/now` on your branch. A dev
   server is not what learners run, so its times say nothing.
2. **Measure in turns.** The owner's phone is an iPhone XR, and this is its shape:

   ```sh
   node scripts/measure.mjs --phone --slowed 6 --runs 3 --only movements --dist <folder>/now --against <folder>/before
   ```

   `--only` takes `load`, `movements`, `scroll`, `lesson`, `first`, `rest` and `memory`; without `--phone` it is a desk. Run
   nothing else meanwhile. Compare only numbers from one run: other agents' work on this computer can double them.
   Memory is cleared before each movement, outside its time. `clearing` is what Chrome still cleared during it, a part of
   `busy`, and `MB left to clear` the rubbish it left: more of that is a cost too, which some later movement pays.
   Commits and kilobytes barely move by chance. Milliseconds do, so trust a change only when it comes back.
3. **Find the cause.** `--trace "Home to Library"` saves a trace of that movement. See which of `script`, `style` and
   `layout` is large, then which code or rule asked for it. For names you can read, trace a build made with
   `--minify false`. Test a guess by taking the suspect out of a scratch build: if the number stays, it was not that.
4. **Fix the largest cause first**, then measure again. If nothing moved, take the change back out.
5. **Prove it looks the same.** Compare pictures of both builds, phone and desk, light and dark, at rest and moving.
6. **Report** the cause, the two numbers and what you could not check. Chrome on a slowed computer is not Safari on a phone:
   say so, and use [test-syntax-phone](../test-syntax-phone/SKILL.md) for that.

## Where it has been before

- **A page shown again was styled and laid out from nothing.** `display: none` throws both away. A kept page uses
  `content-visibility: hidden` instead (`src/site/pages/`).
- **A field outside any form was focused.** The browser looks through every field on the page for the next one, and lays out
  the pages kept out of sight to do it. Put the field in a `<form>` of its own.
- **A size was asked for while something closed** (`ui/sheet/`), which styled the whole page once more for nothing.
- **One attribute restyled the whole document.** `:has()` and `> *` high up the page make the browser check everything under
  them. Put an attribute on the element that changes.
- **Reading a size after changing the page** (`offsetWidth`, `getBoundingClientRect`) lays it out there and then. Read
  first, change after, or ask when idle.
- **React for every frame of a drag.** Keep what moves in a ref and write it to the element; render when it settles.
- **An animated layer far larger than the window** is all drawn and kept. Cut it to what can be seen.
- **Lists and pictures out of sight** should cost nothing: draw them when they come near, and stop what moves in them.
