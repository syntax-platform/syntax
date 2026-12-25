// A program that asks, played for real: it stops at each question until the learner types an answer. Python cannot
// wait in here, so it runs again from the start with every answer so far. The same seed keeps chance the same.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CornerDownLeft } from 'lucide-react'
import { stoppedInWords, type CodeRun } from '@syntax-platform/course/parts/code/run'
import { Rich } from '../core/Rich'
import { bringIn } from './bringIn'

const MOST_ANSWERS = 60

export function Asking({ code, focus }: { code: string; focus?: boolean }) {
  const [typed, setTyped] = useState<readonly string[]>([])
  const [run, setRun] = useState<CodeRun | null>(null)
  const [failed, setFailed] = useState(false)
  const [seed] = useState(() => Math.random() * 2 ** 32 >>> 0)
  const field = useRef<HTMLInputElement>(null)
  const again = useRef<HTMLButtonElement>(null)
  const end = useRef<HTMLSpanElement>(null)
  /** Only someone who is playing gets the keyboard. */
  const playing = useRef(focus)
  useEffect(() => {
    let gone = false
    import('./runner')
      .then(({ runCode }) => runCode({ language: 'python', tests: [{ types: typed }], seed }, code))
      .then(done => { if (!gone) setRun(done) }, () => { if (!gone) setFailed(true) })
    return () => { gone = true }
  }, [code, typed, seed])
  const asks = run?.stopped?.name === 'EOFError' && typed.length < MOST_ANSWERS
  useEffect(() => {
    if (!run) return
    if (!playing.current) return
    (asks ? field.current : again.current)?.focus({ preventScroll: true })
    bringIn(end.current)
  }, [asks, run])

  const answer = (event: FormEvent) => {
    event.preventDefault()
    const line = field.current!.value
    field.current!.value = ''
    playing.current = true
    setTyped(all => [...all, line])
  }
  if (failed) return <p className="sx-code-end">The code could not be run. Check your connection, then try again.</p>
  if (!run) return <p className="sx-code-idle">Getting ready</p>
  const lines = run.printed
  const question = asks ? lines.at(-1) ?? '' : ''
  const said = asks ? lines.slice(0, -1) : lines
  return (
    <>
      {said.length ? <pre>{said.join('\n')}</pre> : null}
      {asks ? (
        <form className="sx-code-ask" onSubmit={answer}>
          <label><span>{question}</span><input ref={field} aria-label={question.trim() || 'Your answer'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" maxLength={200} data-testid="code-ask" /></label>
          <button type="submit" className="sx-code-plain" aria-label="Enter"><CornerDownLeft aria-hidden="true" /></button>
        </form>
      ) : run.stopped ? <p className="sx-code-end"><Rich text={stoppedInWords(run.stopped, code, 'python')} /></p> : null}
      {typed.length && !asks ? <button ref={again} type="button" className="sx-code-plain sx-code-again" onClick={() => setTyped([])}>Play Again</button> : null}
      <span ref={end} className="sx-code-ends" aria-hidden="true" />
    </>
  )
}
