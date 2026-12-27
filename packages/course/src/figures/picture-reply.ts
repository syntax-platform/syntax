// What the picture of a page shows about an answer, in words. It is the reply to a wrong answer nobody wrote one for.
import type { PageContent, PageDoc } from '../doc.js'
import type { Said, SaidOne } from '../lesson-types.js'
import { barOf, claimInWords, claimOf, type Bar } from './bar-claim.js'
import { GraphShown, landingOnGraphInWords } from './graph.js'
import { lineReply } from './number-line.js'

type Figure = Extract<PageContent, { figure: unknown }>['figure']

/** The bars by the names the question and its answers give them: "Wednesday" where the chart has only room for "Wed". */
function namedAsAsked(bars: readonly Bar[], page: PageDoc): Bar[] {
  const { prompt = '', choices = [] } = page.input as { prompt?: string; choices?: { label: string }[] }
  const words = new Set([prompt, ...choices.map(choice => choice.label)].join(' ').match(/\p{L}+/gu) ?? [])
  return bars.map(bar => {
    const whole = bar.label.length < 3 ? [] : [...words].filter(word => word.length > bar.label.length && word.startsWith(bar.label))
    return whole.length === 1 ? { ...bar, label: whole[0]! } : bar
  })
}

/** Of the words put into a sentence, those the picture knows. "Oslo" has a place on it, and "further" has none. */
export function knownTo(page: PageDoc, said: Said): Said {
  if (!Array.isArray(said)) return said
  const known = (said as readonly SaidOne[]).filter(one => (page.before ?? []).some(item => 'figure' in item && (
    item.figure.type === 'bars' ? barOf(one, item.figure.bars) !== null
      : item.figure.type === 'number-line' && item.figure.marks.some(mark => mark.name === one || mark.at === one))))
  return known.length ? known : null
}

export function pictureReply(page: PageDoc, said: Said): string | null {
  const { figure } = (page.input ?? {}) as { figure?: Figure }
  const figures = [...page.before ?? [], { figure }].flatMap(item => ('figure' in item && item.figure ? [item.figure] : []))
  for (const it of figures) {
    if (it.type === 'number-line') {
      const words = lineReply(it, said)
      if (words) return words
    }
    if (it.type === 'bars') {
      const bars = namedAsAsked(it.bars, page)
      const words = claimInWords(said, it.bars, bars)
      if (claimOf(said, it.bars)) return words
      if (words) return `${words} Read the question once more.`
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
