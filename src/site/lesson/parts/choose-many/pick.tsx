import type { ChooseManyInput, PageDoc, Said, SaidOne } from '@syntax-platform/course'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { siteCourseKinds } from '../../../course/kinds'

/**
 * A miss marks only the wrong picks, as choose one does: the right picks stay chosen and unconfirmed,
 * and nothing missed is given away while there are tries left. Once it is settled every answer says
 * what it was.
 */
export function lookOf(id: string, input: ChooseManyInput, { value, evaluation }: PageAnswer): TileLook | undefined {
  const picked = (value as string[] | undefined)?.includes(id) ?? false
  const right = input.answers.includes(id)
  if (evaluation === 'correct') return picked ? 'right' : 'quiet'
  if (evaluation === 'revealed') return right ? 'shown' : picked ? 'tried' : 'quiet'
  if (evaluation === 'incorrect-retry' && picked && !right) return 'again'
  return picked ? 'picked' : undefined
}

/** The answers under a picture, for one whose parts are those answers: what each says, how it looks, and the press. */
export interface Picks { says: readonly Said[]; looks: readonly (TileLook | undefined)[]; press?: (index: number) => void }

export const pickedOf = ({ answer }: PageContext) => (answer.value as string[] | undefined) ?? []

export const toggle = (context: PageContext, id: string) => {
  const picked = pickedOf(context)
  context.setAnswer({ value: picked.includes(id) ? picked.filter(item => item !== id) : [...picked, id], evaluation: 'unsubmitted' })
}

export function pickOf(page: PageDoc, context: PageContext): Picks | undefined {
  if (page.kind !== 'choose-many') return undefined
  const { choices } = page.input as ChooseManyInput
  const says = siteCourseKinds.get('choose-many')!.question!.says!
  const { evaluation } = context.answer
  return {
    says: choices.map(({ id }) => (says(page.input, [id]) as readonly SaidOne[])[0]!),
    looks: choices.map(({ id }) => lookOf(id, page.input as ChooseManyInput, context.answer)),
    press: evaluation === 'correct' || evaluation === 'revealed' ? undefined : index => { context.cue?.('select'); toggle(context, choices[index]!.id) },
  }
}

/** The answer that each part is, or null unless every part is one answer and every answer one part. */
export function oneEach(places: readonly (number | null)[], parts: number): number[] | null {
  if (places.length !== parts || new Set(places).size !== parts || places.includes(null)) return null
  return Array.from({ length: parts }, (_, part) => places.indexOf(part))
}

export function Peg({ on, cross }: { on: boolean; cross?: boolean }) {
  return <span className="sx-many-box" data-on={on || undefined} data-cross={cross || undefined} aria-hidden="true"><svg viewBox="0 0 16 16"><path d={cross ? 'M4.5 4.5 11.5 11.5 M11.5 4.5 4.5 11.5' : 'M3.5 8.5 6.5 11.5 12.5 4.5'} /></svg></span>
}
