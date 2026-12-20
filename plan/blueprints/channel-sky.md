# The channel sky

Status: built 2026-12-19 (DECISIONS N127), redrawn 2026-12-20 with a day and a night (N1xx).

**For:** telling anyone at a glance that this is Dev or Beta. The top bar itself is painted as a sky. **Not for:** notices, buttons, or anything on the public site. The build's commit stays where it was, on the mark.

## Files

- `src/site/channelSky/skyArt.ts`: the drawings as CSS pictures, for each channel in each scheme: its clouds, what is drawn on its sky, and the other colours its clouds breathe into.
- `src/site/channelSky/sky.css`: which bars are a sky, each look's colours, and what changes on the bar so words and icons read. Written into the page, not imported.
- `src/site/channelSky/channelSky.ts`: `writeChannelSky(html, setting)` puts the style and the channel script in the head. `channelScript(setting)` names the channel on `<html data-channel>`, colours an iPhone's status bar and rests the breath while the page is hidden.
- `vite.config.ts`: one plugin that calls it for `index.html` and `community.html`.

## What T3 Code's top gets right

Studied running its art beside ours at the same size (`SidebarStageBackdrop.tsx`, MIT, THIRD-PARTY-NOTICES.md):

1. The colour is vivid and turns from one hue to the next across the width, with wide pools of light. It is never grey and never one flat ramp.
2. Its drawings are hairlines, under a pixel: squared paper at two strengths, a ruler on the top edge, measuring lines with end ticks, crosshairs.
3. Few marks and much empty sky.
4. Controls have no border: white on the art, with a soft fill.
5. The foot dissolves in eased steps, so there is no place where it ends.
6. Light and dark are two palettes, and words are white in both.

It has no grain, and ours has none.

## Rules

- **Day and night are two skies.** Light mode is a vivid day with white clouds that become the page at the bar's foot; dark mode is deep space. Dev is teal into blue, Beta violet into pink and blue, in both.
- **Atmosphere first, pixel art as the accent.** Clouds are soft, at two depths. Pixel squares are only the small things: stars, Beta's one constellation, the ends of Dev's traces, so the bar belongs with the lesson pictures. Dev is a blueprint: squared paper, ruler, circuit traces and measuring lines as hairlines.
- **One tile, 768 wide, centred.** Ground and drawings share it, so light, clouds and marks keep their places beside the words at any width. The brightest is in the tile's middle (230 to 560), where a desk bar has no word. On a phone it is moved so the name stands on the deep part; Beta's constellation is placed on its own.
- **No line on any control**, at rest, hovered or pressed: a soft fill with a little light at its top and a little shade under it. By day the fill is the channel's deep colour, so white words read; where controls stand on the brightest sky (a phone, Community) it is deeper (`--sky-fill-deep`).
- **The sky stops at the bar's own controls.** A menu that opens from the bar is drawn inside it, so every rule that recolours a control leaves out `.sx-menu-panel`. `channel-sky-menu.test.tsx` opens the real menu and fails if any rule reaches into it.
- **The clouds breathe.** A second layer (`::after`) holds the same clouds in a warmer colour and only its opacity moves, 46 seconds each way. It stops with reduced motion, pauses while the page is hidden (`data-sky-rest`), and a bar that is not shown does not run it; a shown bar is always at the top of the screen. Measured at 4x slowdown while scrolling, with the mark's word held still: no paints on a desk or a phone.
- The foot softens inside the bar (20 pixels, 12 on a phone) and never hangs over the page (the owner: the long fade was "too much").
- It is in the page before the app, so the loading screen's bar is the same sky and nothing flashes.
- The mark's second word is the rainbow exactly, its seven stops, size and drift, with six shades of the channel's colour: bright on the night, pale on the day, never white. That moving word is the only thing in the bar that paints, about a third of a millisecond a frame at 4x slowdown.
- A pseudo-element cannot stand inside `:is()`: the whole rule is dropped. Name the bars one by one.
- A `var()` inside `--sky-...` is settled on `<html>`, not on the bar. Where a drawing stands is therefore said in the bars' own rule.
- A new kind of top bar is added to the list in `sky.css`. Sign-in and onboarding have no bar, so no sky.
- The channel rule runs before any script file loads, so it is written twice: `core/channel.ts` and `channelScript`. `channel-sky.test.ts` runs both on the same addresses and fails if they differ.
- An iPhone's status bar wears `--sky-status`, which `colorMode.ts` reads again when the scheme changes.

## Other ways

- **A pale dawn with dark words for light mode:** refined, but too faint to tell Dev from Beta at a glance.
- **A sky deep at the top and pale at the foot for light mode:** met the page well, but the white haze made the colour muddy beside T3 Code's. Its white foot was kept.
- **Clouds drawn in pixels:** matched the lesson pictures and lost all atmosphere (the owner).
- **Floating puffs, thin wisps and pixels of light on the clouds:** too much at once; not tasteful (the owner).
- A strip above the bar: takes room from every screen, and is not what the owner asked for.
- Pixel-art planets: lively, but they fought the words.
- A component inside each bar: five copies, and missing from the loading screen.
