// The words over what is handled: the setting, quietly, and under it the one thing that is asked.
import { createContext, Fragment, useContext, type ReactNode } from 'react'
import { askedOf } from './asked'
import { Rich } from './Rich'

/** Longer than this is read, so its lines start at one edge. */
const READ = 200
const LONG_ASK = 160

export function Setting({ text }: { text: string }) {
  const all = text.split(/\n+/).filter(line => line.trim())
  return all.map((line, index) => <p key={index} className="sx-page-setting" data-read={text.length > READ || undefined}><Rich text={line} /></p>)
}

export interface AboveParts { words: string; picture: ReactNode }
/** What the page brings to stand with its question. */
export const Above = createContext<AboveParts>({ words: '', picture: null })

/** Every kind of page says its question with this. `before` is a setting the page brings apart from its question, and
 *  `how` a few words under it, only where what is handled does not show how to answer. */
export function Question({ text, before, how, id }: { text: string; before?: string; how?: string; id?: string }) {
  const above = useContext(Above)
  const { setting, ask, after } = askedOf(text)
  const first = before ?? above.words
  return (
    <>
      <div className="sx-question" id={id} data-read={first.length + setting.length > READ || undefined}>
        {[first, setting].map((words, at) => <Fragment key={at}>{words ? <Setting text={words} /> : null}</Fragment>)}
        <p className="sx-page-prompt" data-read={ask.length > LONG_ASK || undefined}><Rich text={ask} full /></p>
        {after ? <Setting text={after} /> : null}
        {how ? <p className="sx-page-how">{how}</p> : null}
      </div>
      {above.picture}
    </>
  )
}
