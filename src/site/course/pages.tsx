// How this site draws each page kind, registered in the course core's view registry, and how a page
// that asks something is judged. A mod that adds a kind registers both here and in kinds.ts.
import type { ReactNode } from 'react'
import { ViewRegistry, type PageDoc } from '@syntax-platform/course'
import * as coursePackage from '@syntax-platform/course'
import { LessonMotion } from '../lesson/LessonMotion'
import type { PageAnswer, PageContext } from './pageTypes'
import { siteCourseKinds } from './kinds'
import { PartPage, partFor, partPageKinds } from './partPages'
import './pages.css'

export { EMPTY_ANSWER } from './pageTypes'
export type { PageAnswer, PageContext, PageDriver, PageEvaluation } from './pageTypes'

type PageRender = (context: PageContext) => ReactNode

interface PageJudge {
  canCheck(page: PageDoc, answer: PageAnswer): boolean
  /** Absent when the page's part judges itself: the shell presses its driver instead. */
  isRight?(page: PageDoc, answer: PageAnswer): boolean
  /** The right answer in words, for the bar after a second miss. */
  rightWords(page: PageDoc, answer: PageAnswer): string
  /** One sentence on why, after a right answer or a shown answer. */
  why(page: PageDoc, answer: PageAnswer): string
  /** A nudge on the first miss, or null when the page has none. */
  hint(page: PageDoc, answer: PageAnswer): string | null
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
  hint?: string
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

function choiceMark(choiceId: string, input: ChooseOneInput, answer: PageAnswer): string | undefined {
  const right = choiceId === input.answer
  const chosen = answer.selected === choiceId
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
      <p className="sx-page-prompt">{input.prompt}</p>
      <div className="sx-page-choices" role="radiogroup" aria-label={input.prompt}>
        {input.choices.map((choice, index) => {
          const chosen = answer.selected === choice.id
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
              onClick={() => setAnswer({ selected: choice.id, evaluation: 'unsubmitted' })}
            >
              <span className="sx-page-choice-key" aria-hidden="true">{index + 1}</span>
              {choice.label}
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
  .registerPage('graph', page => () => (
    <div className="sx-remake-lesson-stage" data-testid="page-graph">
      <LessonMotion lessonId={(page.input as { graph: string }).graph} />
    </div>
  ))

function textOf(input: unknown, field: string): string {
  if (!input || typeof input !== 'object') return ''
  const value = (input as Record<string, unknown>)[field]
  return typeof value === 'string' ? value : ''
}

for (const kind of partPageKinds()) {
  const part = partFor(kind)!
  sitePageViews.registerPage(kind, page => context => (
    <PartPage
      page={page}
      part={part}
      driver={context.driver}
      onReading={(evaluation, canCheck, note) => {
        if (
          context.answer.evaluation !== evaluation ||
          context.answer.canCheck !== canCheck ||
          context.answer.note !== note
        ) {
          context.setAnswer({ ...context.answer, evaluation, canCheck, note })
        }
      }}
    />
  ))
}

function partJudge(kind: string): PageJudge {
  const part = partFor(kind)!
  return {
    canCheck: (_page, answer) => answer.canCheck === true,
    rightWords: page => {
      try {
        return part.kind.answerInWords(page.input)
      } catch {
        return ''
      }
    },
    why: (page, answer) => {
      const whyRight = textOf(page.input, 'whyRight')
      if (answer.evaluation === 'revealed') return whyRight
      return answer.note || whyRight
    },
    hint: (_page, answer) => answer.note ?? null,
  }
}

const JUDGES: Record<string, PageJudge> = {
  ...Object.fromEntries(partPageKinds().map(kind => [kind, partJudge(kind)])),
  'choose-one': {
    canCheck: (_page, answer) => Boolean(answer.selected),
    isRight: (page, answer) => answer.selected === (page.input as ChooseOneInput).answer,
    rightWords: page => {
      const input = page.input as ChooseOneInput
      return input.choices.find(choice => choice.id === input.answer)?.label ?? ''
    },
    why: page => textOf(page.input, 'why'),
    hint: page => {
      const hint = textOf(page.input, 'hint')
      return hint || null
    },
  },
}

const TASK_FALLBACK: Record<string, string> = {
  text: 'Read this',
  graph: 'Drag this',
  'choose-one': 'Pick one',
  keypad: 'Type this',
  'build-from-tiles': 'Build this',
}

/** The one line for this page: its own task, or the kind's usual line from taskOf. */
export function taskFor(page: PageDoc): string {
  const written = (page as { task?: string }).task?.trim()
  if (written) return written
  const taskOf = (coursePackage as { taskOf?: (page: { kind: string; task?: string }, kinds: unknown) => string }).taskOf
  if (typeof taskOf === 'function') {
    const line = taskOf(page, siteCourseKinds).trim()
    if (line) return line
  }
  const declared = siteCourseKinds.get(page.kind) as { task?: string } | undefined
  return declared?.task?.trim() || TASK_FALLBACK[page.kind] || 'Do this'
}

const DRAWN = new Set<string>(['text', 'choose-one', 'graph', ...partPageKinds()])

/** False when no renderer is registered for this kind. */
export function canDrawPage(kind: string): boolean {
  return DRAWN.has(kind)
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
