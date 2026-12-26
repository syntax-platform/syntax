// What the learner put together, run for real once it is checked: a wrong order shows what it does, not only that it is
// wrong. Nothing is shown for a piece of code that cannot run by itself, which the author's own answer tells.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { readPage } from '@syntax-platform/course/parts/code/web'
import { stoppedInWords, type CodeRun, type RunLanguage } from '@syntax-platform/course/parts/code/run'
import { useLab } from '../../../core/labs'
import { Rich } from '../core/Rich'
import { Asking } from './Asking'
import { runnable } from './runnable'
import { useTitle, WebView } from './WebView'
import './code.css'

/** The least lines there is room for. */
const USUAL = 3

const asks = (run: CodeRun) => run.stopped?.name === 'EOFError'
const says = (run: CodeRun) => asks(run) || (!run.stopped && run.printed.some(line => line.trim()))

/** Its place is there from the start, with room for what the right answer prints and for the words of a program that
 *  stopped, so nothing moves when it comes. The box in it is as tall as what it says, and more than the room scrolls. */
function Place({ lines = 0, title, label, site, children }: { lines?: number; title: string; label: string; site?: true; children?: ReactNode }) {
  const waits = children === undefined
  return (
    <div className="sx-code-room" data-site={site} style={{ '--lines': Math.max(USUAL, lines) } as CSSProperties}>
      {waits ? null : (
        <section className={site ? 'sx sx-code-built sx-code-site' : 'sx sx-code-built'} aria-label={label} data-testid="code-built">
          <header><h3>{title}</h3></header>
          {children}
        </section>
      )}
    </div>
  )
}

/** `code` is what was built, once it is judged, and null until then. With `stops` off, the reply already says why it stops. */
export function Built({ language, right, code, stops = true }: { language: string | undefined; right: string; code: string | null; stops?: boolean }) {
  const on = useLab('oneRunButton')
  const runs = on ? runnable(language, right) : null
  if (!runs) return null
  return runs === 'html' ? <BuiltPage right={right} code={code} /> : <BuiltProgram key={right} language={runs} right={right} code={code} stops={stops} />
}

function BuiltPage({ right, code }: { right: string; code: string | null }) {
  const title = useTitle(code ?? right)
  const page = readPage(right)
  const seen = !page.stopped && page.all.some(tag => tag.tag === 'img' || (tag.tag !== 'title' && tag.inside.some(one => typeof one === 'string' && one.trim())))
  return seen ? <Place site title={title || 'Your Page'} label="Your Page">{code === null ? undefined : <WebView source={code} />}</Place> : null
}

function BuiltProgram({ language, right, code, stops }: { language: RunLanguage; right: string; code: string | null; stops: boolean }) {
  const [ran, setRan] = useState<{ code: string; run: CodeRun } | null>(null)
  const good = useRef<Promise<CodeRun> | null>(null)
  /** How many lines the right answer prints. Its room is there before that is known, so the page does not move for it. */
  const [lines, setLines] = useState(USUAL)
  useEffect(() => {
    let gone = false
    const go = async (source: string) => (await import('./runner')).runCode({ language, tests: [] }, source)
    good.current ??= go(right)
    // Without a connection there is nothing to add, and the page is as good as it was.
    good.current.then(async first => {
      if (gone) return
      if (!says(first)) return setLines(0)
      setLines(first.printed.length + (asks(first) ? 1 : 0))
      if (code === null) return
      const run = code === right ? first : await go(code)
      if (!gone && run.stopped?.name !== 'NoRunner') setRan({ code, run })
    }).catch(() => {
      good.current = null
      if (!gone) setLines(0)
    })
    return () => { gone = true }
  }, [language, right, code])
  if (!lines) return null
  const silent = !stops && ran?.run.stopped && !asks(ran.run) && !ran.run.printed.length
  if (code === null || ran?.code !== code || silent) return <Place lines={lines} title="It Prints" label="Output" />
  const { run } = ran
  return (
    <Place lines={lines} title={asks(run) ? 'Your Program' : run.printed.length || !run.stopped ? 'It Prints' : 'It Stops'} label="Output">
      <div className="sx-code-shown" role="log">
        {asks(run) ? <Asking code={code} /> : (
          <>
            {run.printed.length ? <pre>{run.printed.join('\n')}</pre> : run.stopped ? null : <p className="sx-code-idle">Nothing</p>}
            {run.stopped ? <p className="sx-code-end"><Rich text={stoppedInWords(run.stopped, code, language)} /></p> : null}
          </>
        )}
      </div>
    </Place>
  )
}
