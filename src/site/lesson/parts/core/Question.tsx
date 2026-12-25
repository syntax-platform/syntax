// The words over what is handled: the setting, quietly, and under it the one thing that is asked.
import { Fragment } from 'react'
import { askedOf } from './asked'
import { Rich } from './Rich'

/** Longer than this is read, so its lines start at one edge. */
const READ = 200
const LONG_ASK = 160

export function Setting({ text }: { text: string }) {
  const all = text.split(/\n+/).filter(line => line.trim())
  return all.map((line, index) => <p key={index} className="sx-page-setting" data-read={text.length > READ || undefined}><Rich text={line} /></p>)
}

/** Every kind of page says its question with this. `before` is a setting the page brings apart from its question, and
 *  `how` a few words under it, only where what is handled does not show how to answer. */
export function Question({ text, before = '', how, id }: { text: string; before?: string; how?: string; id?: string }) {
  const { setting, ask, after } = askedOf(text)
  return (
    <div className="sx-question" id={id} data-read={before.length + setting.length > READ || undefined}>
      {[before, setting].map((words, at) => <Fragment key={at}>{words ? <Setting text={words} /> : null}</Fragment>)}
      <p className="sx-page-prompt" data-read={ask.length > LONG_ASK || undefined}><Rich text={ask} full /></p>
      {after ? <Setting text={after} /> : null}
      {how ? <p className="sx-page-how">{how}</p> : null}
    </div>
  )
}
