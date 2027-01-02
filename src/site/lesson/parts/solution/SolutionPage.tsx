// A whole question worked out and written down line by line: the question on the left, a sheet to write on on the right, and
// on a small screen both on one sheet. A line is looked at when it is left. One that cannot be true says so where it
// stands, and of a line nobody can judge nothing is said.
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { MOST_LINES, slipIn, solutionType, toldIn, type Slip, type SolutionAnswer, type SolutionInput } from '@syntax-platform/course/parts'
import type { PageContext } from '../../../course/pageTypes'
import { CapsuleControl } from '../../../ui/tabs'
import { useMedia } from '../../../ui/useMedia'
import { tellNote } from '../../robot/told'
import { useLessonTyping } from '../code/useLessonTyping'
import { Rich } from '../core/Rich'
import { MathsLine, MathsSet, type LineHandle } from '../maths/MathsLine'
import { MathsPad } from '../maths/MathsPad'
import { mathsWords, type Row } from '../maths/maths'
import { Asked } from './Asked'
import { Beside, useSide } from './Beside'
import { placesOf } from './finals'
import { keysOf } from './keys'
import { PaperSolution } from './PaperSolution'
import { useLineUp } from './lineUp'
import { SolutionGraph } from './SolutionGraph'
import { Solving, wayOf } from './solving'
import '../code/workspace/workspace.css'
import './solution.css'

/** Typing that goes on within this is taken back in one go. */
const ONE_GO_MS = 900

const asWritten = (row: Row | undefined) => JSON.stringify(row)
const same = (a: Row | undefined, b: Row | undefined) => asWritten(a) === asWritten(b)
const nothing = (row: Row | undefined) => !row?.length
/** What is said of a line, for as long as the line stays as it was. */
interface Told extends Slip { row: Row }
const toldOf = (slip: Slip | null, lines: readonly Row[]): Told | null => slip && { ...slip, row: lines[slip.line]! }

/** A letter that was asked for, with its value: no letter is left after it. Or the equation that was asked for. */
function isFound(row: Row, input: SolutionInput): boolean {
  const [letter, equals, ...rest] = row[0] === '∴' ? row.slice(1) : row
  return typeof letter === 'string' && input.find.includes(letter) && equals === '=' && rest.length > 0 && placesOf(input).takes(rest)
}
/** The lines that are true. A value with no working over it waits, as in slipIn: anybody could try one number after another. */
function trueIn(input: SolutionInput, lines: readonly Row[], all: boolean): Set<string> {
  const told = toldIn(input, lines)
  return new Set(lines.filter((row, i) => told[i] === 'true' && row.length && (all || !isFound(row, input) || told.slice(0, i).includes('true'))).map(asWritten))
}

/** What is said of a wrong line, under it. The robot says it too. */
/** It stands in the colour of its line, so a press on it is a press on the line. */
function LineReply({ say, onPress }: { say: string; onPress: () => void }) {
  const on = useRef<HTMLParagraphElement>(null)
  useEffect(() => tellNote(say, on.current!), [say])
  return <p className="sx-sol-why" role="status" ref={on} onMouseDown={event => { event.preventDefault(); onPress() }}><Rich text={say} /></p>
}

/** Worked out by hand on paper, or typed line by line. The button for the other way is in the lesson's bar. */
export function SolutionPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const solving = useContext(Solving)
  return wayOf(page, context.answer.value, solving) === 'typed' ? <TypedSolution page={page} context={context} />
    : <PaperSolution page={page} context={context} lesson={solving.lesson} />
}

function TypedSolution({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as SolutionInput
  const { evaluation } = context.answer
  const answer = (context.answer.value ?? solutionType.question!.begin(input)) as SolutionAnswer
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const hand = useMedia('(pointer: coarse)'), side = useSide()
  const [active, setActive] = useState<number | null>(null)
  const [low, setLow] = useState(false)
  const [wanted, setWanted] = useState<number | null>(null)
  const [mine, setMine] = useState(false)
  const [told, setTold] = useState<Told | null>(() => (over ? null : toldOf(slipIn(input, answer.lines), answer.lines)))
  /** The lines that were true when they were left. */
  const [good, setGood] = useState(() => trueIn(input, answer.lines, false))
  const [inside, setInside] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const asks = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLOListElement>(null)
  const handles = useRef(new Map<number, LineHandle>())
  const latest = useRef(answer.lines)
  latest.current = answer.lines
  /** Each line keeps its cursor while others come and go over it. */
  const ids = useRef<number[]>([])
  const nextId = useRef(0)
  while (ids.current.length < answer.lines.length) ids.current.push(nextId.current++)
  ids.current.length = answer.lines.length
  const keys = useMemo(() => keysOf(input), [input])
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
    else if (evaluation === 'revealed') paper.current?.scrollTo?.({ top: 0 })
    // What it came to is seen over the bar, once the bar has said how high it stands.
    else if (evaluation === 'correct') requestAnimationFrame(() => sheet.current?.lastElementChild?.scrollIntoView?.({ block: 'nearest' }))
    else if (was !== null && evaluation === 'unsubmitted' && !hand && active === null) setWanted(was)
  }, [checkedAt, evaluation, hand, active])

  const look = () => {
    const next = toldOf(slipIn(input, latest.current), latest.current)
    setTold(next)
    setGood(trueIn(input, latest.current, false))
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
  const ticked = useMemo(() => (over ? trueIn(input, shown, true) : good), [over, input, shown, good])
  const last = active !== null && answer.lines.slice(active + 1).every(nothing)
  const next = inside ? 'on' : last && solutionType.question!.canCheck(input, answer) ? 'check' : 'line'
  useLineUp(paper, shown, active, over, side)
  useLineUp(asks, side)

  // A point comes to the graph with the tick of its line, and not while it is typed.
  const known = useMemo(() => (evaluation === 'unsubmitted' ? answer.lines.filter(row => good.has(asWritten(row))) : answer.lines), [evaluation, answer.lines, good])
  const question = <Asked input={input} over={over} graph={<SolutionGraph input={input} lines={known} evaluation={evaluation} alone={handTyping && !side} />} {...(handTyping ? { onPress: rest } : {})} />
  const sheetOf = (top: ReactNode) => (
    <>
      <div ref={paper} className="sx-sol-paper" data-testid="solution-sheet" onBlur={event => {
        // To another line is a look as well, and that line says so itself.
        if (!over && !event.currentTarget.contains(event.relatedTarget) && document.hasFocus()) { setActive(null); setLow(false); look() }
      }}>
        {top}
        {over && answer.mine ? <div className="sx-sol-whose"><CapsuleControl ariaLabel="Whose Solution" value={mine ? 'mine' : 'answer'} testId="solution-whose" choices={[{ value: 'answer', label: 'Answer' }, { value: 'mine', label: 'Your Lines' }]} onChange={next => setMine(next === 'mine')} /></div> : null}
        <ol ref={sheet}>
          {shown.map((row, i) => (
            <li key={over ? `over-${mine}-${i}` : ids.current[i]} data-active={(i === active && !over) || undefined} data-blank={(!over && nothing(row)) || undefined} data-wrong={i === wrong || undefined} data-found={(ticked.has(asWritten(row)) && isFound(row, input)) || undefined} style={{ '--n': i } as CSSProperties}>
              <span className="sx-sol-number" aria-hidden="true">{i + 1}</span>
              {over ? <div className="sx-maths-line" data-lined="" data-testid="solution-still" aria-label={mathsWords(row)} role="img"><MathsSet row={row} /></div> : (
                <MathsLine entry={row} active={i === active} low={i === active && low} setLow={setLow} placeholder={i === 0 && answer.lines.length === 1 ? 'Start here' : ''}
                  handle={it => { const id = ids.current[i]!; if (it) handles.current.set(id, it); else handles.current.delete(id) }}
                  onFocus={() => begin(i)} onInside={setInside}
                  onChange={entry => write(latest.current.map((was, at) => (at === i ? entry : was)), i)}
                  onEnter={() => enter(i)} onEmpty={() => giveUp(i)}
                  onLeave={way => { if (latest.current[i + way]) setWanted(i + way) }} />
              )}
              {ticked.has(asWritten(row)) && i !== wrong ? <svg className="sx-sol-tick" viewBox="0 0 24 24" role="img" aria-label="Right"><path d="M5 12.8 9.8 17.5 19.2 7" /></svg> : null}
              {!checked && i === wrong && told ? <LineReply say={told.say} onPress={() => setWanted(i)} /> : null}
              {!over && !hand && i === (active ?? answer.lines.length - 1) ? <div className="sx-sol-keys"><MathsPad hand={false} signs={keys.signs} low={low} onPress={pressKey} onHide={rest} /></div> : null}
            </li>
          ))}
        </ol>
        {/* The rest of the paper: a press there goes on writing. */}
        <div className="sx-sol-blank" aria-hidden="true" onMouseDown={event => { if (over) return; event.preventDefault(); writeOn() }} />
      </div>
      {handTyping ? <MathsPad hand letters={keys.letters} own={keys.own} low={low} next={next} onPress={pressKey} onHide={rest} /> : null}
    </>
  )
  const about = { 'data-testid': 'page-solution', 'data-way': 'typed', 'data-typing': handTyping || undefined, 'data-over': over || undefined, onKeyDown }
  if (side) return <Beside ref={root} {...about} foot={context.onFoot} under="work" question={<div ref={asks} className="sx-sol-paper">{question}</div>} work={sheetOf(null)} />
  return (
    <div ref={root} className="sx-work sx-sol" {...about}>
      <section className="sx-sol-sheet sx-work-window" aria-label="Your Solution">{sheetOf(question)}</section>
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
    </div>
  )
}
