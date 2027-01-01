// A whole question worked out and written down line by line: the question on the left, a sheet to write on on the right, and
// on a phone the sheet under the question. A line is looked at when it is left. One that cannot be true says so where it
// stands, and of a line nobody can judge nothing is said.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { MOST_LINES, slipIn, solutionType, workedSolution, type Slip, type SolutionAnswer, type SolutionInput } from '@syntax-platform/course/parts'
import type { PageContext } from '../../../course/pageTypes'
import { CapsuleControl } from '../../../ui/tabs'
import { useMedia } from '../../../ui/useMedia'
import { Divider } from '../code/workspace/Divider'
import { LEAST, MOST, USUAL, useSplit } from '../code/workspace/split'
import { useLessonTyping } from '../code/useLessonTyping'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import { MathsLine, MathsSet, type LineHandle } from '../maths/MathsLine'
import { ANGLE_SIGNS, MAIN_SIGNS, MathsPad } from '../maths/MathsPad'
import { mathsWords, type Row } from '../maths/maths'
import '../code/workspace/workspace.css'
import './solution.css'

/** Not wide enough for the sheet beside the question. */
const UNDER = '(max-width: 699px), (max-width: 859px) and (min-height: 600px)'
/** Sine and degrees only stand there when the question is about an angle. */
const ANGLES = /(^|[^a-z])(sin|cos|tan|angles?|degrees?|theta)([^a-z]|$)|triangle|[°θ]/i
/** Typing that goes on within this is taken back in one go. */
const ONE_GO_MS = 900

const same = (a: Row | undefined, b: Row | undefined) => JSON.stringify(a) === JSON.stringify(b)
const nothing = (row: Row | undefined) => !row?.length
/** What is said of a line, for as long as the line stays as it was. */
interface Told extends Slip { row: Row }
const toldOf = (slip: Slip | null, lines: readonly Row[]): Told | null => slip && { ...slip, row: lines[slip.line]! }

function lettersOf(input: SolutionInput): string[] {
  const seen = new Set(input.find)
  for (const item of workedSolution(input).given.flat()) if (typeof item === 'string' && /^[a-zA-Z]$/.test(item)) seen.add(item)
  for (const letter of ['x', 'y']) seen.add(letter)
  return [...seen].slice(0, 2)
}

/** An equation that is given, in two halves, so that several stand with their equals signs in one line. */
function Given({ row }: { row: Row }) {
  const at = row.indexOf('=')
  return (
    <li aria-label={mathsWords(row)}>
      {at < 0 ? <span data-whole=""><MathsSet row={row} /></span> : <><span><MathsSet row={row.slice(0, at)} /></span><span><MathsSet row={row.slice(at)} /></span></>}
    </li>
  )
}

export function SolutionPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as SolutionInput
  const { evaluation } = context.answer
  const answer = (context.answer.value ?? solutionType.question!.begin(input)) as SolutionAnswer
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const under = useMedia(UNDER)
  const hand = useMedia('(pointer: coarse)')
  const [split, setSplit] = useSplit()
  const [active, setActive] = useState<number | null>(null)
  const [low, setLow] = useState(false)
  const [wanted, setWanted] = useState<number | null>(null)
  const [mine, setMine] = useState(false)
  const [told, setTold] = useState<Told | null>(() => (over ? null : toldOf(slipIn(input, answer.lines), answer.lines)))
  const root = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLOListElement>(null)
  const handles = useRef(new Map<number, LineHandle>())
  const latest = useRef(answer.lines)
  latest.current = answer.lines
  /** Each line keeps its cursor while others come and go over it. */
  const ids = useRef<number[]>([])
  const nextId = useRef(0)
  while (ids.current.length < answer.lines.length) ids.current.push(nextId.current++)
  ids.current.length = answer.lines.length
  const given = useMemo(() => workedSolution(input).given, [input])
  const letters = useMemo(() => lettersOf(input), [input])
  const signs = useMemo(() => (ANGLES.test(JSON.stringify([input.prompt, input.given, input.solution])) ? [...MAIN_SIGNS, ...ANGLE_SIGNS] : MAIN_SIGNS), [input])
  const shown = mine && answer.mine ? answer.mine : answer.lines
  const typing = active !== null && !over
  const handTyping = typing && hand
  useLessonTyping(root, 'workspace', handTyping)

  const past = useRef<{ back: Row[][]; on: Row[][]; line: number; at: number }>({ back: [], on: [], line: -1, at: 0 })
  const put = (lines: Row[]) => {
    latest.current = lines
    context.setAnswer({ value: { ...answer, lines }, evaluation: 'unsubmitted' })
  }
  const write = (lines: Row[], line: number) => {
    const now = Date.now(), kept = past.current
    if (kept.line !== line || now - kept.at > ONE_GO_MS) kept.back.push(latest.current)
    past.current = { back: kept.back.slice(-200), on: [], line, at: now }
    put(lines)
  }
  const turn = (from: 'back' | 'on') => {
    const lines = past.current[from].pop()
    if (!lines) return
    past.current[from === 'back' ? 'on' : 'back'].push(latest.current)
    past.current.line = -1
    put(lines)
    setWanted(at => at ?? Math.min(active ?? 0, lines.length - 1))
  }

  useEffect(() => {
    if (wanted === null) return
    handles.current.get(ids.current[wanted]!)?.focus()
    setWanted(null)
  }, [wanted])
  // The keys come up under the line that is typed in, and what is said of it under it: both stay in sight.
  useEffect(() => {
    if (active !== null) sheet.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
  }, [active, told, handTyping, answer.lines.length])

  const checked = evaluation === 'incorrect-retry' ? slipIn(input, answer.lines, true) : null
  const checkedAt = checked?.line ?? null
  // The line that is spoken of is brought clear of the bar. Try Again goes on in it.
  const before = useRef(checkedAt)
  useEffect(() => {
    const was = before.current
    before.current = checkedAt
    if (checkedAt !== null) sheet.current?.children[checkedAt]?.scrollIntoView?.({ block: 'center' })
    else if (evaluation === 'revealed') sheet.current?.parentElement?.scrollTo?.({ top: 0 })
    else if (was !== null && evaluation === 'unsubmitted' && !hand && active === null) setWanted(was)
  }, [checkedAt, evaluation, hand, active])

  const look = () => {
    const next = toldOf(slipIn(input, latest.current), latest.current)
    setTold(next)
    return next
  }
  const rest = () => {
    setActive(null)
    setLow(false)
    look()
    if (document.activeElement instanceof HTMLElement && root.current?.contains(document.activeElement)) document.activeElement.blur()
  }
  const begin = (line: number) => {
    if (line === active) return
    setActive(line)
    setLow(false)
    look()
  }
  const addAfter = (line: number) => {
    const lines = latest.current
    if (line + 1 < lines.length && nothing(lines[line + 1])) return setWanted(line + 1)
    if (lines.length >= MOST_LINES) return
    ids.current.splice(line + 1, 0, nextId.current++)
    write([...lines.slice(0, line + 1), [], ...lines.slice(line + 1)], -1)
    setWanted(line + 1)
  }
  const enter = (line: number) => {
    const lines = latest.current
    if (nothing(lines[line])) return
    const next = look()
    // It is seen before anything goes on. Enter once more goes on all the same.
    if (next?.line === line && !(told && same(told.row, next.row))) return
    if (lines.slice(line + 1).every(nothing) && solutionType.question!.canCheck(input, { ...answer, lines })) {
      rest()
      return context.press?.()
    }
    addAfter(line)
  }
  const giveUp = (line: number) => {
    const lines = latest.current
    if (lines.length === 1) return
    ids.current.splice(line, 1)
    write(lines.filter((_, i) => i !== line), -1)
    setWanted(Math.max(0, line - 1))
  }
  const writeOn = () => {
    const last = latest.current.length - 1
    if (nothing(latest.current[last])) setWanted(last)
    else addAfter(last)
  }
  const pressKey = (key: string) => {
    const line = active ?? latest.current.length - 1
    handles.current.get(ids.current[line]!)?.press(key)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (over || event.altKey || !(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key === 'enter') context.press?.()
    else if (key === 'z') turn(event.shiftKey ? 'on' : 'back')
    else if (key === 'y') turn('on')
    else return
    event.preventDefault()
  }

  const wrong = over ? null : checked?.line ?? (told && same(answer.lines[told.line], told.row) ? told.line : null)

  return (
    <div ref={root} className="sx-work sx-sol" data-testid="page-solution" data-place={under ? 'both' : undefined} data-typing={handTyping || undefined} data-won={evaluation === 'correct' || undefined}
      style={{ '--code': `${100 - split.question}%`, '--code-share': 100 - split.question } as CSSProperties} onKeyDown={onKeyDown}>
      <div className="sx-work-asks">
        <section className="sx-sol-question sx-work-window" aria-label="Question" tabIndex={0}>
          <Question text={input.prompt} />
          {given.length ? <ul className="sx-sol-given" data-testid="solution-given">{given.map((row, i) => <Given key={i} row={row} />)}</ul> : null}
        </section>
      </div>
      {under ? null : <Divider way="across" label="Between the Question and Your Solution" at={split.question} least={LEAST.question} most={MOST.question} usual={USUAL.question} onMove={(at, done) => setSplit('question', at, done)} />}
      <section className="sx-sol-sheet sx-work-window" aria-label="Your Solution">
        {over && answer.mine ? (
          <header><CapsuleControl size="small" ariaLabel="Whose Solution" value={mine ? 'mine' : 'answer'} testId="solution-whose" choices={[{ value: 'answer', label: 'Answer' }, { value: 'mine', label: 'Your Lines' }]} onChange={next => setMine(next === 'mine')} /></header>
        ) : !hand ? <header inert={over}><MathsPad hand={false} signs={signs} low={low} onPress={pressKey} onTurn={() => {}} onHide={rest} /></header> : null}
        <div className="sx-sol-scroll" data-testid="solution-sheet" onBlur={event => {
          // To another line is a look as well, and that line says so itself.
          if (!over && !event.currentTarget.contains(event.relatedTarget) && document.hasFocus()) { setActive(null); setLow(false); look() }
        }}>
          <ol ref={sheet}>
            {shown.map((row, i) => (
              <li key={over ? `over-${i}` : ids.current[i]} data-active={(i === active && !over) || undefined} data-wrong={i === wrong || undefined}>
                <span className="sx-sol-number" aria-hidden="true">{i + 1}</span>
                {over ? <div className="sx-maths-line" data-testid="solution-still" aria-label={mathsWords(row)} role="img"><MathsSet row={row} /></div> : (
                  <MathsLine entry={row} active={i === active} low={i === active && low} setLow={setLow} placeholder={i === 0 && answer.lines.length === 1 ? 'Write your first line' : ''}
                    handle={it => { const id = ids.current[i]!; if (it) handles.current.set(id, it); else handles.current.delete(id) }}
                    onFocus={() => begin(i)}
                    onChange={entry => write(latest.current.map((was, at) => (at === i ? entry : was)), i)}
                    onEnter={() => enter(i)} onEmpty={() => giveUp(i)}
                    onLeave={way => { if (latest.current[i + way]) setWanted(i + way) }} />
                )}
                {!checked && i === wrong && told ? <p className="sx-sol-why" role="status"><Rich text={told.say} /></p> : null}
              </li>
            ))}
          </ol>
          {/* The rest of the paper: a press there goes on writing. */}
          <div className="sx-sol-blank" aria-hidden="true" onMouseDown={event => { if (over) return; event.preventDefault(); writeOn() }} />
        </div>
        {handTyping ? <MathsPad hand letters={letters} low={low} onPress={pressKey} onTurn={() => {}} onHide={rest} /> : null}
      </section>
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
    </div>
  )
}
