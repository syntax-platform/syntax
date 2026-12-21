# Sema to the touch

Written 2026-12-19. Decision N119. How Sema answers a pointer, a finger, a poke and a drag, and what made it feel broken. The drawing itself is [sema.md](sema.md); this page is only about how Sema moves when touched.

The owner: "like how it actually feels to touch and drag", "a not cursed system that doesn't break, jitter, and actually interacts well like it's supposed to, and cute".

## What was wrong, found by filming each frame

Each finding came from filming the real page one frame at a time with a fake clock (sixty pictures a second), on the Sema test page, Profile and Settings, desk and phone.

1. **Single pixels flickered at rest.** The engine's body floats and breathes by about half a percent of its size. On a pixel grid that is less than one art pixel, so it never shows as motion, only as single pixels inside the head turning on and off, 35 times in 3 seconds, sometimes three times in 30 ms. The cheeks also turned with the head's idle drift while the eyes did not, so they slid under still eyes.
2. **The eyes moved in surges.** The look was aimed 25 times a second, and each new aim restarted the engine's glide at full speed. bloub aims every frame.
3. **Pressing did nothing.** Nothing answered a press until the finger lifted.
4. **The face flipped while dragged.** The mood followed how far and how long Sema was pulled (surprised, scared, sad, angry), and the mouth switched between three shapes as the stretch crossed its steps, so the face changed every few frames. Held a moment, Sema turned angry.
5. **The mouth smeared.** A pull widened the lips by half again.
6. **A phone could not scroll past Sema.** Every Sema, even ones you cannot touch, told the browser to ignore swipes.
7. **A finger was stared at forever.** After a touch, Sema kept looking at the last place touched.

## What it does now

- **Still means still.** The pixel Sema turns the engine's float off (`BotEngine.float`) and breathes by one whole pixel, as before. Cheeks turn with the face's own gaze.
- **The look is aimed every frame**, as bloub does, and eases off smoothly with distance (`tanh`) instead of stopping at a clamp.
- **Press, poke, drag, let go.** A press squishes Sema at once and holds the squish, with round surprised eyes. Let go without moving and it springs up out of it into a reaction. Moved more than 7 px, the squish lets go and Sema is delighted for the whole drag, one mood that does not change with distance or time. Let go, it bounces back to its place, happy. The stretch is gentler (16% at most, was 24%) and bends the mouth only a third as much.
- **A finger** is watched while it touches and for 0.7 s after, then Sema looks away again.
- **Scrolling on a phone.** Panning stays the browser's. On the first move of a touch on Sema: if the finger rested for 140 ms first, or moves sideways, it is a grab and the page holds still; a quick swipe up or down lets go of Sema and the page scrolls.

Kept as they were: the springs of the body, the head and the tail (the tail still follows a beat later), the poke reactions, breathing, blinks, glances, the off-screen stop, reduced motion (no breathing; Home turns touch off).

## How it is checked

`sema-still.test.ts` draws a still Sema for four seconds and fails if any head pixel changes while the face does not; it fails on the old float (8 and 20 flips). Everything else was judged by watching the films, not by tests.
