// What the picture of a page shows about an answer, in words. It is the reply to a wrong answer nobody wrote one for.
import type { PageContent, PageDoc } from '../doc.js'
import type { Said } from '../kinds.js'
import { sayNumber } from '../said-number.js'
import { barOf, claimInWords, claimOf } from './bar-claim.js'
import { GraphShown, landingOnGraphInWords } from './graph.js'
import { landingInWords } from './number-line.js'

type Figure = Extract<PageContent, { figure: unknown }>['figure']

export function pictureReply(page: PageDoc, said: Said): string | null {
  const { figure } = (page.input ?? {}) as { figure?: Figure }
  const figures = [...page.before ?? [], { figure }].flatMap(item => ('figure' in item && item.figure ? [item.figure] : []))
  for (const it of figures) {
    if (it.type === 'number-line') {
      const place = it.marks.find(mark => mark.name === said)
      const words = place ? `${place.name} is at ${sayNumber(place.at)}. Read the question once more.` : landingInWords(it, said)
      if (words) return words
    }
    if (it.type === 'bars') {
      if (claimOf(said, it.bars)) return claimInWords(said, it.bars)
      if (barOf(said, it.bars) !== null) return `${claimInWords(said, it.bars)} Read the question once more.`
    }
  }
  for (const item of page.before ?? []) {
    if (!('plot' in item) || !item.answer) continue
    const plot = GraphShown.safeParse(item.plot)
    const words = plot.success ? landingOnGraphInWords(plot.data, item.answer, said) : ''
    if (words) return words
  }
  return null
}
