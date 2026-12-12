# Profile audit follow-up

Profile keeps the layout from #132 and uses the shared controls and type scale. Home gets a spacing fix for the seven Streak controls.

- `ProfilePage.tsx` keeps the hero, progress, activity, installed items and account in their current order. The shared Notch reserves avatar clearance and owns padding. Shared buttons, section headings, the Lane, course cards and the empty state replace their Profile-specific counterparts. The uninstall link and destructive button stay separate inside the account tab, with a hairline before the destructive row.
- `ProfileOrbit.tsx` keeps its existing component exports. Sort studied categories once, by finished lessons and then name, and place them on the three rings. Keep the current placements for up to nine categories. For larger sets, space each ring's planets along both sides of the avatar. Use the registry and shared sizing for the art and accessible labels. The orbit moves with CSS transforms while visible. The artwork inside each planet draws once per visual state. The button reports whether its category is pinned independently of hover and focus. The donut's Other slice highlights planets for the categories it combines.
- `profile.css` uses the shared display, title and metadata sizes for the identity, summary values and donut legend. The page still uses ActivityTimeline for both learning charts.
- `home.css` lets the seven buttons fit their grid tracks, with the flex column centring the letter and square on the same axis.

The Profile route tests cover notch geometry inputs, both layouts, keyboard and pointer highlighting, all categories in a populated orbit, and account confirmation. Chromium captures and 4x scroll traces cover Home and Profile at phone and desktop sizes, with the original Profile screenshots as a visual reference for the outline and spacing.

Moving progress into the hero would change the owner's desktop arrangement. A separate category list would add a second place to learn about the same progress. Keeping the existing structure and shared parts avoids both. The changes draw on the existing Syntax implementation and UI final plan.

## Turning the orbit

In `ProfileOrbit.tsx`, keep the size each ring had when grabbed, limited by the canvas. After release, ease from the last size shown toward the usual fit on each clock tick. In `orbitPose.ts`, `ringScale(reach, room, previous, dt)` takes numbers and returns the scale. An absent previous scale starts at the usual fit. Zero elapsed time holds the size. Test the cap, a second grab and equal elapsed times at different frame rates in `ProfileOrbit.test.tsx`. Also check that arrow keys still turn a paused ring immediately.

Use the same turn and fan for a planet and empty space. A steep turn sends more of the planet's travel into depth, so give it extra travel along the ring. A planet is always drawn on its ring, never at the hand: past the rim, or while a steep tip leaves a gap, the orbit still turns and gains speed with the hand. A second grab takes over immediately. A tap still selects, and reduced motion throws nothing.

Perspective can briefly double a planet's screen speed even as the ring slows. Remember the last centre for each planet. After release, limit travel per second from there toward the moving target. Use the same centre for a new press so an off-centre grab does not jump.

More attempts to turn the ring cannot reach beyond its radius. Enlarging it to follow the hand would clip it. Compare eight directions before and after in both browsers and sizes, checking the distance to the hand and the first and later half seconds of travel. This follows the owner's new drag request. No study material or new dependency is involved.
