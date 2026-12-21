# Intro Sound

`welcome.m4a` and `triangles.m4a` are adapted from osu!resources
(https://github.com/ppy/osu-resources, commit `9451417dbd49db32a0583355c2f466bc9728a2df`),
copyright (c) ppy Pty Ltd, licensed under Creative Commons Attribution-NonCommercial 4.0 International
(https://creativecommons.org/licenses/by-nc/4.0/legalcode). The music is "welcome to osu!" by nekodex and
"triangles" by cYsmix.

This material may be used only for non-commercial purposes. It is offered as is, without warranties.
The osu! and ppy names are trademarks of ppy Pty Ltd and are not covered by this licence.

## Source files

- `osu.Game.Resources/Samples/Intro/Welcome/welcome.mp3` (the spoken welcome)
- `osu.Game.Resources/Samples/Intro/Welcome/welcome_piano.mp3` (the piano)
- `osu.Game.Resources/Tracks/triangles.osz`, the file `audio.mp3` inside it (the triangles music, with its own voice)

## Changes made

- `welcome.m4a`: only the spoken "welcome" is kept, up to 0.98 seconds. Its closing hum is stretched to hold until
  2.75 seconds, with a little added room sound, and mixed with `welcome_piano.mp3`.
- `triangles.m4a`: the first 10.5 seconds of `triangles.osz/audio.mp3`. The spoken "to osu!" (0.67 to 1.06 seconds)
  is replaced by the end of the same track's "welcome", stretched to hold; everything after it is unchanged. No fade-out
  is baked in, so `introSound.ts` can fade it.
- Both are limited to avoid clipping and encoded as AAC at 96 kbit/s.
