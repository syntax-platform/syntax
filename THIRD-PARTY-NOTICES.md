# Third-Party Notices

Syntax adapts code from the projects below. Each one's notice is kept here as its licence asks.

## T3 Code

Source: https://github.com/pingdotgg/t3code, commit `f15c6d2654f8bcc8def977ddcbdc0d434e7245b9`.

What was adapted, and into which Syntax file:

| T3 Code file | Syntax file | What was kept |
|---|---|---|
| `apps/marketing/src/layouts/Layout.astro` | `website/src/layouts/Layout.astro` | The document head and the page frame |
| `apps/marketing/scripts/copy-docs.mjs` | `website/scripts/copy-docs.mjs` | Copying the built docs beside the website |
| `apps/web/src/components/SidebarStageBackdrop.tsx`, its styles in `apps/web/src/index.css` | `src/site/channelSky/` | How the top bar on Dev and Beta is painted: a sky or blueprint behind the bar, built from a ground with pools of light, tiny stars, blurred clouds, squared paper, a ruler and measuring lines, melting into the page at its foot, with white words and borderless controls on it |
| `packages/shared/src/devHome.ts` | `scripts/dev-home.mjs`, and the idea in `src/site/core/dev/devHomeScript.ts` | Telling a worktree from the main checkout, and giving Dev a home of its own that outranks the live one |
| `scripts/dev-runner.ts`, `scripts/lib/dev-runner-lock.ts` | `scripts/dev-home.mjs` | A worktree's own port, the next free one, and one Dev per folder of saved data |
| `scripts/whats-new-clip.ts` | `scripts/feature-clip.mjs` | The whole of it, in plain Node |
| `AGENTS.md` | `AGENTS.md` | The document structure and operational section layout, rewritten for Syntax |
| `.agents/skills/test-t3-app/`, `test-t3-mobile/`, `record-feature-clip/` | `.claude/skills/test-syntax/` (including `agents/openai.yaml`, `references/dev-fixtures.md`), `test-syntax-phone/` (including `agents/openai.yaml`, `scripts/open-phone.sh`), `record-feature-clip/`, mirrored via `.agents/skills` | The skill structure, workflow rigor, and helper layout, adapted for Syntax |
| `.agents/skills/launch-video/` (`SKILL.md`, `assets/kit.js`, `template/real.html`, and in `scripts/`: `chrome`, `capture`, `find`, `snapshot`, `new`, `render`, `sheet`, and `openBrowser` from `stage-env`) | `.claude/skills/launch-video/` | The text, the motion helpers and the scripts, without their fonts, logo, colours for their product, mock or stagings |
| `docs/internals/16_performance-regressions.md`, `.github/workflows/thread-transfer-report.yml` (commit `75d6e3a06e2d2035a5d5ea665cd58f85ec1ee40b`) | `scripts/measure.mjs`, `scripts/speed-report.mjs`, `.github/workflows/speed.yml`, `.claude/skills/make-it-faster/` | The ideas, in our own code and words: two builds taking turns on one computer, an allowance for chance, naming what only one build can do, and one comment kept up to date by a job that runs none of the pull request's code |
| `AGENTS.md`, `.github/workflows/ci.yml` (the same commit) | `AGENTS.md`, `.github/workflows/` | The rule about loops without an end, in our own words, and actions named by their commit |

Nothing else was taken: no name, logo, picture, icon, font or testimonial, and no wording outside the skills listed above. The website's words, colours, type and links are Syntax's own; the artists of its pictures are named under "Pictures on the website".

```
MIT License

Copyright (c) 2026 T3 Tools Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Doop

Source: https://github.com/kgoedecke/doop, upstream commit `1707dd1f`, kept in this repository at commit `4df9f921` under `canvas/`. Licensed under the GNU Affero General Public License v3.0. Copyright (C) Kevin Goedecke and the Doop contributors.

Only Syntax Create's workspace, the folder `src/site/create/workspace/`, adapts Doop's code, and that folder alone is under the AGPL-3.0, with the full licence text in its `LICENSE` file (DECISIONS N169). Nothing else in Syntax imports it except the one page that mounts it.

| Doop file | Syntax file | What was kept |
|---|---|---|
| `src/lib/zoomTool.ts` | `src/site/create/workspace/camera.ts` | Zooming the camera about a point |
| `src/lib/viewFit.ts` | `src/site/create/workspace/camera.ts` | Fitting a box into the part of the stage nothing covers, with its padding |
| `src/components/Stage.tsx` | `src/site/create/workspace/camera.ts`, `src/site/create/workspace/Canvas.tsx` | Wheel turns summed and applied once a frame, the wheel's zoom mapping, the two-finger pinch on touch events, the world's transform written outside React, the follow step that glides the camera |
| `src/components/ZoomControls.tsx` | `src/site/create/workspace/FloatingBar.tsx` | The zoom steps |

Nothing else was taken: none of Doop's server, database, design tools, names, pictures or words.

## osu! and osu!framework

Sources: https://github.com/ppy/osu, commit `ffe52fc875102cbc92e6780de9e6081c26d204bc`, and https://github.com/ppy/osu-framework, commit `25ba9ae63adbaeca622dcb18f002337e08b088d8`. Licensed under the MIT Licence. osu!: Copyright (c) 2025 ppy Pty Ltd. osu!framework: Copyright (c) 2024 ppy Pty Ltd. The notices are in `src/site/library/medal/LICENCE`.

The original files are not kept here: each converted file names the ones it came from, at the commits above.

One file in Syntax is still converted from them, `src/site/library/medal/MedalOverlay.tsx` (with `medalOverlay.css`), rewritten in TypeScript and CSS and naming its sources in its first lines. It is the finished-course celebration, from `osu.Game/Overlays/MedalOverlay.cs`, `MedalAnimation.cs` and `MedalSplash/DrawableMedal.cs`; it shows Syntax's own card instead of a medal. Earlier versions of the Labs view "New Library" converted much more of song select; that code is gone (DECISIONS N178, N181).

Nothing else was taken: no osu! textures, fonts, words, names or logos. The intro's two sounds come from osu-resources (CC BY-NC 4.0) and are listed in "osu!resources" below. Its Torus and Venera fonts need a commercial licence, so they are not used.

## Excalidraw MCP

Source: https://github.com/excalidraw/excalidraw-mcp, commit `157aa23ceb1976008aadc89eb05e3444060f09d6`.

What was adapted, and into which Syntax file:

| Excalidraw MCP file | Syntax file | What was kept |
|---|---|---|
| `src/mcp-app.tsx` | `src/site/create/aiWindow/useCourseCard.ts`, `src/site/create/aiWindow/mcpBridge.ts` | The MCP Apps host-bridge lifecycle (`ontoolinputpartial`, `ontoolinput`, `ontoolresult`, `onhostcontextchanged` and `openLink`) |
| `src/dev-mock.ts` | `src/site/create/aiWindow/devHost.ts` | The mock `App` harness that drives the real MCP App component in standalone development |
| `src/edit-context.ts` | None now; `editContext.ts` until December 2026 | Persisting user edits locally and debouncing `updateModelContext` back to the AI host |

Nothing else was taken: no Excalidraw canvas, icons, fonts, sounds, or wording.

```
MIT License

Copyright (c) Excalidraw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Clerk Agent Skills

Source: https://github.com/clerk/skills, commit `2daa3320d35ce7093159b0abbd7bef37fd2da871`. Licensed under the MIT License (declared in each skill's frontmatter, author: Clerk).

| Upstream file | Syntax file | What was kept |
|---|---|---|
| `skills/clerk-react-patterns/SKILL.md`, `skills/clerk-backend-api/SKILL.md` | `.claude/skills/clerk/SKILL.md` | React SPA `@clerk/react` hook and guard patterns and backend JWT verification guidance, adapted for Syntax |

## Railway Agent Skills

Source: https://github.com/railwayapp/railway-skills, commit `a4064f24f16d856f74d4183abacb876533776c82`. Licensed under the MIT License.

| Upstream file | Syntax file | What was kept |
|---|---|---|
| `plugins/railway/skills/use-railway/SKILL.md` | `.claude/skills/railway/SKILL.md` | Railway resource model and CLI operational patterns, adapted for Syntax's `production` and `beta` environments |

## Cloudflare Agent Skills

Source: https://github.com/cloudflare/skills, commit `632f781b4a1f889050af7dbf70e83375135ba1ad`. Licensed under the Apache License 2.0.

| Upstream file | Syntax file | What was kept |
|---|---|---|
| `skills/wrangler/SKILL.md` | `.claude/skills/cloudflare-pages/SKILL.md` | Wrangler CLI inspection and deployment guidance, adapted for Syntax's Cloudflare Pages projects (`syntax-web`, `syntax-app`, `syntax-beta`) |

## osu! and osu-framework

Source: https://github.com/ppy/osu, commit `ffe52fc875102cbc92e6780de9e6081c26d204bc`, and https://github.com/ppy/osu-framework, commit `25ba9ae63adbaeca622dcb18f002337e08b088d8`. Licensed under the MIT Licence. Copyright (c) ppy Pty Ltd.

The first version of Syntax's opening intro was converted from osu!'s welcome and triangles intros. That code is gone: the intro in `src/site/welcome/intro/` is Syntax's own, and only its sounds come from osu!resources (below). osu!'s name and logo are trademarks of ppy Pty Ltd and are not used. The notice is kept for the code named in "osu! and osu!framework" above.

```
Copyright (c) 2025 ppy Pty Ltd <contact@ppy.sh>.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## osu!resources

Source: https://github.com/ppy/osu-resources, commit `9451417dbd49db32a0583355c2f466bc9728a2df`. Licensed under Creative Commons Attribution-NonCommercial 4.0 International (https://creativecommons.org/licenses/by-nc/4.0/). Copyright (c) ppy Pty Ltd. "welcome to osu!" is by nekodex; "triangles" is by cYsmix.

Used in the intro:

- `src/site/welcome/intro/audio/welcome.m4a` and `src/site/welcome/intro/audio/triangles.m4a`, made from `Samples/Intro/Welcome/welcome.mp3`, `Samples/Intro/Welcome/welcome_piano.mp3` and `audio.mp3` inside `Tracks/triangles.osz`. Only the spoken "welcome" is kept, stretched to hold. What changed is listed in `src/site/welcome/intro/audio/LICENCE.md`.

This material may be used only in a non-commercial way. Syntax is free. If Syntax is ever offered commercially, these sounds must be replaced first.

## Code pages

Writing, colouring and running code in a lesson uses these installed packages, unchanged. All are under the MIT License, and nothing of theirs is copied into this repository.

- **CodeMirror 6** (`@codemirror/autocomplete`, `commands`, `lang-javascript`, `lang-python`, `language`, `search`, `state`, `view`): https://github.com/codemirror. Copyright (C) 2018 by Marijn Haverbeke and others.
- **Lezer** (`@lezer/common`, `css`, `highlight`, `html`, `java`, `javascript`, `json`, `python`): https://github.com/lezer-parser. Copyright (C) 2018 by Marijn Haverbeke and others.
- **Sucrase**: https://github.com/alangpierce/sucrase. Copyright (c) 2012-2018 various contributors.
- **quickjs-emscripten** (`quickjs-emscripten-core`, `@jitl/quickjs-wasmfile-release-sync`), which runs an author's solution when a course is made: https://github.com/justjake/quickjs-emscripten. Copyright (c) 2019-2024 Jake Teton-Landis. It holds QuickJS, Copyright (c) 2017-2021 Fabrice Bellard and Charlie Gordon.

### Python in a lesson

`packages/course/python/python.wasm` is **MicroPython** 1.29.0 (https://github.com/micropython/micropython), under the MIT License, Copyright (c) 2013-2026 Damien P. George and others. Its licence stands beside it in `packages/course/python/LICENSE-MicroPython`. We build it ourselves with `packages/course/python/build.sh`: files, clocks and every way out of a lesson are left out, dictionaries keep their order, a program that never ends can be stopped, and a few messages use Python's own words. Emscripten (MIT) compiles it, and parts of its C library (musl, MIT, Copyright (c) 2005-2020 Rich Felker, et al.) are inside.

### Java in a lesson

A lesson in Java is compiled and run with these, in `packages/course/java/`. They are fetched only when such a lesson opens, and the server uses the same files to run an author's solution.

- **javac** of **OpenJDK 25** (https://github.com/openjdk/jdk25u, revision `6c48f4ed707bf0b15f9b6098de30db8aae6fa40f`), under the GNU General Public License, version 2, with the Classpath Exception, Copyright (c) Oracle and/or its affiliates and others. It is inside `compiler.wasm`, unchanged. Its licence is in `LICENSE-OpenJDK`.
- **TeaVM 0.17.0** (https://github.com/konsoletyper/teavm) and **teavm-javac** (https://github.com/konsoletyper/teavm-javac, revision `b89345ad7448692ca06fc5e77dfef96eccdbea88`), under the Apache License 2.0, Copyright Alexey Andreev. They are the rest of `compiler.wasm`, and `classes.bin`, `library.bin`, `traces.wasm` and `runtime.js`. Its licence is in `LICENSE-TeaVM`. Its class library includes software developed by The Apache Software Foundation (http://www.apache.org/) and by Joda.org (http://www.joda.org/).
- **ASM** and **JZlib**, which TeaVM uses, under BSD licences, in `LICENSE-ASM-JZlib`.

We changed two of them: `library.bin` leaves out the packages that lead from Java to JavaScript, and `runtime.js` is wrapped so that a worker can start it. A learner's program that was compiled holds parts of TeaVM's class library.

The sources are at the two revisions above. `packages/course/java/build.sh` fetches them and builds these files again, byte for byte.

### Python's large libraries in a lesson

A lesson that uses numpy, pandas or matplotlib runs in these, which `packages/course/scripts/python-full.mjs` fetches from their makers' own releases, unchanged. `packages/course/python-full/files.json` names each file, where it is from and its SHA-256. Each library's licence is inside its own file, and goes to the learner with it.

- **Pyodide 314.0.8** (https://github.com/pyodide/pyodide), under the Mozilla Public License 2.0, Copyright the Pyodide contributors and Mozilla. Its source is at that address, at the tag `314.0.8`. It holds **CPython 3.14.2**, under the Python Software Foundation License 2, Copyright (c) 2001 Python Software Foundation.
- **numpy 2.4.6**, **pandas 3.0.2**, **contourpy**, **cycler** and **kiwisolver**, under BSD 3-Clause licences. **matplotlib 3.10.8**, under the Matplotlib licence, Copyright (c) 2012- Matplotlib Development Team.
- **fonttools**, **pyparsing**, **pytz** and **six**, under the MIT License. **Pillow**, under the MIT-CMU License. **packaging** and **python-dateutil**, under the BSD 2-Clause and 3-Clause licences, or the Apache License 2.0.

## Pictures on the website

The scenes on the website are finished pixel art by these artists, kept in `website/public/art/`. All were fetched from OpenGameArt and saved again with fewer colours. The block letters and the course tiles are Syntax's own.

| Our file | Work and artist | Licence | What was changed |
|---|---|---|---|
| `jupiter.png` | [Super Dead Space Gunner Merc Redux: Space Junkyard Environment](https://opengameart.org/content/super-dead-space-gunner-merc-redux-space-junkyard-environment) by Emcee Flesher. Its stars are adapted from [Iron Plague Nebula](https://opengameart.org/content/iron-plague-nebula1bmp) by Daniel Cook (CC BY). Its planet is adapted from a Juno picture, PIA21390, enhanced by Gabriel Fiset (CC BY), NASA/JPL-Caltech/SwRI/MSSS | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | None |
| `night-moon.png` | [Cethiel's Desert Redux as a 16-bit space background](https://opengameart.org/content/cethiels-desert-redux-as-a-16-bit-space-background) by Emcee Flesher, after Cethiel's Desert Background Redux by Cethiel. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Its ground alone, cropped, in night colours |
| `moon-and-sea.png` | [Moon and Sea Pixel Art Background](https://opengameart.org/content/moon-and-sea-pixel-art-background) by CraftPix.net | [OGA-BY 3.0](https://static.opengameart.org/OGA-BY-3.0.txt) | The layers are joined |
| `blue-star.png`, `blue-planet.png` | [Warped Space Shooter](https://opengameart.org/content/warped-space-shooter) by Luis Zuno (Ansimuz) | CC0 | The sky's two layers are joined |

## Shapes of the course pictures

The shapes in `src/site/pixelCards/shapes/` are made from the icons of [Game-icons.net](https://game-icons.net) ([game-icons/icons](https://github.com/game-icons/icons), commit `82d948812bfe3f269ef8f731dcdb07b08160edc4`, taken from the npm package `@iconify-json/game-icons`), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), and CC0 where the icon is by Viscious Speed or Zeromancer.

Icons made by Lorc, Delapouite, John Colburn, Felbrigg, John Redman, Carl Olsen, Sbed, PriorBlue, Willdabeast, Viscious Speed, Lord Berandas, Irongamer, HeavenlyDog, Lucas, Faithtoken, Skoll, Andy Meneely, Cathelineau, Kier Heyl, Aussiesim, Sparker, Zeromancer, Rihlsul, Quoting, Guard13007, DarkZaitzev, SpencerDub, GeneralAce135, Zajkonur, Catsu, Starseeker, Pepijn Poolman, Pierre Leducq, Caro Asercion and SeregaCthtuf.

Changes: `scripts/shapes.mjs` leaves some out, trims the rest and makes them 52 pixels wide, and `sculpture.ts` draws them as solid objects in Syntax's pixel style.

The signs and everyday things that set lacks are made from [Material Design Icons](https://github.com/Templarian/MaterialDesign) by Pictogrammers (Austin Andrews and contributors), taken from the npm package `@iconify-json/mdi` 1.2.3 and licensed under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). They are the ones named in `SIGNS` in `scripts/shapes.mjs`; none is a company's logo. Changes: the same as above.

## Pictures in three dimensions

**three.js** (MIT) draws the rover's planet in a lesson: https://github.com/mrdoob/three.js. Copyright © 2010-2026 three.js authors. It is used as an installed package, unchanged. One picture is made with it and kept here: `src/site/lesson/parts/stage3d/room.webp` is the light of its `RoomEnvironment`, blurred by its `PMREMGenerator`.

## Tools the website is built with

Astro (MIT) builds the website. It is used as an installed package and is not copied into this repository.

## The pictures behind Syntax

Pixel art by the artists below, in `src/site/shell/space/art/`, downloaded from OpenGameArt on 2026-12-24. We saved it as WebP, cut single asteroids out of their sheet and cut off parts that are never seen, and we move the artists' layers; the drawings themselves are unchanged. The banners of What's New and of the website's changelog show parts of the same pictures, standing still. Behind the rover's planet in a lesson (`src/site/lesson/parts/stage3d/skies.ts`, and `rover/flatMap.css` beside it) some of them hang one behind the other, made smaller, some repeated to all sides or tinted.

- **Warped Space Shooter** (`star-*`) and **Space Background** (`rings-*`) by Luis Zuno, @ansimuz (https://opengameart.org/content/warped-space-shooter, https://opengameart.org/content/space-background-3), CC0 1.0 (http://creativecommons.org/publicdomain/zero/1.0/).
- **Super Dead Space Gunner Merc Redux: Space Junkyard Environment** (`giant-*`, `rock-*`) by Emcee Flesher (https://opengameart.org/content/super-dead-space-gunner-merc-redux-space-junkyard-environment), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Its stars are from art by Daniel Cook (CC BY, https://opengameart.org/content/iron-plague-nebula1bmp), its asteroids from art by Varkalandar, Hansjörg Malthaner (CC BY, https://opengameart.org/content/four-asteroids-in-four-variants), its planet from an image of Jupiter enhanced by Gabriel Fiset (CC BY, https://photojournal.jpl.nasa.gov/catalog/PIA21390) based on images provided courtesy of NASA/JPL-Caltech/SwRI/MSSS.
- **Cethiel's Desert Redux as a 16-bit Space Background** (`desert-*`) by Emcee Flesher (https://opengameart.org/content/cethiels-desert-redux-as-a-16-bit-space-background), CC BY 4.0, after Cethiel's Desert Background Redux (https://opengameart.org/content/cethiels-desert-background-redux). Its planet was made by Viktor Hahn (Viktor.Hahn@web.de), CC BY 4.0, https://opengameart.org/content/17-planet-sprites.
- **Moon and Sea Pixel Art Background** (`sea-*`) by CraftPix.net 2D Game Assets (https://opengameart.org/content/moon-and-sea-pixel-art-background), OGA-BY 3.0 (https://static.opengameart.org/OGA-BY-3.0.txt).
