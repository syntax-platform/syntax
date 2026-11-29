# @syntax/pixel-sema

Sema, the Syntax mascot, drawn as 3D pixel art. It runs the original bloub engine (`@syntax/sema`, moved unchanged from `baseline-original`) and rasterizes its live 3D head every frame. Bloub decides everything that moves: head turns on its sphere, eye shapes, blink calendar, mood morphs, body morphs, decor and the semicolon choreography. This package decides how that looks in pixels.

![Every face, light and dark](docs/faces.png)

![Head turns: the face slides across the head and the depth swings to the far side](docs/turns.png)

## How it looks 3D

- The head silhouette is bloub's body path, filled at pixel centers, with a soft rounded-square profile like the original pixel banner.
- The head and the comma are extruded backward in a blue layer and a green layer, the same build as the SYNTAX letters. The extrusion direction comes from the head's facing normal (bloub's yaw, pitch and roll), so turning right swings the depth to the left.
- Eyes ride bloub's head sphere. Each eye's size, openness, foreshortening and tilt are read back from bloub's eye matrix, then drawn as cute pixel eyes.
- The comma is a chunky block projected with bloub's own tail math and the original component's spring rig, so it turns and lags a beat behind the head.

## Cute pixel rules used

Soft indigo outline instead of black, a lit rim on the upper left, lavender shading on white, big eyes with a 2x2 highlight, a twinkle and a blue lower iris, closed eyes as soft arcs, two tone blush, tiny mouths.

## Example

```tsx
import { PixelSema } from '@syntax/pixel-sema'

<PixelSema state="idle" expression="happy" size={96} onPoke={() => console.log('hi')} />
```

## Props

| Prop | Type | Default | What it does |
| :--- | :--- | :--- | :--- |
| `state` | `PixelStateName` | `'idle'` | Any bloub state, or a shortcut of the original Sema (`speaking`, `guiding`, `nodding`, `bobbing`, `nudge`, `celebrate`, `focus`, `spinner`). |
| `expression` | `SemaExpressionName` | `'neutral'` | One of bloub's 16 moods. Changes morph and blink like the original. |
| `size` | `number` | `96` | Target height in CSS pixels, snapped to whole device pixels per art pixel. |
| `theme` | `'light' \| 'dark'` | auto | Follows `data-theme`, then the system setting. |
| `interactive` | `boolean` | `true` | Click, tap, Enter or Space pokes; dragging stretches Sema. |
| `followCursor` | `boolean` | `true` | Turns the head toward the pointer. |
| `lookAt` | `{ x, y } \| null` | `null` | Fixed gaze in -1..1, positive `y` is down. |
| `speakLevel` | `number` | | 0..1 mouth level while speaking. |
| `animationPaused` | `boolean` | `false` | Freezes the current frame. |
| `onPoke` | `() => void` | | Called on every poke. |
| `ariaLabel` | `string` | `'Sema'` | Accessible name. |
| `showShadow` | `boolean` | `true` | Ground shadow. |
| `seed` | `number` | `7` | Seed for talking and sparkles. |

With `prefers-reduced-motion: reduce`, Sema holds a calm pose and the gaze snaps instead of easing.

## Without React

`@syntax/pixel-sema/core` has no React or DOM code. `PixelSemaEngine` takes its clock from the caller, so the same calls always give the same frames. Node needs `scripts/register-ts.mjs` first, because bloub imports siblings without file extensions.

## Scripts

- `node --test packages/pixel-sema/test/*.test.mjs`: unit tests.
- `node packages/pixel-sema/scripts/render-sheet.mjs`: regenerates `docs/faces.png`, `docs/states.png` and `docs/turns.png`.
- `node scripts/render-banners.mjs`: regenerates the README banners.

The bloub files in `@syntax/sema` are never edited; anything bloub does not expose is computed here.
