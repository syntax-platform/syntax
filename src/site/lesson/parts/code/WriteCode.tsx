// Write code and run it. Run is free and shows what the program prints and which tests pass. Check runs it once
// more and judges it. The learner's part stands out from the code that is fixed around it.
import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react'
import { Download, Play, RotateCcw, Undo2 } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import type { WriteCodeAnswer, WriteCodeInput } from '@syntax-platform/course/parts/write-code/declaration'
import { lineToMark, stoppedInWords, wholeCode, type CodeRun, type RawTest } from '@syntax-platform/course/parts/code/run'
import type { PageContext } from '../../../course/pageTypes'
import { goesDown } from '../../screen/moves'
import { saveFile } from '../../../core/storage/saveFile'
import { Key } from '../../../ui/key'
import { usePhone } from '../../../ui/useMedia'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import type { CodeEditorProps, EditorHandle } from './CodeEditor'
import { Asking } from './Asking'
import { CodeView } from './CodeView'
import { asksSomething } from './runnable'
import { Output } from './Output'
import { keepsKeyboard, piecesFor } from './pieces'
import { Tests } from './Tests'
import { useLessonTyping } from './useLessonTyping'
import { useTitle, WebView } from './WebView'

type Editor = ComponentType<CodeEditorProps>
let loaded: Editor | null = null

const fetchEditor = () => import('./CodeEditor').then(module => { loaded = module.default }, () => undefined)

/** Fetches what a page of code needs before its lesson reaches it, so losing the connection on the way does not stop it. */
export function fetchCodeTools(language: WriteCodeInput['language']) {
  void fetchEditor()
  void import('./runner').then(all => all.warmUp(language), () => undefined)
}

/** The editor, once it is here. If it cannot be fetched, a plain box to write in takes its place, so the lesson goes on. */
function useEditor(): Editor | null {
  const [editor, setEditor] = useState<Editor | null>(() => loaded)
  useEffect(() => {
    let gone = false
    if (!loaded) void fetchEditor().then(() => { if (!gone) setEditor(() => loaded ?? BasicEditor) })
    return () => { gone = true }
  }, [])
  return editor
}

function BasicEditor({ ref, above, below, code, readOnly, language, labelledBy, onChange, onFocus }: CodeEditorProps) {
  const [text, setText] = useState(code)
  const box = useRef<HTMLTextAreaElement>(null)
  const write = (next: string) => {
    setText(next)
    onChange(next)
  }
  useImperativeHandle(ref, (): EditorHandle => ({ focus: () => box.current?.focus(), replace: write, type: piece => write(text + piece), blur: () => box.current?.blur() }))
  return (
    <>
      {above ? <CodeView code={above} language={language} /> : null}
      <textarea ref={box} className="sx-code-basic" data-testid="code-input" aria-labelledby={labelledBy} value={text} readOnly={readOnly}
        rows={text.split('\n').length + 1} spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={event => write(event.target.value)}
        onFocus={() => onFocus(true)} onBlur={() => onFocus(false)} />
      {below ? <CodeView code={below} language={language} /> : null}
    </>
  )
}

/** Typing is written down this long after the last key, not on every one. */
const SETTLE_MS = 250
const LATE_MS = 300

export function WriteCodePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as WriteCodeInput
  const answer = (context.answer.value ?? { code: input.code }) as WriteCodeAnswer
  const { evaluation } = context.answer
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const id = useId()
  const CodeEditor = useEditor()
  const editor = useRef<EditorHandle>(null)

  const [code, setCode] = useState(answer.code)
  const [run, setRun] = useState<CodeRun | null>(null)
  const [live, setLive] = useState<{ printed: string[]; tests: RawTest[] } | null>(null)
  const [failed, setFailed] = useState(false)
  /** A program that asks, run for the learner, who types its answers. Check then tries it with answers of its own. */
  const [game, setGame] = useState<{ code: string; at: number } | null>(null)
  /** The code they have run so, and may check. */
  const [played, setPlayed] = useState<string | null>(null)
  const [typing, setTyping] = useState(false)
  const output = useRef<HTMLDivElement>(null)
  const [wasReset, setWasReset] = useState<string | null>(null)

  // What the lesson has been told. When its answer differs from this, the lesson changed it: Show Answer, or Start Over.
  const told = useRef(answer.code)
  const typed = useRef(answer.code)
  const clock = useRef(0)
  const latest = useRef({ context, input })
  latest.current = { context, input }
  const tell = (ran?: WriteCodeAnswer['ran']) => {
    window.clearTimeout(clock.current)
    clock.current = 0
    if (!ran && told.current === typed.current) return
    told.current = typed.current
    latest.current.context.setAnswer({ value: { code: typed.current, ...(ran ? { ran } : {}) }, evaluation: 'unsubmitted' })
  }
  const onCode = (next: string) => {
    typed.current = next
    setCode(next)
    window.clearTimeout(clock.current)
    clock.current = window.setTimeout(tell, SETTLE_MS)
  }
  useEffect(() => {
    if (answer.code === told.current) return
    window.clearTimeout(clock.current)
    told.current = typed.current = answer.code
    setCode(answer.code)
    editor.current?.replace(answer.code)
  }, [answer.code])
  // Leaving the page writes down what was typed last.
  const tellNow = useRef(tell)
  tellNow.current = tell
  useEffect(() => {
    const leaving = () => { if (clock.current) tellNow.current() }
    window.addEventListener('pagehide', leaving)
    return () => {
      window.removeEventListener('pagehide', leaving)
      leaving()
    }
  }, [])

  const here = useRef(true)
  useEffect(() => {
    here.current = true
    import('./runner').then(all => { if (here.current) all.warmUp(latest.current.input.language) }, () => undefined)
    return () => { here.current = false }
  }, [])
  const asks = asksSomething(input.language, wholeCode(input, code))
  const play = () => {
    const { context } = latest.current
    setFailed(false)
    setRun(null)
    setGame(now => ({ code: typed.current, at: (now?.at ?? 0) + 1 }))
    if (context.answer.evaluation === 'incorrect-retry') context.setAnswer({ value: { code: typed.current }, evaluation: 'unsubmitted' })
  }
  const endGame = () => {
    setGame(null)
    setPlayed(null)
  }
  const onPlayed = (of: string, done: CodeRun | null) => {
    if (over) return
    if (!done) {
      endGame()
      return setFailed(true)
    }
    setPlayed(of)
    // It broke. Where it stopped is marked in the code, as after any run.
    if (done.stopped && done.stopped.name !== 'EOFError') {
      setGame(null)
      setRun({ ...done, code: of, right: false, tests: [] })
    }
  }
  const going = useRef<Promise<boolean> | null>(null)
  /** Runs the code, and says whether what is written now was run. */
  const runNow = (): Promise<boolean> => {
    going.current ??= (async () => {
      const heard = { printed: [] as string[], tests: [] as RawTest[] }
      setFailed(false)
      // Most runs are over before anyone could read "Running", so what was there stays until this one is late.
      let late = false
      const show = () => { if (late && here.current) setLive({ printed: [...heard.printed], tests: [...heard.tests] }) }
      const slow = window.setTimeout(() => { late = true; show() }, LATE_MS)
      try {
        const { runCode } = await import('./runner')
        const done = await runCode(latest.current.input, typed.current, step => {
          if (step.line !== undefined) heard.printed.push(step.line)
          if (step.test) heard.tests.push(step.test)
          show()
        })
        if (!here.current) return false
        setRun(done)
        if (!done.right) endGame()
        tell({ code: done.code, right: done.right, note: done.note })
        // Typed on while it ran: what is written now has not been run, so it is not judged.
        return typed.current === done.code
      } catch {
        if (here.current) setFailed(true)
        return false
      } finally {
        window.clearTimeout(slow)
        going.current = null
        if (here.current) setLive(null)
      }
    })()
    return going.current
  }
  // In a lesson the page has one button, the lesson's own. Elsewhere it brings its own Run.
  const lessonRuns = context.press
  /** A web page is drawn as it is written, so there is nothing to run: the lesson only checks it. */
  const web = input.language === 'html'
  const press = () => {
    if (lessonRuns) return lessonRuns()
    if (over) return
    context.cue?.('select')
    if (asks) play()
    else void runNow()
  }

  const changed = code.trim() !== input.code.trim()
  const firstRun = asks && !(changed && played === code)
  const { beforeCheck, onWord } = context
  useEffect(() => {
    onWord?.(asks && lessonRuns ? firstRun ? 'Run' : 'Check' : null)
    return () => onWord?.(null)
  }, [onWord, asks, firstRun, lessonRuns])
  const runs = useRef({ runNow, play, firstRun })
  runs.current = { runNow, play, firstRun }
  useEffect(() => {
    beforeCheck?.(() => {
      tellNow.current()
      const { context: { press: oneButton }, input: { code: start } } = latest.current
      const same = typed.current.trim() === start.trim()
      if (!typed.current.trim() || (same && (!oneButton || web))) return null
      if (oneButton && runs.current.firstRun) {
        runs.current.play()
        return Promise.resolve(false)
      }
      // The program as it was given is run to see what it does. Only the learner's own is judged.
      return runs.current.runNow().then(ran => ran && !same)
    })
    return () => beforeCheck?.(null)
  }, [beforeCheck, web])

  const source = useMemo(() => wholeCode(input, code), [code, input])
  /** The lines a finished program takes. They have their room before they are written. */
  const lines = useMemo(() => Math.max(...[input.code, input.solution].map(part => wholeCode(input, part).split('\n').length)), [input])
  const pieces = useMemo(() => piecesFor(input.language, source), [input.language, source])
  /** What is on the screen is the learner's own game, unless the answer was shown since. */
  const playing = game && !(over && game.code !== code) ? game : null
  const stale = playing ? playing.code !== code : !!run && run.code !== code
  const shown = live ?? (over && !(run?.right && !stale) ? { printed: [], tests: [] } : run)
  const line = run && !stale && !live ? lineToMark(run) : null
  const cause = run?.stopped ?? run?.tests.find(test => test.stopped)?.stopped ?? null
  const why = run && cause ? stoppedInWords(cause, wholeCode(input, run.code), input.language) : ''
  const stopped = useMemo(() => (line && !over ? { line, why } : null), [line, over, why])
  const atStart = code === input.code
  const runIt = asks && !playing ? (
    <button type="button" className="sx-code-plain" data-testid="code-play" onClick={play}><Play aria-hidden="true" />Run</button>
  ) : null
  const terminal = playing ? <Asking key={playing.at} code={wholeCode(input, playing.code)} focus onRun={done => onPlayed(playing.code, done)} /> : null
  const reset = over ? runIt : wasReset !== null && atStart ? (
    <button type="button" className="sx-code-plain" data-testid="code-reset" onClick={() => { editor.current?.replace(wasReset); setWasReset(null) }}><Undo2 aria-hidden="true" />Undo Reset</button>
  ) : (
    <button type="button" className="sx-code-plain" data-testid="code-reset" disabled={atStart} onClick={() => { setWasReset(code); editor.current?.replace(input.code) }}><RotateCcw aria-hidden="true" />Reset</button>
  )

  const root = useRef<HTMLDivElement>(null)
  useLessonTyping(root, 'code', typing && !over)
  const phone = usePhone()
  // On a phone the output may be under what is seen.
  useEffect(() => {
    const shown = run && lessonRuns && phone ? root.current?.querySelector('.sx-code-result') : null
    const page = shown?.closest('.sx-lesson-stage')
    if (shown && page) goesDown(page, shown.getBoundingClientRect().bottom - page.getBoundingClientRect().bottom + 12)
  // Once for each run.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])

  return (
    <div ref={root} className="sx-code-page sx-code-write sx-part" data-testid="page-write-code" data-one={web ? 'web' : lessonRuns ? '' : undefined} data-typing={(typing && !over) || undefined}>
      <Question id={id} teach={input.teach} text={input.prompt} />
      <div className="sx-code-edit" style={{ '--lines': lines } as CSSProperties} data-mark={evaluation === 'incorrect-retry' ? 'again' : evaluation === 'correct' ? 'right' : undefined}>
        {CodeEditor ? (
          <CodeEditor ref={editor} language={input.language} above={input.above} below={input.below} code={code} notes={input.notes ?? NONE}
            readOnly={over} stopped={stopped} sayWhy={evaluation !== 'incorrect-retry'} labelledBy={id}
            onChange={onCode} onRun={press} onFocus={setTyping} />
        ) : <CodeView code={source} language={input.language} />}
        {web ? null : lessonRuns ? (
          <Output language={input.language} tests={input.tests} run={run} live={live?.printed ?? null} over={over} stale={stale} failed={failed} line={line} why={why} played={terminal}>{reset}</Output>
        ) : (
          <>
            <div className="sx-code-bar">
              <Key size="small" width="words" tone="quiet" data-testid="code-run" aria-keyshortcuts="Meta+Enter Control+Enter" aria-disabled={over || undefined} onClick={press}>
                <span className="sx-code-run"><Play aria-hidden="true" />Run</span>
              </Key>
              {reset}
            </div>
            <div ref={output} className="sx-code-output" data-testid="code-output" data-stale={stale || undefined} role="log" aria-label="Output">
              {terminal ?? (failed && !live ? <p className="sx-code-end">The code could not be run. Check your connection, then press Run again.</p> : !shown || (over && !shown.printed.length && !run) ? <p className="sx-code-idle">{over ? 'Every test passes.' : 'Run it to see what it prints.'}</p> : (
                <>
                  {shown.printed.length ? <pre>{shown.printed.join('\n')}</pre> : null}
                  {run && !live ? (
                    <>
                      {run.more ? <p className="sx-code-idle">The rest is left out.</p> : null}
                      {run.stopped ? <p className="sx-code-end">{line ? `It stopped on line ${line}.` : <Rich text={why} />}</p>
                        : !run.printed.length ? <p className="sx-code-idle">It ran, and printed nothing.</p> : null}
                    </>
                  ) : null}
                </>
              ))}
            </div>
          </>
        )}
      </div>
      {web ? <WebOutput source={source}>{over ? savePage(source) : reset}</WebOutput> : lessonRuns ? null : <Tests language={input.language} tests={input.tests} results={shown?.tests ?? []} allPass={over} stale={stale && !live && !over} />}
      {over ? null : (
        <div className="sx-code-thumb">
          <div className="sx-code-pieces" role="toolbar" aria-label="Pieces of Code">
            {pieces.map(piece => (
              <button key={piece} type="button" className="sx-key-tool" tabIndex={-1} onPointerDown={keepsKeyboard} onMouseDown={keepsKeyboard}
                onClick={() => editor.current?.type(piece)}><span>{piece.trim() || 'Indent'}</span></button>
            ))}
          </div>
          <Key size="small" width="words" data-testid="code-run-typing" onClick={() => {
            editor.current?.blur()
            press()
            requestAnimationFrame(() => output.current?.scrollIntoView?.({ block: 'nearest' }))
          }}><span className="sx-code-run">{web || (lessonRuns && asks && !firstRun) ? 'Check' : <><Play aria-hidden="true" />Run</>}</span></Key>
        </div>
      )}
    </div>
  )
}

const NONE: [] = []

/** A whole page is theirs to keep: a file any browser opens. An AI's window lets no file out. */
const savePage = (source: string) => /<html\b/i.test(source) && window.top === window ? (
  <button type="button" className="sx-code-plain" data-testid="code-save" onClick={() => saveFile('index.html', source, 'text/html')}><Download aria-hidden="true" />Save Page</button>
) : null

function WebOutput({ source, children }: { source: string; children: ReactNode }) {
  const title = useTitle(source)
  return (
    <section className="sx-code-result sx-code-site" aria-label="Your Page" data-testid="code-output">
      <header><h3>{title || 'Your Page'}</h3>{children}</header>
      <WebView source={source} />
    </section>
  )
}
