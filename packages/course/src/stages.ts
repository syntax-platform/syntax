// The stages of a lesson that is built round problems: see the idea, watch one being solved, do one with help, do one alone.
// Nobody writes them down. A problem says who solves it, what comes before the first problem is for seeing the idea, and any
// other page belongs to the stage it stands in.
import type { PageDoc } from './doc.js'

export type Stage = 'see' | 'worked' | 'guided' | 'try'

/** The stage of each page, or null for a lesson without problems. */
export function stagesOf(pages: readonly Pick<PageDoc, 'kind' | 'input'>[]): Stage[] | null {
  let now: Stage = 'see'
  let any = false
  const stages = pages.map(({ kind, input }) => {
    if (kind === 'problem') {
      any = true
      now = (input as { stage: Stage }).stage
    }
    return now
  })
  return any ? stages : null
}
