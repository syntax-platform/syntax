// A program that asks, played for real: it stops at each question until the learner types an answer. Python cannot
// wait in here, so it runs again from the start with every answer so far. The same seed keeps chance the same.
import { useEffect, useRef, useState } from 'react'
import { stoppedInWords, type CodeRun } from '@syntax-platform/course/parts/code/run'
import { Rich } from '../core/Rich'
import { Asks } from './Asks'
import { bringIn } from './bringIn'
import { byThumb } from './pieces'
import { asksSomething } from './runnable'

const MOST_ANSWERS = 60
const newGame = () => ({ typed: [] as readonly string[], seed: Math.random() * 2 ** 32 >>> 0 })

/** `onRun` hears what each run came to, and null where it could not be run. */
export function Asking({ code, focus, onRun }: { code: string; focus?: boolean; onRun?(run: CodeRun | null): void }) {
  const [{ typed, seed }, setGame] = useState(newGame)
  const [run, setRun] = useState<CodeRun | null>(null)
  const [failed, setFailed] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLSpanElement>(null)
  /** Only someone who is playing gets the keyboard, and on a phone only once they have begun to type. */
  const playing = useRef(focus && !byThumb())
  const moved = useRef(focus)
  const hear = useRef(onRun)
  hear.current = onRun
  useEffect(() => {
    let gone = false
    import('./runner')
      .then(({ runCode }) => runCode({ language: 'python', tests: [{ types: typed }], seed }, code))
      .then(done => { if (gone) return; setRun(done); hear.current?.(done) }, () => { if (gone) return; setFailed(true); hear.current?.(null) })
    return () => { gone = true }
  }, [code, typed, seed])
  const asks = run?.stopped?.name === 'EOFError' && typed.length < MOST_ANSWERS
  useEffect(() => {
    if (!run || !moved.current) return
    if (playing.current) field.current?.focus({ preventScroll: true })
    bringIn(end.current)
  }, [run])

  const answer = (line: string) => {
    playing.current = moved.current = true
    setGame(({ typed, seed }) => ({ typed: [...typed, line], seed }))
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
        <Asks ref={field} question={question} onAnswer={answer} />
      ) : run.stopped ? <p className="sx-code-end"><Rich text={stoppedInWords(run.stopped, code, 'python')} /></p> : null}
      {!asks && asksSomething('python', code) ? <button type="button" className="sx-code-plain sx-code-again" onClick={() => { moved.current = true; playing.current = !byThumb(); setGame(newGame()) }}>Run Again</button> : null}
      <span ref={end} className="sx-code-ends" aria-hidden="true" />
    </>
  )
}
