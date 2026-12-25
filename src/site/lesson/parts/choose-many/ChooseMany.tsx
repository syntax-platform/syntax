import { useRef } from 'react'
import type { ChooseManyInput, PageDoc } from '@syntax-platform/course'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import { AnswerTile, pairing, type TileLook } from '../core/AnswerTile'
import { useGlad } from '../core/glad'
import { stacked } from '../core/fractions'
import { useLongAnswers } from '../core/LongAnswers'
import { Question } from '../core/Question'
import './choose-many.css'

/**
 * A miss marks only the wrong picks, as choose one does: the right picks stay chosen and unconfirmed,
 * and nothing missed is given away while there are tries left. Once it is settled every answer says
 * what it was.
 */
function lookOf(id: string, input: ChooseManyInput, { value, evaluation }: PageAnswer): TileLook | undefined {
  const picked = (value as string[] | undefined)?.includes(id) ?? false
  const right = input.answers.includes(id)
  if (evaluation === 'correct') return picked ? 'right' : 'quiet'
  if (evaluation === 'revealed') return right ? 'shown' : picked ? 'tried' : 'quiet'
  if (evaluation === 'incorrect-retry' && picked && !right) return 'again'
  return picked ? 'picked' : undefined
}

export function ChooseManyPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as ChooseManyInput
  const { answer, setAnswer } = context
  const settled = answer.evaluation === 'correct' || answer.evaluation === 'revealed'
  const picked = (answer.value as string[] | undefined) ?? []

  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter(item => item !== id) : [...picked, id]
    setAnswer({ value: next, evaluation: 'unsubmitted' })
  }

  const pair = pairing(input.choices)
  const glad = useGlad(answer.evaluation === 'correct')
  const group = useRef<HTMLDivElement>(null)
  const long = useLongAnswers({
    answers: stacked(input.choices.map(choice => choice.label)),
    group,
    lookOf: index => lookOf(input.choices[index]!.id, input, answer),
    onPick(index) {
      context.cue?.('select')
      const { id } = input.choices[index]!
      if (!picked.includes(id)) toggle(id)
    },
  })

  return (
    <div className="sx-many sx-lesson-group" data-testid="page-choose-many">
      <Question id={`${page.id}-prompt`} text={input.prompt} how="Choose all that apply" />
      <div ref={group} className={pair['data-pair'] ? 'sx-page-choices' : 'sx-page-choices sx-lesson-rows sx-lesson-long'} {...pair} style={{ ...pair.style, ...glad }} role="group" aria-labelledby={`${page.id}-prompt`}>
        {input.choices.map((choice, index) => {
          const look = lookOf(choice.id, input, answer)
          const on = picked.includes(choice.id)
          return (
            <AnswerTile
              key={choice.id}
              role="checkbox"
              look={look}
              checked={on}
              closed={settled}
              said={look === 'shown' && !on ? ', right answer, missed' : undefined}
              lead={<span className="sx-many-box" data-on={on || undefined} aria-hidden="true"><svg viewBox="0 0 16 16"><path d={look === 'again' || look === 'tried' ? 'M4.5 4.5 11.5 11.5 M11.5 4.5 4.5 11.5' : 'M3.5 8.5 6.5 11.5 12.5 4.5'} /></svg></span>}
              testId={`many-${choice.id}`}
              onPress={() => toggle(choice.id)}
              long={{ answers: long, index }}
              label={choice.label}
            />
          )
        })}
      </div>
      {long.window}
    </div>
  )
}
