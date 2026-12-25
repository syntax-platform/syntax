// The words over what is handled: the setting, quietly, and under it the one thing that is asked.
import { Rich } from './Rich'

/** A setting longer than this is read, so its lines start at one edge. */
const READ = 200

const marks = (text: string) => ['`', '$', '**'].every(mark => text.split(mark).length % 2 === 1)

/** Paragraphs, with a question that ends its paragraph standing by itself. Only a question mark tells a question. */
function lines(text: string): string[] {
  const all = text.split(/\n+/).map(line => line.trim()).filter(Boolean)
  const last = all.at(-1)
  const parts = last && /^(.{16,}\p{L}{3}[^\s\p{L}]*[.!?][)”"]?)\s+([^.!?]{8,}\?)$/su.exec(last)
  return parts && marks(parts[1]!) ? [...all.slice(0, -1), parts[1]!, parts[2]!] : all
}

export function Setting({ text }: { text: string }) {
  const all = text.split(/\n+/).filter(line => line.trim())
  return all.map((line, index) => <p key={index} className="sx-page-setting" data-read={text.length > READ || undefined}><Rich text={line} /></p>)
}

/** Every kind of page says its question with this. `before` is a setting the page brings apart from its question, and
 *  `how` a few words under it, only where what is handled does not show how to answer. */
export function Question({ text, before = '', how, id }: { text: string; before?: string; how?: string; id?: string }) {
  const all = lines(text)
  const setting = [before, ...all.slice(0, -1)].filter(Boolean).join('\n')
  return (
    <div className="sx-question" id={id}>
      {setting ? <Setting text={setting} /> : null}
      <p className="sx-page-prompt"><Rich text={all.at(-1) ?? ''} /></p>
      {how ? <p className="sx-page-how">{how}</p> : null}
    </div>
  )
}
