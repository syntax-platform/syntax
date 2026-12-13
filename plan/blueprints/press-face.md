# Blueprint: PressFace, a large raised link

## Purpose

One large raised link, such as a course tile or Home's lead card. Its side stays still. Under a mouse a tile lifts a hair and a big card leans toward the pointer; held down, either sinks and tips toward the finger, and light shows what the face did. The owner asked for this on 2026-12-13, and [home-fit.md](../design/screens/home-fit.md), section 2, says how it should look and feel.

It is not a button: `Key` stays the one main button of a lesson and of a course page. It does not draw anything inside the face (the picture, the words or the colour). Those belong to whoever uses it.

## What the person sees

- **At rest:** a face standing on a side 6px deep, in the user's colours.
- **Two feels, one per use** (`feel`), chosen by the owner after trying three with their own mouse (2026-12-13):
  - **`ready`** (the default, for tiles): a resting mouse lifts the face 0.8px and makes it glint. Nothing leans.
  - **`lean`** (for a big card): a resting mouse is a finger on the face. The middle goes in 1.5px, the edge nearest the pointer more, the edge across from it stays, so nothing rises. A face wider than 260px goes in less, in proportion. It follows the pointer closely, with no bounce, and a fast sweep (1.5px a millisecond or faster) goes in half as far until the pointer stops.
- **Held down (both):** the face sinks 3px and tips toward the finger, the near edge up to 1.6px further (less on a wide face) and the far edge as much less. Nothing rises or goes past the side. Sliding the finger moves the tip with a little weight. On a leaning card the lean turns into the held tip as one movement, and back on release.
- **Light:** one slope across the face, dark where it has gone in and light where it turns to the lamp. It is never a spot on the cursor. A soft slanted glint slides the other way. A name made with `PressName` is underlined, and where the glint crosses it, its letters and the line go fully bright.
- **Enter and Space** press the middle, level.
- **Keyboard:** a focus ring, and the name is underlined.
- **Touch:** no resting finger. The tip starts where the finger lands.
- **Reduced motion:** nothing leans, lifts or tips, the press is instant, and the name keeps its colour.
- **`aria-disabled`:** it does not move, and still passes its events on.

## Files

| File | Why |
|---|---|
| `src/site/ui/key/PressFace.tsx` | `PressFace` and `PressName`. |
| `src/site/ui/key/pressFace.css` | The side, the face, the shade, the glint and the name. |
| `src/site/ui/key/pressGrain.png` | A 128px tile of plain random noise, made for this, which masks the shade so the eye sees no rings. |
| `src/site/ui/key/index.ts` | Exports both. |
| `src/site/__tests__/press-face.test.tsx` | The tests below. |
| `src/site/core/dev/UiKitPage.tsx` | A section showing three tiles and a quiet tile, so the part can be tried at `#/dev/ui`. |
| `src/site/ui/README.md` | One line in the `key/` entry. |

## Exports

- `PressFace(props: PressFaceProps)`, where `PressFaceProps` is `AnchorHTMLAttributes<HTMLAnchorElement>` plus `ref` and `feel?: PressFeel` (`'ready'` by default). It renders `<a class="sx-press …">` holding `<span class="sx-press-face">` (the children, the shade and the glint).
- `type PressFeel = 'lean' | 'ready'`.
- `PressName({ children: string })`. Use it only inside a `PressFace`. Outside one, it renders the words with no glint.

What the user sets, as CSS custom properties on the link or around it:

| Property | Meaning | Default |
|---|---|---|
| `--press-face` | the face's colour | none |
| `--press-side` | the side's colour | none |
| `--press-shade` | how strong the dark is, 0 to 1 | 1 |
| `--press-lit` | how strong the light and the glint are, 0 to 1 | 1 |
| `--press-name-rest` | the name's colour under the pointer | 88% white |
| `--press-name-glint` | the name's colour where the glint is | white |
| `--press-text-left` | how far the name starts from the face's left edge | 0 |

The user also gives the link its size and `border-radius`. The face and the side inherit the radius.

## Order inside `PressFace.tsx`

1. `PressFeel` and the depths, with the owner's rulings: `REST`, `LEAN`, `LIFT`, `PRESS_SINK`, `PRESS_TIP`, `CALM_FROM`.
2. The sweep: `DRIFT`, `SWEEP`, `SMOOTH`, `SETTLE`, `LIGHTEST`.
3. The springs: `WEIGHT`, `FOLLOW`, `PRESS`, `EASE`.
4. `Light` and `LightContext`.
5. `PressFace`, then `SHADE_SIZE`, `PressName` and `Glinting`.

## Key lines

- **Springs, not state.** `x` and `y` give the pointer's place on the face, from -0.5 to 0.5, following closely. `heavyX` and `heavyY` are the same place with some weight (`WEIGHT`), for the held tip. `resting` is 1 while a mouse is over the face, `pressed` is 1 while it is held down, and `depth` runs from 1 down to 0.5 for a sweep. All are framer-motion springs. The face's `transform` is one `useTransform` of them, so React never renders as the pointer moves.
- **One pose.** `pose()` gives how far the face sinks, how far its near edge goes in further (`tip`), and where the finger is. Held: `sink = PRESS_SINK * pressed`, `tip = PRESS_TIP * calm * pressed`, at the heavy place. `ready` adds `-LIFT * resting * (1 - pressed)`. `lean` adds `REST * calm * lean` and `LEAN * calm * lean`, where `lean = resting * depth * (1 - pressed)`, and its finger is the close place mixed toward the heavy one by `pressed`. So leaning and held are one sum that moves smoothly from one to the other.
- **The transform.**
  - The near edge goes in, and the far corner stays where it was.
  - `translateY` is the depth.
  - Leaning left or right is a `skewY`.
  - Leaning toward or away from us is a `scaleY`.
  - A small `perspective` with `rotateX` and `rotateY` turns the pressed corner away from us.
  - In a corner the two leans share one amount, so the opposite corner never rises.
- **Measured once.** The box is read with `getBoundingClientRect` on `pointerenter`, in page coordinates. Each move then uses `pageX` and `pageY` only, so moving and scrolling read no layout (N41).
- **The sweep.**
  - Each move works out the pointer's speed in pixels a millisecond, smoothed with a time constant of `SMOOTH`.
  - At `DRIFT` and below, `depth` aims at 1. At `SWEEP` and above, it aims at `LIGHTEST`. In between, the aim is linear.
  - `SETTLE` milliseconds after the last move, the aim goes back to 1.
  - `depth` is a spring, so the face never jumps.
- **The shade.**
  - A radial gradient, `SHADE_SIZE` (3.2) times the face, moved by `x * 150 / 3.2` percent. That puts its middle beyond the pointer, so the face shows a slope.
  - Its opacity is `leaning * (1 - pressed) + min(1, pressed * (0.25 + slope))`, where `slope` is how far the finger is from the middle and `leaning` is `resting * depth * (0.3 + 0.7 * slope)` on a leaning card and 0 on a tile.
- **The glint.** A band as wide as the face. `across = 50 - x * 90`, so the glint sits at `across` hundredths of the face from its left. It is moved with `translateX` and shows with opacity `resting * (1 - pressed)`.
- **The name's glint.**
  - `PressName` renders the words, plus an `aria-hidden` window holding a copy, drawn by `::after` from `data-words`.
  - The window slides one way and the copy slides the other, by `across` in `cqw` (the face is an inline-size container) less `--press-text-left`. So only transforms move, and the bright copy stays exactly on the words.
  - The underline stays inside the row of text, at `0.15em`, so a box that cuts a long name after two rows never cuts the underline.
- **Only `transform` and `opacity` animate.** There is no backdrop blur and no `will-change` (tried: it made painting worse).

## Edge cases

| Case | What happens |
|---|---|
| `href` undefined (offline, a failed load) | Still a link element with no target, as before. The user sets `aria-disabled`. |
| A pointer that enters fast | It starts at full depth and goes lighter within about 100ms. |
| Pointer leaves while pressed | `resting` and `pressed` both go to 0. |
| `pointercancel` | The same. |
| Held and moved | The link has `draggable={false}`, so the browser does not drag it away. |
| Enter or Space held | `event.repeat` is ignored, so it presses once. |
| A finger with reduced motion | Its landing spot is ignored, so the face goes in level, as from the keyboard. |
| The tile unmounts while the settle timer is waiting | The timer is cleared. |
| A name longer than two rows | The user clamps the words and the copy together (`:is(…, .sx-press-name-copy)`). |
| A centred name | The user sets `--press-text-left: calc(50cqw - 50%)`. |
| Words on a light face (a quiet tile) | `--press-name-rest` and `--press-name-glint` are set to the page's ink. |
| Firefox | Same behaviour. `cqw`, `mask` and `container-type` are all supported. |

## Depends on, and what may depend on it

It depends on React, framer-motion (`m`, `useSpring`, `useTransform`, `useReducedMotion`, under `LazyMotion strict`) and the `--sx-accent` token. Home's lead and course tiles use it, and so does the Library's `CourseTile`. Nothing outside `ui/key/` may draw a raised edge.

## Tests

1. A press moves only the face, never the link, and the face lies flat (`none`) once released.
2. `PressName` says its name once: the link's text is the name, and the copy lives only in `data-words`.
3. With `aria-disabled` it does not move, and its `onPointerDown` still runs.
4. With reduced motion, a finger held near a corner sinks the face level: it does not turn.

Measured by scripts in the planning folder, and recorded in each pull request, because a test runner cannot see:

- the far corner within half a pixel at nine pointer places;
- contrast of every word of at least 4.5 to 1 at nine pointer places, in light and dark;
- no rings with the contrast raised nine times;
- a fast sweep at about half the depth of a slow drift, in Chromium and Firefox;
- held, no corner rising or going past the side, and on a leaning card no corner moving more than about 1.5px in one frame between leaning, held and released;
- reduced motion leaving the face flat.

## Other ways

1. **A tilt library (react-parallax-tilt, vanilla-tilt).** These rotate the whole element, so the base moves with it. Their glare is a spot that follows the cursor, the look the owner rejected as "a dark circle". They also read layout on every move.
2. **Pointer position as CSS custom properties, with the rest in CSS.** Setting a property on every move restyles everything under the tile on every frame. With springs, only the face's `transform` changes.
3. **The name's glint as `background-clip: text` with a moving gradient.** Moving `background-position` repaints the text on every frame, and N41 allows only `transform` and `opacity`. The copy-through-a-window does the same job with transforms only.
4. **The old hover** (the tile lifts, a light rises behind the picture, the title glows). The owner replaced it on 2026-12-13.
5. **One feel everywhere.** The owner tried leaning, a lift and press-to-tilt on every tile, and chose a lean for the big card and a lift for tiles, with the held tilt on both. A per-use `feel` is one prop; two parts would repeat everything else.

## Against the original

The original has no pressed tile. Home's cards there lift on hover. This part replaces that look by the owner's ruling (N78, and home-fit.md), so there is no side by side to keep. What must not get worse: one press opens the course, the keyboard reaches every tile in order, and the focus ring shows.

Not done: the competing attempt that PROCESS.md section 6 asks of a part others build on. It is written from a trial the owner tuned through four rounds.

## From the product study

Nothing. The look comes from the owner's description ("like a raised key with a finger on it").
