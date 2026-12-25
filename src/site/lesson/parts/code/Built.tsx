// What the learner put together, run for real once it is checked: a wrong order shows what it does, not only that it is
// wrong. Nothing is shown for a piece of code that cannot run by itself, which the author's own answer tells.
import { useEffect, useRef, useState } from 'react'
import { readPage } from '@syntax-platform/course/parts/code/web'
import { stoppedInWords, type CodeRun, type RunLanguage } from '@syntax-platform/course/parts/code/run'
import { useLab } from '../../../core/labs'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { Rich } from '../core/Rich'
import { Asking } from './Asking'
import { runnable } from './runnable'
import { useTitle, WebView } from './WebView'
import './code.css'

/** The footer has just opened over this place, so it is brought into view. */
const bringIn = (panel: HTMLElement | null) => panel?.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })

const asks = (run: CodeRun) => run.stopped?.name === 'EOFError'
const says = (run: CodeRun) => asks(run) || (!run.stopped && run.printed.some(line => line.trim()))

/** `code` is what was built, once it is judged, and null until then. */
export function Built({ language, right, code }: { language: string | undefined; right: string; code: string | null }) {
  const on = useLab('oneRunButton')
  const runs = on ? runnable(language, right) : null
  if (!runs) return null
  return runs === 'html' ? <BuiltPage right={right} code={code} /> : <BuiltProgram key={right} language={runs} right={right} code={code} />
}

function BuiltPage({ right, code }: { right: string; code: string | null }) {
  const title = useTitle(code ?? right)
  const page = readPage(right)
  const seen = !page.stopped && page.all.some(tag => tag.tag === 'img' || (tag.tag !== 'title' && tag.inside.some(one => typeof one === 'string' && one.trim())))
  return code === null || !seen ? null : (
    <section ref={bringIn} className="sx sx-code-built sx-code-site" aria-label="Your Page" data-testid="code-built">
      <header><h3>{title || 'Your Page'}</h3></header>
      <WebView source={code} />
    </section>
  )
}

function BuiltProgram({ language, right, code }: { language: RunLanguage; right: string; code: string | null }) {
  const [ran, setRan] = useState<{ code: string; run: CodeRun } | null>(null)
  const good = useRef<Promise<CodeRun> | null>(null)
  useEffect(() => {
    let gone = false
    const go = async (source: string) => (await import('./runner')).runCode({ language, tests: [] }, source)
    good.current ??= go(right)
    // Without a connection there is nothing to add, and the page is as good as it was.
    good.current.then(async first => {
      if (code === null || !says(first)) return
      const run = code === right ? first : await go(code)
      if (!gone && run.stopped?.name !== 'NoRunner') setRan({ code, run })
    }).catch(() => { good.current = null })
    return () => { gone = true }
  }, [language, right, code])
  if (code === null || ran?.code !== code) return null
  const { run } = ran
  return (
    <section ref={bringIn} className="sx sx-code-built" aria-label="Output" data-testid="code-built">
      <header><h3>{asks(run) ? 'Your Program' : run.printed.length || !run.stopped ? 'It Prints' : 'It Stops'}</h3></header>
      <div className="sx-code-shown" role="log">
        {asks(run) ? <Asking code={code} /> : (
          <>
            {run.printed.length ? <pre>{run.printed.join('\n')}</pre> : run.stopped ? null : <p className="sx-code-idle">Nothing</p>}
            {run.stopped ? <p className="sx-code-end"><Rich text={stoppedInWords(run.stopped, code, language)} /></p> : null}
          </>
        )}
      </div>
    </section>
  )
}
