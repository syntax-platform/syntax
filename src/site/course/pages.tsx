import { useState, type ReactNode } from 'react'
import { taskOf, ViewRegistry, type PageDoc, type PageContent, type TextInput, type ChooseOneInput,
  type LessonAction, type LessonReading } from '@syntax-platform/course'
import { Rich } from '../lesson/parts/core/Rich'
import { FigureView } from '../lesson/parts/core/FigureView'
import { keypadPart } from '../lesson/parts/keypad'
import { buildFromTilesPart } from '../lesson/parts/build-from-tiles'
import { LessonMotion } from '../lesson/LessonMotion'
import type { PageAnswer, PageContext } from './pageTypes'
import { siteCourseKinds } from './kinds'
import { PartPage } from './partPages'
import { ChooseManyPage } from '../lesson/parts/choose-many/ChooseMany'
import { MatchPairsPage } from '../lesson/parts/match-pairs/MatchPairs'
import { PutInOrderPage } from '../lesson/parts/put-in-order/PutInOrder'
import { PlotPage } from '../lesson/parts/plot/PlotPage'
import './pages.css'

export { EMPTY_ANSWER } from './pageTypes'
export type { PageAnswer, PageContext } from './pageTypes'

type PageRender = (context: PageContext) => ReactNode

function TextPage({ input }: { input: TextInput }) {
  return (
    <div className="sx-page-text" data-testid="page-text">
      {input.title ? <h2 className="sx-page-title"><Rich text={input.title} /></h2> : null}
      {input.body.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index}><Rich text={paragraph} /></p>
      ))}
    </div>
  )
}

function choiceMark(choiceId: string, input: ChooseOneInput, answer: PageAnswer): string | undefined {
  const right = choiceId === input.answer
  const chosen = answer.value === choiceId
  if (answer.evaluation === 'correct' && chosen) return 'correct'
  if (answer.evaluation === 'revealed' && right) return 'correct'
  if ((answer.evaluation === 'incorrect-retry' || answer.evaluation === 'revealed') && chosen && !right) return 'wrong'
  if (chosen) return 'chosen'
  return undefined
}

function ChooseOnePage({ input, context }: { input: ChooseOneInput; context: PageContext }) {
  const { answer, setAnswer } = context
  const locked = answer.evaluation === 'correct' || answer.evaluation === 'incorrect-retry' || answer.evaluation === 'revealed'
  return (
    <div className="sx-page-choose" data-testid="page-choose-one">
      <p className="sx-page-prompt"><Rich text={input.prompt} /></p>
      <div className="sx-page-choices" role="radiogroup" aria-label={input.prompt}>
        {input.choices.map((choice, index) => {
          const chosen = answer.value === choice.id
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={chosen}
              className="sx-page-choice"
              data-state={choiceMark(choice.id, input, answer)}
              data-testid={`page-choice-${choice.id}`}
              disabled={locked}
              onClick={() => setAnswer({ value: choice.id, evaluation: 'unsubmitted' })}
            >
              <span className="sx-page-choice-key" aria-hidden="true">{index + 1}</span>
              <Rich text={choice.label} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const sitePageViews = new ViewRegistry<PageRender>()
  .registerPage('text', page => () => <TextPage input={page.input as TextInput} />)
  .registerPage('choose-one', page => context => <ChooseOnePage input={page.input as ChooseOneInput} context={context} />)
  .registerPage('choose-many', page => context => <ChooseManyPage page={page} context={context} />)
  .registerPage('match-pairs', page => context => <MatchPairsPage page={page} context={context} />)
  .registerPage('put-in-order', page => context => <PutInOrderPage page={page} context={context} />)
  .registerPage('plot', page => context => <PlotPage raw={page.input} context={context} />)

  .registerPage('keypad', page => context => <PartPage page={page} context={context} part={keypadPart} />)
  .registerPage('build-from-tiles', page => context => <PartPage page={page} context={context} part={buildFromTilesPart} />)

/** One short line for the page. The lesson shell draws it above the question. */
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
    setAnswer: next => send({ type: 'answer', value: next.value }),
    act: call => send({ type: 'act', call }),
    showAnswer: () => send({ type: 'show-answer' }),
  }
}

function Content({ item }: { item: PageContent }) {
  const [answer, setAnswer] = useState<PageAnswer>({ evaluation: 'unsubmitted' })
  if ('text' in item) return <p><Rich text={item.text} /></p>
  if ('motion' in item) return (
    <div className="sx-remake-lesson-stage" data-testid="page-graph">
      <LessonMotion lessonId={item.motion} />
    </div>
  )
  if ('picture' in item) return <img src={item.picture} alt={item.alt} style={{ maxWidth: '100%' }} />
  if ('figure' in item) return <FigureView figure={item.figure} />
  return <PlotPage raw={item.plot} context={{ answer, setAnswer }} />
}

/** Draws a page. A kind with no renderer says so plainly instead of breaking the lesson. */
export function renderPage(page: PageDoc, context: PageContext): ReactNode {
  const drawing = sitePageViews.renderPage(page, missing => () => (
    <p className="sx-page-note is-retry" role="status">
      This page is a "{missing.kind}" page, which this version of Syntax cannot show yet. Continue to the next page.
    </p>
  ))(context)
  return <>{page.before?.map((item, i) => <Content key={i} item={item} />)}{drawing}</>
}
