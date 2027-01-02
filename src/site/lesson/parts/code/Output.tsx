// What the learner's own program did, once it has run: what it printed, and then each thing it was tried with. Where that
// is not what it should be, both stand under each other with the part that is different marked.
import { Fragment, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { written, type CodeRun, type CodeTest, type RawTest, type RunLanguage } from '@syntax-platform/course/parts/code/run'
import { Rich } from '../core/Rich'

/** Where two texts part and where they meet again, in whole words: half of "10 + 5" marked beside "15" says nothing. Null
 *  when they have nothing in common. */
export function difference(got: string, wanted: string): { from: number; got: number; wanted: number } | null {
  const least = Math.min(got.length, wanted.length)
  let from = 0
  while (from < least && got[from] === wanted[from]) from++
  let back = 0
  while (back < least - from && got[got.length - 1 - back] === wanted[wanted.length - 1 - back]) back++
  if (!from && !back) return null
  const ends = (letter: string | undefined) => !letter || /\s/.test(letter)
  // A word that is the same in both is whole where it ends in both.
  if (!ends(got[from]) || !ends(wanted[from])) while (from && !ends(got[from - 1])) from--
  if (!ends(got.at(-1 - back)) || !ends(wanted.at(-1 - back))) while (back && !ends(got[got.length - back])) back--
  return { from, got: got.length - back, wanted: wanted.length - back }
}

export function Text({ text, from, to, right }: { text: string; from?: number; to?: number; right?: boolean }) {
  if (!text) return <p className="sx-code-idle">Nothing</p>
  if (from === undefined || to === undefined || from === to) return <pre>{text}</pre>
  // A line too many is marked from its own first letter, not from the end of the line before.
  const at = from + /^\n*/.exec(text.slice(from, to))![0].length
  return <pre>{text.slice(0, at)}<mark data-right={right || undefined}>{text.slice(at, to)}</mark>{text.slice(to)}</pre>
}

/** A program of the learner's own: any will do that asks and answers. */
const isOwn = (test: CodeTest) => test.prints === undefined && test.gives === undefined
/** The program as it stands, with nothing put in. */
const isPlain = (test: CodeTest) => !test.run && !test.when && !test.types?.length && !test.random?.length

/** What it was tried with: the values put in, what was typed, or the call. */
function With({ test, language }: { test: CodeTest; language?: RunLanguage }) {
  const parts: ReactNode[] = Object.entries(test.when ?? {}).map(([name, value]) => <><code>{name}</code> is <code>{written(value, language)}</code></>)
  if (test.random?.length) parts.push(<><code>random</code> gives {test.random.map((value, i) => <Fragment key={i}>{i ? ', then ' : null}<code>{written(value, language)}</code></Fragment>)}</>)
  if (test.types?.length) parts.push(<>{test.types.map((line, i) => <Fragment key={i}>{i ? ', then ' : null}<code>{line || 'nothing'}</code></Fragment>)} is typed</>)
  return (
    <p>
      {parts.length ? <>When {parts.map((part, i) => <Fragment key={i}>{i ? ' and ' : null}{part}</Fragment>)}{test.run ? ', ' : null}</> : null}
      {test.run ? <code>{test.run}</code> : null}
    </p>
  )
}

const wantedOf = (test: CodeTest, language?: RunLanguage) =>
  [test.prints, test.gives === undefined ? undefined : written(test.gives, language)].filter(text => text !== undefined).join('\n')

const gotOf = (test: CodeTest, result: RawTest) =>
  [test.prints === undefined && !isOwn(test) ? undefined : result.printed ?? '', test.gives !== undefined && result.got !== 'undefined' ? result.got ?? '' : undefined].filter(text => text !== undefined).join('\n')

const stoppedAt = (line: number | null | undefined) => (line ? `It stopped on line ${line}.` : 'It stopped before it was done.')

/** What came out, over what should have. */
function Apart({ test, result, language }: { test: CodeTest; result: RawTest; language?: RunLanguage }) {
  const got = gotOf(test, result), wanted = wantedOf(test, language)
  const apart = difference(got, wanted)
  return (
    <div className="sx-did-apart">
      <h4>You got</h4>
      {result.stopped ? <p className="sx-code-end">{stoppedAt(result.stopped.line)}</p> : <Text text={got} from={apart?.from} to={apart?.got} />}
      {isOwn(test) ? null : <><h4>It should be</h4><Text text={wanted} from={apart?.from} to={apart?.wanted} right /></>}
    </div>
  )
}

const LONG_CALL = 13
/** Each thing it was tried with, and what came of it. */
function Tried({ tests, results, language }: { tests: readonly CodeTest[]; results: readonly RawTest[]; language?: RunLanguage }) {
  /** Where a try is told in words, or its call is long, a phone puts what came of it on a line of its own. */
  const long = tests.some(test => test.when || test.types?.length || test.random?.length || (test.run?.length ?? 0) > LONG_CALL)
  return (
    <ol className="sx-did-tried" data-long={long || undefined}>
      {tests.map((test, i) => {
        const result = results[i]
        if (!result || isPlain(test)) return null
        return (
          <li key={i} data-look={result.ok ? 'pass' : 'not-yet'} data-testid={`code-case-${i + 1}`}>
            <span aria-hidden="true">{result.ok ? <Check /> : <X />}</span>
            <With test={test} language={language} />
            {result.ok ? (isOwn(test) && !result.printed ? null : <Text text={gotOf(test, result)} />)
              : isOwn(test) || result.stopped || (gotOf(test, result) + wantedOf(test, language)).includes('\n') ? <Apart test={test} result={result} language={language} />
              : <><Text text={gotOf(test, result)} /><p className="sx-did-should">should be <code>{wantedOf(test, language) || 'nothing'}</code></p></>}
            <span className="sx-sr">{result.ok ? 'Right.' : 'Not right yet.'}</span>
          </li>
        )
      })}
    </ol>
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
  children?: ReactNode
}

/** Whether there is anything to show. An output that says nothing does not open. */
export const hasOutput = ({ tests, run, live, over, failed, played }: Pick<OutputProps, 'tests' | 'run' | 'live' | 'over' | 'failed' | 'played'>) =>
  !!(played || failed || live || run) || (over && tests.some(test => !isOwn(test)))

export function Output({ language, tests, run, live, over, stale, failed, line, why, played, children }: OutputProps) {
  // Once the answer is shown, what the learner's own program did is no longer about what stands over it.
  const now = live || (over && !run?.right) ? null : run
  const results = now ? now.tests : over ? tests.map(test => passed(test, language)) : []
  const plain = tests.findIndex(isPlain)
  const result = results[plain]
  // What was typed in the first try is told with that try.
  const printed = now ? (tests[0]?.types?.length && !now.stopped ? '' : now.printed.join('\n')) : result?.printed ?? ''
  const wrong = result && !result.ok && !over
  return (
    <section className="sx-output sx-did" aria-label="Output" data-testid="code-output" data-stale={(stale && !live && !over) || undefined}>
      <div className="sx-output-head"><p aria-hidden="true">Output</p>{children}</div>
      <div className="sx-did-all" role="log">
        {played ? played : failed && !live ? <p className="sx-code-end">The code could not be run. Check your connection, then press Run again.</p>
          : live ? (live.length ? <pre>{live.join('\n')}</pre> : <p className="sx-code-idle sx-code-wait">Running</p>)
          : now?.stopped && !over ? <>{printed ? <pre>{printed}</pre> : null}<p className="sx-code-end">{line ? stoppedAt(line) : <Rich text={why} />}</p></>
          : (
            <>
              {wrong ? <Apart test={tests[plain]!} result={result} language={language} /> : printed ? <pre>{printed}</pre>
                : results.some((one, i) => one && !isPlain(tests[i]!)) ? null : <p className="sx-code-idle">It ran, and printed nothing.</p>}
              {now?.more ? <p className="sx-code-idle">The rest is left out.</p> : null}
              {results.length && tests.some(test => !isPlain(test)) ? <Tried tests={tests} results={results} language={language} /> : null}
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
