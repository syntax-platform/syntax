// What the program has to do, readable before anything is run. After a run each line says whether it does, and
// one that does not shows what came instead.
import { Fragment } from 'react'
import { Check, RotateCw } from 'lucide-react'
import type { CodeTest, RawTest } from '@syntax-platform/course/parts/code/run'

/** A value the way it is written in code. */
function literal(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`
  if (value && typeof value === 'object') {
    const fields = Object.entries(value).map(([key, item]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${literal(item)}`)
    return fields.length ? `{ ${fields.join(', ')} }` : '{}'
  }
  return JSON.stringify(value) ?? 'undefined'
}

function Wanted({ test }: { test: CodeTest }) {
  const prints = test.prints !== undefined
  const given = Object.entries(test.when ?? {})
  return (
    <>
      <p>
        {given.length ? <>When {given.map(([name, value], i) => <Fragment key={name}>{i ? ' and ' : null}<code>{name}</code> is <code>{literal(value)}</code></Fragment>)}, </> : null}
        {test.run ? <code>{test.run}</code> : given.length ? 'the program' : 'The program'}
        {test.gives !== undefined ? <> gives <code>{literal(test.gives)}</code></> : null}
        {prints ? `${test.gives !== undefined ? ' and' : ''} prints${test.prints!.includes('\n') ? '' : ' '}` : null}
        {prints && !test.prints!.includes('\n') ? <code>{test.prints || 'nothing'}</code> : null}
      </p>
      {test.prints?.includes('\n') ? <pre>{test.prints}</pre> : null}
    </>
  )
}

function Got({ test, result }: { test: CodeTest; result: RawTest }) {
  if (result.stopped) return <p className="sx-code-got">{result.stopped.line ? `It stopped on line ${result.stopped.line}.` : 'It stopped before it was done.'}</p>
  if (test.gives !== undefined && result.got !== result.wanted) return <p className="sx-code-got">Now it gives <code>{result.got === 'undefined' ? 'nothing' : result.got}</code></p>
  const heard = result.printed ?? ''
  if (heard.includes('\n')) return <><p className="sx-code-got">Now it prints</p><pre>{heard}</pre></>
  return <p className="sx-code-got">Now it prints {heard ? <code>{heard}</code> : 'nothing'}</p>
}

export function Tests({ tests, results, allPass, stale }: { tests: readonly CodeTest[]; results: readonly RawTest[]; allPass: boolean; stale: boolean }) {
  const passed = allPass ? tests.length : results.filter(result => result.ok).length
  return (
    <section className="sx-code-tests" aria-label="Tests" data-stale={stale || undefined} data-testid="code-tests">
      <h3>Tests {allPass || results.length ? <span>{passed} of {tests.length} pass</span> : null}</h3>
      <ol>
        {tests.map((test, i) => {
          const result = results[i]
          const look = allPass || result?.ok ? 'pass' : result ? 'not-yet' : undefined
          return (
            <li key={i} data-look={look} data-testid={`code-test-${i + 1}`}>
              <span className="sx-code-sign" aria-hidden="true">{look === 'pass' ? <Check /> : look ? <RotateCw /> : null}</span>
              <div>
                <Wanted test={test} />
                {look === 'not-yet' && result ? <Got test={test} result={result} /> : null}
              </div>
              {look ? <span className="sx-sr">{look === 'pass' ? 'Passes.' : 'Does not pass yet.'}</span> : null}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
