// The keys for a line of maths. Beside a keyboard it is only the signs a keyboard lacks; for a hand it is all of them, so
// the phone's own keyboard never covers the paper.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { ArrowBigUp, ChevronDown, CornerDownLeft } from 'lucide-react'
import { Tex } from '../core/Rich'
import { FACES } from '../keypad/slot'
import { useTip } from '../../../ui/tip/useTip'
import './maths.css'

const PICTURES: Record<string, ReactNode> = {
  left: FACES.left,
  right: FACES.right,
  delete: FACES.delete,
  enter: <CornerDownLeft size={22} aria-hidden="true" />,
  hide: <ChevronDown size={24} aria-hidden="true" />,
  shift: <ArrowBigUp size={23} strokeWidth={1.8} aria-hidden="true" />,
}
/** What is set as maths: what a key makes, and the signs the letters of Syntax do not have, or have too small. */
const SET: Record<string, string> = {
  fraction: '\\tfrac{a}{b}', squared: 'x^2', power: 'x^n', root: '\\sqrt{x}', low: 'x_1',
  '∴': '\\therefore', '⊥': '\\perp', '∥': '\\parallel', '∠': '\\angle', '△': '\\triangle', θ: '\\theta', π: '\\pi', '±': '\\pm', '≤': '\\leq', '≥': '\\geq', '≠': '\\neq',
}
const FACE: Record<string, string> = { '-': '−', ' ': 'space', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹', numbers: '123', letters: 'abc', signs: 'sin π' }
const NAMES: Record<string, string> = {
  fraction: 'Fraction', squared: 'Squared', power: 'To the Power Of', root: 'Square Root', low: 'Small Number Below', left: 'Left', right: 'Right', delete: 'Delete', enter: 'New Line', hide: 'Hide the Keys', shift: 'Capitals',
  '-': 'Minus', '+': 'Plus', '×': 'Times', '÷': 'Divided By', '=': 'Equals', '≠': 'Not Equal To', '<': 'Less Than', '>': 'More Than', '≤': 'Less Than or Equal To', '≥': 'More Than or Equal To', '±': 'Plus or Minus', '∴': 'Therefore', '%': 'Percent',
  π: 'Pi', θ: 'Theta', '°': 'Degrees', '△': 'Triangle', '∠': 'Angle', '⊥': 'Perpendicular To', '∥': 'Parallel To', '(': 'Open Bracket', ')': 'Close Bracket', ',': 'Comma', '.': 'Point', ' ': 'Space',
  sin: 'Sine', cos: 'Cosine', tan: 'Tangent', asin: 'Inverse Sine', acos: 'Inverse Cosine', atan: 'Inverse Tangent', numbers: 'Numbers', letters: 'Letters', signs: 'More Signs',
}
/** What the keyboard types for it. */
const TYPED: Record<string, string> = { fraction: '/', squared: '^2', power: '^', root: 'sqrt', low: '_', '×': '*', '≠': '!=', '≤': '<=', '≥': '>=', π: 'pi', θ: 'theta', sin: 'sin', cos: 'cos', tan: 'tan' }

/** The signs beside a keyboard, in groups that stay together when there is less room. */
export const MAIN_SIGNS = [['fraction', 'squared', 'power', 'root'], ['×', '÷', '±', '∴']] as const
export const ANGLE_SIGNS = [['sin', 'cos', 'tan'], ['θ', '°', 'π']] as const
const DESK = [['fraction', 'squared', 'power', 'root', 'low'], ['×', '÷', '±', '=', '≠', '≤', '≥'], ['π', 'θ', '°', '△', '∠', '⊥', '∥', '∴'], ['sin', 'cos', 'tan']] as const

/** Over every page of keys for a hand: what maths is built from, and the way along the line. */
const TOP = ['fraction', 'squared', 'root', '(', ')', 'left', 'right', 'hide']
type Page = 'numbers' | 'letters' | 'signs'
const PAGES: Record<Page, string[][]> = {
  numbers: [
    ['x', '7', '8', '9', '÷', 'delete'],
    ['y', '4', '5', '6', '×', '='],
    ['signs', '1', '2', '3', '-', 'enter'],
    ['letters', '0', '.', '+'],
  ],
  signs: [
    ['sin', 'cos', 'tan', 'π', 'θ', '°', 'delete'],
    ['asin', 'acos', 'atan', '∠', '△', '⊥', '∥'],
    ['<', '>', '≤', '≥', '≠', '%', 'enter'],
    ['numbers', 'power', 'low', '±', '∴', ','],
  ],
  letters: [
    [...'QWERTYUIOP'],
    [...'ASDFGHJKL'],
    ['shift', ...'ZXCVBNM', 'delete'],
    ['numbers', 'signs', ' ', '=', 'enter'],
  ],
}
/** Keys that may take themselves from under the finger. They wait for the click, or it would land on what comes up in their
 *  place, and in Safari the line would lose the keyboard. */
const waits = (key: string) => key in PAGES || key === 'enter' || key === 'hide'
/** The keys a hand looks for first. */
const SORTS: Record<string, string> = { enter: 'enter', '+': 'sum', '-': 'sum', '×': 'sum', '÷': 'sum', '=': 'sum', '±': 'sum', numbers: 'page', signs: 'page', letters: 'page' }
/** Keys that go on while they are held. */
const HELD = new Set(['delete', 'left', 'right'])

export function MathsPad({ hand, signs = DESK, letters = ['x', 'y'], low, onPress, onTurn, onHide }: {
  hand: boolean
  /** The signs beside a keyboard, in groups. */
  signs?: readonly (readonly string[])[]
  /** The two letters that stand among the numbers for a hand. */
  letters?: readonly string[]
  low: boolean
  onPress: (key: string) => void
  /** Other keys are up, and they may stand higher. */
  onTurn: () => void
  onHide: () => void
}) {
  const [page, setPage] = useState<Page>('numbers')
  const [capitals, setCapitals] = useState(true)
  const { onTip, tip } = useTip()
  const clock = useRef(0)
  const latest = useRef(onPress)
  latest.current = onPress
  const turned = useRef(onTurn)
  turned.current = onTurn
  useEffect(() => { turned.current() }, [page])
  useEffect(() => () => window.clearTimeout(clock.current), [])
  const release = () => window.clearTimeout(clock.current)

  const act = (key: string) => {
    if (key in PAGES) setPage(key as Page)
    else if (key === 'shift') setCapitals(on => !on)
    else if (key === 'hide') onHide()
    else onPress(page === 'letters' && /^[A-Z]$/.test(key) && !capitals ? key.toLowerCase() : key)
  }
  // A finger's key answers as it goes down, as a phone's own does.
  const down = (event: PointerEvent, key: string) => {
    if (event.button || waits(key)) return
    act(key)
    if (!HELD.has(key)) return
    release()
    const again = () => {
      latest.current(key)
      clock.current = window.setTimeout(again, 60)
    }
    clock.current = window.setTimeout(again, 380)
  }
  const keyOf = (key: string) => {
    const letter = page === 'letters' && /^[A-Z]$/.test(key)
    const face = PICTURES[key] ?? (SET[key] && <Tex latex={SET[key]} />) ?? (letter && !capitals ? key.toLowerCase() : FACE[key] ?? key)
    const name = letter ? (capitals ? key : key.toLowerCase()) : NAMES[key] ?? key
    return (
      <button
        type="button"
        key={key}
        className="sx-tray-key"
        data-press={key}
        data-sort={SORTS[key] ?? (/^[0-9.]$/.test(key) ? 'digit' : letter || /^[a-zA-Z]$/.test(key) ? 'letter' : undefined)}
        data-words={typeof face === 'string' && face.length > 2 ? '' : undefined}
        aria-label={name}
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
        {face}
      </button>
    )
  }
  return (
    // The line keeps the keyboard while its keys are pressed.
    <div className="sx-tray sx-tray-maths" data-hand={hand || undefined} role="group" aria-label="Maths keys" onMouseDown={event => event.preventDefault()} {...onTip}>
      {hand ? <>
        <div className="sx-tray-row" data-top="">{TOP.map(keyOf)}</div>
        {page === 'letters' ? PAGES.letters.map((row, i) => <div key={i} className="sx-tray-row" data-page="letters">{row.map(keyOf)}</div>)
          : <div key={page} className="sx-tray-grid" data-page={page}>{PAGES[page].flat().map(key => keyOf(key === 'x' ? letters[0]! : key === 'y' ? letters[1]! : key))}</div>}
      </> : signs.map(group => <div key={group[0]} className="sx-tray-row">{group.map(keyOf)}</div>)}
      {tip}
    </div>
  )
}
