# Third-Party Notices

Syntax adapts code from T3 Code, which is under the MIT License. Its notice is kept here as that licence asks.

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

Nothing else was taken: no name, logo, picture, icon, font, testimonial or wording. The words, colours, type, pictures and links are Syntax's own, the drawings in the top bar included.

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

## Tools the website is built with

Astro (MIT) builds the website and blume (MIT, copyright Hayden Bleasel) builds the docs. They are used as installed packages and are not copied into this repository.
