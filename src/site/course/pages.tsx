import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { taskOf, ViewRegistry, type PageDoc, type PageContent, type TextInput, type ChooseOneInput,
  type LessonAction, type LessonReading } from '@syntax-platform/course'
import { Rich } from '../lesson/parts/core/Rich'
import { FigureView } from '../lesson/parts/core/FigureView'
import { keypadPart } from '../lesson/parts/keypad'
import { buildFromTilesPart } from '../lesson/parts/build-from-tiles'
import { LessonMotion } from '../lesson/LessonMotion'
import type { PageAnswer, PageContext } from './pageTypes'
import { siteCourseKinds } from './kinds'
import { plain } from '../lesson/parts/core/text'
import { PartPage, PartTokens } from './partPages'
import { ChooseManyPage } from '../lesson/parts/choose-many/ChooseMany'
import { MatchPairsPage } from '../lesson/parts/match-pairs/MatchPairs'
import { PutInOrderPage } from '../lesson/parts/put-in-order/PutInOrder'
import { PlotPage } from '../lesson/parts/plot/PlotPage'
import '../ui/key/key.css'
import './pages.css'

export { EMPTY_ANSWER } from './pageTypes'
export type { PageAnswer, PageContext } from './pageTypes'

type PageRender = (context: PageContext) => ReactNode

function TextPage({ input }: { input: TextInput }) {
  return (
    <div className="sx-page-text" data-testid="page-text">
      {input.title ? <h2 className="sx-page-title"><Rich text={input.title} /></h2> : null}
      <Paragraphs text={input.body} />
    </div>
  )
}

/** Setting and question are separate paragraphs. A new line in the file starts a new one. */
function Paragraphs({ text }: { text: string }) {
  return <>{text.split(/\n+/).filter(line => line.trim()).map((line, index) => <p key={index}><Rich text={line} /></p>)}</>
}

type ChoiceLook = 'picked' | 'again' | 'tried' | 'right' | 'shown' | 'quiet'

function choiceLook(id: string, input: ChooseOneInput, { answer, tried }: PageContext): ChoiceLook | undefined {
  const { evaluation, value } = answer
  if (id === input.answer && evaluation === 'correct') return 'right'
  if (id === input.answer && evaluation === 'revealed') return 'shown'
  if (id === value && evaluation === 'incorrect-retry') return 'again'
  if (tried?.includes(id)) return 'tried'
  if (evaluation === 'correct' || evaluation === 'revealed') return 'quiet'
  return id === value ? 'picked' : undefined
}

/** Said after the answer, so colour and sign are never the only way to know. */
const SAID: Partial<Record<ChoiceLook, string>> = {
  again: ', not this one',
  tried: ', already tried',
  right: ', right answer',
  shown: ', right answer',
}

function ChooseOnePage({ input, before, context }: { input: ChooseOneInput; before: readonly PageContent[]; context: PageContext }) {
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const figures = before.filter(item => !('text' in item))
  const looks = input.choices.map(choice => choiceLook(choice.id, input, context))
  const closed = looks.map(look => look !== undefined && look !== 'picked')
  // One stop for Tab: the picked answer, else the first that can still be picked.
  const stop = Math.max(0, looks.includes('picked') ? looks.indexOf('picked') : closed.indexOf(false))
  const pair = (input.choices.length === 2 || input.choices.length === 4) && input.choices.every(choice => plain(choice.label).length <= 14)
  const pick = (index: number) => {
    if (!closed[index]) context.setAnswer({ value: input.choices[index]!.id, evaluation: 'unsubmitted' })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: pair ? -2 : -1, ArrowDown: pair ? 2 : 1 }
    const step = steps[event.key]
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return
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
    <div className="sx-page-choose" data-testid="page-choose-one" data-figure={figures.length ? '' : undefined}>
      <div className="sx-page-prompt" id={id}>
        {before.map((item, index) => ('text' in item ? <Paragraphs key={index} text={item.text} /> : null))}
        <Paragraphs text={input.prompt} />
      </div>
      {figures.length ? <div className="sx-page-figure">{figures.map((item, index) => <Content key={index} item={item} />)}</div> : null}
      <div ref={group} className="sx-page-choices" data-pair={pair || undefined} role="radiogroup" aria-labelledby={id} onKeyDown={onKeyDown}>
        {input.choices.map((choice, index) => {
          const look = looks[index]
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={look === 'picked' || look === 'again' || look === 'right'}
              aria-disabled={closed[index] || undefined}
              tabIndex={index === stop ? 0 : -1}
              className="sx-page-choice sx-key-tile"
              data-look={look}
              data-testid={`page-choice-${choice.id}`}
              onClick={() => pick(index)}
            >
              <Rich text={choice.label} />
              {look && SAID[look] ? <span className="sx-page-said">{SAID[look]}</span> : null}
              {look === 'right' || look === 'shown' ? <Sign d="M3 8.5l3.2 3.2L13 5" /> : null}
              {look === 'again' || look === 'tried' ? <Sign d="M4 4l8 8M12 4l-8 8" /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Sign({ d }: { d: string }) {
  return <span className="sx-key-mark" aria-hidden="true"><svg viewBox="0 0 16 16"><path d={d} pathLength={1} /></svg></span>
}

export const sitePageViews = new ViewRegistry<PageRender>()
  .registerPage('text', page => () => <TextPage input={page.input as TextInput} />)
  .registerPage('choose-one', page => context => <ChooseOnePage input={page.input as ChooseOneInput} before={page.before ?? []} context={context} />)
  .registerPage('choose-many', page => context => <ChooseManyPage page={page} context={context} />)
  .registerPage('match-pairs', page => context => <MatchPairsPage page={page} context={context} />)
  .registerPage('put-in-order', page => context => <PutInOrderPage page={page} context={context} />)
  .registerPage('plot', page => context => <PlotPage raw={page.input} context={context} />)

  .registerPage('keypad', page => context => <PartPage page={page} context={context} part={keypadPart} />)
  .registerPage('build-from-tiles', page => context => <PartPage page={page} context={context} part={buildFromTilesPart} />)

/** Kinds whose control does not show how to answer. The others need no task line. */
const SAYS_HOW = new Set(['choose-many', 'match-pairs', 'put-in-order'])

/** One short line above the question, only where it is needed. */
export function taskLine(page: PageDoc): string | null {
  return SAYS_HOW.has(page.kind) ? taskFor(page) : null
}

/** What to do on a page, in one short line. */
export function taskFor(page: PageDoc): string {
  return taskOf(page, siteCourseKinds) || 'Do this'
}

export function canDrawPage(kind: string): boolean {
  return sitePageViews.hasPage(kind)
}

export function pageContext(state: LessonReading, send: (action: LessonAction) => void): PageContext {
  return {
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

function Content({ item }: { item: PageContent }) {
  const [answer, setAnswer] = useState<PageAnswer>({ evaluation: 'unsubmitted' })
  if ('text' in item) return <div className="sx-page-prompt"><Paragraphs text={item.text} /></div>
  if ('motion' in item) return (
    <div className="sx-remake-lesson-stage" data-testid="page-graph">
      <LessonMotion lessonId={item.motion} />
    </div>
  )
  if ('picture' in item) return <img className="sx-page-picture" src={item.picture} alt={item.alt} />
  if ('figure' in item) return <PartTokens><FigureView figure={item.figure} /></PartTokens>
  return <PlotPage raw={item.plot} context={{ answer, setAnswer }} />
}

/** Draws a page. A kind with no renderer says so plainly instead of breaking the lesson. */
export function renderPage(page: PageDoc, context: PageContext): ReactNode {
  const drawing = sitePageViews.renderPage(page, missing => () => (
    <p className="sx-page-note" role="status">
      This page is a "{missing.kind}" page, which this version of Syntax cannot show yet. Continue to the next page.
    </p>
  ))(context)
  // Choose one puts its words together and its figure beside or above the answers, so it draws these itself.
  if (page.kind === 'choose-one') return drawing
  return <>{page.before?.map((item, i) => <Content key={i} item={item} />)}{drawing}</>
}
