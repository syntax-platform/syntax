// A problem, its graph and one Plan box. Who fills the box in is all that changes from a worked problem to a guided one and
// to one that is tried alone. What is right, what is said and every number are the course package's (kinds/problem.ts).
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { askedIn, briefWorkingOf, foundIn, graphOf, inksOf, nameLatex, problemKind, reasonsOf, restLatex, resultsOf, usesOf, workedOf, workingOf, wrongBoxes, type Own, type ProblemAnswer, type ProblemInput } from '@syntax-platform/course/parts'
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
import type { PointPick } from '../plot/Picks'
import { settle, stoodOf, usePull, type Stood } from './keys'
import { inked, inkedAll, Working } from './Working'
import { PhoneStep, Uses } from './PhoneStep'
import { FullProblem } from './full/FullProblem'
import { FullShown, useFull } from './full/useFull'
import '../choose-many/choose-many.css'
import './problem.css'

type Solved = ReturnType<typeof workedOf>['solved'][number]
type Known = ReturnType<typeof workedOf>['known']
type RowLook = 'done' | 'now' | 'todo'

/** "Find the slope of CM" is "Slope of CM" where there is one short line for it. */
const short = (words: string) => words.replace(/^find (?:the )?(.)/i, (_, first: string) => first.toUpperCase())

const NAMED = /([A-Z])\([-\u2212]?[\d./]+,\s*[-\u2212]?[\d./]+\)/g
const PLACES = /\([-\u2212]?[\d./]+, [-\u2212]?[\d./]+\)/g
const EQUATION = /\S*[xy](?: [-+\u2212] \S+)* = \S+(?: [-+\u2212] \S+)*/g
/** A point and an equation stand on one line, with a true minus: a line may break after a hyphen. Maths between dollar signs has spaces of its own. */
const unbroken = (words: string) => words.split(/(\$[^$]*\$)/).map(part => (part.startsWith('$') ? part : part.replace(PLACES, one => one.replace(' ', '\u00a0')).replace(EQUATION, one => one.replace(/ - /g, ' \u2212 ').replace(/ /g, '\u00a0')))).join('')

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

/** What a proof comes to: each reason, then what they show. */
const Reasons = ({ of }: { of: Solved }) => (
  <>
    {reasonsOf(of).map((why, k) => <p key={k} data-words=""><Rich text={why} /></p>)}
    {of.found.is === 'picks' ? <p data-words=""><Result of={of} own={(_, latex) => latex} /></p> : null}
    {of.step.note ? <p data-words=""><Rich text={of.step.note} /></p> : null}
  </>
)

/** Lines that are done, side by side with only what they found. */
const Folded = ({ lines, own }: { lines: { one: Solved; i: number }[]; own: Own }) => (
  <>{lines.map(({ one, i }) => <span key={i}><Chip look="done" n={i + 1} /><span className="sx-sr">{`${i + 1}. ${one.step.do}. `}</span><Result of={one} own={own} /></span>)}</>
)

/** Keeps the room of the tallest that the box will be, so that nothing under it moves from line to line. */
const Kept = ({ ghosts, children }: { ghosts: ReactNode[]; children: ReactNode }) => (
  <div className="sx-plan-kept">
    {ghosts.map((ghost, i) => <div key={i} className="sx-plan-ghost" aria-hidden="true">{ghost}</div>)}
    <div className="sx-plan-real">{children}</div>
  </div>
)

export function ProblemPage({ id: page, input, context }: { id: string; input: ProblemInput; context: PageContext }) {
  const id = useId()
  const full = useFull({ kind: 'problem', input })
  const worked = workedOf(input)
  const phone = usePhone()
  const own = useMemo(() => {
    const inks = inksOf(input, worked.solved), { points, lines } = worked.given
    if (!phone) return inked(inks)
    // On a phone every point is the same quiet grey, so only slopes and lines have a colour in the words as well.
    const found = worked.solved.flatMap(({ found }) => (found.is === 'point' ? [found.name] : []))
    return inkedAll(Object.fromEntries(Object.entries(inks).filter(([name]) => !(name in points) && !found.includes(name))), name => name in lines)
  }, [input, worked, phone])
  if (full) return <Asked id={id} input={input} own={own} context={context} paper={page} />
  return (
    <div className="sx-problem-page" data-testid="page-problem" data-stage={input.stage}>
      {input.stage === 'worked'
        ? <Told id={id} input={input} own={own} context={context} />
        : <Asked id={id} input={input} own={own} context={context} />}
    </div>
  )
}

/** The points whose numbers a step needs in sight. The question says those that are given, so where there are many of them
 *  only what was found is said again. */
function pointsOf(one: Solved, known: Known, given: Known): string[] {
  const names = usesOf(one, known).map(({ name }) => name).filter(name => name in known.points)
  return names.length > 2 ? names.filter(name => !(name in given.points)) : names
}

/** On a phone a point shows its numbers where the step uses them, or while it is pressed. On a computer all of them do. */
function useNamed(input: ProblemInput, step: number | null) {
  const phone = usePhone(), { solved, known, given } = workedOf(input)
  const [pressed, setPressed] = useState<{ name: string; step: number | null } | null>(null)
  const own = pressed?.step === step ? pressed.name : null
  const named = useMemo(() => (phone ? [...(step === null ? [] : pointsOf(solved[step]!, known, given)), ...(own ? [own] : [])] : undefined), [phone, step, own, solved, known, given])
  const taps = (graph: Graph): PointPick[] | undefined => (phone ? graph.points.map(({ name, x, y }) => ({
    says: `${name}, ${x}, ${y}`, look: own === name ? 'chosen' : undefined, onPick: () => setPressed(own === name ? null : { name, step }),
  })) : undefined)
  return { named, taps }
}
type Graph = Record<string, unknown> & { points: { name: string; label?: string; x: number; y: number }[] }

/** What is said of a shape is seen in the shape: as large as its room, without axes. */
function shapeOf(graph: Graph): Graph {
  const range = (all: number[]) => ({ min: Math.min(...all), max: Math.max(...all) })
  const x = range(graph.points.map(point => point.x)), y = range(graph.points.map(point => point.y))
  const [wide, high] = [x.max - x.min, y.max - y.min], air = Math.max(wide, high) * 0.03
  const round = (side: typeof x, more: number) => ({ min: side.min - more, max: side.max + more })
  const points = graph.points.map(point => ({ ...point, label: point.label?.replace(' and ', ', ') }))
  return { ...graph, points, axes: false, x: round(x, air + Math.max(0, (high - wide) / 2)), y: round(y, air + Math.max(0, (wide * 0.4 - high) / 2)) }
}
/** Its corners say their names there, so the question leaves out their numbers. */
const withoutPlaces = (prompt: string, input: ProblemInput) => prompt.replace(NAMED, (one, name: string) => (name in input.points ? name : one))

function Frame({ id, input, graph, taps, look, children, unasked, prompt = input.prompt }: { prompt?: string; id: string; input: ProblemInput; graph: Graph; taps?: PointPick[]; look: AnswerLook; children: ReactNode; unasked?: boolean }) {
  const phone = usePhone()
  const picture = <div className="sx-page-view sx-lesson-view"><GraphPicture plot={graph} said={null} look={look} taps={taps} /></div>
  return (
    <section className="sx-problem sx-lesson-group" aria-labelledby={id} data-unasked={unasked || undefined}>
      <Above value={{ words: '', picture }}><Question id={id} text={unbroken(prompt)} how={phone ? undefined : input.source} /></Above>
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
  /** On a phone the whole plan stands in place of the step. */
  const [planned, setPlanned] = useState(false)
  useLayoutEffect(() => {
    onTurn?.({ word: 'Next Step', place: null, back: null, next: at === last ? null : () => { setBack(null); setPlanned(false); setAt(at + 1) } })
  }, [onTurn, at, last])
  useLayoutEffect(() => () => onTurn?.(null), [onTurn])
  // The whole plan and a step of it are as tall as they are, and the graph has the rest.
  const box = useRef<HTMLDivElement>(null)
  const whole = phone && (open < 0 || planned)
  const was = useRef(whole)
  useLayoutEffect(() => {
    if (was.current !== whole) fitAgain(box.current)
    was.current = whole
  }, [whole])
  const { named, taps } = useNamed(input, open < 0 || planned ? null : open)
  const graph = useMemo(() => graphOf(input, worked, { done: solved.flatMap((_, i) => (i <= Math.max(at, open) ? [i] : [])), open: open < 0 ? null : open, told: !low, named }) as Graph, [input, worked, solved, at, open, low, named])

  const list = (now: number, came: number, press?: (i: number) => void) => {
    const row = (one: Solved, i: number) => {
      const look: RowLook = i === now ? 'now' : i <= came ? 'done' : 'todo'
      return (
        <Row key={i} n={i + 1} look={look} words={one.step.do} came={press && i === now && back === null} onPress={look === 'done' && press ? () => press(i) : undefined}
          right={look === 'done' || (look === 'now' && one.finds !== 'perpendicular' && one.found.is !== 'picks') ? <Result of={one} own={own} /> : undefined}
          under={look !== 'now' ? undefined : <>
            {workingOf(one, known, own).map((latex, k) => <p key={k}><Working latex={`\\displaystyle ${latex}`} /></p>)}
            <Reasons of={one} />
          </>} />
      )
    }
    return <ol className="sx-plan-rows">{solved.map(row)}</ol>
  }
  const heard = <p className="sx-sr" role="status">{at < 0 ? '' : <>{`${at + 1}. ${solved[at]!.step.do}. `}<Result of={solved[at]!} own={own} /></>}</p>
  if (phone) {
    const plan = (came: number, press?: (i: number) => void) => (
      <ol className="sx-plan-rows">
        {solved.map((one, i) => <Row key={i} n={i + 1} look={i <= came ? 'done' : 'todo'} words={one.step.do} onPress={press && i <= came ? () => press(i) : undefined} right={i <= came && one.found.is !== 'picks' ? <Result of={one} own={own} /> : undefined} />)}
      </ol>
    )
    const step = (i: number, onOpen = () => {}) => (
      <PhoneStep does={unbroken(short(solved[i]!.step.do))} place={`${i + 1} of ${solved.length}`} open={false} plan={null} onOpen={onOpen}>
        {briefWorkingOf(solved[i]!, known, own).map((latex, k) => <p key={k}><Working latex={TALL.includes(solved[i]!.finds) ? `\\displaystyle ${latex}` : latex} /></p>)}
        <Reasons of={solved[i]!} />
      </PhoneStep>
    )
    const listed = (came: number, press?: (i: number) => void, onOpen?: () => void) => <PhoneStep place="" open plan={plan(came, press)} onOpen={onOpen}>{null}</PhoneStep>
    return (
      <Frame id={id} input={input} graph={graph} taps={taps(graph)} look="asking">
        <div ref={box}><Kept ghosts={open < 0 || planned ? [] : solved.map((_, i) => step(i))}>
          {open < 0 ? listed(-1) : planned ? listed(at, i => { setBack(i === at ? null : i); setPlanned(false) }, () => setPlanned(false)) : step(open, () => setPlanned(true))}
        </Kept></div>
        {heard}
      </Frame>
    )
  }
  return (
    <Frame id={id} input={input} graph={graph} taps={taps(graph)} look="asking">
      <div className="sx-plan">
        <h2 className="sx-plan-title">Plan</h2>
        <Kept ghosts={solved.map((_, i) => list(i, i))}>{list(open, at, i => setBack(i === at ? null : i))}</Kept>
        {heard}
      </div>
    </Frame>
  )
}

// ---- The learner solves it -------------------------------------------------------------------

function Asked({ id, input, own, context, paper }: { id: string; input: ProblemInput; own: Own; context: PageContext; /** Done on this paper, beside the question. */ paper?: string }) {
  const worked = workedOf(input)
  const a = useMemo(() => (context.answer.value ?? problemKind.question!.begin(input)) as ProblemAnswer, [context.answer.value, input])
  const step = a.todo[0]!
  const look = LOOK_OF[context.answer.evaluation]
  const over = look === 'right' || look === 'shown'
  const ended = over && a.todo.length === 1
  const alone = input.stage === 'try'
  const phone = usePhone(), low = useLowPhone()
  const [open, setOpen] = useState(false)
  /** On a phone the graph has the room of the keys until a box is pressed, and again when they are put away. */
  const [typing, setTyping] = useState(!phone)
  /** A hint lies where the keys are, so they are away while it is open. Under Not Yet they are away already. */
  const again = context.answer.evaluation === 'incorrect-retry'
  const proves = phone && !a.boxes.length
  const hint = again && !proves ? undefined : context.hint
  const [hinted, setHinted] = useState({ hint, keys: false })
  if (hinted.hint !== hint) {
    const keys = hint ? hinted.keys || (phone && typing) : false
    setHinted({ hint, keys })
    if (keys) setTyping(false)
    else if (hinted.keys) setTyping(true)
  }
  const part = useRef<HTMLDivElement>(null)
  const keyed = typing || !a.boxes.length, begun = a.boxes.some(box => box.entry.length > 0)
  const from = useRef<Stood | null>(null)
  const show = (keys: boolean) => {
    if (phone && keys !== typing) from.current = stoodOf(part.current)
    setTyping(keys)
  }
  const away = useRef(() => {})
  useLayoutEffect(() => { away.current = () => show(false) })
  const closes = phone && keyed && a.boxes.length > 0 && !open && !over
  // A press on nothing puts the keys away.
  useEffect(() => {
    const stage = closes ? part.current?.closest<HTMLElement>('.sx-lesson-stage') : null
    if (!stage) return
    const isNothing = (event: Event) => !(event.target as Element).closest('button, a, [role=textbox], .sx-plan-slot, .sx-plan-keys')
    let down = false
    const begin = (event: Event) => { down = isNothing(event) }
    const press = (event: Event) => { if (down && isNothing(event)) away.current(); down = false }
    stage.addEventListener('pointerdown', begin)
    stage.addEventListener('click', press)
    return () => {
      stage.removeEventListener('pointerdown', begin)
      stage.removeEventListener('click', press)
    }
  }, [closes])
  const first = useRef(true), said = useRef(hint)
  useLayoutEffect(() => {
    if (first.current) first.current = false
    else {
      // The sizes are still those from before the hint.
      if (phone && (said.current !== hint || proves)) from.current ??= stoodOf(part.current)
      fitAgain(part.current)
      settle(part.current, from.current)
      from.current = null
    }
    said.current = hint
  }, [open, keyed, over && phone, phone && hint, proves && again])
  // The next line, or the whole plan at the end, may need more room than what was there, and is fitted only then. A shape takes all there is.
  const line = useRef(`${step} ${ended}`)
  useLayoutEffect(() => {
    if (line.current === `${step} ${ended}`) return
    line.current = `${step} ${ended}`
    const stage = part.current?.closest<HTMLElement>('.sx-lesson-stage')
    if (stage && (proves || stage.scrollHeight > stage.clientHeight + 1)) fitAgain(part.current)
  }, [step, ended, proves])
  /** The lines whose results may be seen. Alone, those are only the ones that were answered. */
  const seen = useMemo(() => worked.solved.flatMap((_, i) => (i < step + Number(over) && (!alone || ended || askedIn(input).includes(i)) ? [i] : [])), [worked, input, step, over, alone, ended])
  const named = alone && askedIn(input).length === 1
  const { named: shown, taps } = useNamed(input, over || named || open ? null : step)
  const graph = useMemo(() => graphOf(input, worked, { done: seen, open: alone ? null : step, named: shown }) as Graph, [input, worked, alone, seen, step, shown])
  const shape = proves && Object.keys(input.points).length > 2 && !Object.keys(input.lines ?? {}).length
  const drawn = useMemo(() => (shape ? shapeOf(graph) : graph), [shape, graph])
  if (paper) return (
    <FullProblem page={paper} context={context}>
      <Above value={{ words: '', picture: null }}><Question id={id} text={unbroken(input.prompt)} /></Above>
      <div className="sx-full-graph"><GraphPicture plot={graph} said={null} look={look} /></div>
      <Box key={step} full {...{ input, own, context, a, step, over, ended, seen, alone, phone, low, open, typing }} onOpen={() => false} onType={() => {}} onAway={() => {}} />
    </FullProblem>
  )
  return (
    <Frame id={id} input={input} graph={drawn} taps={taps(drawn)} look={look} unasked={!open && (proves ? !over && !again : !keyed && !begun)} prompt={shape ? withoutPlaces(input.prompt, input) : undefined}>
      <div ref={part} data-refits={!phone ? undefined : over ? 'over' : hint ? 'hint' : proves && again ? 'over' : context.hint ? 'held' : 'before'}>
        <Box key={step} {...{ input, own, context, a, step, over, ended, seen, alone, phone, low, open, typing: keyed }}
          onOpen={() => { setOpen(!open); return !open }} onType={() => { setOpen(false); show(true) }} onAway={() => show(false)} />
      </div>
    </Frame>
  )
}

interface BoxProps {
  input: ProblemInput; own: Own; context: PageContext; a: ProblemAnswer; step: number
  /** It has the whole screen: the plan stands beside the picture, and a computer's own keyboard is all it needs. */
  full?: boolean
  over: boolean; ended: boolean; seen: number[]; alone: boolean; phone: boolean; low: boolean; open: boolean; typing: boolean
  /** Opens the plan or closes it. Whether it is open now. */
  onOpen(): boolean; onType(): void; onAway(): void
}

function Box({ full, input, own, context, a, step, over, ended, seen, alone, phone, low, open, typing, onOpen, onType, onAway }: BoxProps) {
  const { solved, known, given, boxes: all } = workedOf(input)
  const { plan } = useContext(FullShown)
  const now = solved[step]!, boxes = all[step]!, two = boxes.length === 2
  /** A long plan, or a low window, leaves the keys less height. */
  const shallow = useMedia('(max-height: 799px)')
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
    input: boxes[i] ?? boxes[0] ?? NOTHING, state: a.boxes[i] ?? (keypadEntry.begin(NOTHING) as KeypadState), standing: standing(i), aside: at !== i || !boxes.length, low: phone ? 'digits' as const : (shallow || solved.length > 3) && 'row' as const, shows: phone ? shows : undefined,
    act: (call: { action: string }) => { if (!typing && call.action === 'press') onType(); context.act?.(two ? { ...call, box: i ? 'second' : 'first' } : call) },
    label: `${now.step.do}${!two ? '' : now.second ? (i ? ', the second' : ', the first') : i ? ', y' : ', x'}`,
  })
  /** On a phone only the keys that this line can need. */
  const shows = useMemo(() => [...DIGITS, 'right', 'delete', 'minus', ...(now.step.to === undefined ? ['fraction'] : ['.']), ...(now.found.is === 'line' ? ['plus', 'x'] : ['.']), ...(boxes.some(({ worked }) => worked.target.some(item => typeof item !== 'string' && item.box === 'root')) && now.step.to === undefined ? ['root'] : [])], [now, boxes])
  const [one, other] = [useKeypad(pad(0)), useKeypad(pad(1))]
  const hand = at ? other : one
  const pull = usePull(phone, onAway)

  // The next line has the keyboard as soon as the one before it is right.
  const began = useRef(a.shown.length + step > 0 && evaluation === 'unsubmitted')
  const focus = useRef(one.focus)
  useLayoutEffect(() => { focus.current = hand.focus })
  useLayoutEffect(() => { if (began.current && boxes.length) focus.current() }, [boxes])

  // The plan that is closed again on a phone gives the box back, and the keyboard with it.
  const opened = useRef(open)
  useLayoutEffect(() => {
    if (opened.current && !open && !ended) focus.current()
    opened.current = open
  }, [open, ended])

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
    return <span className="sx-keypad sx-plan-slot" data-mark={mark} data-now={(at === i && !over) || undefined} onFocus={() => setAt(i)} onClick={() => { if (!over && (!typing || open)) onType() }}>{box}</span>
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
      {one.about && !told && !(phone && over) ? <small id={one.aboutId}>{one.about}</small> : null}
    </span>
  )
  const lookAt = (i: number, now = step): RowLook => (seen.includes(i) || (!alone && i < now) ? 'done' : i === now && (!alone || named) ? 'now' : 'todo')
  /** An answer that is long, or two of them, stands under its words. */
  const isWide = ({ found, second }: Solved) => found.is === 'line' || found.is === 'circle' || !!second
  /** The rows, with the box in the line that is being done where it has no place of its own over them. */
  const rows = (now: number, box: ReactNode, real: boolean) => (
    <ol className="sx-plan-rows">
      {solved.map((each, i) => {
        const look = lookAt(i, now), asks = i === now && !!box
        const wide = isWide(each)
        // The answer that stands over the rows is not said twice, but for the b of a line, which is found on the way to it.
        const b = i === step && over && !box && !phone && each.found.is !== 'picks'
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
          // On a phone what was not so has done its work, and the graph has its room.
          if (phone && over && look === 'quiet') return null
          // Under Not Yet only what was picked is spoken of. Try Again brings the rest back.
          if (phone && evaluation === 'incorrect-retry' && !look) return null
          return <AnswerTile key={i} role="checkbox" look={look} checked={a.picked!.includes(i)} closed={over} lead={<Peg on={a.picked!.includes(i) || look === 'shown'} cross={look === 'again'} />} testId={`plan-pick-${i + 1}`} onPress={() => context.act?.({ action: 'pick', option: i + 1 })} label={say} />
        })}
      </div>
    </div>
  ) : <div className="sx-plan-keys" data-judged={(evaluation === 'incorrect-retry') || undefined} {...pull}>{hand.keys}</div>

  if (phone) {
    const place = alone ? 'Plan' : `${step + 1} of ${solved.length}`
    const may = (name: string) => !alone || name in given.points || name in given.lines || solved.some((each, i) => seen.includes(i) && foundIn(each).some(one => one.name === name))
    const before = solved.flatMap((each, i) => (i < step && seen.includes(i) ? resultsOf(each, own).map((latex, k) => ({ name: `${i} ${k}`, latex, line: i })) : []))
    /** A choice is made from what was found, and from the lines it is about. */
    const uses = found.is === 'picks' ? [...before, ...usesOf(now, known, own).filter(({ name }) => !solved.some((each, i) => i < step && seen.includes(i) && foundIn(each).some(one => one.name === name)))] : alone && !named ? [] : usesOf(now, known, own).filter(({ name }) => may(name) && !(name in known.points))
    // Answered, the page is the graph and the answer. The plan is there for who wants it.
    if (ended && !open && boxes.length) return <PhoneStep place="Plan" open={false} plan={null} onOpen={() => onOpen()}>{answer}</PhoneStep>
    // Not Yet speaks of what was picked, and the shape has the rest of the room.
    if (found.is === 'picks' && evaluation === 'incorrect-retry' && !open) return keys
    return (
      <>
        <PhoneStep does={told ? unbroken(short(asked(step))) : undefined} place={place} open={open} plan={rows(step, null, false)} onOpen={() => onOpen()} wrong={evaluation === 'incorrect-retry'}>
          {over && (low || found.is === 'picks') ? null : <Uses all={uses} />}
          {answer}
        </PhoneStep>
        {typing && !open && !(over && boxes.length) ? keys : null}
        {hand.status}
      </>
    )
  }
  if (full) return (
    <>
      {plan ? <aside className="sx-full-plan" aria-label="Plan" data-testid="full-plan"><h3>Plan</h3>{rows(step, null, true)}</aside> : null}
      {found.is === 'picks' ? keys : null}
      <div className="sx-full-answer">
        {named ? <span className="sx-plan-does"><Rich text={unbroken(asked(step))} /></span> : null}
        {answer}
      </div>
      {hand.status}
    </>
  )
  if (!alone) return (
    <>
      <div className="sx-plan">
        <h2 className="sx-plan-title">Plan</h2>
        <Kept ghosts={solved.map((_, i) => rows(i, ghost(i), false))}>{rows(step, answer, true)}</Kept>
      </div>
      {keys}
      {hand.status}
    </>
  )
  /** What was found stays in sight where the next answer is made from it. */
  const strip = solved.flatMap((one, i) => (i < step && seen.includes(i) ? [{ one, i }] : []))
  return (
    <>
      <div className="sx-plan" data-alone="">
        <div className="sx-plan-head" data-named={named || undefined} data-wrong={(named && evaluation === 'incorrect-retry') || undefined}>
          <button type="button" className="sx-key-tool sx-plan-key" aria-expanded={listed} disabled={ended} data-testid="plan-open" onClick={toggle}><span>Plan<Arrow aria-hidden="true" strokeWidth={2.4} /></span></button>
          {named ? <span className="sx-plan-does"><Rich text={unbroken(asked(step))} /></span> : null}
          {answer}
        </div>
        {strip.length && !listed ? <div className="sx-plan-folded"><Folded lines={strip} own={own} /></div> : null}
        {listed ? rows(step, null, true) : null}
      </div>
      {over && found.is !== 'picks' ? null : keys}
      {hand.status}
    </>
  )
}

/** Their working is one tall fraction, and small it could not be read. */
const TALL: readonly Solved['finds'][] = ['slope', 'midpoint', 'value']
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
/** Stands in for the boxes of a line that is answered by a choice, which has none. */
const NOTHING = { prompt: '', sameAs: '', form: 'number', mistakes: [], worked: { target: ['0'], shown: ['0'], letters: [], pad: 'numbers', keys: [] } } as unknown as Parameters<typeof useKeypad>[0]['input']
