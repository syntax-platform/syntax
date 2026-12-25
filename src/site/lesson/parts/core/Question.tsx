// The words over what is handled: the one thing that is asked, large, and nothing small over it. What leads to it is part
// of it when it is short, and else stands under it.
import { createContext, useContext, type ReactNode } from 'react'
import { plain, QUESTION_HOLDS } from '@syntax-platform/course/parts/core/text'
import { askedOf } from './asked'
import { Rich } from './Rich'

/** Longer than this is read, so its lines start at one edge. */
const READ = 200
const LONG_ASK = 160

/** What a question needs to be told, in the size a text is read in. */
export function Facts({ text }: { text: string }) {
  return text.split(/\n+/).filter(line => line.trim()).map((line, index) => <p key={index} className="sx-page-facts" data-read={text.length > READ || undefined}><Rich text={line} /></p>)
}

export interface AboveParts { words: string; picture: ReactNode }
export const NOTHING_ABOVE: AboveParts = { words: '', picture: null }
/** What the page brings to stand with its question. */
export const Above = createContext<AboveParts>(NOTHING_ABOVE)

/** The words of a question in two parts: what stands large, and the facts under it. */
export function partedQuestion(text: string, before = ''): { large: string; facts: string } {
  const { setting, ask, after } = askedOf(text)
  const whole = [before, setting, ask, after].filter(Boolean).join(' ').replace(/\s*\n+\s*/g, ' ')
  // "The table `orders`:" is the title of the figure under it.
  const leads = /[:：]\s*$/u.test(before)
  return !leads && plain(whole).length <= QUESTION_HOLDS ? { large: whole, facts: '' } : { large: ask, facts: [before, setting, after].filter(Boolean).join('\n') }
}

/** Every kind of page says its question with this. `before` is what the page brings apart from its question, and `how` a
 *  few words under it, only where what is handled does not show how to answer. */
export function Question({ text, before, how, id }: { text: string; before?: string; how?: string; id?: string }) {
  const above = useContext(Above)
  const { large, facts } = partedQuestion(text, before ?? above.words)
  return (
    <>
      <div className="sx-question" id={id} data-read={facts.length > READ || undefined}>
        <p className="sx-page-prompt" data-read={large.length > LONG_ASK || undefined}><Rich text={large} full /></p>
        <Facts text={facts} />
        {how ? <p className="sx-page-how">{how}</p> : null}
      </div>
      {above.picture}
    </>
  )
}
