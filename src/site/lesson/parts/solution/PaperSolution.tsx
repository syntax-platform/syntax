// A question worked out by hand. What is drawn is the learner's own and is never looked at; only the final answer is typed and
// checked. Beside each other where there is room. On a phone the paper opens over everything and is put down again.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type FocusEvent, type KeyboardEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import { isCurve, slipIn, solutionType, workedSolution, type SolutionAnswer, type SolutionInput } from '@syntax-platform/course/parts'
import { useEscape } from '../../../core/escape'
import { logWarn } from '../../../core/log'
import type { PageContext } from '../../../course/pageTypes'
import { useMedia } from '../../../ui/useMedia'
import { useLessonTyping } from '../code/useLessonTyping'
import { MathsLine, MathsSet, type LineHandle } from '../maths/MathsLine'
import { MathsPad } from '../maths/MathsPad'
import { mathsWords, type Row } from '../maths/maths'
import type { PaperProps } from '../paper/Paper'
import { askedOf } from '../core/asked'
import { Rich } from '../core/Rich'
import { Asked } from './Asked'
import { Beside, useSide } from './Beside'
import { givenShown } from './facts'
import { finalsIn, placeOfLine, placesOf, withFinal } from './finals'
import { keysOf } from './keys'
import { useLineUp } from './lineUp'
import { SolutionGraph } from './SolutionGraph'

/** Without a connection the paper may not come. The question is still there to answer. */
function NoPaper(_: PaperProps) {
  return <p className="sx-sol-no-paper" role="status">The paper could not be loaded. Your answer can still be typed, or reload to try again.</p>
}
const Paper = lazy<ComponentType<PaperProps>>(() => import('../paper/Paper').catch((error: unknown) => {
  logWarn('lesson', 'lesson.paper_not_loaded', 'The paper to work on by hand could not be loaded.', { reason: String(error) })
  return { default: NoPaper }
}))

/** What a final answer may need that a keyboard lacks, where the question has it. */
const IN_ANSWERS = ['fraction', 'root', 'π']
/** In place of the two letters, which no value has. An equation has x. */
const NO_LETTERS = ['÷', 'π'], ONLY_X = ['x', '÷']
export function PaperSolution({ page, context, lesson }: { page: PageDoc; context: PageContext; lesson: string | null }) {
  const input = page.input as SolutionInput
  const { evaluation } = context.answer
  const answer = (context.answer.value ?? solutionType.question!.begin(input)) as SolutionAnswer
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const hand = useMedia('(pointer: coarse)'), side = useSide()
  const places = useMemo(() => placesOf(input), [input])
  const { lines: solution } = workedSolution(input), given = givenShown(input, over)
  const signs = useMemo(() => [keysOf(input).signs.flat().filter(sign => IN_ANSWERS.includes(sign))], [input])
  // Once it is solved the lines are the author's, and the learner's own stand beside them.
  const finals = finalsIn(places, evaluation === 'revealed' ? answer.mine ?? [] : answer.lines)
  /** The paper has the whole screen. */
  const [whole, setWhole] = useState(false)
  const [drawn, setDrawn] = useState(false)
  const [asked, setAsked] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [inside, setInside] = useState(false)
  const [low, setLow] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const fields = useRef<(LineHandle | null)[]>([])
  const handTyping = active !== null && hand && !over
  useLessonTyping(root, 'workspace', handTyping || (whole && !side))
  useLineUp(paper, evaluation)

  const latest = useRef(answer.lines)
  latest.current = answer.lines
  const ready = () => solutionType.question!.canCheck(input, { ...answer, lines: latest.current })
  const rest = () => {
    setActive(null)
    setLow(false)
    if (document.activeElement instanceof HTMLElement && paper.current?.contains(document.activeElement)) document.activeElement.blur()
  }
  const write = (place: number, value: Row) => {
    if (!places.takes(value)) return
    latest.current = withFinal(places, latest.current, place, value)
    context.setAnswer({ value: { ...answer, lines: latest.current }, evaluation: 'unsubmitted' })
  }
  const enter = (place: number) => {
    const now = finalsIn(places, latest.current)
    if (!now[place]!.length) return
    if (ready()) { rest(); return context.press?.() }
    const empty = now.findIndex(value => !value.length)
    fields.current[empty < 0 ? (place + 1) % places.letters.length : empty]?.focus()
  }
  useEffect(() => {
    if (active !== null) paper.current?.querySelector(`[data-field="${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, handTyping])
  useEffect(() => {
    if (evaluation === 'revealed') paper.current?.scrollTo?.({ top: 0 })
    // What was checked is seen over the bar, once the bar has said how high it stands.
    else if (evaluation !== 'unsubmitted') requestAnimationFrame(() => paper.current?.querySelector(`[data-field="${places.letters.length - 1}"]`)?.scrollIntoView?.({ block: 'nearest' }))
  }, [evaluation])
  // Put down, the paper is where the keyboard goes on.
  const wasWhole = useRef(whole)
  useEffect(() => {
    if (wasWhole.current && !whole && !side) root.current?.querySelector<HTMLElement>('[data-testid=paper-open]')?.focus({ preventScroll: true })
    wasWhole.current = whole
    if (!whole) setAsked(false)
  }, [whole, side])
  useEscape(whole, () => setWhole(false))

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || !(event.ctrlKey || event.metaKey) || event.key !== 'Enter' || over) return
    event.preventDefault()
    context.press?.()
  }

  const wrongLine = evaluation === 'incorrect-retry' ? slipIn(input, answer.lines, true)?.line ?? -1 : -1
  const wrong = wrongLine < 0 ? -1 : placeOfLine(places, answer.lines, wrongLine)
  const next = inside ? 'on' : ready() ? 'check' : 'on'
  const question = <Asked input={input} over={over} graph={<SolutionGraph input={input} lines={answer.lines} evaluation={evaluation} />} {...(handTyping ? { onPress: rest } : {})} />
  const givens = given.length ? given.map((row, i) => <MathsSet key={i} row={row} />) : null
  const drawing = (
    <Suspense fallback={null}>
      <Paper id={lesson && `${lesson}/${page.id}`} onDrawn={setDrawn} filled={whole}
        {...(side ? { onFill: () => setWhole(!whole), asked: givens ?? <b><Rich text={askedOf(input.prompt).ask} /></b> } : { foot: true, shut: !whole, onOpen: () => { rest(); setWhole(true) }, onDone: () => setWhole(false) })} />
    </Suspense>
  )
  const answers = evaluation === 'revealed' ? (
    <ol>{solution.map((row, i) => <li key={i} data-found={(row[1] === '=' && input.find.includes(String(row[0])) && places.takes(row.slice(2))) || undefined}><span className="sx-sol-number" aria-hidden="true">{i + 1}</span><div className="sx-maths-line" data-lined="" data-testid="solution-still" role="img" aria-label={mathsWords(row)}><MathsSet row={row} /></div></li>)}</ol>
  ) : (
    <div className="sx-sol-finals" data-equation={isCurve(input) || undefined} role="group" aria-label="Your Final Answer">
      {places.letters.map((letter, i) => (
        <div key={i} className="sx-sol-final" data-field={i} data-active={(active === i && !over) || undefined} data-wrong={i === wrong || undefined} data-right={evaluation === 'correct' || undefined}>
          <MathsSet row={[letter, '=']} />
          {over ? <div className="sx-maths-line" role="img" aria-label={mathsWords(finals[i]!)}><MathsSet row={finals[i]!} /></div> : (
            <MathsLine entry={finals[i]!} active={active === i} low={active === i && low} setLow={setLow} placeholder="" handle={it => { fields.current[i] = it }}
              onFocus={() => { if (active !== i) { setActive(i); setLow(false) } }} onInside={setInside} onChange={value => write(i, value)}
              onEnter={() => enter(i)} onEmpty={() => fields.current[i - 1]?.focus()} onLeave={way => fields.current[i + way]?.focus()} />
          )}
        </div>
      ))}
      {!hand && signs[0]!.length ? <div className="sx-sol-keys" data-gone={over || active === null || undefined} inert={over || active === null}><MathsPad hand={false} signs={signs} low={low} onPress={key => { if (active !== null) fields.current[active]?.press(key) }} onHide={rest} /></div> : null}
    </div>
  )
  const pad = handTyping ? <MathsPad hand letters={isCurve(input) ? ONLY_X : NO_LETTERS} low={low} next={next} onPress={key => fields.current[active]?.press(key)} onHide={rest} /> : null
  const leave = (event: FocusEvent<HTMLElement>) => {
    if (!over && !event.currentTarget.contains(event.relatedTarget) && document.hasFocus()) { setActive(null); setLow(false) }
  }
  const about = { 'data-testid': 'page-solution', 'data-way': 'paper', 'data-typing': handTyping || undefined, 'data-over': over || undefined, onKeyDown }

  if (side) return (
    <Beside ref={root} {...about} filled={whole} foot={context.onFoot} under="question"
      question={<><div ref={paper} className="sx-sol-paper" onBlur={leave}>{question}{answers}</div>{pad}</>} work={drawing} />
  )
  return (
    <div ref={root} className="sx-work sx-sol" {...about} data-drawing={whole || undefined}>
      <section className="sx-sol-sheet sx-work-window" aria-label="The Question">
        {whole ? (
          <button type="button" className="sx-sol-strip" aria-expanded={asked} aria-label="The Question" onClick={() => setAsked(!asked)}>
            {givens && !asked ? <span>{givens}</span> : <b>Question</b>}
            <ChevronDown size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        ) : null}
        <div ref={paper} className="sx-sol-paper" onBlur={leave}>
          <div className="sx-sol-asked" hidden={whole && !asked}>{question}</div>
          <div className="sx-sol-draws" data-blank={!drawn || undefined} data-after={evaluation === 'revealed' || undefined}>{drawing}</div>
          {answers}
        </div>
        {pad}
      </section>
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
    </div>
  )
}
