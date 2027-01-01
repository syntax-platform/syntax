// A question worked out by hand. What is drawn is the learner's own and is never looked at; only the final answer is typed and
// checked. Beside each other where there is room. On a phone the paper opens over everything and is put down again.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import { slipIn, solutionType, workedSolution, type SolutionAnswer, type SolutionInput } from '@syntax-platform/course/parts'
import { Drawing } from '../../../assignments/drawing/Drawing'
import { useTools, type SetTools } from '../../../assignments/tools'
import type { PageContext } from '../../../course/pageTypes'
import { useMedia } from '../../../ui/useMedia'
import { useLessonTyping } from '../code/useLessonTyping'
import { MathsLine, MathsSet, type LineHandle } from '../maths/MathsLine'
import { MathsPad } from '../maths/MathsPad'
import { mathsWords, type Row } from '../maths/maths'
import { Asked } from './Asked'
import { finalsIn, isValue, placeOfLine, placesOf, withFinal } from './finals'
import { keysOf } from './keys'
import { useLineUp } from './lineUp'
import { SHEET_TOOLS, SheetTools } from './SheetTools'
import { useSheet } from './useSheet'

/** What a final answer may need that a keyboard lacks, where the question has it. */
const IN_ANSWERS = ['fraction', 'root', 'π']
/** In place of the two letters, which no value has. */
const NO_LETTERS = ['÷', 'π']
/** The tools go along once the work is this far from their middle. */
const NEAR = 110

export default function PaperSolution({ page, context, lesson }: { page: PageDoc; context: PageContext; lesson: string | null }) {
  const input = page.input as SolutionInput
  const { evaluation } = context.answer
  const answer = (context.answer.value ?? solutionType.question!.begin(input)) as SolutionAnswer
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const hand = useMedia('(pointer: coarse)'), side = useMedia('(min-width: 860px) and (min-height: 540px)')
  const places = useMemo(() => placesOf(input), [input])
  const { given, lines: solution } = workedSolution(input)
  const signs = useMemo(() => [keysOf(input).signs.flat().filter(sign => IN_ANSWERS.includes(sign))], [input])
  // Once it is solved the lines are the author's, and the learner's own stand beside them.
  const finals = finalsIn(places, evaluation === 'revealed' ? answer.mine ?? [] : answer.lines)
  const { sheet, change, undo, canUndo, failed } = useSheet(lesson && `${lesson}/${page.id}`, !side)
  const [kept, keep] = useTools()
  const tools = { ...kept, tool: SHEET_TOOLS.some(([id]) => id === kept.tool) ? kept.tool : 'pen' as const, colour: 'ink' as const, wide: false, whole: false, dashed: false }
  const setTools: SetTools = next => { if (!next.tool || SHEET_TOOLS.some(([id]) => id === next.tool)) keep(next) }
  const [drawing, setDrawing] = useState(false)
  const [asked, setAsked] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [inside, setInside] = useState(false)
  const [low, setLow] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const fields = useRef<(LineHandle | null)[]>([])
  const opener = useRef<HTMLDivElement>(null)
  const handTyping = active !== null && hand && !over
  const whole = drawing && !side
  useLessonTyping(root, 'workspace', handTyping || whole)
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
    if (!isValue(value)) return
    latest.current = withFinal(places, latest.current, place, value)
    context.setAnswer({ value: { ...answer, lines: latest.current }, evaluation: 'unsubmitted' })
  }
  const enter = (place: number) => {
    const now = finalsIn(places, latest.current)
    if (!now[place]!.length) return
    if (ready()) { rest(); return context.press?.() }
    const empty = now.findIndex(value => !value.length)
    fields.current[empty < 0 ? (place + 1) % places.length : empty]?.focus()
  }
  useEffect(() => {
    if (active !== null) paper.current?.querySelector(`[data-field="${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, handTyping])
  useEffect(() => {
    if (evaluation === 'revealed') paper.current?.scrollTo?.({ top: 0 })
    // What was checked is seen over the bar, once the bar has said how high it stands.
    else if (evaluation !== 'unsubmitted') requestAnimationFrame(() => paper.current?.querySelector('.sx-sol-finals')?.scrollIntoView?.({ block: 'nearest' }))
  }, [evaluation])
  // Put down, the paper is where the keyboard goes on.
  const wasWhole = useRef(whole)
  useEffect(() => {
    if (wasWhole.current && !whole) opener.current?.querySelector('svg')?.focus({ preventScroll: true })
    wasWhole.current = whole
    if (!whole) setAsked(false)
  }, [whole])

  // ---- The tools stand beside the work, and go down the paper with it ----
  const room = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const at = useRef(0)
  const goTo = (y: number | null) => {
    if (!room.current || !rail.current) return
    const most = Math.max(0, room.current.clientHeight - rail.current.offsetHeight), tall = rail.current.offsetHeight
    if (y !== null && Math.abs(y - at.current - tall / 2) < NEAR) return
    at.current = Math.min(most, Math.max(0, y === null ? at.current : y - tall / 2))
    rail.current.style.transform = `translateY(${at.current}px)`
  }
  useLayoutEffect(() => {
    if (!side || !room.current || typeof ResizeObserver === 'undefined') return
    const seen = new ResizeObserver(() => goTo(null))
    seen.observe(room.current)
    return () => seen.disconnect()
  }, [side])
  const follow = (event: PointerEvent) => { if (side && room.current) goTo(event.clientY - room.current.getBoundingClientRect().top) }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || !(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key === 'enter' && !over) context.press?.()
    else if (key === 'z' && !event.shiftKey) undo()
    else return
    event.preventDefault()
  }

  const wrongLine = evaluation === 'incorrect-retry' ? slipIn(input, answer.lines, true)?.line ?? -1 : -1
  const wrong = wrongLine < 0 ? -1 : placeOfLine(places, answer.lines, wrongLine)
  const next = inside ? 'on' : ready() ? 'check' : 'on'
  const blank = !sheet?.marks.length
  const bar = (
    <SheetTools tools={tools} setTools={setTools} canUndo={canUndo} onUndo={undo} blank={blank} onClear={() => change(was => ({ ...was, marks: [] }))} {...(whole ? { onDone: () => setDrawing(false) } : {})} />
  )
  const drawn = (
    <div ref={opener} className="sx-sol-room">
      {sheet ? <Drawing block={sheet} open={drawing} full={side ? 'always' : true} tools={tools} setTools={setTools} dock={null} scroller={paper} label="Your working"
        onOpen={() => { rest(); setDrawing(true) }} onClose={() => setDrawing(false)} onChange={change} /> : null}
      {sheet && blank && !drawing ? <span className="sx-sol-here" aria-hidden="true">Work It Out Here</span> : null}
      {failed ? <p className="sx-sol-failed" role="status">This drawing could not be saved on this device.</p> : null}
    </div>
  )

  return (
    <div ref={root} className="sx-work sx-sol" data-testid="page-solution" data-way="paper" data-side={side || undefined} data-drawing={whole || undefined} data-typing={handTyping || undefined} data-over={over || undefined} onKeyDown={onKeyDown}>
      <section className="sx-sol-sheet sx-work-window" aria-label="The Question">
        {whole ? (
          <button type="button" className="sx-sol-strip" aria-expanded={asked} aria-label="The Question" onClick={() => setAsked(!asked)}>
            {given.length && !asked ? <span>{given.map((row, i) => <MathsSet key={i} row={row} />)}</span> : <b>Question</b>}
            <ChevronDown size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        ) : null}
        <div ref={paper} className="sx-sol-paper" hidden={whole && !asked} onBlur={event => {
          if (!over && !event.currentTarget.contains(event.relatedTarget) && document.hasFocus()) { setActive(null); setLow(false) }
        }}>
          <Asked input={input} {...(handTyping ? { onPress: rest } : {})} />
          {whole || side || evaluation === 'revealed' ? null : <div className="sx-sol-draws" data-blank={blank || undefined}>{drawn}</div>}
          {evaluation === 'revealed' ? (
            <ol>{solution.map((row, i) => <li key={i} data-found={(row[1] === '=' && input.find.includes(String(row[0])) && isValue(row.slice(2))) || undefined}><span className="sx-sol-number" aria-hidden="true">{i + 1}</span><div className="sx-maths-line" data-lined="" data-testid="solution-still" role="img" aria-label={mathsWords(row)}><MathsSet row={row} /></div></li>)}</ol>
          ) : (
            <div className="sx-sol-finals" role="group" aria-label="Your Final Answer">
              {places.map((letter, i) => (
                <div key={i} className="sx-sol-final" data-field={i} data-active={(active === i && !over) || undefined} data-wrong={i === wrong || undefined} data-right={evaluation === 'correct' || undefined}>
                  <MathsSet row={[letter, '=']} />
                  {over ? <div className="sx-maths-line" role="img" aria-label={mathsWords(finals[i]!)}><MathsSet row={finals[i]!} /></div> : (
                    <MathsLine entry={finals[i]!} active={active === i} low={active === i && low} setLow={setLow} placeholder="" handle={it => { fields.current[i] = it }}
                      onFocus={() => { if (active !== i) { setActive(i); setLow(false) } }} onInside={setInside} onChange={value => write(i, value)}
                      onEnter={() => enter(i)} onEmpty={() => fields.current[i - 1]?.focus()} onLeave={way => fields.current[i + way]?.focus()} />
                  )}
                </div>
              ))}
              {!over && !hand && active !== null ? <div className="sx-sol-keys"><MathsPad hand={false} signs={signs} low={low} onPress={key => fields.current[active]?.press(key)} onHide={rest} /></div> : null}
            </div>
          )}
          {!whole && !side && evaluation === 'revealed' && !blank ? <div className="sx-sol-draws">{drawn}</div> : null}
        </div>
        {whole ? <div className="sx-sol-draws">{drawn}{bar}</div> : null}
        {handTyping ? <MathsPad hand letters={NO_LETTERS} low={low} next={next} onPress={key => fields.current[active]?.press(key)} onHide={rest} /> : null}
      </section>
      {side ? (
        <section className="sx-sol-draws sx-work-window" aria-label="Your Paper" onPointerUp={follow}>
          <div ref={room} className="sx-sol-rail"><div ref={rail}>{bar}</div></div>
          {drawn}
        </section>
      ) : null}
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
    </div>
  )
}
