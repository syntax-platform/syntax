/* The renderer's own rules, after Syntax's stylesheets (kinds/site/). Those are rewritten for the
   shadow root as they are bundled (vitePlugin.ts): `:root`, `html` and `body` become `.root`, the
   element the page is drawn in, so the website's light and dark tokens apply as they do there. */

/** In the page's shadow root. */
export const PAGE_CSS = `
:host { all: initial; display: block; }
.root { min-height: 100vh; }
/* A frame is one page of a phone screen: the lesson surface fills it, under no top row. */
.sx-course-preview { height: 100vh; min-height: 0; }
.sx-course-preview .sx-lesson-surface { margin-top: 12px; }
.sx-course-preview > .sx-page-note { margin: 24px; }
/* The site's phone-width disabled button lays its 5% face over the black base and reads as a black
   bar with no words; here the base is clear, so a disabled Check reads as it does on wide screens. */
.sx-course-preview .sx-lesson-action:disabled { background: transparent; }
.root[data-theme='dark'] .sx-course-preview .sx-lesson-action:disabled > span { background: #ffffff0d; color: #fff3; }
/* From src/site/pages/courseRemake.css: the designed graph's stage */
.sx-remake-lesson-stage { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.sx-remake-lesson-stage .sx-lesson-graph { width: min(396px, 100%); max-width: 396px; margin: 0; }
`

/** In the frame's document: font faces (a shadow root ignores them) and the frame's own edges. */
export const DOCUMENT_CSS = `
html, body { margin: 0; padding: 0; background: #fff; }
html[data-theme='dark'], html[data-theme='dark'] body { background: #141414; }
`
