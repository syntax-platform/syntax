// Copied from syntax src/site/lesson/parts/player/Player.tsx for the Canvas course renderer. Keep it identical to its source.
/* oxlint-disable -- a copy kept identical to the website, which lints it under its own rules */
// The player: the frame a problem sits in. It owns everything that is not the component's: the main
// button, the standing of the problem, counting tries, Another try, Show answer, Continue, where the
// feedback sentence appears, and telling a screen reader the verdict.
//
// Two rules shape it, both from what the owner disliked in the earlier trial.
// 1. Nothing is judged until the learner presses Check.
// 2. The bar holds still. The main button has one size and one place in every standing, and only
//    its words change. "Show answer" has a place of its own beside the verdict, and is hidden, not
//    removed, when it has nothing to offer. The feedback area keeps room for the tallest sentence
//    this problem could say, so nothing below it ever moves.
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { ActionCall, Outcome, Standing } from '../core/contract'
import { isSettled } from '../core/contract'
import { FigureView } from '../core/FigureView'
import type { Figure } from '../core/figure'
import { begin, reading, step } from '../core/problem'
import type { Problem, ProblemReading, TriesAllowed } from '../core/problem'
import { Rich } from '../core/Rich'
import { plain, spoken as inWords } from '../core/text'
import type { Part } from '../core/view'
import { Cross, Dash, Tick } from '../core/Marks'

/** What a program holds to drive a problem: read it, act on it. */
export interface ProblemHandle {
  read(): ProblemReading
  act(call: ActionCall): Outcome<ProblemReading>
}

export interface PlayerProps<Input extends { prompt: string; figure?: Figure }, State> {
  part: Part<Input, State>
  input: Input
  /** The author's id for this problem, such as "q1". */
  id: string
  triesAllowed?: TriesAllowed
  /** Start in a given state. Used to draw every standing at once. */
  initial?: Problem<State>
  /** A frozen picture: nothing in it can be focused or pressed. */
  inert?: boolean
  /**
   * Whether the player draws its own main button. A host with a button of its own (the lesson
   * shell) sets this to false and presses through the handle instead.
   */
  bar?: boolean
  onMoveOn?(reading: ProblemReading): void
  onChange?(reading: ProblemReading): void
  handleRef?(handle: ProblemHandle | null): void
}

const HEAD: Record<Standing, string> = {
  working: '',
  checking: 'Checking',
  'wrong-retry': 'Not right',
  'wrong-final': 'Not right',
  right: 'Correct',
  shown: 'Answer shown',
}

const TONE: Record<Standing, string> = {
  working: 'hint',
  checking: 'hint',
  'wrong-retry': 'wrong',
  'wrong-final': 'wrong',
  right: 'good',
  shown: 'quiet',
}

function Badge({ standing }: { standing: Standing }) {
  if (standing === 'working') return <Dash />
  if (standing === 'right' || standing === 'shown') return <Tick />
  return <Cross />
}

export function Player<Input extends { prompt: string; figure?: Figure }, State>(props: PlayerProps<Input, State>) {
  const { part, input, id, triesAllowed = 'many', inert = false, bar = true } = props
  const { kind, View } = part
  const promptId = useId()
  const [problem, setProblem] = useState<Problem<State>>(() => props.initial ?? begin(kind, input))
  const [nudge, setNudge] = useState(0)
  const latest = useRef(problem)
  latest.current = problem
  const root = useRef<HTMLElement>(null)
  const mainButton = useRef<HTMLButtonElement>(null)
  const pressedBar = useRef(false)

  const read = useCallback((p: Problem<State>) => reading(kind, input, triesAllowed, p, id), [kind, input, triesAllowed, id])

  const act = useCallback(
    (call: ActionCall): Outcome<ProblemReading> => {
      const done = step(kind, input, triesAllowed, latest.current, call)
      if (!done.ok) return done
      latest.current = done.value
      setProblem(done.value)
      setNudge(0)
      const now = read(done.value)
      props.onChange?.(now)
      if (call.action === 'continue') props.onMoveOn?.(now)
      return { ok: true, value: now }
    },
    [kind, input, triesAllowed, read, props.onChange, props.onMoveOn],
  )

  useEffect(() => {
    props.handleRef?.({ read: () => read(latest.current), act })
    return () => props.handleRef?.(null)
  }, [act, read, props.handleRef])

  const { standing } = problem
  const current = read(problem)
  const final = isSettled(standing)
  const working = standing === 'working' || standing === 'checking'

  // The main button: one place, one size, words by standing.
  const mainWords = working ? 'Check' : standing === 'wrong-retry' ? 'Another try' : 'Continue'
  const mainOff = standing === 'working' && !current.canCheck
  const fromBar = (call: ActionCall) => { pressedBar.current = true; act(call) }
  const pressMain = () => {
    if (standing === 'working') {
      // A press before any answer is never judged. The line above says what to do instead.
      if (current.canCheck) fromBar({ action: 'check' })
      else setNudge(n => n + 1)
    } else if (standing === 'wrong-retry') fromBar({ action: 'another-try' })
    else if (final) act({ action: 'continue' })
  }
  // A check that could not be judged: the learner is still at work, with every try, and is told why.
  const undecided = standing === 'working' && problem.lastCheck === 'undecided'
  const canShow = standing === 'wrong-retry' || standing === 'wrong-final' || undecided

  // After a press on the bar, keep the keyboard somewhere useful. Back at work with nothing chosen,
  // that is the first thing still in play; otherwise it is the main button.
  useEffect(() => {
    if (!pressedBar.current) return
    pressedBar.current = false
    if (standing === 'working' && !current.canCheck) {
      root.current?.querySelector<HTMLElement>('.sx-part input:not(:disabled), .sx-part button:not(:disabled), .sx-part [tabindex="0"]')?.focus()
    } else mainButton.current?.focus()
  }, [standing])

  // What is said, always in the same place.
  const head = undecided ? 'Not judged' : HEAD[standing]
  const answerWords = kind.answerInWords(input)
  const answer = `The answer is ${answerWords}${/[.!?]$/.test(plain(answerWords)) ? '' : '.'}`
  const body = standing === 'shown' ? answer : problem.note
  const nudged = nudge > 0 && mainOff
  const why = nudged ? kind.whyNoCheck(input, problem.state) : ''
  const hint = nudged ? why : kind.nextStep(input, problem.state)
  const quiet = working && !undecided
  const spoken = quiet ? why : `${head}. ${body ? inWords(body) : ''}`
  const frozen = inert ? ({ inert: '' } as Record<string, string>) : {}
  // Enter on the answer asks for a check, the way Enter sends a form.
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || standing !== 'working' || !current.canCheck) return
    if (!(event.target as HTMLElement).closest('.sx-part') || (event.target as HTMLElement).closest('button, a, textarea')) return
    event.preventDefault()
    fromBar({ action: 'check' })
  }

  return (
    <section ref={root} className="sx-problem" data-standing={standing} data-problem={id} aria-labelledby={promptId} onKeyDown={onKey} {...frozen}>
      <p className="sx-prompt" id={promptId}><Rich text={input.prompt} /></p>
      {input.figure && <FigureView figure={input.figure} />}

      <div className="sx-part">
        <View input={input} state={problem.state} standing={standing} act={act} promptId={promptId} name={`${id}-${promptId}`} />
      </div>

      <div className="sx-say" data-mood={undecided ? 'quiet' : TONE[standing]}>
        {/* Room for the tallest thing this problem could say, drawn unseen, so nothing below ever moves. */}
        <div className="sx-say-room" aria-hidden="true">
          {[...kind.everyNote(input), answer].map((text, i) => (
            <div className="sx-say-box" key={i}>
              <p className="sx-say-top" />
              <p className="sx-say-body"><Rich text={text} /></p>
            </div>
          ))}
        </div>
        {quiet ? (
          <p className="sx-hint" key={`hint-${nudge}`} data-nudge={nudged ? '' : undefined}>{hint}</p>
        ) : (
          <div className="sx-say-box sx-say-live" key={`${standing}-${problem.tries}-${problem.lastCheck}`}>
            <div className="sx-say-top">
              <p className="sx-say-head"><span className="sx-badge"><Badge standing={standing} /></span>{head}</p>
              {canShow && <button type="button" className="sx-second" onClick={() => fromBar({ action: 'show-answer' })}>Show answer</button>}
            </div>
            {body && <p className="sx-say-body"><Rich text={body} /></p>}
          </div>
        )}
      </div>
      {/* The verdict, said to a screen reader. It is on the page from the start, so a change is announced. */}
      <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true">{spoken}</p>

      {bar && (
        <div className="sx-bar">
          <button type="button" ref={mainButton} className="sx-main" aria-disabled={mainOff || undefined} onClick={pressMain}>
            {mainWords}
          </button>
        </div>
      )}
    </section>
  )
}
