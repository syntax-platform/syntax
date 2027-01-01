// The keys for a line of maths. Beside a keyboard it is only the signs a keyboard lacks; for a hand it is all of them, so
// the phone's own keyboard never covers the paper.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { ChevronDown, CornerDownLeft } from 'lucide-react'
import { Tex } from '../core/Rich'
import { FACES } from '../keypad/slot'
import './maths.css'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const box = (raised: ReactNode) => <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><rect x="4" y="10.5" width="13" height="13" rx="2.5" {...S} />{raised}</svg>
const PICTURES: Record<string, ReactNode> = {
  ...FACES,
  squared: box(<path d="M20 4.6a2 2 0 1 1 3.6 1.3L20 10h4" {...S} strokeWidth={1.7} />),
  low: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><rect x="4" y="5" width="13" height="13" rx="2.5" {...S} /><rect x="19" y="17.5" width="7" height="7" rx="1.8" fill="currentColor" /></svg>,
  enter: <CornerDownLeft size={21} aria-hidden="true" />,
  hide: <ChevronDown size={22} aria-hidden="true" />,
  shift: <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" {...S}><path d="M12 4 4.5 12H9v7h6v-7h4.5z" /></svg>,
}
/** Signs the letters of Syntax do not have, or have too small. */
const SET: Record<string, string> = { '∴': '\\therefore', '⊥': '\\perp', '∥': '\\parallel', '∠': '\\angle', '△': '\\triangle', θ: '\\theta', π: '\\pi', '±': '\\pm', '≤': '\\leq', '≥': '\\geq', '≠': '\\neq' }
const FACE: Record<string, string> = { '-': '−', ' ': 'space', sin: 'sin', cos: 'cos', tan: 'tan', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹', numbers: '123', letters: 'abc', signs: '∠ ≤ θ' }
const NAMES: Record<string, string> = {
  fraction: 'Fraction', squared: 'Squared', power: 'Power', root: 'Square root', low: 'Small low letters', left: 'Left', right: 'Right', delete: 'Delete', enter: 'New line', hide: 'Hide the keys', shift: 'Capitals',
  '-': 'Minus', '+': 'Plus', '×': 'Times', '÷': 'Divide', '=': 'Equals', '≠': 'Is not', '<': 'Less than', '>': 'More than', '≤': 'At most', '≥': 'At least', '±': 'Plus or minus', '∴': 'Therefore',
  π: 'Pi', θ: 'Theta', '°': 'Degrees', '△': 'Triangle', '∠': 'Angle', '⊥': 'Is perpendicular to', '∥': 'Is parallel to', '(': 'Open bracket', ')': 'Close bracket', ',': 'Comma', '.': 'Point', ' ': 'Space',
  sin: 'Sine', cos: 'Cosine', tan: 'Tangent', asin: 'Inverse sine', acos: 'Inverse cosine', atan: 'Inverse tangent', numbers: 'Numbers', letters: 'Letters', signs: 'More signs',
}
/** What the keyboard types for it. */
const TYPED: Record<string, string> = { fraction: '/', power: '^', root: 'sqrt', low: '_', '×': '*', '≠': '!=', '≤': '<=', '≥': '>=', π: 'pi', θ: 'theta', sin: 'sin', cos: 'cos', tan: 'tan' }

const DESK = ['fraction', 'squared', 'power', 'root', 'low', '×', '÷', '±', '=', '≠', '≤', '≥', 'π', 'θ', '°', '△', '∠', '⊥', '∥', '∴', 'sin', 'cos', 'tan']
type Page = 'numbers' | 'letters' | 'signs'
const PAGES: Record<Page, string[][]> = {
  numbers: [
    ['fraction', 'squared', 'power', 'root', '(', ')', 'delete'],
    ['7', '8', '9', '÷', 'x', 'y', '='],
    ['4', '5', '6', '×', '±', ',', '∴'],
    ['1', '2', '3', '-', 'left', 'right', 'low'],
    ['letters', 'signs', '0', '.', '+', 'enter', 'hide'],
  ],
  signs: [
    ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'delete'],
    ['<', '>', '≤', '≥', '≠', '=', '%'],
    ['π', 'θ', '°', '△', '∠', '⊥', '∥'],
    ['∴', '±', ',', '!', 'left', 'right', 'low'],
    ['numbers', 'letters', ' ', 'enter', 'hide'],
  ],
  letters: [
    [...'QWERTYUIOP'],
    [...'ASDFGHJKL'],
    ['shift', ...'ZXCVBNM', 'delete'],
    ['numbers', 'low', ' ', '=', 'enter', 'hide'],
  ],
}
/** Keys that may take themselves from under the finger. They wait for the click, or it would land on what comes up in their
 *  place, and in Safari the line would lose the keyboard. */
const waits = (key: string) => key in PAGES || key === 'enter' || key === 'hide'
/** Keys that go on while they are held. */
const HELD = new Set(['delete', 'left', 'right'])

export function MathsPad({ hand, signs = DESK, letters = ['x', 'y'], low, onPress, onTurn, onHide }: {
  hand: boolean
  /** The signs beside a keyboard. */
  signs?: readonly string[]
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
        data-sort={/^[0-9.]$/.test(key) ? 'digit' : letter || /^[a-zA-Z]$/.test(key) ? 'letter' : undefined}
        data-words={typeof face === 'string' && face.length > 2 ? '' : undefined}
        aria-label={name}
        aria-pressed={key === 'low' ? low : key === 'shift' ? capitals : undefined}
        title={hand ? undefined : TYPED[key] ? `${name} (type ${TYPED[key]})` : name}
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
    <div className="sx-tray sx-tray-maths" data-hand={hand || undefined} role="group" aria-label="Maths keys" onMouseDown={event => event.preventDefault()}>
      {(hand ? PAGES[page].map(row => row.map(key => (page !== 'numbers' ? key : key === 'x' ? letters[0]! : key === 'y' ? letters[1]! : key))) : [signs]).map((row, i) => <div key={`${page}${i}`} className="sx-tray-row" data-page={hand ? page : undefined}>{row.map(keyOf)}</div>)}
    </div>
  )
}
