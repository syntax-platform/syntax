// One answer a learner presses. Every kind that offers answers to press draws them with this, so a
// chosen, right, not yet or shown answer looks the same in every question. The material is the
// raised tile of ui/key (`sx-key-tile`); this file only says which state it is in, in words too.
import type { CSSProperties, ReactNode } from 'react'
import { Sign } from './Sign'
import './answer-tile.css'
import { plain } from '@syntax-platform/course/parts/core/text'

/** picked: chosen, not yet checked. again: checked and not right. tried: not right on an earlier go.
 *  right: checked and right. shown: the answer, shown after the tries. quiet: left over once it is settled. */
export type TileLook = 'picked' | 'again' | 'tried' | 'right' | 'shown' | 'quiet'

/** Said after the answer, so colour and sign are never the only way to know. */
const SAID: Partial<Record<TileLook, string>> = {
  again: ', not this one',
  tried: ', already tried',
  right: ', right answer',
  shown: ', right answer',
}

const SIGN: Partial<Record<TileLook, 'tick' | 'cross'>> = { right: 'tick', shown: 'tick', again: 'cross', tried: 'cross' }

/** Two or four short answers stand side by side. More, or longer ones, make a list. */
export function standInPairs(choices: readonly { label: string }[]): boolean {
  return (choices.length === 2 || choices.length === 4) && choices.every(choice => plain(choice.label).length <= 14)
}

/** What the box round the answers is given: whether they stand in pairs, and the length of the longest word, so a phone
 *  can draw them as large as that word allows and never break it. */
export function pairing(choices: readonly { label: string }[]): { 'data-pair'?: true; style?: CSSProperties } {
  if (!standInPairs(choices)) return {}
  const longest = Math.max(1, ...choices.flatMap(choice => plain(choice.label).split(/\s+/)).map(word => word.length))
  return { 'data-pair': true, style: { '--longest': longest } as CSSProperties }
}

export interface AnswerTileProps {
  look: TileLook | undefined
  /** Can no longer be pressed. It stays in the tab order only if the caller gives it a stop. */
  closed?: boolean
  role: 'radio' | 'checkbox'
  checked: boolean
  tabIndex?: number
  /** Words that replace the usual ones, where a kind means something more exact. */
  said?: string
  /** Drawn before the words, such as the box of a choose-many answer. */
  lead?: ReactNode
  testId: string
  onPress: () => void
  children: ReactNode
}

export function AnswerTile({ look, closed, role, checked, tabIndex, said, lead, testId, onPress, children }: AnswerTileProps) {
  const sign = look ? SIGN[look] : undefined
  const words = said ?? (look ? SAID[look] : undefined)
  return (
    <button
      type="button"
      role={role}
      aria-checked={checked}
      aria-disabled={closed || undefined}
      tabIndex={tabIndex}
      className="sx-page-choice sx-key-tile"
      data-look={look}
      data-testid={testId}
      onClick={() => { if (!closed) onPress() }}
    >
      {lead}
      <span className="sx-page-choice-words">{children}</span>
      {words ? <span className="sx-page-said">{words}</span> : null}
      {sign ? <Sign of={sign} /> : null}
    </button>
  )
}
