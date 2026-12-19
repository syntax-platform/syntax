// One answer a learner presses. Every kind that offers answers to press draws them with this, so a
// chosen, right, not yet or shown answer looks the same in every question. The material is the
// raised tile of ui/key (`sx-key-tile`); this file only says which state it is in, in words too.
import type { ReactNode } from 'react'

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

const TICK = 'M3 8.5l3.2 3.2L13 5'
const CROSS = 'M4 4l8 8M12 4l-8 8'
const SIGN: Partial<Record<TileLook, string>> = { right: TICK, shown: TICK, again: CROSS, tried: CROSS }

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
      {sign ? <span className="sx-key-mark" aria-hidden="true"><svg viewBox="0 0 16 16"><path d={sign} pathLength={1} /></svg></span> : null}
    </button>
  )
}
