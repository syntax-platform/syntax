// The keys for a line of maths. Beside a keyboard it is a few signs a keyboard lacks, each with its word, and they stand at
// the line that is written in. For a hand it is all of them, with the numbers large, so the phone's own keyboard never
// covers the paper.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { ArrowBigUp, ArrowRight, Check, CornerDownLeft } from 'lucide-react'
import { Tex } from '../core/Rich'
import { FACES } from '../keypad/slot'
import { useTip } from '../../../ui/tip/useTip'
import './maths.css'

/** What the key at the corner does: a new line, out of the fraction it stands in, or the lesson's Check. */
export type Next = 'line' | 'on' | 'check'
const NEXT: Record<Next, { face: ReactNode; name: string }> = {
  line: { face: <CornerDownLeft size={26} strokeWidth={2.2} aria-hidden="true" />, name: 'New Line' },
  on: { face: <ArrowRight size={26} strokeWidth={2.2} aria-hidden="true" />, name: 'Go On' },
  check: { face: <Check size={28} strokeWidth={2.6} aria-hidden="true" />, name: 'Check' },
}
/** Drawn, for a letter's own stands low in its line and on a key that shows. */
const drawnSign = (path: string) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><path d={path} /></svg>
const PICTURES: Record<string, ReactNode> = {
  '+': drawnSign('M12 5v14M5 12h14'),
  '-': drawnSign('M5 12h14'),
  '×': drawnSign('m7 7 10 10M17 7 7 17'),
  '÷': drawnSign('M5 12h14M12 6.5v.01M12 17.5v.01'),
  '=': drawnSign('M5 9h14M5 15h14'),
  '±': drawnSign('M12 4v11M6.5 9.5h11M6.5 19.5h11'),
  delete: FACES.delete,
  shift: <ArrowBigUp size={23} strokeWidth={1.8} aria-hidden="true" />,
}
/** What is set as maths: what a key makes, and the signs the letters of Syntax do not have, or have too small. */
const SET: Record<string, string> = {
  fraction: '\\tfrac{a}{b}', squared: 'x^2', power: 'x^n', root: '\\sqrt{x}', low: 'x_1',
  '∴': '\\therefore', '⊥': '\\perp', '∥': '\\parallel', '∠': '\\angle', '△': '\\triangle', θ: '\\theta', π: '\\pi', '≤': '\\leq', '≥': '\\geq', '≠': '\\neq',
}
const FACE: Record<string, string> = { '-': '−', ' ': 'space', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹', numbers: '123', letters: 'abc', signs: 'more' }
const NAMES: Record<string, string> = {
  fraction: 'Fraction', squared: 'Squared', power: 'To the Power Of', root: 'Square Root', low: 'Small Number Below', delete: 'Delete', shift: 'Capitals',
  '-': 'Minus', '+': 'Plus', '×': 'Times', '÷': 'Divided By', '=': 'Equals', '≠': 'Not Equal To', '<': 'Less Than', '>': 'More Than', '≤': 'Less Than or Equal To', '≥': 'More Than or Equal To', '±': 'Plus or Minus', '∴': 'Therefore', '%': 'Percent',
  π: 'Pi', θ: 'Theta', '°': 'Degrees', '△': 'Triangle', '∠': 'Angle', '⊥': 'Perpendicular To', '∥': 'Parallel To', '(': 'Open Bracket', ')': 'Close Bracket', ',': 'Comma', '.': 'Point', ' ': 'Space',
  sin: 'Sine', cos: 'Cosine', tan: 'Tangent', asin: 'Inverse Sine', acos: 'Inverse Cosine', atan: 'Inverse Tangent', numbers: 'Numbers', letters: 'Letters', signs: 'More Signs',
}
/** What the keyboard types for it. */
const TYPED: Record<string, string> = { fraction: '/', squared: '^2', power: '^', root: 'sqrt', low: '_', '×': '*', '≠': '!=', '≤': '<=', '≥': '>=', π: 'pi', θ: 'theta', sin: 'sin', cos: 'cos', tan: 'tan' }

/** The word on a key beside a keyboard, where its picture alone may not say it. */
const WORDS: Record<string, string> = { fraction: 'Fraction', squared: 'Squared', power: 'Power', root: 'Root', '×': 'Times', '±': 'Plus or Minus', π: 'Pi', θ: 'Theta', '°': 'Degrees' }

type Page = 'numbers' | 'letters' | 'signs'
const PAGES: Record<Page, string[][]> = {
  numbers: [
    ['1st', '2nd', 'fraction', 'squared', 'root'],
    ['7', '8', '9', '×', 'delete'],
    ['4', '5', '6', '(', ')'],
    ['1', '2', '3', '+', '-'],
    ['signs', '0', '.', '=', 'next'],
  ],
  signs: [
    ['sin', 'cos', 'tan', 'θ', '°'],
    ['asin', 'acos', 'atan', 'π', 'delete'],
    ['power', 'low', '÷', '±', '∴'],
    ['<', '>', '≤', '≥', '≠'],
    ['∠', '△', '⊥', '∥', '%'],
    ['numbers', 'letters', ',', '=', 'next'],
  ],
  letters: [
    [...'qwertyuiop'],
    [...'asdfghjkl'],
    ['shift', ...'zxcvbnm', 'delete'],
    ['numbers', 'signs', ' ', '=', 'next'],
  ],
}
/** Under one row that has what the question is made of, the rest stands close, and what is seldom wanted is under More. */
const SHORT: Partial<Record<Page, string[][]>> = {
  numbers: [
    ['7', '8', '9', 'fraction', 'delete'],
    ['4', '5', '6', '(', ')'],
    ['1', '2', '3', '+', '-'],
    ['signs', '0', '.', '=', 'next'],
  ],
  signs: [
    ['×', 'squared', 'power', 'root', 'low'],
    ['÷', '±', '∴', 'π', 'delete'],
    ['<', '>', '≤', '≥', '≠'],
    ['∠', '△', '⊥', '∥', '%'],
    ['numbers', 'letters', ',', '=', 'next'],
  ],
}
/** Keys that may take themselves from under the finger. They wait for the click, or it would land on what comes up in their
 *  place, and in Safari the line would lose the keyboard. */
const waits = (key: string) => key in PAGES || key === 'next'
const SORTS: Record<string, string> = { next: 'next', numbers: 'page', signs: 'page', letters: 'page' }
/** Pulled down this far, the keys go. */
const PULL = 22

export function MathsPad({ hand, signs = [], more, letters = ['x', 'y'], own: over = [], row: top, low, next = 'line', onPress, onTurn, onHide }: {
  hand: boolean
  /** The signs beside a keyboard, in groups, each with its word. */
  signs?: readonly (readonly string[])[]
  /** What More opens under them: pictures alone. */
  more?: readonly (readonly string[])[]
  /** The two letters that stand with the numbers for a hand. */
  letters?: readonly string[]
  /** A row more over the numbers, for what this question needs besides. */
  own?: readonly string[]
  /** One row with the letters and signs of this question, in place of `letters` and `own`. */
  row?: readonly string[]
  low: boolean
  next?: Next
  onPress: (key: string) => void
  /** Other keys are up, and they may stand higher. */
  onTurn?: () => void
  onHide: () => void
}) {
  const [page, setPage] = useState<Page>('numbers')
  const [capitals, setCapitals] = useState(false)
  const [opened, setOpened] = useState(false)
  const { onTip, tip } = useTip({ below: true })
  const clock = useRef(0)
  const latest = useRef(onPress)
  latest.current = onPress
  const turned = useRef(onTurn)
  turned.current = onTurn
  useEffect(() => { turned.current?.() }, [page])
  useEffect(() => () => window.clearTimeout(clock.current), [])
  const release = () => window.clearTimeout(clock.current)
  const pulled = useRef<number | null>(null)

  const act = (key: string) => {
    if (key in PAGES) setPage(key as Page)
    else if (key === 'shift') setCapitals(on => !on)
    else onPress(capitals && page === 'letters' && /^[a-z]$/.test(key) ? key.toUpperCase() : key)
  }
  // A finger's key answers as it goes down, as a phone's own does. Delete goes on while it is held.
  const down = (event: PointerEvent, key: string) => {
    if (event.button || waits(key)) return
    act(key)
    if (key !== 'delete') return
    release()
    const again = () => {
      latest.current('delete-held')
      clock.current = window.setTimeout(again, 60)
    }
    clock.current = window.setTimeout(again, 380)
  }
  const keyOf = (key: string, i: number, _: unknown, word = false) => {
    const letter = /^[a-zA-Z]$/.test(key)
    const shown = letter && page === 'letters' && capitals ? key.toUpperCase() : key
    const face = key === 'next' ? NEXT[next].face : PICTURES[key] ?? (SET[key] && <Tex latex={SET[key]} />) ?? FACE[key] ?? shown
    return (
      <button
        type="button"
        key={`${key}-${i}`}
        className="sx-tray-key"
        data-press={key}
        data-next={key === 'next' ? next : undefined}
        data-sort={SORTS[key] ?? (/^[0-9.]$/.test(key) ? 'digit' : letter ? 'letter' : undefined)}
        data-words={typeof face === 'string' && face.length > 2 ? '' : undefined}
        aria-label={key === 'next' ? NEXT[next].name : NAMES[key] ?? shown}
        aria-pressed={key === 'low' ? low : key === 'shift' ? capitals : undefined}
        data-types={TYPED[key]}
        tabIndex={hand ? undefined : -1}
        onPointerDown={event => down(event, key)}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        // From a keyboard or a screen reader there is a click and no press.
        onClick={event => { if (event.detail === 0 || waits(key)) act(key) }}
      >
        {word && WORDS[key] ? <><span className="sx-tray-picture">{face}</span><span className="sx-tray-word">{WORDS[key]}</span></> : face}
      </button>
    )
  }
  const own = top ? [] : over
  const rows = top && SHORT[page] ? [...(page === 'numbers' ? [[...top]] : []), ...SHORT[page]] : page === 'numbers' ? [...(own.length ? [[...own]] : []), ...PAGES.numbers.map(row => row.map(key => (key === '1st' ? letters[0]! : key === '2nd' ? letters[1]! : key)))] : PAGES[page]
  return (
    // The line keeps the keyboard while its keys are pressed.
    <div className="sx-tray sx-tray-maths" data-hand={hand || undefined} data-own={own.length ? '' : undefined} role="group" aria-label="Maths keys" onMouseDown={event => event.preventDefault()} {...onTip}>
      {hand ? <>
        <button type="button" className="sx-tray-hide" aria-label="Hide the Keys" onClick={onHide}
          onPointerDown={event => { pulled.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId) }}
          onPointerMove={event => { if (pulled.current !== null && event.clientY - pulled.current > PULL) { pulled.current = null; onHide() } }}
          onPointerUp={() => { pulled.current = null }} onPointerCancel={() => { pulled.current = null }} />
        <div key={page} className="sx-tray-keys" data-page={page}>{rows.map((row, i) => <div key={i} className="sx-tray-row">{row.map(keyOf)}</div>)}</div>
      </> : <>
        {signs.map((group, i) => (
          <div key={group[0]} className="sx-tray-row">
            {group.map((key, k, all) => keyOf(key, k, all, true))}
            {more && i === signs.length - 1 ? <button type="button" className="sx-tray-key sx-tray-more" aria-expanded={opened} tabIndex={-1} onClick={() => setOpened(on => !on)}>{opened ? 'Less' : 'More'}</button> : null}
          </div>
        ))}
        {more && opened ? <div className="sx-tray-rest">{more.map(group => <div key={group[0]} className="sx-tray-row">{group.map((key, k, all) => keyOf(key, k, all))}</div>)}</div> : null}
      </>}
      {tip}
    </div>
  )
}
