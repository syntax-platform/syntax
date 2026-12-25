// One answer a learner presses. Every kind that offers answers to press draws them with this, so a
// chosen, right, not yet or shown answer looks the same in every question. The material is the
// raised tile of ui/key (`sx-key-tile`); this file only says which state it is in, in words too.
import { useId, type CSSProperties, type ReactNode } from 'react'
import { isFraction, stacked } from './fractions'
import { keepNumbers, Rich } from './Rich'
import { Sign } from './Sign'
import './answer-tile.css'
import { OpenAnswer, type LongAnswers } from './LongAnswers'
import { plain, spoken } from '@syntax-platform/course/parts/core/text'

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
/** Up to here an answer stands on one line on a phone too, so that none in a row has two. */
const ONE_LINE = 12
/** From here four in a row, or two in a row on a phone, would be too small to read. */
const ROOMY = 13
/** One formula, one line of code, or a number with its unit. It is never broken over two lines. */
const PIECE = /^(?:\$[^$]+\$|`[^`\n]+`|[-\u2212]?[\d.,]+ ?\S+)$/

/** Two, three or four short answers are big cards, side by side. More, or longer ones, make a list. */
function cards(choices: readonly { label: string }[]): 'two' | 'three' | undefined {
  if (choices.length > 4 || choices.some(choice => plain(choice.label).length > 14)) return undefined
  return choices.length === 3 ? 'three' : 'two'
}

/** What the box round the answers is given: whether they are cards, with the length of the longest word, so a phone can
 *  draw them as large as that word allows and never break it. In a list, whether all are short enough for the middle line. */
export function pairing(choices: readonly { label: string }[], view = false): { 'data-pair'?: 'two' | 'three'; 'data-rows'?: number; 'data-tiny'?: true; 'data-under'?: true; 'data-code'?: true; 'data-tall'?: true; 'data-middle'?: true; style?: CSSProperties } {
  const pair = cards(choices)
  if (!pair) {
    const style = { '--rows': choices.length } as CSSProperties
    return choices.every(({ label }) => drawn(label).length <= 34 && !label.includes('`')) ? { 'data-middle': true, style } : { style }
  }
  const letters = Math.max(...choices.map(choice => lineOf(choice.label)))
  const pieces = choices.some(choice => PIECE.test(choice.label.trim()))
  const longest = pieces || letters <= ONE_LINE ? letters : Math.max(1, ...choices.flatMap(choice => keepNumbers(drawn(choice.label)).split(/[ \n]+/)).map(lineOf))
  const code = choices.some(choice => choice.label.includes('`'))
  // Under a picture all stand in one row while they can be read there, and by themselves four stand two and two.
  const across = choices.length === 4 && (!view || letters > ROOMY) ? 2 : choices.length
  return { 'data-pair': pair, 'data-rows': choices.length / across, 'data-tiny': choices.every(choice => drawn(choice.label).length <= 4) || undefined, 'data-under': (pieces && letters > ROOMY) || undefined, 'data-code': code || undefined, 'data-tall': stacked(choices.map(choice => choice.label)).some(label => label.includes('\\frac')) || undefined, style: { '--across': across, '--longest': longest, '--letters': letters } as CSSProperties }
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
      className="sx-page-choice sx-key-tile"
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
