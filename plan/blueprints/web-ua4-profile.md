# Profile audit follow-up

Profile keeps the layout from #132 and uses the shared controls and type scale. Home gets a spacing fix for the seven Streak controls.

- `ProfilePage.tsx` keeps the hero, progress, activity, installed items and account in their current order. The shared Notch reserves avatar clearance and owns padding. Shared buttons, section headings, the Lane, course cards and the empty state replace their Profile-specific counterparts. The uninstall link and destructive button stay separate inside the account tab, with a hairline before the destructive row.
- `ProfileOrbit.tsx` keeps its existing component exports. Sort studied categories once, by finished lessons and then name, and place them on the three rings. Keep the current placements for up to nine categories. For larger sets, space each ring's planets along both sides of the avatar. Use the registry and shared sizing for the art and accessible labels. The orbit moves with CSS transforms while visible. The artwork inside each planet draws once per visual state. The button reports whether its category is pinned independently of hover and focus. The donut's Other slice highlights planets for the categories it combines.
- `profile.css` uses the shared display, title and metadata sizes for the identity, summary values and donut legend. The page still uses ActivityTimeline for both learning charts.
- `home.css` lets the seven buttons fit their grid tracks, with the flex column centring the letter and square on the same axis.

The Profile route tests cover notch geometry inputs, both layouts, keyboard and pointer highlighting, all categories in a populated orbit, and account confirmation. Chromium captures and 4x scroll traces cover Home and Profile at phone and desktop sizes, with the original Profile screenshots as a visual reference for the outline and spacing.

Moving progress into the hero would change the owner's desktop arrangement. A separate category list would add a second place to learn about the same progress. Keeping the existing structure and shared parts avoids both. The changes draw on the existing Syntax implementation and UI final plan.

## Free-spinning rings and resize follow-up

Use the same orbit and planet art with a quaternion trackball, depth sorting, a short entrance, and scroll-linked scaling. Keep the learner and courses in the main column, with summary numbers and account controls on the side. Keep the desktop frame's hooks inside a component that mounts only at its own breakpoint.

Hover or tap a planet to see its subject, a course and its progress, and an action. Keyboard focus highlights the planet. Activation opens the card and moves focus to its action. Escape returns focus to the planet. Keep the existing activity grid's day interactions. If the grid was showing its newest week, keep it visible as the column resizes. Leave the scroll position alone while the learner is exploring earlier weeks.
