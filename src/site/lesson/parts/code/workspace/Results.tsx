// Under the editor: what the program printed, and the tests with what each one called, expected and got.
import { memo, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react'
import { Check, ChevronDown, CornerDownLeft, RotateCw } from 'lucide-react'
import { written, type CodeRun, type RawRun, type RawTest, type Stopped } from '@syntax-platform/course/parts/code/run'
import { LANGUAGES } from '@syntax-platform/course/languages'
import { fileOf, workMessage, workStopped, type WorkFiles, type WorkTask, type WorkTest } from '@syntax-platform/course/parts/workspace/run'
import { CapsuleControl } from '../../../../ui/tabs'
import { Rich } from '../../core/Rich'
import { difference, Text } from '../Output'
import { calledOf, isLarge, useArrival } from '../engine/language'
import { byThumb } from '../pieces'

export type ResultTab = 'output' | 'tests'
export interface Played { raw: RawRun; files: WorkFiles; typed: readonly string[] }
export interface Checked { run: CodeRun; files: WorkFiles }

/** A program that waits for an answer stopped only because it asked. */
const MOST_ANSWERS = 60
export const isAsking = ({ raw, typed }: Played) => raw.stopped?.name === 'EOFError' && typed.length < MOST_ANSWERS

type Go = (file: string, line: number) => void

/** What the language itself said, folded. The plain words stand in the code, under the line they
 *  are about; where that cannot be seen from here, or no line is to blame, they are said here. */
function Mistake({ task, files, stopped, inCode, onGo }: { task: WorkTask; files: WorkFiles; stopped: Stopped; inCode: boolean; onGo: Go }) {
  const [whole, setWhole] = useState(false)
  const message = workMessage(task, stopped)
  const file = fileOf(task, stopped)
  const { line } = stopped
  return (
    <div className="sx-work-mistake" data-testid="work-mistake">
      {inCode && line ? null : (
        <div>
          <p><Rich text={workStopped(task, files, stopped)} /></p>
          {line ? <button type="button" className="sx-work-go" data-testid="work-go" onClick={() => onGo(file, line)}>{task.files.length > 1 ? `Go to Line ${line} of ${file}` : `Go to Line ${line}`}</button> : null}
        </div>
      )}
      {message ? (
        <div className="sx-work-said" data-open={whole || undefined}>
          <button type="button" aria-expanded={whole} data-testid="work-said" onClick={() => setWhole(on => !on)}>
            <span>What {LANGUAGES[task.language].name} Said</span>
            <ChevronDown aria-hidden="true" />
          </button>
          {whole ? <pre>{message}</pre> : null}
        </div>
      ) : null}
    </div>
  )
}

/** The verdict's line. What the results and the code already say is not said again. */
export function verdictOf(task: WorkTask, run: CodeRun): string {
  const at = run.tests.findIndex(test => !test.ok)
  const pass = run.passed ? `${run.passed} of ${task.tests.length} tests pass.` : ''
  const stopped = run.stopped ?? run.tests[at]?.stopped
  if (stopped) return stopped.line ? `${pass} ${LANGUAGES[task.language].name} stopped on line ${stopped.line} of \`${fileOf(task, stopped)}\`.`.trim() : run.note
  return `${pass || 'No test passes yet.'} ${task.tests[at]?.hint ?? ''}`.trim()
}

/** One mistake that stopped every test that fails: it is said once, over the list, and not again in each row. */
function sharedStop({ stopped, tests }: CodeRun): Stopped | null {
  if (stopped) return stopped
  const [first, ...rest] = tests.filter(test => !test.ok).map(test => test.stopped)
  return first && rest.length && rest.every(other => other?.name === first.name && other.message === first.message && other.line === first.line && other.file === first.file) ? first : null
}

/** It could not be run at all. */
function Failed({ task }: { task: WorkTask }) {
  const { at } = useArrival(task)
  // It came, and broke at work: some versions of a browser do that to a compiler.
  if (at === 'ready') return <p className="sx-code-end">This browser could not run the code, so nothing was checked. Reload the page and try again. If it happens again, update your browser. Your code is kept.</p>
  if (at === 'not-in-card') return <p className="sx-code-end">Open this lesson in Syntax to run it. {calledOf(task)} cannot run in the chat. Your code is kept.</p>
  return <p className="sx-code-end">{at === 'too-old' ? `This browser is too old for ${LANGUAGES[task.language].name}. Update it, or on an iPhone update to iOS 18.2 or later. Your code is kept.` : 'The code could not be run. Check your connection, then try again.'}</p>
}

/** Nothing has come yet: the program is at work, or the language is still on its way here. */
function Waits({ task }: { task: WorkTask }) {
  const { part, at } = useArrival(task)
  if (at !== 'coming') return <p className="sx-code-idle sx-code-wait">Running</p>
  const name = calledOf(task)
  return (
    <div className="sx-work-comes" role="progressbar" aria-label={`Getting ${name} ready`} aria-valuenow={Math.round(part * 100)}>
      <p>Getting {name} Ready <span>{Math.round(part * 100)}%</span></p>
      <i><b style={{ transform: `scaleX(${part})` }} /></i>
    </div>
  )
}

function Printed({ task, played, live, failed, inCode, onType, onGo }: { inCode: boolean; task: WorkTask; played: Played | null; live: readonly string[] | null; failed: boolean; onType(line: string): void; onGo: Go }) {
  const field = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLSpanElement>(null)
  const asks = !!played && isAsking(played)
  const arrival = useArrival(task)
  useEffect(() => {
    if (!played) return
    // Someone who has answered one question goes on to the next. The first is not forced on a phone's keyboard.
    if (asks && (played.typed.length || !byThumb())) field.current?.focus({ preventScroll: true })
    if (played.typed.length || asks) end.current?.scrollIntoView?.({ block: 'nearest' })
  }, [asks, played])
  if (failed && !live) return <Failed task={task} />
  if (live) return live.length ? <pre>{live.join('\n')}</pre> : <Waits task={task} />
  if (!played) return isLarge(task) && arrival.at === 'coming' && arrival.part > 0 ? <Waits task={task} /> : <p className="sx-code-idle">Press Run to see what your program prints.</p>
  const { raw } = played
  const said = asks ? raw.printed.slice(0, -1) : raw.printed
  const question = asks ? raw.printed.at(-1) ?? '' : ''
  const answer = (event: FormEvent) => {
    event.preventDefault()
    const line = field.current!.value
    field.current!.value = ''
    onType(line)
  }
  return (
    <>
      {said.length ? <pre>{said.join('\n')}</pre> : null}
      {raw.pictures?.map((picture, n) => <img key={n} className="sx-work-drawn" src={picture} alt={`Chart ${n + 1}, drawn by your program`} />)}
      {raw.more ? <p className="sx-code-idle">The rest is left out.</p> : null}
      {asks ? (
        <form className="sx-code-ask" onSubmit={answer}>
          <label><span>{question}</span><input ref={field} aria-label={question.trim() || 'Your answer'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" maxLength={100} data-testid="work-ask" /></label>
          <button type="submit" className="sx-code-plain" aria-label="Enter"><CornerDownLeft aria-hidden="true" /></button>
        </form>
      ) : raw.stopped ? <Mistake task={task} files={played.files} stopped={raw.stopped} inCode={inCode} onGo={onGo} />
        : !said.length && !raw.pictures?.length ? <p className="sx-code-idle">It ran, and printed nothing.</p> : null}
      <span ref={end} className="sx-code-ends" aria-hidden="true" />
    </>
  )
}

/** What a test is about, in one line. */
function Called({ test }: { test: WorkTest }) {
  const typed = test.types?.length ? <>{test.types.map((line, i) => <span key={i}>{i ? ', then ' : null}<code>{line || 'nothing'}</code></span>)} typed in</> : null
  if (test.run) return <><code>{test.run}</code>{typed ? <> with {typed}</> : null}</>
  return typed ? <>The program, with {typed}</> : <>The whole program</>
}

/** What was wanted beside what came, with the part that differs marked. */
function Pair({ heading, wanted, got, whole }: { heading: [string, string]; wanted: string; got: string | null; /** Right or wrong as a whole, as a number is. */ whole: boolean }) {
  const apart = got === null || whole ? null : difference(got, wanted)
  return (
    <div className="sx-work-pair">
      <div><h4>{heading[0]}</h4><Text text={wanted} from={apart?.from} to={apart?.wanted} right /></div>
      {got === null ? null : <div data-wrong={(got !== wanted && !apart) || undefined}><h4>{heading[1]}</h4><Text text={got} from={apart?.from} to={apart?.got} /></div>}
    </div>
  )
}

const gotOf = (result: RawTest) => (result.got === 'undefined' ? 'None' : result.got ?? '')

function Told({ task, test, result, said, files, inCode, onGo }: { /** The mistake stands over the list. */ said: boolean; task: WorkTask; test: WorkTest; result: RawTest | undefined; files: WorkFiles; inCode: boolean; onGo: Go }) {
  const stopped = result?.stopped && !said ? <Mistake task={task} files={files} stopped={result.stopped} inCode={inCode} onGo={onGo} /> : null
  if (test.hidden) return (
    <>
      <p className="sx-work-hidden">{result?.ok ? 'It passes.' : 'This test keeps its values to itself, so that the code has to work for any of them.'}</p>
      {stopped}
    </>
  )
  const gives = test.gives !== undefined
  const wanted = gives ? written(test.gives, 'python') : ''
  const ran = result && !result.stopped
  const got = ran ? gotOf(result) : null
  return (
    <>
      {gives ? <Pair heading={['Expected', 'Got']} wanted={wanted} got={got} whole={!got || Math.min(got.length, wanted.length) <= 8} /> : null}
      {test.prints !== undefined ? <Pair heading={gives ? ['Prints', 'Printed'] : ['Expected', 'Got']} wanted={test.prints} got={ran ? result.printed ?? '' : null} whole={false} /> : null}
      {gives && ran && !result.ok && got === 'None' ? <p className="sx-work-hidden">The function ended without a <code>return</code>, so it gave <code>None</code>.</p> : null}
      {stopped}
    </>
  )
}

/** The end of a row that is closed: what it should come to, and what came instead. */
function Short({ test, result }: { test: WorkTest; result: RawTest | undefined }) {
  if (test.hidden || test.gives === undefined) return null
  const wanted = written(test.gives, 'python')
  const got = result && !result.ok && !result.stopped ? gotOf(result) : null
  if (wanted.length > 24 || (got?.length ?? 0) > 24) return null
  return <span className="sx-work-short">{result?.ok ? null : <i>Expected</i>}<code>{wanted}</code>{got === null ? null : <><i>Got</i><code data-wrong="">{got}</code></>}</span>
}

function Tests({ task, checked, allPass, waiting, failed, inCode, onGo }: { inCode: boolean; task: WorkTask; checked: Checked | null; allPass: boolean; waiting: boolean; failed: boolean; onGo: Go }) {
  const results = allPass ? [] : checked?.run.tests ?? []
  const first = results.findIndex(result => !result.ok)
  const ranAt = useRuns(checked)
  const [opened, setOpened] = useState<{ of: Checked | null; at: number | null } | null>(null)
  const stopped = allPass || !checked ? null : sharedStop(checked.run)
  const at = opened && opened.of === checked ? opened.at : first >= 0 && !stopped ? first : null
  const list = useRef<HTMLOListElement>(null)
  const arrival = useArrival(task)
  useEffect(() => {
    if (first >= 0 && !stopped) list.current?.children[first]?.scrollIntoView?.({ block: 'nearest' })
  }, [checked, first, stopped])
  if (failed) return <Failed task={task} />
  const { at: arrives } = arrival
  if (waiting && arrives === 'coming') return <Waits task={task} />
  return (
    <>
      {stopped && checked ? <Mistake task={task} files={checked.files} stopped={stopped} inCode={inCode} onGo={onGo} /> : null}
      <ol ref={list} className="sx-work-tests" data-waiting={waiting || undefined}>
        {task.tests.map((test, i) => {
          const result: RawTest | undefined = results[i]
          const look = allPass || result?.ok ? 'pass' : result ? 'not-yet' : undefined
          const open = at === i
          return (
            <li key={i} data-open={open || undefined} data-testid={`work-test-${i + 1}`}>
              <button type="button" data-look={look} aria-expanded={open} onClick={() => setOpened({ of: checked, at: open ? null : i })}>
                <span className="sx-code-sign" aria-hidden="true" key={results.length ? String(ranAt) : ''} data-lit={result && !allPass ? '' : undefined} style={{ '--n': i } as CSSProperties}>{look === 'pass' ? <Check /> : look ? <RotateCw /> : null}</span>
                <span className="sx-work-call">{test.hidden ? 'Hidden test' : <Called test={test} />}</span>
                {look ? <span className="sx-sr">{look === 'pass' ? 'Passes.' : 'Does not pass yet.'}</span> : null}
                {open ? null : <Short test={test} result={look === 'pass' && !result ? passed(test) : result} />}
                <ChevronDown aria-hidden="true" />
              </button>
              {open ? <div className="sx-work-told"><Told task={task} test={test} result={look === 'pass' && !result ? passed(test) : result} said={!!stopped} files={checked?.files ?? {}} inCode={inCode} onGo={onGo} /></div> : null}
            </li>
          )
        })}
      </ol>
    </>
  )
}

/** Counts the checks, so the signs of each arrive anew. */
function useRuns(checked: Checked | null): number {
  const seen = useRef({ checked, count: 0 })
  if (seen.current.checked !== checked) seen.current = { checked, count: seen.current.count + 1 }
  return seen.current.count
}

/** A test of a page that is over and was not run here, such as one opened again later. */
function passed(test: WorkTest): RawTest {
  const got = test.gives === undefined ? null : written(test.gives, 'python')
  return { ok: true, got, wanted: got, type: null, printed: test.prints ?? null, stopped: null }
}

/** Whether what stands over this element goes on below the window it scrolls in. A closed row may lose its empty edge. */
function useMore(window: RefObject<HTMLElement | null>, end: RefObject<HTMLElement | null>): boolean {
  const [more, setMore] = useState(false)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const seen = new IntersectionObserver(entries => setMore(!entries.at(-1)!.isIntersecting), { root: window.current, rootMargin: '9999px 0px 10px 0px' })
    seen.observe(end.current!)
    return () => seen.disconnect()
  }, [window, end])
  return more
}

export interface ResultsProps {
  task: WorkTask
  /** The switch between output and tests stands over these results. On a computer it stands in the code's header instead. */
  tabs?: boolean
  tab: ResultTab
  onTab(tab: ResultTab): void
  played: Played | null
  live: readonly string[] | null
  checked: Checked | null
  /** A check is on its way and is late enough to say so. */
  checking: boolean
  failed: ResultTab | null
  /** The code was changed since. */
  stale: Record<ResultTab, boolean>
  allPass: boolean
  /** The learner's own code passed them. */
  won: boolean
  /** The code is in sight, with the mistake explained in it. */
  inCode: boolean
  onType(line: string): void
  onGo: Go
  children?: ReactNode
}

const printedBy = (played: Played | null) => (played ? JSON.stringify([played.raw.printed, played.raw.stopped, played.raw.pictures]) : null)
/** A program that ran again and did the same leaves the screen as it was, so it comes up once more to say that it ran. */
function useRanAgain(played: Played | null) {
  const box = useRef<HTMLDivElement>(null)
  const before = useRef(played)
  useEffect(() => {
    const same = !!played && before.current !== played && printedBy(before.current) === printedBy(played)
    before.current = played
    if (same) box.current?.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  }, [played])
  return box
}

/** The switch between what the program printed and the tests, with how many tests pass. */
export function ResultTabs({ task, tab, onTab, checked, allPass }: Pick<ResultsProps, 'task' | 'tab' | 'onTab' | 'checked' | 'allPass'>) {
  const count = task.tests.length
  const passes = allPass ? count : checked?.run.passed
  return (
    <CapsuleControl size="small" ariaLabel="Results" value={tab} onChange={onTab} testId="work-results" choices={[
      { value: 'output', label: 'Output' },
      { value: 'tests', label: passes === undefined ? 'Tests' : `Tests ${passes}/${count}`, ariaLabel: passes === undefined ? 'Tests' : `Tests, ${passes} of ${count} pass` },
    ]} />
  )
}

export const Results = memo(function Results({ task, tabs = true, tab, onTab, played, live, checked, checking, failed, stale, allPass, won, inCode, onType, onGo, children }: ResultsProps) {
  const shown = useRef<HTMLDivElement>(null)
  const last = useRef<HTMLDivElement>(null)
  const more = useMore(shown, last)
  const printedBox = useRanAgain(played)
  useEffect(() => { shown.current?.scrollTo?.({ top: 0 }) }, [tab])
  return (
    <section className="sx-work-results sx-work-window" aria-label={tabs ? 'Results' : tab === 'output' ? 'Output' : 'Tests'} data-tabs={tabs || undefined} data-won={won || undefined} data-more={more || undefined}>
      {tabs ? (
        <header>
          <ResultTabs task={task} tab={tab} onTab={onTab} checked={checked} allPass={allPass} />
          {children}
        </header>
      ) : <p className="sx-work-results-name" aria-hidden="true">{tab === 'output' ? 'Output' : 'Tests'}</p>}
      <div ref={shown} className="sx-work-shown" data-stale={(stale[tab] && !(tab === 'output' && live)) || undefined} tabIndex={0} role="group" aria-label={tab === 'output' ? 'Output' : 'Tests'} data-testid={`work-${tab}`}>
        {tab === 'output' ? <div ref={printedBox} role="log"><Printed task={task} played={played} live={live} failed={failed === 'output'} inCode={inCode} onType={onType} onGo={onGo} /></div>
          : <Tests task={task} checked={checked} allPass={allPass} waiting={checking} failed={failed === 'tests'} inCode={inCode} onGo={onGo} />}
        <div ref={last} className="sx-work-last" />
      </div>
    </section>
  )
})
