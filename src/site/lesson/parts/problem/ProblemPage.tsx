// A problem, its graph and one Plan box. Who fills the box in is all that changes from a worked problem to a guided one and
// to one that is tried alone. What is right, what is said and every number are the course package's (kinds/problem.ts).
import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { askedIn, graphOf, inksOf, nameLatex, problemKind, reasonsOf, restLatex, resultsOf, workedOf, workingOf, wrongBoxes, type Own, type ProblemAnswer, type ProblemInput } from '@syntax-platform/course/parts'
import { keypadEntry, type KeypadState } from '../keypad'
import { useKeypad } from '../keypad/KeypadView'
import type { Standing } from '@syntax-platform/course/parts/core/contract'
import { placesInWords } from '@syntax-platform/course/parts/keypad/rounded'
import { LOOK_OF, type AnswerLook, type PageContext } from '../../../course/pageTypes'
import { useLowPhone, useMedia, usePhone } from '../../../ui/useMedia'
import { fitAgain } from '../../screen/fit'
import { Above, Question } from '../core/Question'
import { Rich, Tex } from '../core/Rich'
import { AnswerTile, type TileLook } from '../core/AnswerTile'
import { Peg } from '../choose-many/pick'
import { GraphPicture } from '../plot/PlotPage'
import { inked, Working } from './Working'
import '../choose-many/choose-many.css'
import './problem.css'

type Solved = ReturnType<typeof workedOf>['solved'][number]
type RowLook = 'done' | 'now' | 'todo'

/** "Find the slope of CM" is "Slope of CM" where there is one short line for it. */
const short = (words: string) => words.replace(/^find (?:the )?(.)/i, (_, first: string) => first.toUpperCase())

const PLACES = /\([-\u2212]?[\d./]+, [-\u2212]?[\d./]+\)/g
const EQUATION = /\S*[xy](?: [-+\u2212] \S+)* = \S+(?: [-+\u2212] \S+)*/g
/** A point and an equation stand on one line. */
const unbroken = (words: string) => words.replace(PLACES, one => one.replace(' ', '\u00a0')).replace(EQUATION, one => one.replace(/ /g, '\u00a0'))

function Chip({ look, n }: { look: RowLook; n: number }) {
  return <b className="sx-plan-n" data-look={look} aria-hidden="true">{look === 'done' ? <Check strokeWidth={3.4} /> : n}</b>
}

const LOOKS: Record<RowLook, string> = { done: ', done', now: ', now', todo: '' }

/** One line of the plan: what it does, and at its right what it found or the box for it. */
function Row({ n, look, words, right, under, onPress, came }: { n: number; look: RowLook; words: string; right?: ReactNode; under?: ReactNode; onPress?: () => void; came?: boolean }) {
  const line = <><Chip look={look} n={n} /><span className="sx-plan-does"><span className="sx-sr">{`${n}${LOOKS[look]}. `}</span><Rich text={unbroken(words)} /></span></>
  return (
    <li className="sx-plan-row" data-look={look} data-came={came || undefined}>
      {onPress ? <button type="button" className="sx-plan-line" data-leaves-enter="" onClick={onPress}>{line}</button> : <div className="sx-plan-line">{line}</div>}
      {right ? <span className="sx-plan-right">{right}</span> : null}
      {under ? <div className="sx-plan-under">{under}</div> : null}
    </li>
  )
}

/** What a line found, as it stands beside its words. */
const Result = ({ of, own }: { of: Solved; own: Own }) => (of.found.is === 'picks'
  ? <span className="sx-plan-said">{of.found.picks.filter(pick => pick.true).map(pick => pick.say).join('. ')}.</span>
  : <span className="sx-plan-found">{resultsOf(of, own).map((latex, i) => <Working key={i} latex={latex} />)}</span>)

/** Lines that are done, side by side with only what they found, so that the one being done has the room. */
const Folded = ({ lines, own, onPress, still }: { lines: { one: Solved; i: number }[]; own: Own; onPress?(i: number): void; still?: boolean }) => (
  <>
    {lines.map(({ one, i }) => (
      <button key={i} type="button" data-leaves-enter="" disabled={!onPress && !still} tabIndex={onPress ? undefined : -1} onClick={() => onPress?.(i)}>
        <Chip look="done" n={i + 1} /><span className="sx-sr">{`${i + 1}. ${one.step.do}. `}</span><Result of={one} own={own} />
      </button>
    ))}
  </>
)

/** Keeps the room of the tallest that the box will be, so that nothing under it moves from line to line. */
const Kept = ({ ghosts, children }: { ghosts: ReactNode[]; children: ReactNode }) => (
  <div className="sx-plan-kept">
    {ghosts.map((ghost, i) => <div key={i} className="sx-plan-ghost" aria-hidden="true">{ghost}</div>)}
    <div className="sx-plan-real">{children}</div>
  </div>
)

export function ProblemPage({ input, context }: { input: ProblemInput; context: PageContext }) {
  const id = useId()
  const worked = workedOf(input)
  const own = useMemo(() => inked(inksOf(input, worked.solved)), [input, worked])
  return (
    <div className="sx-problem-page" data-testid="page-problem" data-stage={input.stage}>
      {input.stage === 'worked'
        ? <Told id={id} input={input} own={own} context={context} />
        : <Asked id={id} input={input} own={own} context={context} />}
    </div>
  )
}

function Frame({ id, input, graph, look, children, unasked }: { id: string; input: ProblemInput; graph: Record<string, unknown>; look: AnswerLook; children: ReactNode; unasked?: boolean }) {
  const picture = <div className="sx-page-view sx-lesson-view"><GraphPicture plot={graph} said={null} look={look} /></div>
  return (
    <section className="sx-problem sx-lesson-group" aria-labelledby={id} data-unasked={unasked || undefined}>
      <Above value={{ words: '', picture }}><Question id={id} text={unbroken(input.prompt)} how={input.source} /></Above>
      <div className="sx-part">{children}</div>
    </section>
  )
}

// ---- Syntax solves it ------------------------------------------------------------------------

function Told({ id, input, own, context }: { id: string; input: ProblemInput; own: Own; context: PageContext }) {
  const worked = workedOf(input), { solved, known } = worked
  const last = solved.length - 1
  const phone = usePhone(), low = useLowPhone()
  const { onTurn } = context
  /** The line that came last. Before the first there is only the plan. */
  const [at, setAt] = useState(onTurn ? -1 : last)
  /** One that is looked at again. */
  const [back, setBack] = useState<number | null>(null)
  const open = back ?? at
  useLayoutEffect(() => {
    onTurn?.({ word: 'Next Step', place: null, back: null, next: at === last ? null : () => { setBack(null); setAt(at + 1) } })
  }, [onTurn, at, last])
  useLayoutEffect(() => () => onTurn?.(null), [onTurn])
  const graph = useMemo(() => graphOf(input, worked, { done: solved.flatMap((_, i) => (i <= Math.max(at, open) ? [i] : [])), open: open < 0 ? null : open, told: true, small: low }), [input, worked, solved, at, open, low])

  const list = (now: number, came: number, press?: (i: number) => void) => {
    const row = (one: Solved, i: number) => {
      const look: RowLook = i === now ? 'now' : i <= came ? 'done' : 'todo'
      return (
        <Row key={i} n={i + 1} look={look} words={one.step.do} came={press && i === now && back === null} onPress={look === 'done' && press ? () => press(i) : undefined}
          right={look === 'done' || (look === 'now' && one.finds !== 'perpendicular' && one.found.is !== 'picks') ? <Result of={one} own={own} /> : undefined}
          under={look !== 'now' ? undefined : <>
            {workingOf(one, known, own).map((latex, k) => <p key={k}><Working latex={`\\displaystyle ${latex}`} /></p>)}
            {reasonsOf(one).map((why, k) => <p key={k} data-words=""><Rich text={why} /></p>)}
            {one.step.note ? <p data-words=""><Rich text={one.step.note} /></p> : null}
          </>} />
      )
    }
    const folded = phone && now >= (low || last > 2 ? 1 : 2) ? now : 0
    return (
      <ol className="sx-plan-rows">
        {folded ? <li className="sx-plan-folded"><Folded lines={solved.slice(0, folded).map((one, i) => ({ one, i }))} own={own} onPress={press} still /></li> : null}
        {solved.map((one, i) => (i < folded || (low && now >= 0 && i > now) ? null : row(one, i)))}
      </ol>
    )
  }
  return (
    <Frame id={id} input={input} graph={graph} look="asking">
      <div className="sx-plan">
        <h2 className="sx-plan-title">Plan</h2>
        <Kept ghosts={solved.map((_, i) => list(i, i))}>{list(open, at, i => setBack(i === at ? null : i))}</Kept>
        <p className="sx-sr" role="status">{at < 0 ? '' : <>{`${at + 1}. ${solved[at]!.step.do}. `}<Result of={solved[at]!} own={own} /></>}</p>
      </div>
    </Frame>
  )
}

// ---- The learner solves it -------------------------------------------------------------------

function Asked({ id, input, own, context }: { id: string; input: ProblemInput; own: Own; context: PageContext }) {
  const worked = workedOf(input)
  const a = useMemo(() => (context.answer.value ?? problemKind.question!.begin(input)) as ProblemAnswer, [context.answer.value, input])
  const step = a.todo[0]!
  const look = LOOK_OF[context.answer.evaluation]
  const over = look === 'right' || look === 'shown'
  const alone = input.stage === 'try'
  const phone = usePhone(), low = useLowPhone()
  const [open, setOpen] = useState(false)
  /** On a phone the graph has the room of the keys until an answer is begun. */
  const [typing, setTyping] = useState(!(alone && phone) || a.boxes.some(box => box.entry.length > 0) || !a.boxes.length)
  const part = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) first.current = false
    else fitAgain(part.current)
  }, [open, typing])
  // The next line may need more room than the one before it, and is fitted only then.
  const line = useRef(step)
  useLayoutEffect(() => {
    if (line.current === step) return
    line.current = step
    const stage = part.current?.closest<HTMLElement>('.sx-lesson-stage')
    if (stage && stage.scrollHeight > stage.clientHeight + 1) fitAgain(part.current)
  }, [step])
  const ended = over && a.todo.length === 1
  /** The lines whose results may be seen. Alone, those are only the ones that were answered. */
  const seen = useMemo(() => worked.solved.flatMap((_, i) => (i < step + Number(over) && (!alone || ended || askedIn(input).includes(i)) ? [i] : [])), [worked, input, step, over, alone, ended])
  const graph = useMemo(() => graphOf(input, worked, { done: seen, open: alone ? null : step, small: low }), [input, worked, alone, seen, step, low])
  return (
    <Frame id={id} input={input} graph={graph} look={look} unasked={!typing && !open}>
      <div ref={part} className="sx-plan-part">
        <Box key={step} {...{ input, own, context, a, step, over, ended, seen, alone, phone, open, typing }}
          onOpen={() => { setOpen(!open); if (open) setTyping(true); return !open }} onType={() => { setOpen(false); setTyping(true) }} />
      </div>
    </Frame>
  )
}

interface BoxProps {
  input: ProblemInput; own: Own; context: PageContext; a: ProblemAnswer; step: number
  over: boolean; ended: boolean; seen: number[]; alone: boolean; phone: boolean; open: boolean; typing: boolean
  /** Opens the plan or closes it. Whether it is open now. */
  onOpen(): boolean; onType(): void
}

function Box({ input, own, context, a, step, over, ended, seen, alone, phone, open, typing, onOpen, onType }: BoxProps) {
  const { solved, boxes: all } = workedOf(input)
  const now = solved[step]!, boxes = all[step]!, two = boxes.length === 2
  /** A long plan, or a low window, leaves the keys less height. */
  const shallow = useMedia('(max-height: 799px)')
  const low = useLowPhone()
  const { evaluation } = context.answer
  const wrong = useMemo(() => (evaluation === 'incorrect-retry' ? wrongBoxes(input, a) : []), [evaluation, input, a])
  const [at, setAt] = useState(0)
  const [was, setWas] = useState(evaluation)
  // The keys go to the number that is wrong.
  if (was !== evaluation) {
    setWas(evaluation)
    if (wrong.length) setAt(wrong[0]!)
  }
  const standing = (i: number): Standing => (evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'shown'
    : evaluation === 'incorrect-retry' ? (wrong.includes(i) ? 'wrong-retry' : 'right') : 'working')
  const pad = (i: number) => ({
    input: boxes[i] ?? boxes[0] ?? NOTHING, state: a.boxes[i] ?? (keypadEntry.begin(NOTHING) as KeypadState), standing: standing(i), aside: at !== i || !boxes.length, low: low ? 'digits' as const : (phone || shallow || solved.length > 3) && 'row' as const,
    act: (call: { action: string }) => { if (!typing) onType(); context.act?.(two ? { ...call, box: i ? 'second' : 'first' } : call) },
    label: `${now.step.do}${!two ? '' : now.second ? (i ? ', the second' : ', the first') : i ? ', y' : ', x'}`,
  })
  const [one, other] = [useKeypad(pad(0)), useKeypad(pad(1))]
  const hand = at ? other : one

  // The next line has the keyboard as soon as the one before it is right.
  const began = useRef(a.shown.length + step > 0 && evaluation === 'unsubmitted')
  const focus = useRef(one.focus)
  useLayoutEffect(() => { if (began.current && boxes.length) focus.current() }, [boxes])

  // Enter goes on to the number that is still missing.
  const { beforeCheck } = context
  const missing = two && !over ? a.boxes.findIndex(box => !box.entry.length) : -1
  const go = useRef({ missing, focus: [one.focus, other.focus] })
  useLayoutEffect(() => { go.current = { missing, focus: [one.focus, other.focus] } })
  // The number that is wrong has the keyboard too.
  const wrongAt = wrong[0]
  useLayoutEffect(() => { if (wrongAt !== undefined) go.current.focus[wrongAt]!() }, [wrongAt])
  useLayoutEffect(() => {
    beforeCheck?.(() => {
      const { missing, focus } = go.current
      if (missing < 0 || a.boxes.every(box => !box.entry.length)) return null
      setAt(missing)
      focus[missing]!()
      return Promise.resolve(false)
    })
    return () => beforeCheck?.(null)
  }, [beforeCheck, a.boxes])

  const slot = (i: number) => {
    const { box, mark } = i ? other : one
    return <span className="sx-keypad sx-plan-slot" data-mark={mark} data-now={(at === i && !over) || undefined} onFocus={() => setAt(i)} onPointerDown={() => { if (!typing || open) onType() }}>{box}</span>
  }
  const { found, second } = now
  /** Where more than one line is asked for, the learner is told which. */
  const named = alone && (askedIn(input).length > 1 || !boxes.length)
  /** Where the words of the line stand beside its box, they say how to round as well. */
  const told = !alone || named
  const asked = (i: number) => `${solved[i]!.step.do}${told && all[i]![0]?.form === 'rounded' ? `, ${placesInWords(solved[i]!.step.to!)}` : ''}`
  const answer = !boxes.length ? null : (
    <span className="sx-plan-answer" onKeyDownCapture={event => {
      // A comma goes on from x to y, as it is written.
      if (two && event.key === ',' && at === 0) { event.preventDefault(); event.stopPropagation(); setAt(1); other.focus() }
    }}>
      {second ? <>{[0, 1].map(i => <span key={i} className="sx-plan-one"><Tex latex={boxes[i]!.before!} />{slot(i)}</span>)}</> : two ? <><Tex latex={`${found.name} \\big(`} />{slot(0)}<span className="sx-plan-comma">,</span>{slot(1)}<Tex latex="\big)" /></> : <><Tex latex={boxes[0]!.before ?? nameLatex(found.name)} />{slot(0)}</>}
      {one.about && !told ? <small id={one.aboutId}>{one.about}</small> : null}
    </span>
  )
  const lookAt = (i: number, now = step): RowLook => (seen.includes(i) || (!alone && i < now) ? 'done' : i === now && (!alone || named) ? 'now' : 'todo')
  /** An answer that is long, or two of them, stands under its words. */
  const isWide = ({ found, second }: Solved) => found.is === 'line' || !!second
  /** The rows, with the box in the line that is being done where it has no place of its own over them. */
  const rows = (now: number, box: ReactNode, real: boolean) => (
    <ol className="sx-plan-rows">
      {solved.map((each, i) => {
        const look = lookAt(i, now), asks = i === now && !!box
        const wide = isWide(each)
        // The answer that stands over the rows is not said twice, but for the b of a line, which is found on the way to it.
        const b = i === step && over && !box && each.found.is !== 'picks'
        const known = look !== 'done' || asks || (i === step && !phone && each.found.is === 'picks') ? null : !b ? <Result of={each} own={own} /> : restLatex(each) ? <Working latex={restLatex(each)!} /> : null
        return <Row key={i} n={i + 1} look={look} words={i === now && !ended ? asked(i) : each.step.do} came={real && ((ended && alone) || (i === now - 1 && !over))}
          right={asks && !wide ? box : known ?? undefined} under={asks && wide ? box : undefined} />
      })}
    </ol>
  )
  const empty = <span className="sx-keypad sx-plan-slot"><span className="sx-keypad-slot" /></span>
  const ghost = (i: number) => (all[i]!.length ? <span className="sx-plan-answer">{all[i]!.length === 2 && !solved[i]!.second ? <Tex latex={`${solved[i]!.found.name} \\big( , \\big)`} /> : <Tex latex={all[i]![0]!.before ?? ''} />}{all[i]!.map((_, k) => <span key={k}>{empty}</span>)}</span> : null)
  // Closed again, the keyboard is back where the answer is typed.
  const toggle = () => { if (!onOpen()) hand.focus() }
  const Arrow = open || ended ? ChevronUp : ChevronDown
  const listed = open || ended
  const lookOf = (i: number): TileLook | undefined => {
    const on = a.picked!.includes(i), yes = found.is === 'picks' && found.picks[i]!.true
    if (evaluation === 'correct') return yes ? 'right' : 'quiet'
    if (evaluation === 'revealed') return yes ? 'shown' : 'quiet'
    return !on ? undefined : evaluation === 'incorrect-retry' && !yes ? 'again' : 'picked'
  }
  const keys = found.is === 'picks' ? (
    <div className="sx-many sx-one sx-plan-picks" role="group" aria-label={now.step.do}>
      <div className="sx-page-choices" data-in={1}>
        {found.picks.map(({ say }, i) => {
          const look = lookOf(i)
          return <AnswerTile key={i} role="checkbox" look={look} checked={a.picked!.includes(i)} closed={over} lead={<Peg on={a.picked!.includes(i) || look === 'shown'} cross={look === 'again'} />} testId={`plan-pick-${i + 1}`} onPress={() => context.act?.({ action: 'pick', option: i + 1 })} label={say} />
        })}
      </div>
    </div>
  ) : <div className="sx-plan-keys" data-judged={(evaluation === 'incorrect-retry') || undefined}>{hand.keys}</div>

  // Once it is over on a phone the whole plan has the place of the keys.
  if (!alone && (!phone || over)) return (
    <>
      <div className="sx-plan">
        <h2 className="sx-plan-title">Plan</h2>
        <Kept ghosts={phone ? [] : solved.map((_, i) => rows(i, ghost(i), false))}>{rows(step, answer, true)}</Kept>
      </div>
      {phone ? null : keys}
      {hand.status}
    </>
  )
  /** What was found stays in sight where the next answer is made from it. */
  const strip = alone || found.is === 'picks' ? solved.flatMap((one, i) => (i < step && seen.includes(i) ? [{ one, i }] : [])) : []
  /** On a small phone they stand beside the plan's key, and only where something is picked from them. */
  const beside = low && found.is === 'picks' && strip.length && !listed ? <span className="sx-plan-folded"><Folded lines={strip} own={own} still /></span> : null
  /** On a phone a plan of four lines, or one that finds points, says only which line this is. */
  const tight = solved.length > 3 || all.some((boxes, i) => boxes.length === 2 && !solved[i]!.second)
  const line = (i: number, box: ReactNode) => (
    <div className="sx-plan-head" data-wide={isWide(solved[i]!) || undefined} data-wrong={(evaluation === 'incorrect-retry') || undefined}>
      <button type="button" className="sx-plan-steps" aria-expanded={listed} aria-label={`Plan, line ${i + 1} of ${solved.length}`} data-testid="plan-open" disabled={over} onClick={toggle}>
        {solved.map((_, k) => (tight && k !== i ? null : <Chip key={k} look={lookAt(k, i)} n={k + 1} />))}
        <Arrow aria-hidden="true" strokeWidth={2.4} />
      </button>
      {beside}
      <span className="sx-plan-does"><Rich text={unbroken(short(asked(i)))} /></span>
      {box}
    </div>
  )
  return (
    <>
      <div className="sx-plan" data-alone={alone || undefined}>
        {alone ? (
          <div className="sx-plan-head" data-named={named || undefined} data-wrong={(named && evaluation === 'incorrect-retry') || undefined}>
            <button type="button" className="sx-key-tool sx-plan-key" aria-expanded={listed} disabled={ended} data-testid="plan-open" onClick={toggle}><span>Plan<Arrow aria-hidden="true" strokeWidth={2.4} /></span></button>
            {beside}
            {named ? <span className="sx-plan-does"><Rich text={unbroken(asked(step))} /></span> : null}
            {answer}
          </div>
        ) : found.is === 'picks' ? line(step, null) : <Kept ghosts={solved.flatMap((one, i) => (one.found.is === 'picks' ? [] : [line(i, ghost(i))]))}>{line(step, answer)}</Kept>}
        {strip.length && !listed && !low ? <div className="sx-plan-folded"><Folded lines={strip} own={own} still /></div> : null}
        {listed ? rows(step, null, true) : null}
      </div>
      {typing && !(over && (phone || found.is !== 'picks')) && !(open && phone) ? keys : null}
      {hand.status}
    </>
  )
}

/** Stands in for the boxes of a line that is answered by a choice, which has none. */
const NOTHING = { prompt: '', sameAs: '', form: 'number', mistakes: [], worked: { target: ['0'], shown: ['0'], letters: [], pad: 'numbers', keys: [] } } as unknown as Parameters<typeof useKeypad>[0]['input']
