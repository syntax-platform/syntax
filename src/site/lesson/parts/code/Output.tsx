// What the program did, in one place: what it should print before a run, what it printed after one, and what is
// different when they do not agree. A program tried with several cases shows one at a time, the first that fails.
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, RotateCw } from 'lucide-react'
import { written, type CodeRun, type CodeTest, type RawTest, type RunLanguage } from '@syntax-platform/course/parts/code/run'
import { Rich } from '../core/Rich'
import { isOwn } from './Tests'

/** Where two texts part and where they meet again. Null when they have too little in common for that to help. */
export function difference(got: string, wanted: string): { from: number; got: number; wanted: number } | null {
  const least = Math.min(got.length, wanted.length)
  let from = 0
  while (from < least && got[from] === wanted[from]) from++
  let back = 0
  while (back < least - from && got[got.length - 1 - back] === wanted[wanted.length - 1 - back]) back++
  return from + back ? { from, got: got.length - back, wanted: wanted.length - back } : null
}

export function Text({ text, from, to, right }: { text: string; from?: number; to?: number; right?: boolean }) {
  if (!text) return <p className="sx-code-idle">Nothing</p>
  if (from === undefined || to === undefined || from === to) return <pre>{text}</pre>
  // A line too many is marked from its own first letter, not from the end of the line before.
  const at = from + /^\n*/.exec(text.slice(from, to))![0].length
  return <pre>{text.slice(0, at)}<mark data-right={right || undefined}>{text.slice(at, to)}</mark>{text.slice(to)}</pre>
}

/** What this case is about: the values put in, what is typed, or the call. */
function Case({ test, language }: { test: CodeTest; language?: RunLanguage }) {
  const parts: ReactNode[] = Object.entries(test.when ?? {}).map(([name, value]) => <><code>{name}</code> is <code>{written(value, language)}</code></>)
  if (test.types?.length) parts.push(<>{test.types.map((line, i) => <Fragment key={i}>{i ? ', then ' : null}<code>{line || 'nothing'}</code></Fragment>)} is typed</>)
  if (!parts.length && !test.run) return null
  return (
    <p className="sx-code-case">
      {parts.length ? <>When {parts.map((part, i) => <Fragment key={i}>{i ? ' and ' : null}{part}</Fragment>)}{test.run ? ', ' : null}</> : null}
      {test.run ? <code>{test.run}</code> : null}
    </p>
  )
}

const wantedOf = (test: CodeTest, language?: RunLanguage) =>
  [test.prints, test.gives === undefined ? undefined : written(test.gives, language)].filter(text => text !== undefined).join('\n')

/** The most lines a case takes: what it is about, what came out and what should have. They have their place before a run. */
const mostLines = (tests: readonly CodeTest[], language?: RunLanguage) =>
  Math.max(...tests.map(test => (test.when || test.types?.length || test.run ? 1 : 0) + 2 * wantedOf(test, language).split('\n').length))

const stoppedAt = (line: number | null | undefined) => (line ? `It stopped on line ${line}.` : 'It stopped before it was done.')

function Body({ test, result, first, run, language }: { test: CodeTest; result?: RawTest; first: boolean; run: CodeRun | null; language?: RunLanguage }) {
  const gives = test.gives !== undefined
  const wanted = wantedOf(test, language)
  if (isOwn(test) && !result?.stopped) {
    const often = test.types?.length ?? 0
    return result ? <Text text={run?.printed.join('\n') || result.printed || ''} /> : <p className="sx-code-idle">It should ask {often === 1 ? 'one question' : `${often} questions`}, and say something back.</p>
  }
  if (!result) return <><h4>It should {gives ? 'give' : 'print'}</h4><Text text={wanted} /></>
  // The first case is the program as it stands, so what it printed is shown whole, with its questions.
  const whole = first && !test.run && !test.when ? run?.printed.join('\n') : undefined
  const heard = [test.prints === undefined ? undefined : result.printed ?? '', gives && result.got !== 'undefined' ? result.got ?? '' : undefined].filter(text => text !== undefined).join('\n')
  if (result.ok) return <Text text={whole || heard} />
  const apart = difference(heard, wanted)
  return (
    <div className="sx-code-two">
      <h4>You got</h4>
      {result.stopped ? <p className="sx-code-end">{stoppedAt(result.stopped.line)}</p> : <Text text={heard} from={apart?.from} to={apart?.got} />}
      <h4>It should be</h4>
      <Text text={wanted} from={apart?.from} to={apart?.wanted} right />
    </div>
  )
}

export interface OutputProps {
  language?: RunLanguage
  tests: readonly CodeTest[]
  run: CodeRun | null
  /** What a run that is still going has printed so far. */
  live: readonly string[] | null
  /** The page is over: every case passes, whether or not it was run here. */
  over: boolean
  stale: boolean
  failed: boolean
  line: number | null
  why: string
  /** The program being played, in place of what it did. */
  played?: ReactNode
  children: ReactNode
}

export function Output({ language, tests, run, live, over, stale, failed, line, why, played, children }: OutputProps) {
  const [picked, pick] = useState<{ at: number; run: CodeRun | null } | null>(null)
  const results = run?.tests ?? []
  const worst = over ? 0 : Math.max(0, results.findIndex(result => !result.ok))
  const at = picked && picked.run === run ? picked.at : worst
  const test = tests[at]!
  const known = over && !results[at]?.ok ? passed(test, language) : results[at]
  const own = run?.printed.length && test.run ? run.printed.join('\n') : ''
  return (
    <section className="sx-code-result" aria-label="Output" data-testid="code-output" data-stale={(stale && !live && !over) || undefined}>
      <header>
        <h3>Output</h3>
        {!played && tests.length > 1 && (over || !run?.stopped) ? (
          <div className="sx-code-cases" role="group" aria-label="Cases">
            {tests.map((_, i) => {
              const look = over || results[i]?.ok ? 'pass' : results[i] ? 'not-yet' : undefined
              return (
                <button key={i} type="button" aria-pressed={i === at} data-look={look} data-testid={`code-case-${i + 1}`} onClick={() => pick({ at: i, run })}
                  aria-label={`Case ${i + 1}${look === 'pass' ? ', passes' : look ? ', does not pass yet' : ''}`}>
                  <span>{look === 'pass' ? <Check aria-hidden="true" /> : look ? <RotateCw aria-hidden="true" /> : i + 1}</span>
                </button>
              )
            })}
          </div>
        ) : null}
        {children}
      </header>
      <div className="sx-code-shown" role="log" style={{ '--lines': mostLines(tests, language) } as CSSProperties}>
        {played ? played : failed && !live ? <p className="sx-code-end">The code could not be run. Check your connection, then press Run again.</p>
          : live ? (live.length ? <pre>{live.join('\n')}</pre> : <p className="sx-code-idle sx-code-wait">Running</p>)
          : run?.stopped && !over ? <>{run.printed.length ? <pre>{run.printed.join('\n')}</pre> : null}<p className="sx-code-end">{line ? stoppedAt(line) : <Rich text={why} />}</p><div className="sx-code-aim"><Case test={test} language={language} /><Body test={test} first={false} run={null} language={language} /></div></>
          : (
            <>
              {own ? <div className="sx-code-own"><h4>It printed</h4><pre>{own}</pre></div> : null}
              <Case test={test} language={language} />
              <Body test={test} result={known} first={at === 0} run={known === results[at] ? run : null} language={language} />
              {run?.more ? <p className="sx-code-idle">The rest is left out.</p> : null}
            </>
          )}
      </div>
    </section>
  )
}

/** A case of a page that is over and was not run here, such as one opened again later. */
function passed(test: CodeTest, language?: RunLanguage): RawTest {
  const got = test.gives === undefined ? null : written(test.gives, language)
  return { ok: true, got, wanted: got, type: null, printed: test.prints ?? null, stopped: null }
}
