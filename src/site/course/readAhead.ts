import { readPage, type PageDoc } from '@syntax-platform/course'
import { siteCourseKinds } from './kinds'

/** What formulas and the numbers of a graph are written in. The first words in a font wait for it, and for whatever stands in for it. */
const MATHS_FONTS = ['16px KaTeX_Main', 'italic 16px KaTeX_Math']
const hasMaths = (page: PageDoc) => /\$|"kind":"(?:plot|move-shape)"/.test(JSON.stringify(page))

/** Makes a page of a lesson quick to draw. One that cannot be read is told of by the lesson itself, and a font by its absence. */
export async function readAhead(page: PageDoc): Promise<void> {
  const kind = siteCourseKinds.get(page.kind)
  try {
    if (kind) readPage(page, kind)
    if (hasMaths(page)) await Promise.all(MATHS_FONTS.map(font => document.fonts?.load(font)))
  } catch { /* said later */ }
}
