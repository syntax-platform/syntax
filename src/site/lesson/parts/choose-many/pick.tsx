import { createContext, useContext, useState, type KeyboardEvent } from 'react'
import type { ChooseManyInput, PageDoc } from '@syntax-platform/course'
import { spoken } from '@syntax-platform/course/parts/core/text'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import { SAID, type TileLook } from '../core/AnswerTile'
import { inPicture, type InPicture } from './inPicture'
import './pieces.css'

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

export const pickedOf = ({ answer }: PageContext) => (answer.value as string[] | undefined) ?? []

export const toggle = (context: PageContext, id: string) => {
  const picked = pickedOf(context)
  context.setAnswer({ value: picked.includes(id) ? picked.filter(item => item !== id) : [...picked, id], evaluation: 'unsubmitted' })
}

export interface Picking {
  placed: InPicture
  look(answer: number): TileLook | undefined
  /** What makes a part of the picture an answer. `says` is what it is called where that is more than its label. */
  part(answer: number, says?: string): ReturnType<typeof partProps>
}
const Pick = createContext<Picking | null>(null)
export const Picked = Pick.Provider
/** The answers, for a picture that holds them. */
export const usePicking = <K extends InPicture['of']>(of: K) => {
  const picking = useContext(Pick)
  return picking?.placed.of === of ? picking as Picking & { placed: Extract<InPicture, { of: K }> } : null
}

const BY: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

function partProps(page: PageDoc, context: PageContext, order: readonly number[], answer: number, stop: number, onStop: (answer: number) => void, says?: string) {
  const input = page.input as ChooseManyInput
  const { id, label } = input.choices[answer]!
  const look = lookOf(id, input, context.answer)
  const checked = pickedOf(context).includes(id)
  const locked = context.answer.evaluation === 'correct' || context.answer.evaluation === 'revealed'
  return {
    role: 'checkbox', className: 'sx-page-choice', tabIndex: stop === answer ? 0 : -1,
    'aria-checked': checked, 'aria-disabled': locked || undefined,
    'aria-label': `${says ?? spoken(label)}${look === 'shown' && !checked ? ', right answer, missed' : look ? SAID[look] ?? '' : ''}`,
    'data-look': look, 'data-testid': `many-${id}`, 'data-answer': id,
    onFocus: () => onStop(answer),
    onClick: () => { if (!locked) toggle(context, id) },
    onKeyDown: (event: KeyboardEvent<Element>) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const by = BY[event.key]
      // A shape in a drawing is no button, and has to be told what Space does.
      const press = event.key === ' ' && !(event.currentTarget instanceof HTMLButtonElement)
      if (!by && !press) return
      event.preventDefault()
      if (press) { if (!locked) toggle(context, id) } else {
        const next = input.choices[order[(order.indexOf(answer) + by! + order.length) % order.length]!]!.id
        event.currentTarget.closest('.sx-many')?.querySelector<HTMLElement>(`[data-answer="${CSS.escape(next)}"]`)?.focus()
      }
    },
  } as const
}

/** The picture that holds the answers of this page, or null where they stand under it. */
export function usePlacedAnswers(page: PageDoc, context: PageContext): Picking | null {
  const placed = inPicture(page)
  const [stop, setStop] = useState(placed?.order[0] ?? 0)
  if (!placed) return null
  return {
    placed,
    look: answer => lookOf((page.input as ChooseManyInput).choices[answer]!.id, page.input as ChooseManyInput, context.answer),
    part: (answer, says) => partProps(page, context, placed.order, answer, stop, setStop, says),
  }
}

const TICK = 'M3.5 8.5 6.5 11.5 12.5 4.5', CROSS = 'M4.5 4.5 11.5 11.5 M11.5 4.5 4.5 11.5'
export const signOf = (look: TileLook | undefined) => (look === 'again' || look === 'tried' ? CROSS : look && look !== 'quiet' ? TICK : null)
/** The sign on a piece of a picture that is an answer, so its colour never says it alone. */
export function PieceSign({ look }: { look: TileLook | undefined }) {
  const sign = signOf(look)
  return sign ? <svg className="sx-piece-sign" viewBox="0 0 16 16" aria-hidden="true"><path d={sign} /></svg> : null
}

export function Peg({ on, cross }: { on: boolean; cross?: boolean }) {
  return <span className="sx-many-box" data-on={on || undefined} data-cross={cross || undefined} aria-hidden="true"><svg viewBox="0 0 16 16"><path d={cross ? CROSS : TICK} /></svg></span>
}
