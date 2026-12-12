import type { PageDoc } from '@syntax-platform/course'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import type { ChooseManyInput } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import './choose-many.css'

type Mark = 'right' | 'wrong' | 'missed'

function markOf(id: string, input: ChooseManyInput, answer: PageAnswer, showing: boolean): Mark | 'chosen' | undefined {
  const picked = (answer.value as string[] | undefined)?.includes(id) ?? false
  const right = input.answers.includes(id)
  if (!showing) return picked ? 'chosen' : undefined
  if (right && (picked || answer.evaluation === 'revealed' || answer.evaluation === 'correct')) return 'right'
  if (picked && !right) return 'wrong'
  if (right && !picked) return 'missed'
  return undefined
}

const WORD: Record<Mark, string> = {
  right: 'Right',
  wrong: 'Not This',
  missed: 'Missed',
}

export function ChooseManyPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as ChooseManyInput
  const { answer, setAnswer } = context
  const showing = answer.evaluation === 'correct' || answer.evaluation === 'incorrect-retry' || answer.evaluation === 'revealed'
  const locked = showing

  const toggle = (id: string) => {
    if (locked) return
    const picked = (answer.value as string[] | undefined) ?? []
    const next = picked.includes(id) ? picked.filter(item => item !== id) : [...picked, id]
    setAnswer({ ...answer, value: next, evaluation: 'unsubmitted' })
  }

  return (
    <div className="sx-many" data-testid="page-choose-many">
      <p className="sx-page-prompt"><Rich text={input.prompt} /></p>
      <div className="sx-many-rows" role="group" aria-label="Choose all that apply">
        {input.choices.map(choice => {
          const picked = (answer.value as string[] | undefined)?.includes(choice.id) ?? false
          const mark = markOf(choice.id, input, answer, showing)
          const ticked = mark === 'right' || mark === 'chosen' || (mark === undefined && picked)
          return (
            <button
              key={choice.id}
              type="button"
              role="checkbox"
              aria-checked={ticked}
              className="sx-many-row"
              data-mark={mark ?? (picked ? 'chosen' : 'open')}
              data-testid={`many-${choice.id}`}
              disabled={locked}
              onClick={() => toggle(choice.id)}
            >
              <span className="sx-many-box" data-on={ticked ? 'true' : 'false'} aria-hidden="true">
                {mark === 'wrong' ? (
                  <svg className="sx-many-mark" viewBox="0 0 16 16">
                    <path d="M4 4 L12 12 M12 4 L4 12" />
                  </svg>
                ) : (
                  <svg className="sx-many-mark sx-many-tick" viewBox="0 0 16 16">
                    <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                  </svg>
                )}
              </span>
              <span className="sx-many-label"><Rich text={choice.label} /></span>
              {mark && mark !== 'chosen' ? <span className="sx-many-word">{WORD[mark]}</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
