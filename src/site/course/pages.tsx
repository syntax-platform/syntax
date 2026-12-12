// How this site draws each page kind, registered in the course core's view registry, and how a page
// that asks something is judged. A mod that adds a kind registers both here and in kinds.ts.
import type { ReactNode } from 'react'
import { judgeChooseMany, judgeMatchPairs, judgePlot, judgePutInOrder, startValues, taskOf, ViewRegistry, type PageDoc } from '@syntax-platform/course'
import { LessonMotion } from '../lesson/LessonMotion'
import type { PageAnswer, PageContext } from './pageTypes'
import { siteCourseKinds } from './kinds'
import { PartPage, partFor, partPageKinds } from './partPages'
import { ChooseManyPage, readChooseMany } from '../lesson/parts/choose-many/ChooseMany'
import { MatchPairsPage, readMatchPairs } from '../lesson/parts/match-pairs/MatchPairs'
import { PutInOrderPage, readPutInOrder } from '../lesson/parts/put-in-order/PutInOrder'
import { PlotPage, readPlot } from '../lesson/parts/plot/PlotPage'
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
  /** What stays for Try Again. Left out, the whole answer stays. */
  retry?(page: PageDoc, answer: PageAnswer): PageAnswer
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

sitePageViews
  .registerPage('choose-many', page => context => <ChooseManyPage page={page} context={context} />)
  .registerPage('match-pairs', page => context => <MatchPairsPage page={page} context={context} />)
  .registerPage('put-in-order', page => context => <PutInOrderPage page={page} context={context} />)
  .registerPage('plot', page => context => <PlotPage raw={page.input} context={context} />)

/** "1 choice is", "2 choices are". */
function counted(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`
}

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
    hint: page => textOf(page.input, 'hint') || null,
  },
  'choose-many': {
    canCheck: (_page, answer) => (answer.picked?.length ?? 0) > 0,
    isRight: (page, answer) => {
      const input = readChooseMany(page.input)
      return input ? judgeChooseMany(input, new Set(answer.picked ?? [])).right : false
    },
    rightWords: page => {
      const input = readChooseMany(page.input)
      return input ? judgeChooseMany(input, new Set(input.answers)).rightAnswer : ''
    },
    why: page => textOf(page.input, 'why'),
    hint: (page, answer) => {
      const input = readChooseMany(page.input)
      if (!input) return null
      const picked = new Set(answer.picked ?? [])
      const wrong = [...picked].filter(id => !input.answers.includes(id)).length
      const missing = input.answers.filter(id => !picked.has(id)).length
      if (wrong && missing) return `${counted(wrong, 'choice is', 'choices are')} not right, and ${counted(missing, 'is', 'are')} missing.`
      if (wrong) return `${counted(wrong, 'choice is', 'choices are')} not right.`
      return `${counted(missing, 'right choice is', 'right choices are')} missing.`
    },
  },
  'match-pairs': {
    canCheck: (page, answer) => {
      const input = readMatchPairs(page.input)
      if (!input) return false
      return input.pairs.every(pair => Boolean(answer.links?.[pair.id]))
    },
    isRight: (page, answer) => {
      const input = readMatchPairs(page.input)
      return input ? judgeMatchPairs(input, answer.links ?? {}).right : false
    },
    rightWords: page => {
      const input = readMatchPairs(page.input)
      return input ? judgeMatchPairs(input, {}).rightAnswer : ''
    },
    why: page => textOf(page.input, 'why'),
    hint: (page, answer) => {
      const input = readMatchPairs(page.input)
      if (!input) return null
      const right = input.pairs.filter(pair => answer.links?.[pair.id] === pair.id).length
      return `${right} of ${input.pairs.length} pairs are right. The others come apart so you can try again.`
    },
    // The right pairs stay together; the wrong ones come apart.
    retry: (page, answer) => {
      const input = readMatchPairs(page.input)
      if (!input) return answer
      const links = Object.fromEntries(Object.entries(answer.links ?? {}).filter(([left, right]) => left === right))
      return { ...answer, links }
    },
  },
  plot: {
    // Check wakes once the learner has moved something away from where the plot started.
    canCheck: (page, answer) => {
      const input = readPlot(page.input)
      if (!input || !answer.values) return false
      const start = startValues(input)
      return Object.entries(answer.values).some(([key, value]) => start[key] !== value)
    },
    isRight: (page, answer) => {
      const input = readPlot(page.input)
      return input ? judgePlot(input, { ...startValues(input), ...(answer.values ?? {}) }).right : false
    },
    rightWords: page => readPlot(page.input)?.goal?.say ?? '',
    why: page => textOf(page.input, 'why'),
    hint: (page, answer) => {
      const input = readPlot(page.input)
      if (!input) return null
      const judged = judgePlot(input, { ...startValues(input), ...(answer.values ?? {}) })
      const own = textOf(page.input, 'hint')
      const part = judged.of > 1 ? `${judged.met} of ${judged.of} parts of the goal are met.` : ''
      return [part, own].filter(Boolean).join(' ') || null
    },
  },
  'put-in-order': {
    // The deal never starts solved, so a learner always moves something before Check.
    canCheck: (page, answer) => {
      const input = readPutInOrder(page.input)
      return input !== null && (answer.order?.length ?? 0) === input.items.length
    },
    isRight: (page, answer) => {
      const input = readPutInOrder(page.input)
      return input ? judgePutInOrder(input, answer.order ?? []).right : false
    },
    rightWords: page => {
      const input = readPutInOrder(page.input)
      return input ? judgePutInOrder(input, input.items.map(item => item.id)).rightAnswer : ''
    },
    why: page => textOf(page.input, 'why'),
    hint: (page, answer) => {
      const input = readPutInOrder(page.input)
      if (!input) return null
      const order = answer.order ?? []
      const placed = input.items.filter((item, index) => order[index] === item.id).length
      return `${placed} of ${input.items.length} are in the right place.`
    },
  },
}

/** One short line for the page. The lesson shell draws it above the question. */
export function taskFor(page: PageDoc): string {
  return taskOf(page, siteCourseKinds) || 'Do this'
}

const DRAWN = new Set<string>(['text', 'choose-one', 'graph', 'choose-many', 'match-pairs', 'put-in-order', 'plot', ...partPageKinds()])

/** False when no renderer is registered for this kind. */
export function canDrawPage(kind: string): boolean {
  return DRAWN.has(kind)
}

/** The judge for a page that asks something, or null for a page the learner only reads. */
export function judgeFor(page: PageDoc): PageJudge | null {
  // A plot with no goal is for exploring: the learner plays with it and continues, like reading.
  if (page.kind === 'plot' && !readPlot(page.input)?.goal) return null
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
