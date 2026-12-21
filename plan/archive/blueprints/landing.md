# The landing page

The owner's words about the one before: the writing "sounds AI written", has "too much subtext" and is "not big enough", and the layout is "weird". They asked for the space picture back, T3 Code's tilt, Continue Learning when signed in, and no docs for now.

## What a person sees

1. **Learn by Doing**, as large as the screen allows, on blue, in a line-drawn sky. One button.
2. The app's Home, lying back in the sky. It stands up as the page scrolls and leans toward the pointer.
3. **Go On, Try One.** One question with a reason for each wrong answer, and a clock that turns to the right one.
4. **Math. Science. Code.** Six pixel pictures from real courses.
5. **It's Free. Go Play.** The same button.

A heading never has a sentence under it. If a section needs one, the section is wrong.

## How it works

- `website/src/lib/signedIn.ts` reads the app's saved keys and answers whether someone is signed in. Every button opens the app at Home, never a lesson: Home's Continue card is where a learner picks up. Its own text goes in the page's head, so the button never changes its words after the first paint. `components/StartKey.astro` is the only link into the app.
- The plane's flight is worked out at build time (`lib/flight.ts`): it moves by transform along its dotted path, each dot shows as it passes and fades, once. The planets turn: marks slide across them inside the ball's outline, under a light that stays put.
- `website/src/components/Sky.astro` is the drawings, redrawn from `feat/landing-redesign` (`SkyArt.tsx`, our own work, written for Syntax on 2026-12-12).
- `website/src/lib/pageMotion.ts` leans the pictures and pauses the sky off screen. Standing up on scroll is a CSS scroll timeline. A browser without one shows the picture tilted and still.
- Reduced motion: nothing drifts, leans or stands up.

## Checks

`website/src/lib/signedIn.test.ts`, `website/src/lib/flight.test.ts`. The rest is looked at: 1440x900 and 390x844, light and dark.

## Upkeep

The two desk pictures and two phone pictures of Home in `website/src/assets/` are taken from a real build. Take them again when Home changes.
