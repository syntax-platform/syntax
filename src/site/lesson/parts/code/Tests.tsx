// What the program has to do, readable before anything is run. After a run each line says whether it does, and
// one that does not shows what came instead.
import { Fragment } from 'react'
import { Check, RotateCw } from 'lucide-react'
import { Rich } from '../core/Rich'
import { written, type CodeTest, type RawTest, type RunLanguage } from '@syntax-platform/course/parts/code/run'

function Wanted({ test, language }: { test: CodeTest; language?: RunLanguage }) {
  const prints = test.prints !== undefined
  const given = Object.entries(test.when ?? {})
  const types = test.types ?? []
  return (
    <>
      <p>
        {given.length ? <>When {given.map(([name, value], i) => <Fragment key={name}>{i ? ' and ' : null}<code>{name}</code> is <code>{written(value, language)}</code></Fragment>)}{types.length ? ' and ' : ', '}</> : null}
        {types.length ? <>{given.length ? null : 'When '}{types.map((line, i) => <Fragment key={i}>{i ? ', then ' : null}<code>{line || 'nothing'}</code></Fragment>)} is typed, </> : null}
        {test.run ? <code>{test.run}</code> : given.length || types.length ? 'the program' : 'The program'}
        {test.gives !== undefined ? <> gives <code>{written(test.gives, language)}</code></> : null}
        {prints ? `${test.gives !== undefined ? ' and' : ''} prints${test.prints!.includes('\n') ? '' : ' '}` : null}
        {!prints && test.gives === undefined ? ' says something back' : null}
        {prints && !test.prints!.includes('\n') ? <code>{test.prints || 'nothing'}</code> : null}
      </p>
      {test.prints?.includes('\n') ? <pre>{test.prints}</pre> : null}
    </>
  )
}

function Got({ test, result }: { test: CodeTest; result: RawTest }) {
  if (result.stopped) return <p className="sx-code-got">{result.stopped.line ? `It stopped on line ${result.stopped.line}.` : 'It stopped before it was done.'}</p>
  if (test.gives !== undefined && result.got !== result.wanted) return <p className="sx-code-got">Now it gives <code>{result.got === 'undefined' ? 'nothing' : result.got}</code></p>
  if (result.said) return <p className="sx-code-got"><Rich text={result.said} /></p>
  const heard = result.printed ?? ''
  if (heard.includes('\n')) return <><p className="sx-code-got">Now it prints</p><pre>{heard}</pre></>
  return <p className="sx-code-got">Now it prints {heard ? <code>{heard}</code> : 'nothing'}</p>
}

/** A program of the learner's own: any will do that asks and answers. */
export const isOwn = (test: CodeTest) => test.prints === undefined && test.gives === undefined

export function Tests({ language, tests, results, allPass, stale }: { language?: RunLanguage; tests: readonly CodeTest[]; results: readonly RawTest[]; allPass: boolean; stale: boolean }) {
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
                <Wanted test={test} language={language} />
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
