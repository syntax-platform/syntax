# Intro Sound

`welcome.m4a`, `triangles.m4a`, and the levels in `pianoLevels.ts` are adapted from osu!resources
(https://github.com/ppy/osu-resources, commit `9451417dbd49db32a0583355c2f466bc9728a2df`),
copyright (c) ppy Pty Ltd, licensed under Creative Commons Attribution-NonCommercial 4.0 International
(https://creativecommons.org/licenses/by-nc/4.0/legalcode). The music is "welcome to osu!" by nekodex and
"triangles" by cYsmix.

This material may be used only for non-commercial purposes. It is offered as is, without warranties.
The osu! and ppy names are trademarks of ppy Pty Ltd and are not covered by this licence.

## Source files

- `osu.Game.Resources/Samples/Intro/Welcome/welcome.mp3` (the spoken welcome)
- `osu.Game.Resources/Samples/Intro/Welcome/welcome_piano.mp3` (the piano)
- `osu.Game.Resources/Tracks/welcome.osz`, the file `welcome.ogg` inside it (the downbeat at 2.142 s)
- `osu.Game.Resources/Tracks/triangles.osz`, the file `audio.mp3` inside it (the triangles music, with its own voice)

## Changes made

- `welcome.m4a`: the spoken welcome is cut at 1.25 seconds, after "welcome to", with a 60 ms fade so the spoken
  "osu!" and its echoes are removed. It is mixed with `welcome_piano.mp3` and the first 150 ms of `welcome.ogg`
  at 2.142 seconds faded out on osu!'s `Easing.Out` curve, encoded as AAC at 96 kbit/s.
- `triangles.m4a`: the first 10.5 seconds of `triangles.osz/audio.mp3`, with the spoken "osu!" (0.875 to 1.065
  seconds into the track) silenced with 15 ms fades; the music under those words goes with it. No fade-out is
  baked in so `IntroScreen.ts` can crossfade into it on first open, carry it into Syntax for 1 second, and fade
  the tail out smoothly over 4.5 seconds.
- `pianoLevels.ts` holds the piano's frequency levels, measured every 50 ms over its 2.142 seconds, so the
  intro's bars can move without reading live sound.
