# Third-Party Notices

Syntax adapts code from the projects below. Each one's notice is kept here as its licence asks.

## T3 Code

Source: https://github.com/pingdotgg/t3code, commit `f15c6d2654f8bcc8def977ddcbdc0d434e7245b9`.

What was adapted, and into which Syntax file:

| T3 Code file | Syntax file | What was kept |
|---|---|---|
| `apps/marketing/src/layouts/Layout.astro` | `website/src/layouts/Layout.astro` | The page frame: the bar that gains a line on scroll, the container, the rise-in on load, the footer's shape |
| `apps/marketing/src/pages/[...locale]/index.astro` | `website/src/pages/index.astro` | The top of the home page: a centred title over a large framed picture of the app, in a box of its own so rising in and tilting do not fight |
| `apps/marketing/src/pages/404.astro` | `website/src/pages/404.astro` | The layout of the page |
| `apps/marketing/src/lib/homeMotion.ts` | `website/src/lib/pageMotion.ts` | Leaning toward the pointer, and looping only while on screen |
| `apps/marketing/scripts/copy-docs.mjs` | `website/scripts/copy-docs.mjs` | Copying the built docs beside the website |
| `apps/web/src/components/SidebarStageBackdrop.tsx`, its styles in `apps/web/src/index.css` | `src/site/channelSky/` | How the top bar on Dev and Beta is painted: a sky or blueprint behind the bar, built from a ground with pools of light, tiny stars, blurred clouds, squared paper, a ruler and measuring lines, melting into the page at its foot, with white words and borderless controls on it |
| `apps/docs/blume.config.ts` | `website/docs/blume.config.ts` | Building the docs sidebar from a list in the docs' front page |
| `apps/docs/theme.css` | `website/docs/theme.css` | The docs frame, sidebar and type scale |
| `packages/shared/src/devHome.ts` | `scripts/dev-home.mjs`, and the idea in `src/site/core/dev/devHomeScript.ts` | Telling a worktree from the main checkout, and giving Dev a home of its own that outranks the live one |
| `scripts/dev-runner.ts`, `scripts/lib/dev-runner-lock.ts` | `scripts/dev-home.mjs` | A worktree's own port, the next free one, and one Dev per folder of saved data |
| `scripts/whats-new-clip.ts` | `scripts/feature-clip.mjs` | The whole of it, in plain Node |
| `AGENTS.md` | `AGENTS.md` | The document structure and operational section layout, rewritten for Syntax |
| `.agents/skills/test-t3-app/`, `test-t3-mobile/`, `record-feature-clip/` | `.claude/skills/test-syntax/` (including `agents/openai.yaml`, `references/dev-fixtures.md`), `test-syntax-phone/` (including `agents/openai.yaml`, `scripts/open-phone.sh`), `record-feature-clip/`, mirrored via `.agents/skills` | The skill structure, workflow rigor, and helper layout, adapted for Syntax |
| `.agents/skills/launch-video/` (`SKILL.md`, `assets/kit.js`, `template/real.html`, and in `scripts/`: `chrome`, `capture`, `find`, `snapshot`, `new`, `render`, `sheet`, and `openBrowser` from `stage-env`) | `.claude/skills/launch-video/` | The text, the motion helpers and the scripts, without their fonts, logo, colours for their product, mock or stagings |

Nothing else was taken: no name, logo, picture, icon, font or testimonial, and no wording outside the skills listed above. The website's words, colours, type, pictures and links are Syntax's own, the drawings in the top bar included.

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

Sources: https://github.com/ppy/osu, commit `ffe52fc875102cbc92e6780de9e6081c26d204bc`, and https://github.com/ppy/osu-framework, commit `25ba9ae63adbaeca622dcb18f002337e08b088d8`. Licensed under the MIT Licence. osu!: Copyright (c) 2025 ppy Pty Ltd. osu!framework: Copyright (c) 2024 ppy Pty Ltd. The notices are in `vendor/osu/osu/LICENCE`, `vendor/osu/osu-framework/LICENCE` and `src/site/library/carousel/LICENCE`.

`vendor/osu/` holds byte-for-byte copies of the song select source files, keeping their paths, so Syntax's version can be compared with the original line by line (`vendor/osu/SONG-SELECT.md`). They are never built, tested, type-checked or linted: the app's `tsconfig` and the test runner only read `src/`, and nothing imports from `vendor/`.

The Labs view "New Library" (DECISIONS N174, N175) is converted from those files into TypeScript, React and CSS in `src/site/library/carousel/`, keeping their names, constants and order. Each file names the vendored files it came from in its first lines. What changed: courses, lessons and Library sections stand in for beatmap sets, beatmaps and groups; browser elements stand in for osu!framework drawables; the list sits on the left and the details on the right (N175); type is Plus Jakarta Sans.

| Vendored file | Syntax file |
|---|---|
| `osu-framework/.../Utils/Interpolation.cs`, `.../Graphics/Containers/ScrollContainer.cs` | `physics.ts` |
| `osu-framework/.../Graphics/Transforms/DefaultEasingFunction.cs` | `Easing.ts` |
| `osu/.../Screens/Play/PlayerLoader.cs`, `BeatmapMetadataDisplay.cs`, `PlayerLoaderDisclaimer.cs`, `PlayerSettings/VisualSettings.cs`, `Graphics/UserInterface/LoadingSpinner.cs` | `PlayerLoader.tsx` |
| `osu/.../Overlays/MedalOverlay.cs`, `.../Overlays/MedalAnimation.cs`, `.../Overlays/MedalSplash/DrawableMedal.cs` | `MedalOverlay.tsx` |
| `osu/osu.Game/Graphics/OsuColour.cs`, `osu.Game/Overlays/OverlayColourProvider.cs` | `OsuColour.ts` |
| `osu.Game/Graphics/Carousel/Carousel.cs`, `Carousel.ScrollContainer.cs`, `CarouselItem.cs` | `Carousel.tsx`, `BeatmapCarousel.ts` |
| `osu.Game/Screens/Select/BeatmapCarousel.cs`, `BeatmapCarouselFilterGrouping.cs` | `BeatmapCarousel.ts` |
| `osu.Game/Screens/Select/Panel.cs`, `PanelBeatmapSet.cs`, `PanelBeatmapSet.SpreadDisplay.cs`, `PanelSetBackground.cs`, `PanelBeatmap.cs`, `PanelGroup.cs` | `Panel.tsx`, `PanelBeatmapSet.tsx`, `PanelSetBackground.tsx`, `PanelBeatmap.tsx`, `PanelGroup.tsx` |
| `osu.Game/Beatmaps/Drawables/BeatmapSetOnlineStatusPill.cs`, `StarRatingDisplay.cs` | `BeatmapSetOnlineStatusPill.tsx`, `StarRatingDisplay.tsx` |
| `osu.Game/Screens/Select/BeatmapTitleWedge*.cs`, `WedgeBackground.cs` | `BeatmapTitleWedge.tsx`, `WedgeBackground.tsx` |
| `osu.Game/Screens/Select/BeatmapDetailsArea*.cs`, `BeatmapMetadataWedge*.cs` | `BeatmapDetailsArea.tsx`, `BeatmapMetadataWedge.tsx` |
| `osu.Game/Screens/Backgrounds/BackgroundScreenBeatmap.cs`, `osu.Game/Graphics/Containers/UserDimContainer.cs` | `BackgroundScreenBeatmap.tsx` |
| `osu.Game/Screens/Select/SongSelect.cs`, `FilterControl.cs`, `SongSelectTouchInputDetector.cs`, `Screens/Footer/ScreenFooter.cs`, `osu.Game/OsuGame.cs` | `SongSelect.tsx`, `song-select.css` |
| `osu.Game/Screens/Menu/MainMenu.cs`, `ButtonSystem.cs`, `ButtonArea.cs`, `FlowContainerWithOrigin.cs`, `MainMenuButton.cs`, `OsuLogo.cs`, `LogoVisualisation.cs`, `Graphics/Containers/ParallaxContainer.cs`, `Screens/OsuScreenStack.cs`, `Overlays/Toolbar/Toolbar*.cs`, `Overlays/SettingsPanel.cs`, `Overlays/SettingsOverlay.cs`, `Overlays/Settings/SettingsSidebar.cs` | `src/site/osuShell/` |

Nothing else was taken: no osu! textures, sounds, fonts, words, names or logos. osu-resources (CC BY-NC 4.0) is not used, and its Torus and Venera fonts need a commercial licence, so they are not used either; if any osu-resources file ever is, it is listed in its own section here as non-commercial, with attribution and a note of what was changed.

## Excalidraw MCP

Source: https://github.com/excalidraw/excalidraw-mcp, commit `157aa23ceb1976008aadc89eb05e3444060f09d6`.

What was adapted, and into which Syntax file:

| Excalidraw MCP file | Syntax file | What was kept |
|---|---|---|
| `src/mcp-app.tsx` | `src/site/create/aiWindow/AiWindow.tsx`, `src/site/create/aiWindow/mcpBridge.ts` | The MCP Apps host-bridge lifecycle (`ontoolinputpartial`, `ontoolinput`, `ontoolresult`, `onhostcontextchanged`, `requestDisplayMode` inline/fullscreen switching, and `openLink`) |
| `src/dev-mock.ts` | `src/site/create/aiWindow/devMock.ts` | The mock `App` harness that drives the real MCP App component in standalone development |
| `src/edit-context.ts` | `src/site/create/aiWindow/editContext.ts` | Persisting user edits locally and debouncing `updateModelContext` back to the AI host without stopping it |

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

Syntax's opening intro (Labs, Welcome Intro) is osu!'s welcome intro followed by its triangles intro, converted line by line from osu!'s own code. The original files are kept unchanged in `vendor/osu/` (with ppy's licences and a README naming the commits) so anyone can compare; `vendor/` is never built, tested or shipped. The converted code sits in `src/site/welcome/intro/` with ppy's licence in its `LICENCE` file, and each file's header names the files it was converted from.

| osu! file | Syntax file |
|---|---|
| `osu.Game/Screens/Menu/IntroWelcome.cs` | `src/site/welcome/intro/IntroWelcome.ts` |
| `osu.Game/Screens/Menu/IntroTriangles.cs`, osu-framework `Graphics/Shapes/Triangle.cs`, `Utils/RNG.cs` | `src/site/welcome/intro/IntroTriangles.ts` |
| `osu.Game/Screens/Menu/IntroScreen.cs`, `MainMenu.cs`, `osu.Game/Graphics/Containers/ScalingContainer.cs` | `src/site/welcome/intro/IntroScreen.ts` |
| `osu.Game/Screens/Menu/LogoVisualisation.cs` | `src/site/welcome/intro/LogoVisualisation.ts` |
| `osu.Game/Graphics/Sprites/LogoAnimation.cs` | `src/site/welcome/intro/LogoAnimation.ts` |
| osu-framework `Graphics/Transforms/DefaultEasingFunction.cs`, `Graphics/TransformableExtensions.cs` | `src/site/welcome/intro/Transforms.ts` |

Two things are changed on screen: the word "osu!" reads "Syntax" (with Syntax's monochrome "SEE IT ; LEARN IT" banner replacing osu!'s four game-mode icons), and osu!'s logo is Syntax's S mark, drawn as outlines in the same way. osu!'s name and logo are trademarks of ppy Pty Ltd and are not used. osu!'s font, Torus, needs a commercial licence, so the words use Plus Jakarta Sans, which Syntax already ships.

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

## Official vendor agent skills, unchanged

Installed as published in `.claude/skills/` (mirrored at `.agents/skills/`), next to the Syntax-specific `clerk`, `railway`, and `cloudflare-pages` skills above:

- **Clerk** (`clerk-cli`, `clerk-react-patterns`, `clerk-custom-ui`, `clerk-mcp-server`, `clerk-testing`): https://github.com/clerk/skills, commit `2daa3320d35ce7093159b0abbd7bef37fd2da871`, MIT License.
- **Railway** (`use-railway`): https://github.com/railwayapp/railway-skills, commit `a4064f24f16d856f74d4183abacb876533776c82`, MIT License.
- **Cloudflare** (`wrangler`, `frameworks-on-cloudflare`): https://github.com/cloudflare/skills, commit `632f781b4a1f889050af7dbf70e83375135ba1ad`, Apache License 2.0.

## Code pages

Writing, colouring and running code in a lesson uses these installed packages, unchanged. All are under the MIT License, and nothing of theirs is copied into this repository.

- **CodeMirror 6** (`@codemirror/autocomplete`, `commands`, `lang-javascript`, `language`, `state`, `view`): https://github.com/codemirror. Copyright (C) 2018 by Marijn Haverbeke and others.
- **Lezer** (`@lezer/common`, `css`, `highlight`, `html`, `java`, `javascript`, `json`, `python`): https://github.com/lezer-parser. Copyright (C) 2018 by Marijn Haverbeke and others.
- **Sucrase**: https://github.com/alangpierce/sucrase. Copyright (c) 2012-2018 various contributors.
- **quickjs-emscripten** (`quickjs-emscripten-core`, `@jitl/quickjs-wasmfile-release-sync`), which runs an author's solution when a course is made: https://github.com/justjake/quickjs-emscripten. Copyright (c) 2019-2024 Jake Teton-Landis. It holds QuickJS, Copyright (c) 2017-2021 Fabrice Bellard and Charlie Gordon.

## Tools the website is built with

Astro (MIT) builds the website and blume (MIT, copyright Hayden Bleasel) builds the docs. They are used as installed packages and are not copied into this repository.
