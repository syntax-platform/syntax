# Blueprint: tabs

## Purpose

Every row of tabs on the website: the desk bar, the phone bar, and every outlined capsule (Profile, Settings, Community, the Library's progress, the switches on cards). One raised pill, one way of moving it, and one way for the lesson tab to come and go.

It is not routing. Which tab an address belongs to stays in `frame/mainTabs.ts`, and what a press does before the page has changed stays in `frame/tabIntent.ts`.

The owner, 2026-12-19: "making [tab nav] an extremely good library to use, way less buggy. Like when you go in a course, on a lesson or course, and then you go back, it shouldn't wait for you to click the X button. It should automatically just retract."

## What the person sees

- The same look as before: a raised pill in an outlined capsule, the same sizes, counts and overflow arrows.
- A press moves the pill in 280 ms from where it is seen, on a curve that covers most of the way in the first 100 ms and settles without passing its place. It keeps its width on the way: it never stretches. Pressing again in the middle of a move turns it from that very point.
- No seam ever shows in the pill or the desk bar's outline, on a plain page or on the Dev and Beta sky, at rest or moving.
- On a phone the pill sets off as the finger lands, before the page has any work to do. The finger can slide along the bar: the pill follows, and letting go picks the tab under it. Sliding off the bar, up or down, picks nothing.
- The tab's picture melts from outline to solid, and the solid one lands with a small spring.
- The new page comes in from its side already half seen, so no empty page flashes between two tabs, and nothing it does can change the bar's size.
- In a course, its tab is at the end of the desk bar. Leave it in any way (a tab, Back, the browser's Back, any other page) and it slides shut by itself while the capsule closes with it. There is no X, and nothing is left behind.
- Going straight from one course to another turns the tab into the new one: the names cross-fade while the capsule and the pill change length in one motion.
- On a phone there is no lesson tab: the top bar names the course, and the tab it belongs to is lit. The lesson bubble above the phone's bar is gone, because it only existed after leaving.
- With reduced motion everything changes at once.

## Files

| File | Why |
|---|---|
| `src/site/ui/tabs/Tabs.tsx` | `Tabs`, the row, and `Tab`, a link or a button in it. |
| `src/site/ui/tabs/Plate.tsx` | The rounded shape that can change width without being stretched, drawn as one shape at rest. The pill and the desk bar's outline are plates. |
| `src/site/ui/tabs/glide.ts` | All the motion: one duration, one curve. |
| `src/site/frame/usePressedTab.ts` | The touch of both bars: the tab under the finger or mouse is held, and picked when it lifts. |
| `src/site/ui/tabs/usePassingTabs.ts` | Tabs at the end of a bar that are only there while you are somewhere. |
| `src/site/ui/tabs/CapsuleControl.tsx`, `CapsuleArrows.tsx` | The segmented control and its overflow arrows, moved from `components/capsule/`. Same props. |
| `src/site/ui/tabs/tabs.css` | The look, from `capsule.css`. |
| `src/site/frame/lessonTab.ts` | `useLessonTab`: the course you are in, read from the address, and the tab it belongs to. |
| `src/site/__tests__/tabs.test.tsx`, `scripts/check-tabs.mjs` | The tests. |

Deleted: `frame/useCourseTab.ts` (the outline's own timer), `frame/tabKeys.ts` (now in `Tabs`), `frame/openLesson.ts` (the saved "open lesson", its X, its way back, its log lines) and the phone's lesson bubble. An old `syntax.frame.open-lesson.v1` on a device is never read. Lesson progress was never in it.

Two leftovers, each for one reason: `components/capsule/CapsuleControl.tsx` is one line that passes the name on, until the pages that import it have moved; `components/capsule/useSlidingPill.ts` with `slidingPill.css` is the old measured pill, used only by `SiteMenu.tsx`, which was being changed by someone else. Both go when those files can be touched.

## Exports

- `Tabs({ active: string | null, as?: 'div' | 'nav', rowRef?, pillTestId?, ...html })`
- `Tab({ value, href?, onPick, disabled?, ...html })`. With `href` it is a real link, and a press with a modifier key is the browser's.
- `CapsuleControl`, `CapsuleChoice`, `CapsuleControlProps`, `CapsuleSize`: unchanged.
- `Plate(span props)`. Its colours are `--plate-bg`, `--plate-line`, `--plate-shadow` and `--plate-radius`.
- `usePassingTabs<T extends { id }>(here: T | null, outline): { tabs: { tab: T, leaving }[], slotRef }`. Every tab in `tabs` is drawn, in that order, as the only children of the slot, each with an `sx-tab-window` child around its words; a leaving one is drawn `inert` with `data-leaving`.
- `useLessonTab(route, origin): { id, path, name, hue?, parent } | null`

## Key lines

- **At rest nothing is measured.** Every `Tab` holds a plate that fills it, and only the active tab's shows. So the browser's own layout keeps the pill under its word through a resize, a zoom, a late font, a hidden page or a new tab beside it. There is no size observer, no "ready" flag and no first position to get wrong.
- **A move is played in from the past.** When `active` changes, the new tab's pill is already in place. `movePill` reads where the old one is seen at that moment, even mid-move, stops it, and plays the new one from there with the Web Animations API. A pill has one move at a time.
- **One shape, so no seams.** A plate is drawn as one rounded shape (`::before`). A pill whose width changes by 15% or less (the phone's equal tabs always; Home and Library on a desk) moves whole, by one `translateX` and `scaleX`, so nothing can part on the way. Only a move that changes the width more (a pill going to a lesson tab, the outline following one) shows the plate's three parts instead, a middle and two round ends that meet edge to edge and never lie over each other: the ends slide and only the middle is scaled, so the round ends keep their shape. The parts give way to the one shape again when that move ends. The shadow is cast by the whole plate (`filter: drop-shadow`), never by a part. Only `transform` and `opacity` change (N41), so the browser runs it apart from the page's work, and it stays smooth while a page is built.
- **Why the parts never overlap (N152).** They used to lie 1px over each other. On the Dev and Beta sky the pill and the outline are see-through, so that pixel was drawn twice and showed as a line; on a phone the pill's thin outline showed it as dots. Cutting each part's shadow exactly at its edge leaves a dark hairline instead, because the cut and the edge land on different pixels, which is why the shadow belongs to the whole plate.
- **No elastic stretch (N152).** For a while the pill's front edge led and its back edge caught up over 340 ms. On a phone it widened by a fifth and was still catching up at 300 ms; the owner felt it as slow and "stretching like a worm". Atsumaru's bar, the owner's reference, has no moving shape at all: its picture turns solid at once. We keep the pill, but it moves as one quick shape.
- **The finger, not the click.** A click comes after the finger lifts, and the page it opens is built in one go, so a pill that waited for it stood still first. `usePressedTab` holds the tab from `pointerdown`, on the phone bar and the desk bar alike (N134: on a desk the pill used to wait about half a second for the next page at 4x slowdown); the browser then runs the pill by itself while the page is built. The tab boxes are read once at the press, and the move and the lift are heard on the window, not by capturing the pointer, so a quick flick that leaves the bar still counts as leaving it (Safari on iOS 18 lost that lift and opened the tab). The click that follows a press of ours is swallowed only when it came from a pointer (`detail > 0`), with no clock, so a keyboard, a screen reader and a press with a modifier key go through the tab as before.
- **A course lights the tab it was opened from** (`parent`, from the course's way back): Home for a course opened on Home, the Library for one opened there or on a fresh load, and none for one opened from Community, Settings or Profile. It used to light the Library always, so a course opened from Community showed the Library as where you were.
- **Melting is a transition, not an entrance.** An entrance on the tab's picture would play again when the page has arrived (loading.md).
- **The page is clipped at the screen's sides** (`.sx-site-root`). Sliding in from the side, it used to make a phone's whole screen wider for a moment, and the fixed bar with it.
- **Beside the tabs** is a place for an extension (`frame.phone-nav.end@1`). It takes its own width, up to two fifths of the row, and the tabs share the rest. One that draws nothing or has stopped working leaves no gap.
- **Words are above the pill.** A tab makes no layer of its own, so a pill passing under a neighbour is under its word too. The press feedback is on the word, not the tab, so a press does not move the place the pill lands.
- **Only our moves.** Every move is marked `sx-tab`, so stopping one never cancels a word's own colour change or press.
- **Passing tabs.** They stand in a slot at the end of the row. One on its way out leaves the row and stands at the slot's start, where it was, so the capsule has its final width at once. Before anything moves, the hook reads where each window and the bar's end are seen. The outline glides from that end to the new one. The tab coming in opens from where the end is seen (from nothing, or from its own place if it was on its way out); every tab going closes to the end of the one coming in, or to nothing, while its words fade. So the words, the outline and the pill end in the same place on every frame. A tab is taken away when its own latest move ends or is cut short, and never while it is the one you are in.

## Edge cases

| What | What happens |
|---|---|
| Fast presses, a press mid-move, browser Back straight after | Each move starts from what is on the screen. |
| A pill on its way out comes back | It starts from where it is seen and how strongly it shows. |
| A second finger, a call or another app in the middle of a press | The first finger goes on; a press that is taken away picks nothing. |
| On no tab (Profile, Settings) | The pill fades out, or in, where it is. From a lesson tab that is closing, its right end goes with the tab's and it fades, so it never stands past the bar. |
| Opened or reloaded on a course | The lesson tab is simply there. |
| Course to course, and back and forth fast | One tab turns into the other; any number on their way out close to the end of the one coming in, and each is taken away when its move ends. |
| A closing slide cut short (stopped, finished early) | The tab is taken away all the same. Only a reopened tab stays. |
| Keyboard focus on a tab that goes | Focus moves to the tab you are on, in the same bar, and the arrows go on working. |
| The window changes width, zoom changes, a font arrives, in the middle of a move | Every move ends at once where everything now belongs. A change of height alone (a phone's address bar) changes nothing. |
| The page the tabs are on is hidden | The shapes have no width, so nothing moves; they are right when it shows. |
| No Web Animations, or reduced motion | Everything changes at once, and a tab that goes is gone at once. |
| A tab narrower than its two round ends | The ends move and there is no middle to scale. |
| A link tab that is turned off, a press already handled, a middle or modified press | It goes nowhere, or the browser does what it does. The arrows skip a turned-off tab. |
| A right-to-left page | Left moves on. |
| High contrast | The pill is drawn as a 2px line in the system's highlight colour. |
| Touch | A tab answers the first touch, with no wait for a double-tap zoom. |

## Depends on

React and the tokens. `frame/`, the website's pages and `ui/activity` may use it. It knows nothing of routes or courses.

## Tests

- `tabs.test.tsx`: where the pill is, where a move starts, a pill of nearly the same width moving whole, one move at a time, a pill coming back mid-fade, only our moves stopped, moves ended by a change of width and not of height, reduced motion, modifier and other-button presses, a turned-off link, arrows with Home and End and right to left; passing tabs opening, closing, cut short, turning back, going from one to another, and focus kept in the bar.
- `pressed-tab.test.tsx`: the press, the slide, letting go off the bar, a press taken away, a second finger, keyboard and modifier keys.
- `tabbar`, `home-tabbar`, `f4-nav-profile-logs`, `tab-switch`: the lesson tab in the app goes by itself.
- `scripts/check-tabs.mjs`: Chrome, on every frame, in 18 ways (with course to course, focus on the lesson tab when Back is pressed, and high contrast) of using the tabs. It fails when the pill is under the wrong tab, jumps farther than the curve allows, leaves the bar, has a round end changed by more than 15%, is off its tab at rest, when the outline and the lesson tab part by a pixel, or when a tab's scroll position is lost.

## Other ways

1. **framer-motion's shared layout (`layoutId`)**, as in the first version of the bar. It moves the pill from JavaScript on every frame, so it stutters exactly when a page is being built; it arrives after the first paint; and it measures against the page, so a bar that sticks while the page scrolls, and a page that is sliding in, need special settings to come out right. Closing the capsule would have needed every word in it to be corrected on every frame.
2. **One pill in the row, measured and moved**, as until now. Every way a size can change must be noticed and measured again, and each one missed was a bug.
3. **CSS anchor positioning.** It would keep the pill on its tab without measuring, but moving it animates `left` and `width`, not `transform`, and browsers without it would need a second way.
4. **Scaling one rounded shape.** Less markup, but the round ends squash when a tab and the next differ in width.

## Against the original

The original has no such bar. The look is the one the owner likes, and is compared with the branch before this change.

From the reference site named by the owner only an idea was taken, by looking at it running: its bar is drawn from the address alone, so nothing stays behind after leaving. No code, styles or text came from it.
