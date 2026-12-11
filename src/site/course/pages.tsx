// How this site draws each page kind, registered in the course core's view registry, and how a page
// that asks something is judged. A mod that adds a kind registers both here and in kinds.ts.
import type { ReactNode } from 'react'
import { ViewRegistry, type PageDoc } from '@syntax-platform/course'
import { LessonMotion } from '../lesson/LessonMotion'
import type { PageAnswer, PageContext } from './pageTypes'
import { PartPage, partFor, partPageKinds } from './partPages'
import './pages.css'

export { EMPTY_ANSWER } from './pageTypes'
export type { PageAnswer, PageContext, PageDriver, PageEvaluation } from './pageTypes'

type PageRender = (context: PageContext) => ReactNode

interface PageJudge {
  canCheck(page: PageDoc, answer: PageAnswer): boolean
  /** Absent when the page's part judges itself: the shell presses its driver instead. */
  isRight?(page: PageDoc, answer: PageAnswer): boolean
}

interface TextInput {
  title?: string
  body: string
}

interface ChooseOneInput {
  prompt: string
  choices: { id: string; label: string }[]
  answer: string
  why?: string
}

function TextPage({ input }: { input: TextInput }) {
  return (
    <div className="sx-page-text" data-testid="page-text">
      {input.title ? <h2 className="sx-page-title">{input.title}</h2> : null}
      {input.body.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  )
}

function ChooseOnePage({ input, context }: { input: ChooseOneInput; context: PageContext }) {
  const { answer, setAnswer } = context
  const settled = answer.evaluation === 'correct'
  return (
    <div className="sx-page-choose" data-testid="page-choose-one">
      <p className="sx-page-prompt">{input.prompt}</p>
      <div className="sx-page-choices" role="radiogroup" aria-label={input.prompt}>
        {input.choices.map(choice => {
          const chosen = answer.selected === choice.id
          const state = !chosen
            ? undefined
            : answer.evaluation === 'correct'
              ? 'correct'
              : answer.evaluation === 'incorrect-retry'
                ? 'wrong'
                : 'chosen'
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={chosen}
              className="sx-page-choice"
              data-state={state}
              data-testid={`page-choice-${choice.id}`}
              disabled={settled || answer.evaluation === 'incorrect-retry'}
              onClick={() => setAnswer({ selected: choice.id, evaluation: 'unsubmitted' })}
            >
              {choice.label}
            </button>
          )
        })}
      </div>
      {answer.evaluation === 'correct' && input.why ? (
        <p className="sx-page-note is-right" data-testid="page-why">
          {input.why}
        </p>
      ) : null}
      {answer.evaluation === 'incorrect-retry' ? (
        <p className="sx-page-note is-retry" role="status">
          Not quite. Try again.
        </p>
      ) : null}
    </div>
  )
}

export const sitePageViews = new ViewRegistry<PageRender>()
  .registerPage('text', page => () => <TextPage input={page.input as TextInput} />)
  .registerPage('choose-one', page => context => <ChooseOnePage input={page.input as ChooseOneInput} context={context} />)
  .registerPage('graph', page => () => (
    <div className="sx-remake-lesson-stage" data-testid="page-graph">
      <LessonMotion lessonId={(page.input as { graph: string }).graph} />
    </div>
  ))

for (const kind of partPageKinds()) {
  const part = partFor(kind)!
  sitePageViews.registerPage(kind, page => context => (
    <PartPage
      page={page}
      part={part}
      driver={context.driver}
      onReading={(evaluation, canCheck) => {
        if (context.answer.evaluation !== evaluation || context.answer.canCheck !== canCheck) {
          context.setAnswer({ evaluation, canCheck })
        }
      }}
    />
  ))
}

const SELF_JUDGED: PageJudge = { canCheck: (_page, answer) => answer.canCheck === true }

const JUDGES: Record<string, PageJudge> = {
  ...Object.fromEntries(partPageKinds().map(kind => [kind, SELF_JUDGED])),
  'choose-one': {
    canCheck: (_page, answer) => Boolean(answer.selected),
    isRight: (page, answer) => answer.selected === (page.input as ChooseOneInput).answer,
  },
}

/** The judge for a page that asks something, or null for a page the learner only reads. */
export function judgeFor(page: PageDoc): PageJudge | null {
  return JUDGES[page.kind] ?? null
}

/** Draws a page. A kind with no renderer says so plainly instead of breaking the lesson. */
export function renderPage(page: PageDoc, context: PageContext): ReactNode {
  return sitePageViews.renderPage(page, missing => () => (
    <p className="sx-page-note is-retry" role="status">
      This page is a "{missing.kind}" page, which this version of Syntax cannot show yet. Continue to the next page.
    </p>
  ))(context)
}
