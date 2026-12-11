/* The Syntax course renderer, as it runs inside a course frame (shared/coursePages.ts).

   It draws the page whose JSON sits in <script id="syntax-page-data"> into a shadow root on
   <div id="syntax-page">. The frame runtime morphs the frame's DOM to the frame's HTML on every
   update and would wipe anything drawn into the light DOM; it never walks a shadow root. When the
   page changes, the morph replaces the JSON script's text, and a MutationObserver here draws the
   new page in place, so an AI's change shows at once.

   Every page kind the course core defines is drawn with Syntax's own player pieces (copied into
   kinds/site/, see kinds/pages.tsx), inside the lesson surface a learner sees on a phone. This is
   the author's preview: the page can be tried, but the main button never checks, reveals or sends. */
import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { COURSE_PAGE_DATA_ID, COURSE_PAGE_ROOT_ID, type CoursePageData } from '../../shared/coursePages.ts'
import { allCss, splitFonts } from './css.ts'
import { CoursePage, type Read } from './kinds/pages.tsx'
import { DOCUMENT_CSS, PAGE_CSS } from './styles.ts'

function readPage(): Read {
  const text = document.getElementById(COURSE_PAGE_DATA_ID)?.textContent ?? ''
  try {
    const value = JSON.parse(text) as Partial<CoursePageData>
    if (typeof value?.id !== 'string' || typeof value?.kind !== 'string') {
      return { ok: false, reason: 'This page has no id or kind.', text }
    }
    return { ok: true, page: { id: value.id, kind: value.kind, input: value.input }, text }
  } catch {
    return { ok: false, reason: 'This page’s data does not parse.', text }
  }
}

/** Dark when the frame says so: a `dark` class or `data-theme="dark"` on its html or body. */
function frameTheme(): 'light' | 'dark' {
  for (const element of [document.documentElement, document.body]) {
    if (!element) continue
    if (element.classList.contains('dark') || element.dataset.theme === 'dark') return 'dark'
  }
  return 'light'
}

function adoptDocumentCss(css: string): void {
  try {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  } catch (error) {
    /* an engine without constructable sheets still draws the page, in fallback fonts */
    console.error('[course-render] the fonts could not be added to the frame', error)
  }
}

function mount(): void {
  const host = document.getElementById(COURSE_PAGE_ROOT_ID)
  if (!host) {
    console.error('[course-render] the frame has no #' + COURSE_PAGE_ROOT_ID)
    return
  }
  const { page, fonts } = splitFonts(allCss() + '\n' + PAGE_CSS)
  adoptDocumentCss(fonts + '\n' + DOCUMENT_CSS)
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = page
  const container = document.createElement('div')
  container.className = 'root'
  shadow.replaceChildren(style, container)
  const root: Root = createRoot(container)
  let last = ''
  let lastTheme = ''
  const draw = () => {
    const theme = frameTheme()
    if (theme !== lastTheme) {
      lastTheme = theme
      container.dataset.theme = theme
      /* the copied parts read the theme from the document, as they do on the website */
      document.documentElement.dataset.theme = theme
    }
    const read = readPage()
    if (read.text === last) return
    last = read.text
    root.render(
      <StrictMode>
        <CoursePage read={read} theme={theme} />
      </StrictMode>,
    )
  }
  draw()
  const observer = new MutationObserver(draw)
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] })
}

mount()
