import { useRef } from 'react'
import type { ChooseManyInput, PageDoc } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { AnswerTile, inHandRow, inRow } from '../core/AnswerTile'
import { useGlad } from '../core/glad'
import { stacked } from '../core/fractions'
import { useLongAnswers } from '../core/LongAnswers'
import { Question } from '../core/Question'
import { lookOf, Peg, Picked, pickedOf, toggle, usePlacedAnswers } from './pick'
import { usePhone } from '../../../ui/useMedia'
import './choose-many.css'

export function ChooseManyPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as ChooseManyInput
  const { answer } = context
  const settled = answer.evaluation === 'correct' || answer.evaluation === 'revealed'
  const picked = pickedOf(context)
  const glad = useGlad(answer.evaluation === 'correct')
  const group = useRef<HTMLDivElement>(null)
  const long = useLongAnswers({
    answers: stacked(input.choices.map(choice => choice.label)),
    group,
    lookOf: index => lookOf(input.choices[index]!.id, input, answer),
    onPick(index) {
      context.cue?.('select')
      const { id } = input.choices[index]!
      if (!picked.includes(id)) toggle(context, id)
    },
  })

  const phone = usePhone()
  const placed = usePlacedAnswers(page, context)
  const question = <Question id={`${page.id}-prompt`} text={input.prompt} how="Choose all that apply" />
  if (placed) return (
    <div className="sx-many sx-lesson-group sx-one" data-testid="page-choose-many" data-scrolls="" data-placed={placed.placed.of} style={glad} role="group" aria-labelledby={`${page.id}-prompt`}>
      <Picked value={placed}>{question}</Picked>
    </div>
  )

  return (
    <div className="sx-many sx-lesson-group sx-one" data-testid="page-choose-many" data-scrolls="">
      {question}
      <div ref={group} className="sx-page-choices" {...inHandRow(phone, false, inRow(input.choices, 4), input.choices)} style={glad} role="group" aria-labelledby={`${page.id}-prompt`}>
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
              lead={<Peg on={on || look === 'shown'} cross={look === 'again' || look === 'tried'} />}
              testId={`many-${choice.id}`}
              onPress={() => toggle(context, choice.id)}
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
