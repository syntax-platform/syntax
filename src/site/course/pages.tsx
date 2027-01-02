import { isLabEnabled, useLab, type LabId } from '../core/labs'
import { LABS } from '../core/choices'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { type PageDoc, type PageContent, type TextInput, type ChooseOneInput, type ChoosePointsInput, type MoveShapeInput, type DriveRoverInput, type LogicGatesInput, type ReadCodeInput, type SimulationInput, type PassageInput, type IntroductionInput, introductionText,
  type LessonAction, type LessonReading, type Said, type SaidOne, type PartName, graphsOf, knownTo, litPicture, partingFrom, partingInWords, pictureReply } from '@syntax-platform/course'
import type { ProblemInput } from '@syntax-platform/course/parts'
import type { WinName } from '../lesson/wins/win'
import { Above, Facts, Question, type AboveParts } from '../lesson/parts/core/Question'
import { Rich } from '../lesson/parts/core/Rich'
import { LessonWords } from '../lesson/parts/core/LessonWords'
import { Worked } from '../lesson/parts/core/Worked'
import { movesOf } from '@syntax-platform/course/parts/core/steps'
import { plain } from '@syntax-platform/course/parts/core/text'
import { AnswerTile, lineOf, rowsOf, type TileLook } from '../lesson/parts/core/AnswerTile'
import { usePhone } from '../ui/useMedia'
import { stacked } from '../lesson/parts/core/fractions'
import { useGlad } from '../lesson/parts/core/glad'
import { useLongAnswers } from '../lesson/parts/core/LongAnswers'
import { FigureView } from '../lesson/parts/core/FigureView'
import { keypadPart } from '../lesson/parts/keypad'
import { buildFromTilesPart } from '../lesson/parts/build-from-tiles'
import { placedIn } from '../lesson/parts/build-from-tiles/placed'
import { NumberLineView } from '../lesson/parts/figures/NumberLineView'
import { SimulationPage } from '../lesson/parts/simulation/SimulationPage'
import { DrawingFigure } from '../lesson/parts/drawing/DrawingView'
import { TakeHoldPage } from '../lesson/parts/drawing/TakeHoldPage'
import { DesignedGraph } from '../lesson/DesignedGraph'
import { LOOK_OF, type AnswerLook, type PageAnswer, type PageContext } from './pageTypes'
import { siteLessonTypes } from './lessonTypes'
import { PartPage, PartTokens } from './partPages'
import { ChooseManyPage } from '../lesson/parts/choose-many/ChooseMany'
import { FillGapsPage } from '../lesson/parts/fill-gaps/FillGaps'
import { MatchPairsPage } from '../lesson/parts/match-pairs/MatchPairs'
import { PutInOrderPage } from '../lesson/parts/put-in-order/PutInOrder'
import { GraphAnswer } from '../lesson/parts/choose-graph/GraphAnswer'
import { GraphPicture, PlotPage, type Placed, type Writing } from '../lesson/parts/plot/PlotPage'
import { ChoosePointsPage } from '../lesson/parts/plot/ChoosePoints'
import { LogicGatesPage } from '../lesson/parts/gates/LogicGates'
import { MoveShapePage } from '../lesson/parts/plot/MoveShape'
import { graphOfWords } from '../lesson/parts/plot/saidGraph'
import { DriveRoverPage } from '../lesson/parts/rover/DriveRover'
import { ProblemPage } from '../lesson/parts/problem/ProblemPage'
import { SolutionPage } from '../lesson/parts/solution/SolutionPage'
import { ChangeAndSeePage } from '../lesson/parts/change-and-see/ChangeAndSee'
import { SolveCluesPage } from '../lesson/parts/solve-clues/SolveClues'
import { RunCodePage } from '../lesson/parts/code/RunCode'
import { AskedProgram, ProgramView } from '../lesson/parts/code/ProgramView'
import { Recap } from '../lesson/parts/recap/Recap'
import { SaidParts } from '../lesson/parts/core/SaidParts'
import { ReadCodePage } from '../lesson/parts/code/ReadCode'
import { PassagePage } from '../lesson/parts/passage/PassagePage'
import { WriteCodePage } from '../lesson/parts/code/WriteCode'
import { WorkspacePage } from '../lesson/parts/code/workspace/Workspace'
import '../ui/key/key.css'
import '../lesson/sizes.css'
import './pages.css'

export { EMPTY_ANSWER } from './pageTypes'
export type { PageAnswer, PageContext } from './pageTypes'

/** Up to this many letters a page of words is set as a whole screen, not as reading. */
const BRIEF = 170

function TextPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const phone = usePhone()
  /** Its case comes first, then the picture of it, then the rest. */
  const opens = page.kind === 'introduction' ? page.input as IntroductionInput : null
  const input: TextInput = opens ? { title: opens.title, body: introductionText(opens) } : page.input as TextInput
  const before = (page.before ?? []).filter(item => !('text' in item))
  const title = (
    <>
      {input.title ? <h2 className="sx-page-title"><Rich text={input.title} /></h2> : null}
      <LessonWords text={wordsOf(page.before)} />
    </>
  )
  if (input.parts) {
    const lights = litPicture(before)
    return (
      <>
        {before.map((item, i) => (item === lights ? null : <Content key={i} item={item} drawn={STILL} />))}
        <PartTokens><SaidParts parts={input.parts} onTurn={context.onTurn} title={title} figure={lights?.figure} picture={lights && (lit => <Roomy item={lights}><Content item={lights} drawn={{ ...STILL, lit }} /></Roomy>)} /></PartTokens>

      </>
    )
  }
  const body = input.body ?? ''
  /** On a phone its picture stands over the moves, or each that comes would push it down. */
  const worked = !opens && movesOf(body) !== null
  /** Its own graph stands beside the words, and so does the one they speak of. */
  const own = before.length === 1 && 'plot' in before[0]! ? before[0]!.plot : null
  const said = own ?? (before.length ? null : graphOfWords(`${wordsOf(page.before)}\n${body}`))
  const was = before.length || said ? undefined : context.earlier?.at(-1)
  /** Up to about three lines, with no picture over them. */
  const program = before.length === 1 && 'figure' in before[0]! && (before[0].figure.type === 'program' || before[0].figure.type === 'code')
  const picture = said ? <div className="sx-page-view sx-lesson-view"><Content item={{ plot: said }} drawn={STILL} /></div> : null
  const brief = !opens && !was && !said && !before.length && !/\n/.test(body.trim()) && plain(body).length <= BRIEF
  return (
    <div className="sx-lesson-group" data-testid="page-text" data-opens={opens ? '' : undefined} data-brief={brief || undefined} data-explains={said ? '' : undefined} data-reads={program || undefined}>
      {was ? <><SolvedPicture page={was} /><Recap page={was} /></> : null}
      {title}
      {opens ? <div className="sx-page-text"><LessonWords text={opens.case} /></div> : null}
      {own ? null : before.map((item, i) => <Roomy key={i} item={item}><Content item={item} drawn={STILL} /></Roomy>)}
      {opens || (worked && phone) ? picture : null}
      <div className="sx-page-text">{worked ? <Worked text={body} onTurn={context.onTurn} /> : <LessonWords text={opens ? `${opens.what}\n\n${opens.course}` : body} />}</div>
      {opens || (worked && phone) ? null : picture}
    </div>
  )
}

/** The picture a question was asked about, with the right answer drawn into it. */
function SolvedPicture({ page }: { page: PageDoc }) {
  const question = siteLessonTypes.get(page.kind)?.question
  if (!question) return null
  const graphs = page.kind === 'choose-one' ? graphsOf(page.input as ChooseOneInput) : null
  const { choices, answer } = page.input as ChooseOneInput
  const items: PageContent[] = graphs ? [{ plot: graphs[choices.findIndex(choice => choice.id === answer)]! }] : (page.before ?? []).filter(isSeen)
  if (!items.length) return null
  const value = question.rightAnswer?.(page.input) ?? question.reveal?.(page.input, question.begin(page.input))
  const drawn = graphs ? STILL : drawnAnswer(page, { answer: { value, evaluation: 'correct' } })
  return <div className="sx-page-view sx-lesson-view" data-low={lowOf(items)} style={drawnShape(items)}>{items.map((item, i) => <Content key={i} item={item} drawn={drawn} />)}</div>
}

function choiceLook(id: string, input: ChooseOneInput, { answer, tried }: PageContext): TileLook | undefined {
  const { evaluation, value } = answer
  if (id === input.answer && evaluation === 'correct') return 'right'
  if (id === input.answer && evaluation === 'revealed') return 'shown'
  if (id === value && evaluation === 'incorrect-retry') return 'again'
  if (tried?.includes(id)) return 'tried'
  if (evaluation === 'correct' || evaluation === 'revealed') return 'quiet'
  return id === value ? 'picked' : undefined
}

/** More lines of code than this need the height that answers under each other would take. */
const CODE_OVER_STACK = 6

function ChooseOnePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const { input, before = [] } = page as { input: ChooseOneInput; before?: PageContent[] }
  const says = siteLessonTypes.get('choose-one')!.question!.says!
  const last = context.tried?.at(-1)
  const past = typeof last === 'string' ? says(input, last) : null
  const reply = past === null ? null : partingInWords(input, last as string) ?? pictureReply(page, past)
  const own = useOwnFirst(context.answer.evaluation, reply !== null)
  const { onOwn } = context
  // Before anything is painted, so that the right answer is never read first.
  useLayoutEffect(() => { onOwn?.(own ? reply : null) }, [onOwn, own, reply])
  const drawn: Drawn = { ...(own ? { said: past, look: 'again' } : drawnAnswer(page, context)), past, may: input.choices.map(choice => says(input, choice.id)) }
  const graphs = graphsOf(input)
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const figures = before.filter(item => !('text' in item))
  const lines = figures.flatMap(item => ('figure' in item && (item.figure.type === 'code' || item.figure.type === 'program') ? item.figure.code.split('\n') : []))
  const looks = input.choices.map(choice => (own ? (choice.id === last ? 'again' : 'quiet') : choiceLook(choice.id, input, context)))
  const closed = looks.map(look => look !== undefined && look !== 'picked')
  // One stop for Tab: the picked answer, else the first that can still be picked.
  const stop = Math.max(0, looks.includes('picked') ? looks.indexOf('picked') : closed.indexOf(false))
  const seen = figures.some(isSeen)
  const phone = usePhone()
  const rows = rowsOf(input.choices, phone, seen || lines.length > CODE_OVER_STACK || figures.length > (lines.length ? 1 : 0))
  const across = graphs ? 2 : rows['data-in']
  const glad = useGlad(context.answer.evaluation === 'correct')
  const pick = (index: number) => {
    if (!closed[index]) context.setAnswer({ value: input.choices[index]!.id, evaluation: 'unsubmitted' })
  }

  const long = useLongAnswers({
    answers: stacked(input.choices.map(choice => choice.label)),
    group,
    lookOf: index => looks[index],
    onPick(index) { context.cue?.('select'); pick(index) },
  })

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const over = across === 2 && input.choices.length > 2 ? 2 : 1
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -over, ArrowDown: over }
    const step = steps[event.key]
    // The button that opens an answer stands beside its tile, and never picks.
    if (!step || !(event.target as HTMLElement).closest('.sx-page-choice') || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const tiles = [...(group.current?.querySelectorAll<HTMLElement>('.sx-page-choice') ?? [])]
    const count = tiles.length
    let at = tiles.indexOf(event.target as HTMLElement)
    for (let tries = 0; tries < count; tries += 1) {
      at = (at + step + count) % count
      if (closed[at]) continue
      tiles[at]!.focus()
      tiles[at]!.click()
      return
    }
  }

  return (
    <div className="sx-page-choose sx-lesson-group sx-one" data-keeps={graphs && input.prompt.length < 130 ? '' : undefined} data-testid="page-choose-one">
      <Question id={id} text={input.prompt} before={wordsOf(before)} />
      {figures.length ? <div className={seen ? 'sx-page-view sx-lesson-view' : 'sx-page-figure'} data-low={lowOf(figures)} style={{ '--code-letters': lines.length ? Math.max(12, ...lines.map(line => line.length)) : undefined } as CSSProperties}>{figures.map((item, index) => <Content key={index} item={item} drawn={drawn} asked={askedOver(page, context)} />)}</div> : null}
      {graphs ? (
        <div className="sx-lesson-view sx-graph-answers">
          <div ref={group} data-of={graphs.length} style={glad} role="radiogroup" aria-labelledby={id} onKeyDown={onKeyDown}>
            {input.choices.map((choice, index) => (
              <GraphAnswer
                key={choice.id}
                graph={graphs[index]!}
                label={choice.label}
                parting={partingFrom(input, choice.id)}
                look={looks[index]}
                closed={closed[index]!}
                tabIndex={index === stop ? 0 : -1}
                testId={`page-choice-${choice.id}`}
                onPress={() => pick(index)}
              />
            ))}
          </div>
        </div>
      ) : <div ref={group} className="sx-page-choices" {...rows} style={{ ...glad, '--longest': Math.max(...input.choices.map(choice => lineOf(choice.label))) } as CSSProperties} role="radiogroup" aria-labelledby={id} onKeyDown={onKeyDown}>
        {input.choices.map((choice, index) => {
          const look = looks[index]
          return (
            <AnswerTile
              key={choice.id}
              role="radio"
              look={look}
              checked={look === 'picked' || look === 'again' || look === 'right'}
              closed={closed[index]}
              tabIndex={index === stop ? 0 : -1}
              testId={`page-choice-${choice.id}`}
              onPress={() => pick(index)}
              long={{ answers: long, index }}
              label={choice.label}
            />
          )
        })}
      </div>}
      {long.window}
    </div>
  )
}

/** How each lesson type is drawn, and the little that the frame must know of the drawing. The rules of a lesson type, its name
 *  and its words are on its declaration in the course package. */
interface Drawing {
  draw(page: PageDoc, context: PageContext): ReactNode
  /** Needs the whole width, so a passage never stands beside it. */
  wide?: true
  /** It puts what comes before the question in its own place. */
  placesBefore?: true
  /** What plays when it is answered right (lesson/wins). Left out, only the reply comes. */
  win?: WinName
  /** It fills the lesson and scrolls its own parts, and its keys may press the lesson's button. */
  fills?: true
  /** It shows the lesson's own button a second time, where it covers the first. */
  presses?: true
  /** The lesson's foot lies over the page instead of under it (lesson/screen/FootBar.tsx). */
  foot?: 'over'
  /** It is not finished: without this Lab the page is left out of its lesson. */
  lab?: LabId
  /** It says its question with `Question`, which puts the picture between the question and what is handled. */
  asks?: true
}

/** Every subject's simulations are handled the same way. */
const simulation: Drawing = { draw: (page, context) => <SimulationPage input={page.input as SimulationInput} context={context} />, wide: true, presses: true }

export const DRAWINGS: Record<string, Drawing> = {
  introduction: { draw: (page, context) => <TextPage page={page} context={context} />, placesBefore: true },
  text: { draw: (page, context) => <TextPage page={page} context={context} />, placesBefore: true },
  passage: { draw: (page, context) => <PassagePage input={page.input as PassageInput} context={context} /> },
  'choose-one': { draw: (page, context) => <ChooseOnePage page={page} context={context} />, placesBefore: true },
  'choose-many': { draw: (page, context) => <ChooseManyPage page={page} context={context} />, asks: true },
  'match-pairs': { draw: (page, context) => <MatchPairsPage page={page} context={context} />, asks: true },
  'fill-gaps': { draw: (page, context) => <PartTokens className="sx-page-part"><FillGapsPage page={page} context={context} /></PartTokens>, asks: true },
  'put-in-order': { draw: (page, context) => <PutInOrderPage page={page} context={context} />, asks: true },
  plot: { draw: (page, context) => <PlotPage raw={page.input} context={context} />, wide: true },
  'logic-gates': { draw: (page, context) => <PartTokens className="sx-page-part"><LogicGatesPage input={page.input as LogicGatesInput} context={context} /></PartTokens>, wide: true },
  'move-shape': { draw: (page, context) => <PartTokens className="sx-page-part"><MoveShapePage input={page.input as MoveShapeInput} context={context} /></PartTokens>, wide: true },
  'drive-rover': { draw: (page, context) => <PartTokens className="sx-page-part"><DriveRoverPage input={page.input as DriveRoverInput} context={context} /></PartTokens>, wide: true },
  'choose-points': { draw: (page, context) => <ChoosePointsPage input={page.input as ChoosePointsInput} context={context} />, wide: true },
  'change-and-see': { draw: (page, context) => <ChangeAndSeePage page={page} context={context} />, wide: true },
  'solve-clues': { draw: (page, context) => <PartTokens><SolveCluesPage page={page} context={context} /></PartTokens>, wide: true },
  'read-code': { draw: page => <PartTokens><ReadCodePage input={page.input as ReadCodeInput} /></PartTokens>, wide: true },
  'run-code': { draw: (page, context) => <PartTokens><RunCodePage page={page} context={context} /></PartTokens>, wide: true, asks: true },
  'write-code': { draw: (page, context) => <PartTokens><WriteCodePage page={page} context={context} /></PartTokens>, wide: true },
  workspace: { draw: (page, context) => <PartTokens><WorkspacePage page={page} context={context} /></PartTokens>, wide: true, fills: true, foot: 'over', win: 'program' },
  'maths-simulation': simulation,
  'science-simulation': simulation,
  'take-hold': { draw: (page, context) => <TakeHoldPage page={page} context={context} />, wide: true },
  keypad: { draw: (page, context) => <PartPage page={page} context={context} part={keypadPart} />, asks: true },
  problem: { draw: (page, context) => <PartTokens className="sx-page-part"><ProblemPage key={page.id} id={page.id} input={page.input as ProblemInput} context={context} /></PartTokens>, wide: true, lab: 'planProblems' },
  solution: { draw: (page, context) => <PartTokens><SolutionPage key={page.id} page={page} context={context} /></PartTokens>, wide: true, asks: true, fills: true, foot: 'over' },
  'build-from-tiles': { draw: (page, context) => <PartPage page={page} context={context} part={buildFromTilesPart} />, asks: true },
}

export const canDrawPage = (kind: string): boolean => Object.hasOwn(DRAWINGS, kind) && (!DRAWINGS[kind]!.lab || isLabEnabled(DRAWINGS[kind]!.lab))
/** The Lab that has to be on before this page can be drawn, when that is all it waits for. */
export const waitsForLab = (kind: string): string | null => {
  const lab = Object.hasOwn(DRAWINGS, kind) ? DRAWINGS[kind]!.lab : undefined
  return lab && !isLabEnabled(lab) ? LABS[lab].title : null
}
export const footLiesOver = (kind: string | undefined): boolean => !!kind && DRAWINGS[kind]?.foot === 'over'
export const fillsLesson = (kind: string | undefined): boolean => !!kind && !!DRAWINGS[kind]?.fills
export const pressesButton = (kind: string): boolean => !!DRAWINGS[kind]?.fills || !!DRAWINGS[kind]?.presses
export const winOf = (kind: string | undefined): WinName => (kind && DRAWINGS[kind]?.win) || 'plain'
export const isWidePage = (kind: string): boolean => !!DRAWINGS[kind]?.wide

/** What the lesson's own button says while a page of code is worked on, or null where the page brings a button itself. */
export function useCodeButton(page: PageDoc | undefined): 'Run' | 'Check' | null {
  const oneButton = useLab('oneRunButton')
  // A workspace has one key, Run: it runs the program and checks it in the same press.
  if (page?.kind === 'workspace') return 'Run'
  if (page?.kind !== 'write-code') return null
  return (page.input as { language?: string }).language === 'html' ? 'Check' : oneButton ? 'Run' : null
}

export function pageContext(state: LessonReading, send: (action: LessonAction) => void, host: Pick<PageContext, 'cue' | 'beforeCheck' | 'press' | 'onTurn' | 'onOwn' | 'onSide' | 'onWord' | 'onFoot' | 'onMarks' | 'earlier' | 'hint'> = {}): PageContext {
  return {
    ...host,
    answer: {
      value: state.answer,
      evaluation: state.phase === 'right' ? 'correct' : state.phase === 'hint' ? 'incorrect-retry' :
        state.phase === 'reveal' ? 'revealed' : 'unsubmitted',
    },
    tried: state.tried,
    setAnswer: next => send({ type: 'answer', value: next.value }),
    act: call => send({ type: 'act', call }),
    showAnswer: () => send({ type: 'show-answer' }),
  }
}

/** What stands in the box now, for a graph that is drawn as it is typed. */
function writingOf(page: PageDoc, answer: unknown): Writing | undefined {
  const question = siteLessonTypes.get(page.kind)?.question
  if (!question?.soFar) return undefined
  const value = answer ?? question.begin(page.input)
  return { soFar: question.soFar(page.input, value), whole: question.says?.(page.input, value) !== null, fits: () => question.judge(page.input, value)?.outcome === 'right' }
}

/** What the answer of a page says once it is checked, for the picture above it. */
function drawnAnswer(page: PageDoc, { answer }: Pick<PageContext, 'answer'>): Drawn {
  const look = LOOK_OF[answer.evaluation]
  const question = siteLessonTypes.get(page.kind)?.question
  if (look === 'asking' || !question?.says) return { look, said: null, writing: writingOf(page, answer.value), placed: placedIn(page, answer.value) }
  const value = look === 'shown' && question.rightAnswer ? question.rightAnswer(page.input) : answer.value
  return { look, said: question.says(page.input, value), placed: placedIn(page, value), missed: look === 'again' ? question.missed?.(page.input, value) : undefined }
}
/** `may` is all that could be answered, so a picture has room for it before it is. `missed` are the
 *  wrong ones among several, and `past` is the last wrong try. `lit` is the part the words beside it speak of. */
type Drawn = { said: Said; writing?: Writing; look: AnswerLook; may?: readonly Said[]; missed?: readonly SaidOne[]; past?: Said; lit?: PartName | null; placed?: Placed }
const STILL: Drawn = { look: 'asking', said: null }

const OWN_FOR = 1600
/** Whether the picture still shows the learner's own answer. Where one miss ends the question, such as yes or no, it is
 *  drawn for a moment before the right one takes its place. */
function useOwnFirst(evaluation: PageAnswer['evaluation'], drawable: boolean): boolean {
  const [settled, setSettled] = useState(evaluation)
  const own = drawable && evaluation === 'revealed' && settled === 'unsubmitted'
  if (!own && settled !== evaluation) setSettled(evaluation)
  useEffect(() => {
    if (!own) return
    const timer = setTimeout(() => setSettled('revealed'), OWN_FOR)
    return () => clearTimeout(timer)
  }, [own])
  return own
}

/** The question something stands above, and whether what is answered now is right. */
type Asked = PageContext & { right: boolean }

/** A program above a question waits for Check. */
function Content({ item, drawn, asked }: { item: PageContent; drawn: Drawn; asked?: Asked }) {
  if ('text' in item) return <Facts text={item.text} />
  if ('motion' in item) return (
    <div data-picture data-testid="page-graph"><DesignedGraph id={item.motion} /></div>
  )
  if ('picture' in item) return <img className="sx-page-picture" src={item.picture} alt={item.alt} />
  if ('figure' in item) {
    const { figure } = item
    if (figure.type === 'drawing') return <DrawingFigure picture={figure} {...drawn} />
    if (figure.type === 'program') return <PartTokens>{asked ? <AskedProgram figure={figure} context={asked} right={asked.right} /> : <ProgramView figure={figure} lit={drawn.lit} />}</PartTokens>
    return figure.type === 'number-line' ? <NumberLineView line={figure} {...drawn} /> : <PartTokens><FigureView figure={figure} {...drawn} /></PartTokens>
  }
  return <GraphPicture plot={item.plot} answer={item.answer} {...drawn} context={asked} />
}

/** A drawing fills the room it is given, so it has to be given one. */
const Roomy = ({ item, children }: { item: PageContent; children: ReactNode }) =>
  'figure' in item && item.figure.type === 'drawing' ? <div className="sx-page-view sx-lesson-view">{children}</div> : children

/** The words a page brings to its question. A graph from before may bring its own. */
const wordsOf = (items: readonly PageContent[] = []) => items.flatMap(item => ('text' in item ? [item.text] : 'plot' in item ? item.plot.prompt || [] : [])).join('\n')
/** Something to look at, which takes all the room there is. Code is read, and is as tall as its lines. */
const isSeen = (item: PageContent) => 'picture' in item || 'plot' in item || ('figure' in item && item.figure.type !== 'code' && item.figure.type !== 'program')
/** A line with numbers is wide and never tall, so it stands over a long answer and not beside it. One that lies is as tall as it needs. */
const lowOf = (items: readonly PageContent[]) => {
  const lines = items.flatMap(item => ('figure' in item && item.figure.type === 'number-line' ? [item.figure] : []))
  return lines.length ? lines.length === items.filter(item => !('text' in item)).length && lines.every(line => !line.upright) ? 'lies' : 'stands' : undefined
}

/** Where the learner's own code is what Check runs, a program above it only stands there. */
const askedOver = (page: PageDoc, context: PageContext): Asked | undefined => {
  const question = siteLessonTypes.get(page.kind)?.question
  const { value } = context.answer
  return question && page.kind !== 'run-code' && page.kind !== 'write-code' && !fillsLesson(page.kind) ? { ...context, right: value !== undefined && question.judge(page.input, value)?.outcome === 'right' } : undefined
}

/** How tall a drawing on a graph is for its width, so that a phone gives it no more room than that. */
const drawnShape = ([item]: PageContent[]) =>
  item && 'plot' in item && item.plot.axes === false ? { '--shape': (item.plot.y.max - item.plot.y.min) / (item.plot.x.max - item.plot.x.min) } as CSSProperties : undefined

/** What a page puts before its question, for `Question` to place: its words with it, and its picture under it. */
function aboveOf(page: PageDoc, context: PageContext): AboveParts {
  const { figure } = page.input as { figure?: Extract<PageContent, { figure: unknown }>['figure'] }
  const items: PageContent[] = [...page.before ?? [], ...(figure ? [{ figure }] : [])]
  const pictures = items.filter(item => !('text' in item))
  const all = drawnAnswer(page, context)
  const drawn = page.kind === 'fill-gaps' ? { ...all, said: knownTo(page, all.said) } : all
  const asked = askedOver(page, context)
  return {
    words: wordsOf(items),
    picture: pictures.length ? <div className={pictures.some(isSeen) ? 'sx-page-view sx-lesson-view' : 'sx-page-read'} data-low={lowOf(pictures)} style={drawnShape(pictures)}>{pictures.map((item, i) => <Content key={i} item={item} drawn={drawn} asked={asked} />)}</div> : null,
  }
}

/** Draws a page. A lesson type with no renderer says so plainly instead of breaking the lesson. */
export function renderPage(page: PageDoc, context: PageContext): ReactNode {
  const drawing = canDrawPage(page.kind) ? DRAWINGS[page.kind] : undefined
  if (drawing?.placesBefore) return drawing.draw(page, context)
  if (drawing?.asks) return <Above value={aboveOf(page, context)}>{drawing.draw(page, context)}</Above>
  // A lesson type without a question of its own to put them in has its words as they stand.
  const words = drawing && page.kind !== 'passage' ? wordsOf(page.before) : ''
  return (
    <>
      {page.before?.map((item, i) => ('text' in item && words ? null : <Roomy key={i} item={item}><Content item={item} drawn={drawnAnswer(page, context)} asked={askedOver(page, context)} /></Roomy>))}
      {drawing ? <Above value={{ words, picture: null }}>{drawing.draw(page, context)}</Above> : (
        <p className="sx-page-note" role="status">
          This page is a "{page.kind}" page, which this version of Syntax cannot show yet. Continue to the next page.
        </p>
      )}
    </>
  )
}
