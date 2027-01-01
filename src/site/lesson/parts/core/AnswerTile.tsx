// One answer a learner presses. Every lesson type that offers answers to press draws them with this, so a
// chosen, right, not yet or shown answer looks the same in every question. It is a solid piece
// (choose-many/pieces.css); this file only says which state it is in, in words too.
import { useId, type ReactNode } from 'react'
import { isFraction } from './fractions'
import { Rich } from './Rich'
import { Sign } from './Sign'
import '../choose-many/pieces.css'
import './answer-tile.css'
import { OpenAnswer, type LongAnswers } from './LongAnswers'
import { plain, spoken } from '@syntax-platform/course/parts/core/text'

/** picked: chosen, not yet checked. again: checked and not right. tried: not right on an earlier go.
 *  right: checked and right. shown: the answer, shown after the tries. quiet: left over once it is settled. */
export type TileLook = 'picked' | 'again' | 'tried' | 'right' | 'shown' | 'quiet'

/** Said after the answer, so colour and sign are never the only way to know. */
export const SAID: Partial<Record<TileLook, string>> = {
  again: ', not this one',
  tried: ', already tried',
  right: ', right answer',
  shown: ', right answer',
}

const SIGN: Partial<Record<TileLook, 'tick' | 'cross'>> = { right: 'tick', shown: 'tick', again: 'cross', tried: 'cross' }

// A formula is as long as what it draws, not as the letters that spell it.
export const drawn = (label: string) => (label.includes('$') ? plain(label).replace(/\\[a-z]+|[{}^_\\\s]/gi, '') : plain(label))

const WIDE = /[-WMmw@%=+<>\u2212\u00d7]/
const NARROW = /[iljtfI.,:;'!| ]/
/** How long words stand on one line, counted in letters of a middle width. A sign in a formula has a space on each side. */
export function lineOf(label: string): number {
  const maths = label.includes('$')
  const long = [...drawn(label)].reduce((sum, letter) => sum + (maths && /[-=+<>]/.test(letter) ? 2.2 : label.includes('`') ? 1.1 : WIDE.test(letter) ? 1.45 : NARROW.test(letter) ? 0.6 : 1), 0)
  return Math.max(1, Math.round(long * 10) / 10)
}
/** How many answers stand side by side: two where the longest fits in half the width of a phone, three where there are
 *  three and it fits in a third, and else one under the other. `lead` is the room a sign before the words takes. With
 *  `beside`, a sign comes after words that stand in the middle, and no word may be broken to make room for it. */
export function inRow(choices: readonly { label: string }[], lead = 0, beside = false): 1 | 2 | 3 {
  const longest = Math.max(...choices.map(choice => lineOf(choice.label))) + lead
  // A number may fill its third. A word of four letters would be broken there.
  if (choices.length === 3 && beside && choices.some(choice => !choice.label.includes('$') && /\p{L}{4}/u.test(choice.label))) return 1
  if (choices.length === 3) return longest <= (beside ? 4.2 : 7) ? 3 : 1
  if (beside && choices.some(choice => (choice.label.includes('$') ? [choice.label] : choice.label.split(/\s+/)).some(word => lineOf(word) > 10))) return 1
  return choices.length % 2 === 0 && longest <= 13 ? 2 : 1
}

/** A few letters, a number, a word or two: written large in the middle. */
const SHORT = 13

/** In a hand answers stand one under the other, each as wide as the page, and take the height there is (fit.ts). Side by side
 *  they are only where a picture over them needs that height. */
export function inHandRow(phone: boolean, needsHeight: boolean, across: 1 | 2 | 3, choices: readonly { label: string }[]) {
  const fills = phone && !needsHeight
  return { 'data-in': fills ? 1 as const : across, 'data-fills': fills ? '' : undefined, 'data-across': fills && across > 1 ? across : undefined, 'data-short': fills && choices.every(choice => lineOf(choice.label) <= SHORT) ? '' : undefined }
}

export interface AnswerTileProps {
  look: TileLook | undefined
  /** Can no longer be pressed. It stays in the tab order only if the caller gives it a stop. */
  closed?: boolean
  role: 'radio' | 'checkbox'
  checked: boolean
  tabIndex?: number
  /** Words that replace the usual ones, where a lesson type means something more exact. */
  said?: string
  /** Drawn before the words, such as the box of a choose-many answer. */
  lead?: ReactNode
  testId: string
  onPress: () => void
  /** Its words. `long` draws them cut where they are too long, with a button that opens the whole answer. */
  label: string
  long?: { answers: LongAnswers; index: number }
}

export function AnswerTile({ look, closed, role, checked, tabIndex, said, lead, testId, onPress, label, long }: AnswerTileProps) {
  const sign = look ? SIGN[look] : undefined
  const words = said ?? (look ? SAID[look] : undefined)
  const cut = long?.answers.isCut(long.index)
  const inWords = cut || isFraction(label)
  const id = useId()
  return (
    <div className="sx-answer" data-cut={cut || undefined}>
    <button
      type="button"
      role={role}
      aria-checked={checked}
      aria-disabled={closed || undefined}
      tabIndex={tabIndex}
      className="sx-page-choice sx-solid"
      data-look={look}
      data-testid={testId}
      onClick={() => { if (!closed) onPress() }}
    >
      {lead}
      <span className="sx-page-choice-words" data-answer={long?.index} aria-hidden={inWords || undefined}>{long ? long.answers.words(long.index) : <Rich text={label} full />}</span>
      {inWords ? <span id={id} className="sx-page-said">{spoken(label)}</span> : null}
      {words ? <span className="sx-page-said">{words}</span> : null}
      {sign ? <Sign of={sign} /> : null}
    </button>
    {cut ? <OpenAnswer describedBy={id} onOpen={() => long!.answers.open(long!.index)} /> : null}
    </div>
  )
}
