// The words over what is handled, in the order somebody wrote them: what is told, and then what is asked.
import { createContext, useContext, type ReactNode } from 'react'
import { plain } from '@syntax-platform/course/parts/core/text'
import { askedOf } from './asked'
import { LessonWords } from './LessonWords'
import { Rich } from './Rich'

/** Up to this many letters a question is one paragraph. More is a story, and what is asked stands apart at its end. */
const WHOLE = 200
/** Lines somebody wrote apart are run together only when they are this short. */
const WHOLE_LINES = 110

/** Up to this many letters a question by itself beside its picture is a headline. */
const HEADLINE = 60

/** What a question needs to be told, in the size a text is read in. */
export function Facts({ text }: { text: string }) {
  return <LessonWords text={text} facts />
}

export interface AboveParts { words: string; picture: ReactNode }
export const NOTHING_ABOVE: AboveParts = { words: '', picture: null }
/** What the page brings to stand with its question. */
export const Above = createContext<AboveParts>(NOTHING_ABOVE)

export interface Parted { told: string; ask: string; under: string }

export function partedQuestion(text: string, before = ''): Parted {
  // "The table `orders`:" is the title of the figure under it, so it stays right over it.
  if (/[:：]\s*$/u.test(before)) {
    const own = partedQuestion(text)
    return { ...own, under: [own.under, before].filter(Boolean).join('\n') }
  }
  const { setting, ask, after } = askedOf(text)
  const whole = [before, setting, ask, after].filter(Boolean).join(' ').replace(/\s*\n+\s*/g, ' ')
  if (plain(whole).length <= (/\n/.test(before.trim() + text.trim()) ? WHOLE_LINES : WHOLE)) return { told: '', ask: whole, under: '' }
  return { told: [before, setting].filter(Boolean).join('\n'), ask, under: after }
}

/** Every lesson type says its question with this. `before` is what the page brings apart from its question, and `how` a
 *  few words under it, only where what is handled does not show how to answer. */
export function Question({ text, before, how, id, teach }: { text: string; teach?: string; before?: string; how?: string; id?: string }) {
  const above = useContext(Above)
  const source = before ?? above.words
  const block = /[\r\n]/.test(source) ? source : ''
  const { told, ask, under } = partedQuestion(text, block ? '' : source)
  return (
    <>
      <div className="sx-question" id={id} data-long={plain(told + ask + under).length > HEADLINE || undefined} data-story={Boolean(teach || told || under) || undefined}>
        {block && <Facts text={block} />}
        {teach && <LessonWords text={teach} />}
        <Facts text={told} />
        <p className="sx-page-prompt"><Rich text={ask} full /></p>
        <Facts text={under} />
        {how ? <p className="sx-page-how">{how}</p> : null}
      </div>
      {above.picture}
    </>
  )
}
