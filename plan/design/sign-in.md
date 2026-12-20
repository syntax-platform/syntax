# The Sign-In Screen

Written 2026-12-20. Decision N1xx. The screen a signed-out person sees: the form in one calm column, and on a desk (1024 px and wider) a picture beside it.

The owner: the lessons picture "looks weird", there should be a clear way back to the landing page, and the other side should show "really cool Syntax pixel art ... three of them at least so it can fade between them every little bit and on click it fades to show the next one". A version with Sema drawn into each picture was built and rejected by the owner, so the pictures have no Sema.

## What a person sees

- **Back to Website** at the top left, an arrow and the words, going to the website's address (`WEBSITE_URL` in `core/addresses.ts`, built from `ADDRESS` in `address.ts`).
- **Three pictures**, one at a time, in a rounded frame with a 16 px margin, each with its own two lines of words at the foot:
  1. **Throw** (Learn by Doing): a star leaves a grassy knoll, flies the real path over graph paper sky beside a dashed guess, lands by a flag and sparkles. Dusk in dark, afternoon in light.
  2. **Orbit** (Touch the Idea): a ringed planet with two moons on dotted paths that pass behind it and in front, a small far planet, stars and a shooting star now and then.
  3. **Waves** (Wrong Is Welcome): a little boat with its sail up rides a sine wave, the sun (or the moon) on the horizon with its light broken on the water, a dashed middle line under the wave like a graph.
- The next picture fades in over 900 ms every 8 seconds, or at once when the picture is pressed (it is one button, "Show the Next Picture", reachable by keyboard, with three dots showing which is shown).

## How

- `welcome/signInScenes.ts` draws each picture with the pixel cards' stage (`pixelCards/stage.ts`): stepped skies with ordered dither, hue-shifted ramps, one light from the upper left, one-pixel outlines on things but not on ground and water. One art pixel is 4 CSS pixels at any panel size, so nothing is stretched.
- `welcome/SignInArt.tsx` stacks the three, draws only the one shown and the one fading out, on the shared 20 frames a second clock that stops off screen (`pixelClock.ts`). It is not mounted on a phone.
- Only `opacity` moves. With reduced motion nothing changes by itself and nothing moves; a press still shows the next picture, without a fade. The timer waits while the tab is hidden.

## Rejected

- Sema drawn into the pictures, sitting and throwing (the owner rejected it at once).
- The real Sema laid over the pictures (it floated on top and did not sit in them).
- The wall of lesson pictures (the owner: "looks weird").
