# Welcome Intro Sound

`welcome-intro.m4a` and the levels in `pianoLevels.ts` are adapted from osu!resources
(https://github.com/ppy/osu-resources, commit `9451417dbd49db32a0583355c2f466bc9728a2df`),
copyright (c) ppy Pty Ltd, licensed under Creative Commons Attribution-NonCommercial 4.0 International
(https://creativecommons.org/licenses/by-nc/4.0/legalcode). The music is "welcome to osu!" by nekodex.

This material may be used only for non-commercial purposes. It is offered as is, without warranties.
The osu! and ppy names are trademarks of ppy Pty Ltd and are not covered by this licence.

## Source files

- `osu.Game.Resources/Samples/Intro/Welcome/welcome.mp3` (the spoken welcome)
- `osu.Game.Resources/Samples/Intro/Welcome/welcome_piano.mp3` (the piano)
- `osu.Game.Resources/Tracks/welcome.osz`, the file `welcome.ogg` inside it (the music)

## Changes made

- The spoken welcome is cut at 1.25 seconds, after "welcome to", with a 60 ms fade. The spoken "osu!" and its echoes are removed.
- The music starts 2.142 seconds in, as it does in osu!, and only its first 9 seconds are kept, fading out over the last 3.
- The three are mixed into one file with a limiter to stop clipping, and encoded as AAC at 96 kbit/s.
- `pianoLevels.ts` holds the piano's frequency levels, measured every 50 ms over its 2.142 seconds, so the
  intro's bars can move without reading live sound.
