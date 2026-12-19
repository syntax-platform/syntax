# Profile audit follow-up

## The head and Edit Profile (DECISIONS N96)

This part replaces what the older notes below say about the hero and the order of the page.

| File | Why |
|---|---|
| `src/site/profile/ProfileHead.tsx`, `Sun.tsx` | The banner with the orbit round a small sun, the picture over its lower edge, and room for the name, badges and keys. The orbit stops when the head is off screen. |
| `src/site/profile/EditProfile.tsx` | The sheet: About You (160 letters) and eight banner colours, the covers' own. It stays open and says so when the browser will not keep a change. |
| `src/site/profile/profileCard.ts` | Reads, checks and keeps `syntax.profile.v1`. Each field that cannot be read falls back by itself. Cleared with the account. |
| `src/site/profile/ProfilePage.tsx` | Overview: figures, Your Progress beside This Week, lessons finished. Statistics: activity, charts, by course, saved. |

`profile-v2.test.tsx` covers the head on every tab, the figures, Edit Profile and the phone's size of orbit.

## Saved Work

Below 360 px, put the account status above the action so the entire button stays inside its border. Check both themes at 320, 390 and desktop widths.

Profile only offers Delete for a saved course. Confirming removes that course's summary and all its lesson drafts, preserving similarly named courses. Write drafts first and restore them if the summary fails. Only publish a change after both writes succeed. Keep the removed course link even without progress. Failed deletion and backup creation each get a warning and a retry step. Test both failed writes, cancellation, and reopening the lesson after deletion.

Profile keeps the layout from #132 and uses the shared controls and type scale. Home gets a spacing fix for the seven Streak controls.

- `ProfilePage.tsx` keeps the hero, progress, activity, installed items and account in their current order. The shared Notch reserves avatar clearance and owns padding. Shared buttons, section headings, the Lane, course cards and the empty state replace their Profile-specific counterparts. The uninstall link and destructive button stay separate inside the account tab, with a hairline before the destructive row.
- `ProfileOrbit.tsx` keeps its existing component exports. Sort studied categories once, by finished lessons and then name, and place them on the three rings. Keep the current placements for up to nine categories. For larger sets, space each ring's planets along both sides of the avatar. Use the registry and shared sizing for the art and accessible labels. The orbit moves with CSS transforms while visible. The artwork inside each planet draws once per visual state. The button reports whether its category is pinned independently of hover and focus. The donut's Other slice highlights planets for the categories it combines.
- `profile.css` uses the shared display, title and metadata sizes for the identity, summary values and donut legend. The page still uses ActivityTimeline for both learning charts.
- `home.css` lets the seven buttons fit their grid tracks, with the flex column centring the letter and square on the same axis.

The Profile route tests cover notch geometry inputs, both layouts, keyboard and pointer highlighting, all categories in a populated orbit, and account confirmation. Chromium captures and 4x scroll traces cover Home and Profile at phone and desktop sizes, with the original Profile screenshots as a visual reference for the outline and spacing.

Moving progress into the hero would change the owner's desktop arrangement. A separate category list would add a second place to learn about the same progress. Keeping the existing structure and shared parts avoids both. The changes draw on the existing Syntax implementation and UI final plan.

## Turning a ring

The owner, after playing with an orbit that turned as one globe: "it became like a slinky ... way too strong in effect ... I just want a cool orbiting thing, but it does a little bit and it should be per ring not all the rings."

A drag moves one ring: the planet's own, or on empty space the ring whose line is near the press. Anywhere else a press does nothing. The other two rings carry on untouched. A pull along the ring sends its planets round at a lap in four seconds at most, and they coast back to the calm orbit in about two and a half seconds. A pull across the ring gives less speed and leans that ring a few degrees, and the lean eases back with no swing. Both limits hold however often the ring is flicked. Planets always stay on their ring. A tap still selects, and reduced motion does not coast.

`RingSpin` in `orbitPose.ts` holds one ring's speed and lean and knows nothing of the screen. `ProfileOrbit.tsx` finds the ring and splits a pull into along and across. `ringBasis` takes the lean. `orbit-pose.test.ts` checks the limits after forty flicks, the return to calm, and that a stopped hand stops the ring.
