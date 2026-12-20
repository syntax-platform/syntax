# The channel sky

Status: built 2026-12-19 (DECISIONS N127).

**For:** telling anyone at a glance that this is Dev or Beta. The top bar itself is painted as space. **Not for:** notices, buttons, or anything on the public site. The build's commit stays where it was, on the mark.

## Files

- `src/site/channelSky/skyArt.ts`: the drawings as CSS pictures: `SKY_PICTURES` for each channel, and `PLANS`, Dev's drawings.
- `src/site/channelSky/sky.css`: which bars are a sky, the colours, and what changes on them so words and icons read. Written into the page, not imported.
- `src/site/channelSky/channelSky.ts`: `writeChannelSky(html, setting)` puts the style and the channel script in the head. `channelScript(setting)` names the channel on `<html data-channel>`.
- `vite.config.ts`: one plugin that calls it for `index.html` and `community.html`.

## Rules

- How it is built follows T3 Code's `SidebarStageBackdrop.tsx` (MIT, THIRD-PARTY-NOTICES.md). The drawings and colours are ours.
- It is only paint, on a `::before` behind each bar: no element is added and nothing changes size or place. It melts away in the 12 to 18 pixels under a bar, or in the bar's own last 11 where the page starts right at it.
- It is in the page before the app, so the loading screen's bar is the same sky and nothing flashes.
- Both are near black, as T3 Code's are in the dark; the two are told apart by their colour and Dev's lines.
- Readable first: white words, every button on solid ground with a light ring (an outline, so it follows the button's shape and gives way to the focus ring), and the mark's second word a glowing gradient in the channel's colours, keeping the rainbow's drift.
- Words are read over it, so it is quiet: stars under a pixel wide, a faint grid, clouds only at the foot. Dev's plans show only on a wide desk bar, away from the mark.
- A pseudo-element cannot stand inside `:is()`: the whole rule is dropped. Name the bars one by one.
- A new kind of top bar is added to the list at the top of `sky.css`. Sign-in and onboarding have no bar, so no sky.
- The channel rule runs before any script file loads, so it is written twice: `core/channel.ts` and `channelScript`. `channel-sky.test.ts` runs both on the same addresses and fails if they differ.
- An iPhone's status bar wears the sky's colour through `theme-color`; `colorMode.ts` leaves it alone on Dev and Beta.
- Nothing moves, so there is nothing to stop for reduced motion or off screen.

## Other ways

- A strip above the bar: takes room from every screen, and is not what the owner asked for.
- Pixel-art planets and stars: lively, but they fought the words.
- A component inside each bar: five copies, and missing from the loading screen.
