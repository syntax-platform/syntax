# Third-Party Notices

Syntax adapts code from the projects below. Each one's notice is kept here as its licence asks.

## PhET Interactive Simulations

Simulations by PhET Interactive Simulations, University of Colorado Boulder, licensed under CC BY 4.0 (https://phet.colorado.edu, https://creativecommons.org/licenses/by/4.0/).

Syntax serves the versions named in `packages/course/src/lesson-types/maths/simulation/` and `packages/course/src/lesson-types/science/simulation/`, all published before 29 March 2026, when PhET moved newer ones to a non-commercial licence. `scripts/simulations.mjs` refuses a file under any other licence. Changes: one script of Syntax's is added at the end of each file. It sets the simulation the way a lesson asks and can leave out controls the lesson does not use. On some screens it shows the drawing alone, without PhET's panels, buttons, bar and logo, larger and in Syntax's colours. PhET's program inside the file is not edited. The credit stands on each simulation as "PhET · CC", and leads to PhET and to the licence. PhET is a trademark of the Regents of the University of Colorado, which does not endorse Syntax.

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

Two files in Syntax are still converted from them. One is `src/site/library/medal/MedalOverlay.tsx` (with `medalOverlay.css`), rewritten in TypeScript and CSS and naming its sources in its first lines. It is the finished-course celebration, from `osu.Game/Overlays/MedalOverlay.cs`, `MedalAnimation.cs` and `MedalSplash/DrawableMedal.cs`; it shows Syntax's own card instead of a medal. Earlier versions of the Labs view "New Library" converted much more of song select; that code is gone (DECISIONS N178, N181).

The way the Library's drop-downs open and shut, `src/site/library/moves.ts`, is converted from `osu.Game/Graphics/Carousel/Carousel.cs`: everything has its new place at once and is drawn on its way there from where it was seen last, and new rows start under the one before. Changes: rewritten in TypeScript for a web page, with a set length of time in place of a damped one.

Nothing else was taken: no osu! textures, fonts, words, names or logos. The intro's voice comes from osu-resources (CC BY-NC 4.0) and is listed in "osu!resources" below. Its Torus and Venera fonts need a commercial licence, so they are not used.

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

## W3Schools

Source: the W3Schools tutorials, https://www.w3schools.com, © Refsnes Data. Not openly licensed. The order in which they teach and how their pages are built were studied, with written permission, for `packages/mcp/guidance/subjects/coding.md`. No sentence, example or code of theirs is in Syntax. Pages studied:

- Python: [Intro](https://www.w3schools.com/python/python_intro.asp), [Variables](https://www.w3schools.com/python/python_variables.asp), [Data Types](https://www.w3schools.com/python/python_datatypes.asp), [Strings](https://www.w3schools.com/python/python_strings.asp), [Booleans](https://www.w3schools.com/python/python_booleans.asp), [Operators](https://www.w3schools.com/python/python_operators.asp), [If Else](https://www.w3schools.com/python/python_conditions.asp), [While Loops](https://www.w3schools.com/python/python_while_loops.asp), [For Loops](https://www.w3schools.com/python/python_for_loops.asp), [Lists](https://www.w3schools.com/python/python_lists.asp), [Functions](https://www.w3schools.com/python/python_functions.asp), [Dictionaries](https://www.w3schools.com/python/python_dictionaries.asp), [Classes](https://www.w3schools.com/python/python_classes.asp)
- JavaScript: [Output](https://www.w3schools.com/js/js_output.asp), [Variables](https://www.w3schools.com/js/js_variables.asp), [If Else](https://www.w3schools.com/js/js_if_else.asp), [For Loop](https://www.w3schools.com/js/js_loop_for.asp), [Arrays](https://www.w3schools.com/js/js_arrays.asp), [Functions](https://www.w3schools.com/js/js_functions.asp), [Objects](https://www.w3schools.com/js/js_objects.asp)
- SQL: [SELECT](https://www.w3schools.com/sql/sql_select.asp), [WHERE](https://www.w3schools.com/sql/sql_where.asp), [ORDER BY](https://www.w3schools.com/sql/sql_orderby.asp), [AND](https://www.w3schools.com/sql/sql_and.asp), [COUNT](https://www.w3schools.com/sql/sql_count.asp), [GROUP BY](https://www.w3schools.com/sql/sql_groupby.asp), [Joins](https://www.w3schools.com/sql/sql_join.asp), [INSERT](https://www.w3schools.com/sql/sql_insert.asp), [UPDATE](https://www.w3schools.com/sql/sql_update.asp), [DELETE](https://www.w3schools.com/sql/sql_delete.asp)

## osu! and osu-framework

Source: https://github.com/ppy/osu, commit `ffe52fc875102cbc92e6780de9e6081c26d204bc`, and https://github.com/ppy/osu-framework, commit `25ba9ae63adbaeca622dcb18f002337e08b088d8`. Licensed under the MIT Licence. Copyright (c) ppy Pty Ltd.

The first version of Syntax's opening intro was converted from osu!'s welcome and triangles intros. That code is gone: the intro in `src/site/welcome/intro/` is Syntax's own, and only its voice comes from osu!resources (below). osu!'s name and logo are trademarks of ppy Pty Ltd and are not used. The notice is kept for the code named in "osu! and osu!framework" above.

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

Source: https://github.com/ppy/osu-resources, commit `9451417dbd49db32a0583355c2f466bc9728a2df`. Licensed under Creative Commons Attribution-NonCommercial 4.0 International (https://creativecommons.org/licenses/by-nc/4.0/). Copyright (c) ppy Pty Ltd. "welcome to osu!" is by nekodex.

Used in the intro:

- `src/site/welcome/intro/audio/welcome.m4a`, made from `Samples/Intro/Welcome/welcome.mp3` and `Samples/Intro/Welcome/welcome_piano.mp3`. Only the spoken "welcome" is kept, stretched to hold and fade. The build-up before it also uses "Cinematic Riser #3 subtle" by BeaconStudio and "Reverse Swell 2.5s" by Qvantor, both CC0 1.0 from freesound.org. What changed is listed in `src/site/welcome/intro/audio/LICENCE.md`.

This material may be used only in a non-commercial way. Syntax is free. If Syntax is ever offered commercially, this sound must be replaced first.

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

## Icons of the courses

Most course icons (`src/site/pixelIcons/`) begin as line icons from [Lucide](https://github.com/lucide-icons/lucide), taken from the npm package `lucide-react`. Changes: `pixelize.ts` fills them, colours them, draws them again in large pixels with an outline and a shadow, and moves their parts. The other icons of Lucide stand in the app's buttons unchanged. Lucide's license, with Feather's for the icons that came from it:

````text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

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
````

## Pictures in three dimensions

**three.js** (MIT) draws the rover's planet in a lesson: https://github.com/mrdoob/three.js. Copyright © 2010-2026 three.js authors. It is used as an installed package, unchanged. One picture is made with it and kept here: `src/site/lesson/parts/stage3d/room.webp` is the light of its `RoomEnvironment`, blurred by its `PMREMGenerator`.

## tldraw

**tldraw** 3.15.6 keeps the ink on the paper a question is worked out on by hand (`src/site/lesson/parts/paper/Paper.tsx`): https://github.com/tldraw/tldraw. Copyright © tldraw, Inc. It is used as an installed package, unchanged, under its own license, which is not an open source one. The tools around the paper are ours. Its mark, "made with tldraw", stays in sight on the paper, and nothing in Syntax may hide it, change it or stop its license check. Anyone who builds on Syntax gets tldraw under the same license, warranty disclaimer and limit of liability, copied here word for word:

````text
# tldraw license

This License from tldraw, Inc. (“tldraw”) governs your use of the accompanying Software. By using the Software, you accept the terms of this License. The tldraw software is copyrighted by tldraw Inc.

## Permissions

Subject to the following conditions, you are permitted to:

- Use the Software in your commercial or non-commercial projects.
- Modify the Software to suit your needs.
- Bundle the Software with your own projects.
- Submit modifications of the Software to tldraw.

## Conditions

In exchange for these permissions, you agree:

- Not to disable, hide, remove, or alter the Watermark.
- Not to disable, change, or interfere with the license key validation process that governs the display of the Watermark.
- Not to remove any copyright or other notices from the Software.
- Not to make the Software available under a license that supersedes or negates the effect of this License.
- Not to distribute the Software or modifications of the Software as a standalone product, but only as part of another application.
- To include a verbatim copy of this License in any distribution of the Software.
- To comply with tldraw's [trademark policy](https://github.com/tldraw/tldraw/blob/main/TRADEMARKS.md).

### Termination

Your license to use the Software will terminate automatically if you breach any terms of this License or initiate a copyright, trade secret, or patent claim against tldraw, any of its affiliates, or any user of the Software (including as modified by you).

### Disclaimer of Warranties

The Software is provided "AS IS," without any warranties. This includes any implied warranties of merchantability, fitness for a particular purpose, or non-infringement. You must pass this disclaimer on whenever you distribute the Software or derivative works.

### Limitation of Liability

tldraw is not liable for any damages related to the Software or this License, including direct, indirect, special, or incidental damages, to the fullest extent permitted by law. You must pass this limitation of liability on whenever you distribute the Software or derivative works.

### Governing Law

This License is governed by the laws of Delaware, and the parties consent to exclusive jurisdiction in Delaware courts. The parties waive all defenses of lack of personal jurisdiction and forum non-conveniens.

### Entire Agreement / Assignment

This License is the entire agreement between the parties, and supersedes any and all prior agreements, understandings or communications, written or oral, between the parties relating to the subject matter hereof. This License may be assigned by tldraw without your prior consent.

### Reservation of Rights

tldraw reserves all rights not expressly granted to you in this License. tldraw owns all right, title, and interest in and to the Software.

## Alternative License

For alternative licensing, please contact sales@tldraw.com. If you wish to use the tldraw SDK without displaying the Watermark, please visit [https://tldraw.dev/#pricing](https://tldraw.dev/#pricing) to purchase a Business License.
````

## WinBox

**WinBox** 0.2.82 moves and sizes the window with a full lesson's formulas (`src/site/lesson/parts/problem/full/Reference.tsx`): https://github.com/nextapps-de/winbox. Copyright © Nextapps GmbH. It is used as an installed package, unchanged, under the Apache License 2.0:

````text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
````

## Lesson words

Markdown on a lesson page is read by these installed packages, unchanged. Both are under the MIT License, and nothing of theirs is copied into this repository.

- **react-markdown**: https://github.com/remarkjs/react-markdown. Copyright (c) Espen Hovlandsdal and others.
- **micromark** and **mdast** GFM pieces for tables, strikethrough and task lists: https://github.com/micromark/micromark-extension-gfm and https://github.com/syntax-tree/mdast-util-gfm. Copyright (c) Titus Wormer and others.

## The voice of the lessons

Lessons are read aloud by **Kokoro-82M**, by hexgrad (https://huggingface.co/hexgrad/Kokoro-82M, https://github.com/hexgrad/kokoro), under the Apache License 2.0, whose text stands above under WinBox. `server/voice/make_model.py` cuts the model into three parts for onnxruntime, with its weights and its voice `af_heart` unchanged. `sound_of` and `parts_of` in `server/voice/say.py` are adapted from `KModel.forward_with_tokens` and `KPipeline.en_tokenize` of that package: between choosing how long and how high each sound is and making the sound, it changes both by our own profile.

## Tools the website is built with

Astro (MIT) builds the website. It is used as an installed package and is not copied into this repository.

## The pictures behind Syntax

Pixel art by the artists below, in `src/site/shell/space/art/`, downloaded from OpenGameArt on 2026-12-24. We saved it as WebP, cut single asteroids out of their sheet and cut off parts that are never seen, and we move the artists' layers; the drawings themselves are unchanged. The banners of What's New and of the website's changelog show parts of the same pictures, standing still. Behind the rover's planet in a lesson (`src/site/lesson/parts/stage3d/skies.ts`, and `rover/flatMap.css` beside it) some of them hang one behind the other, made smaller, some repeated to all sides or tinted.

- **Warped Space Shooter** (`star-*`) and **Space Background** (`rings-*`) by Luis Zuno, @ansimuz (https://opengameart.org/content/warped-space-shooter, https://opengameart.org/content/space-background-3), CC0 1.0 (http://creativecommons.org/publicdomain/zero/1.0/).
- **Super Dead Space Gunner Merc Redux: Space Junkyard Environment** (`giant-*`, `rock-*`) by Emcee Flesher (https://opengameart.org/content/super-dead-space-gunner-merc-redux-space-junkyard-environment), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Its stars are from art by Daniel Cook (CC BY, https://opengameart.org/content/iron-plague-nebula1bmp), its asteroids from art by Varkalandar, Hansjörg Malthaner (CC BY, https://opengameart.org/content/four-asteroids-in-four-variants), its planet from an image of Jupiter enhanced by Gabriel Fiset (CC BY, https://photojournal.jpl.nasa.gov/catalog/PIA21390) based on images provided courtesy of NASA/JPL-Caltech/SwRI/MSSS.
- **Cethiel's Desert Redux as a 16-bit Space Background** (`desert-*`) by Emcee Flesher (https://opengameart.org/content/cethiels-desert-redux-as-a-16-bit-space-background), CC BY 4.0, after Cethiel's Desert Background Redux (https://opengameart.org/content/cethiels-desert-background-redux). Its planet was made by Viktor Hahn (Viktor.Hahn@web.de), CC BY 4.0, https://opengameart.org/content/17-planet-sprites.
- **Moon and Sea Pixel Art Background** (`sea-*`) by CraftPix.net 2D Game Assets (https://opengameart.org/content/moon-and-sea-pixel-art-background), OGA-BY 3.0 (https://static.opengameart.org/OGA-BY-3.0.txt).
