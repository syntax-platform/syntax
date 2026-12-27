# Intro Sound

`welcome.m4a` is adapted from osu!resources
(https://github.com/ppy/osu-resources, commit `9451417dbd49db32a0583355c2f466bc9728a2df`),
copyright (c) ppy Pty Ltd, licensed under Creative Commons Attribution-NonCommercial 4.0 International
(https://creativecommons.org/licenses/by-nc/4.0/legalcode). It is part of
"welcome to osu!" by nekodex.

This material may be used only for non-commercial purposes. It is offered as is, without warranties.
The osu! and ppy names are trademarks of ppy Pty Ltd and are not covered by this licence.

## Source files

- `osu.Game.Resources/Samples/Intro/Welcome/welcome.mp3` (the spoken welcome)
- `osu.Game.Resources/Samples/Intro/Welcome/welcome_piano.mp3` (the piano)

## Changes made

- `welcome.m4a`: only the spoken "welcome" is kept, up to 0.98 seconds. Its closing hum is stretched to hold until
  2.75 seconds, with a little added room sound, and mixed with `welcome_piano.mp3`.
- It is limited to avoid clipping and encoded as AAC at 96 kbit/s.
