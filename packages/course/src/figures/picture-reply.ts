// What the picture of a page shows about an answer, in words. It is the reply to a wrong answer nobody wrote one for.
import type { PageContent, PageDoc } from '../doc.js'
import type { Said } from '../kinds.js'
import { claimInWords, claimOf, type Bar } from './bar-claim.js'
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

function figuresOf(page: PageDoc): Figure[] {
  const { figure } = (page.input ?? {}) as { figure?: Figure }
  return [...page.before ?? [], { figure }].flatMap(item => ('figure' in item && item.figure ? [item.figure] : []))
}

export function pictureReply(page: PageDoc, said: Said): string | null {
  for (const it of figuresOf(page)) {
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
  return null
}

/** What the picture may say on this page, or the longest of it where there is no end of answers, for its place to be kept. */
export function pictureReplies(page: PageDoc, says?: (input: unknown, answer: unknown) => Said): string[] {
  const { choices = [] } = (page.input ?? {}) as { choices?: { id: string }[] }
  const long = figuresOf(page).flatMap((it): Said[] => {
    if (it.type !== 'number-line') return []
    const names = it.marks.flatMap(mark => mark.name ?? []).sort((a, b) => b.length - a.length)
    return [it.sum === undefined ? it.high - it.low : `${it.high} - ${it.high - 1} = ${it.sum}`, { inTurn: names.slice(0, 2), against: [0] }]
  })
  return [...choices.map(choice => says?.(page.input, choice.id) ?? null), ...long].flatMap(said => (said === null ? [] : pictureReply(page, said) ?? []))
}
