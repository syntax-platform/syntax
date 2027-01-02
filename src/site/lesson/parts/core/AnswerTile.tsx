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
/** A formula is never broken, and its letters are narrower than those of a word. This one fits in half of a small phone. */
const HALF_FORMULA = 11
/** How many answers could stand side by side in a hand: two where the longest fits in half its width, three where there are
 *  three and it fits in a third, and else one under the other. The sign comes after words that stand in the middle, and no
 *  word may be broken to make room for it. `lead` is the room a sign before the words takes. */
export function inRow(choices: readonly { label: string }[], lead = 0): 1 | 2 | 3 {
  const longest = Math.max(...choices.map(choice => lineOf(choice.label))) + lead
  // A number may fill its third. A word of four letters would be broken there.
  if (choices.length === 3) return longest <= 4.2 && !choices.some(choice => !choice.label.includes('$') && /\p{L}{4}/u.test(choice.label)) ? 3 : 1
  if (choices.some(({ label }) => (label.includes('$') ? lineOf(label) > HALF_FORMULA : label.split(/\s+/).some(word => lineOf(word) > 10)))) return 1
  return choices.length % 2 === 0 && longest <= 13 ? 2 : 1
}

/** A few letters, a number, a word or two, or one formula: written large in the middle. */
const SHORT = 13
const FORMULA = 24
const isShort = ({ label }: { label: string }) => lineOf(label) <= (/^\s*\$[^$]+\$\s*$/.test(label) ? FORMULA : SHORT)

/** Answers stand one under the other. Side by side they are only in a hand, where a picture over them needs the height. */
export function rowsOf(choices: readonly { label: string }[], phone: boolean, needsHeight = false, lead = 0) {
  const across = phone ? inRow(choices, lead) : 1
  const fills = phone && !needsHeight
  return { 'data-in': needsHeight ? across : 1 as const, 'data-fills': fills ? '' : undefined, 'data-across': fills && across > 1 ? across : undefined, 'data-short': choices.every(isShort) ? '' : undefined }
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
  // Output on two lines is heard with a pause between them, "Welcome, 4", so that it is not the same as "Welcome 4".
  const lines = label.includes('\n') && !label.includes('```')
  const inWords = cut || isFraction(label) || lines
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
      {inWords ? <span id={id} className="sx-page-said">{lines ? label.split(/\n+/).map(spoken).filter(Boolean).join(', ') : spoken(label)}</span> : null}
      {words ? <span className="sx-page-said">{words}</span> : null}
      {sign ? <Sign of={sign} /> : null}
    </button>
    {cut ? <OpenAnswer describedBy={id} onOpen={() => long!.answers.open(long!.index)} /> : null}
    </div>
  )
}
