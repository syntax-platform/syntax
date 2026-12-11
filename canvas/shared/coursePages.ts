/* A Syntax course inside Canvas (syntax-platform/syntax, plan/design/foundation.md, N60).

   The course itself is one document with a version, kept by the server (server/courses.ts). On
   the canvas a lesson is a page and a course page is a frame drawn from that document, a view and
   never the source. The frame's HTML is this fixed wrapper around the page's JSON, drawn by the course
   renderer (src/course-render/), so every Doop mechanism (the live room, versions, comments,
   roles) keeps working, while the page itself only ever changes through the course core's
   operations (server/courses.ts). */

/** Where a course frame loads the renderer from: the web origin, which the iframe's srcdoc inherits. */
export const COURSE_RENDER_SRC = '/course-render.js'
/** The element the renderer draws into, inside a shadow root the frame's morph never walks. */
export const COURSE_PAGE_ROOT_ID = 'syntax-page'
/** The script element holding the page's JSON. */
export const COURSE_PAGE_DATA_ID = 'syntax-page-data'

/** A course page frame is a phone screen; a lesson's pages stand in one row, in order. */
export const COURSE_PAGE_SIZE = { width: 390, height: 760 } as const
const COURSE_PAGE_GAP = 64

/** The course's own fields, on its canvas. The course's name is the canvas's name. */
export interface CourseInfo {
  schemaVersion: 1
  /** the course's id in its `.syntax` file: lowercase words joined by hyphens */
  id: string
  description?: string
  subject?: string
  author?: string
  levelSize: number
}

/** One page of a course, as the course core defines it. */
export interface CoursePageData {
  id: string
  kind: string
  input: unknown
}

/** JSON that is safe inside a <script> element: no `<` can close it, and the two line
 *  separators JavaScript once rejected are escaped too. */
function scriptSafeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')
}

/** The frame HTML for one course page. Always the same wrapper; only the JSON differs. */
export function coursePageHtml(page: CoursePageData): string {
  const data = scriptSafeJson({ id: page.id, kind: page.kind, input: page.input })
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
    `<body><div id="${COURSE_PAGE_ROOT_ID}" data-syntax-course-page></div>` +
    `<script type="application/json" id="${COURSE_PAGE_DATA_ID}">${data}</script>` +
    `<script src="${COURSE_RENDER_SRC}" data-syntax-render></script></body></html>`
  )
}

const DATA_PATTERN = new RegExp(
  `<script type="application/json" id="${COURSE_PAGE_DATA_ID}"[^>]*>([\\s\\S]*?)</script>`,
)

/** The page a course frame shows, or the reason it shows none. Only for telling which frame
 *  shows which page: the course is read from its document, never from frames. */
export function pageFromFrameHtml(html: string): { ok: true; page: CoursePageData } | { ok: false; reason: string } {
  const match = DATA_PATTERN.exec(html)
  if (!match) return { ok: false, reason: 'the frame holds no course page' }
  let parsed: unknown
  try {
    parsed = JSON.parse(match[1]!)
  } catch {
    return { ok: false, reason: 'the course page JSON in the frame does not parse' }
  }
  if (!parsed || typeof parsed !== 'object')
    return { ok: false, reason: 'the course page in the frame is not an object' }
  const { id, kind, input } = parsed as Record<string, unknown>
  if (typeof id !== 'string' || typeof kind !== 'string')
    return { ok: false, reason: 'the course page in the frame has no id or kind' }
  return { ok: true, page: { id, kind, input } }
}

/** Whether a frame's HTML is a course page (its writes go through the course's operations). */
export function isCoursePageHtml(html: string): boolean {
  return html.includes(`id="${COURSE_PAGE_DATA_ID}"`)
}

/** Where the page at `index` of its lesson stands. */
export function coursePagePosition(index: number): { x: number; y: number } {
  return { x: index * (COURSE_PAGE_SIZE.width + COURSE_PAGE_GAP), y: 0 }
}
