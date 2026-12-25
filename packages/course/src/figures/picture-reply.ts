// What the picture of a page shows about an answer, in words. It is the reply to a wrong answer nobody wrote one for.
import type { PageContent, PageDoc } from '../doc.js'
import type { Said } from '../kinds.js'
import { sayNumber } from '../said-number.js'
import { claimInWords, claimOf, type Bar } from './bar-claim.js'
import { landingInWords } from './number-line.js'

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
      const bars = namedAsAsked(it.bars, page)
      const words = claimInWords(said, it.bars, bars)
      if (claimOf(said, it.bars)) return words
      if (words) return `${words} Read the question once more.`
    }
  }
  return null
}
