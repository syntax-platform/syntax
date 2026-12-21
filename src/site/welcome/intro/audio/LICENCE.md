# Intro Sound

`intro.m4a` and the levels in `pianoLevels.ts` are adapted from osu!resources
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

- The spoken welcome is cut at 1.25 seconds, after "welcome to", with a 60 ms fade. The spoken "osu!" and its echoes are removed.
- The triangles track starts 2.142 seconds in, where the welcome intro hands over. In it, the spoken "osu!"
  (0.875 to 1.065 seconds into the track) is silenced with 15 ms fades; the music under those words goes with it.
  Only its first 9 seconds are kept, fading out over the last 3.
- The three are mixed into one file with a limiter to stop clipping, and encoded as AAC at 96 kbit/s:

```sh
ffmpeg -i welcome.mp3 -i welcome_piano.mp3 -i audio.mp3 -filter_complex "
[0:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:1.25,afade=t=out:st=1.19:d=0.06[v];
[1:a]aresample=44100,aformat=channel_layouts=stereo[p];
[2:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:9,asetpts=PTS-STARTPTS,volume=eval=frame:volume='max(0,min(1,max((0.875-t)/0.015,(t-1.065)/0.015)))',afade=t=out:st=6:d=3,adelay=2142|2142[t];
[v][p][t]amix=inputs=3:normalize=0:duration=longest,alimiter=limit=0.95[out]" -map "[out]" -c:a aac -b:a 96k -movflags +faststart intro.m4a
```

- `pianoLevels.ts` holds the piano's frequency levels, measured every 50 ms over its 2.142 seconds, so the
  intro's bars can move without reading live sound.
