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

Two more are in it, both in the public domain (CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/):

- "Cinematic Riser #3 subtle" by BeaconStudio (https://freesound.org/s/859482/)
- "Reverse Swell 2.5s" by Qvantor (https://freesound.org/s/877966/)

## Changes made

- `welcome.m4a`: only the spoken "welcome" is kept, up to 0.98 seconds. Its closing hum is stretched to hold until
  2.75 seconds, with a little added room sound, and mixed with `welcome_piano.mp3`.
- From 1.74 seconds its hold is carried on from its own sound and fades away until 3.8 seconds.
- A build-up of 3.5 seconds stands before it and dies away under it, made of the held voice and of the two sounds above, each
  drawn out into one long even sound and made to rise. The struck notes at the press and on the word are Syntax's own.
- A little room sound is added to all of it.
- It is limited to avoid clipping and encoded as AAC at 112 kbit/s.
