// Type an answer on a keypad: how it is drawn. The rules are in declaration.ts; nothing here decides
// anything. Every way of working ends in one of the lesson type's four actions.
//
// Three ways in, all the same underneath:
//   pointer or finger  press the keys; press the slot to put the cursor nearest the press, or into
//                      an empty box.
//   keyboard           the slot is one stop: type into it on a physical keyboard (digits, the
//                      letters of the answer, + - * : ( ) . and / for a fraction, ^ for a power),
//                      s, c, t and p for sine, cosine, tangent and pi where the pad has them,
//                      with Backspace, Delete, the arrow keys, Home and End. The keypad is the next
//                      stop: the arrow keys go round it, Enter or Space presses a key.
//   screen reader      the slot says what it holds in words; each key says what it does; each key
//                      press and cursor move is said in a status line.
import katex from 'katex'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { isSettled } from '@syntax-platform/course/parts/core/contract'
import { Cross, Tick } from '../core/Marks'
import { markLetters, Tex } from '../core/Rich'
import { FACES, placePressed } from './slot'
import type { ViewProps } from '../core/view'
import { KEY_WORDS, entryOf, keysOf, padRows, pressKey, roundedLine } from '@syntax-platform/course/parts/keypad/declaration'
import type { KeypadInput, KeypadState } from '@syntax-platform/course/parts/keypad/declaration'
import { FN_WORDS, cursorWords, entryLatex, entryWords, isBox, isFn, placeName, rowAt } from '@syntax-platform/course/parts/keypad/entry'
import type { Box, Cursor } from '@syntax-platform/course/parts/keypad/entry'

type Q = KeypadInput

const MARK_WORDS: Record<string, string> = { none: '', tried: ', already checked and not right', wrong: ', not right', right: ', right', answer: ', the answer' }
const BOX_WORDS: Record<Box['box'], string> = { fraction: 'fraction', power: 'power', root: 'root', ...FN_WORDS }
/** Only our two commands may make HTML: a class for the cursor and the empty boxes, and a place on each item. */
const trust = (context: { command: string }) => context.command === '\\htmlClass' || context.command === '\\htmlData'

/** What does something of its own with a key. */
const OWN_KEYS = 'a[href], button, input, textarea, select, [contenteditable="true"], [role="textbox"], [role="dialog"], [role="menu"]'

/** Keys on a physical keyboard, by the key a keypad would press. */
const TYPED_KEY: Record<string, string> = { '+': 'plus', '-': 'minus', '*': 'times', ':': 'divide', '÷': 'divide', '×': 'times', '/': 'fraction', '^': 'power', '(': 'open', ')': 'close', '.': '.', ',': '.' }

/** The first letter of a key that is a word. The letters after it are typed too, and do nothing. */
const WORD_KEY: Record<string, string> = { s: 'sin', c: 'cos', t: 'tan', p: 'pi' }

const SIGN_FACES: Record<string, string> = { plus: '+', minus: '−', times: '×', divide: '÷', open: '(', close: ')', '.': '.' }
/** An answer this short is typed over again, not mended in its middle. */
const SHORT = 3

interface Laid { head: string[]; signs: string[][]; digits: string[][]; side: string[] }
const BOXES = ['fraction', 'power', 'root']
/** The keys as they lie. Two rows of five digits, and beside them up to four others: one alone is as tall as both rows,
 *  and of three the last is as wide as two. Where there are boxes to go into and out of, or too many others, the keys that
 *  move and delete stand on top, and the rest get rows of their own over the digits. `low` puts them in one, or beside the digits, but for the key that goes left. */
function layOut(keys: string[], calculator: boolean, low: Work['low']): Laid {
  const head = ['left', 'right', 'delete']
  // A calculator has its four signs beside the digits, which keeps it one row lower.
  if (calculator) {
    const [extra, boxes, ...digits] = padRows('calculator', [], keys.filter(key => key in FN_WORDS || key === 'pi')).slice(0, -1) as [string[], string[], ...string[][]]
    const angles = extra.filter(key => key in FN_WORDS)
    return { head, signs: [angles, [...extra.slice(angles.length), ...boxes]].filter(row => row.length), digits, side: [] }
  }
  const digits = [['1', '2', '3', '4', '5'], ['6', '7', '8', '9', '0']]
  const others = keys.filter(key => !head.includes(key) && !/^[0-9]$/.test(key)).sort((a, b) => placeOf(a) - placeOf(b))
  if (low === 'digits' && others.length <= 4) {
    // Only a box has an inside to go out of.
    const beside = [...others, ...(BOXES.some(box => others.includes(box)) ? ['right'] : []), 'delete'], half = Math.floor(beside.length / 2)
    return { head: [], signs: [], digits: [[...digits[0]!, ...beside.slice(0, half)], [...digits[1]!, ...beside.slice(half)]], side: [] }
  }
  if (low) return { head: [], signs: [[...others, 'right', 'delete']], digits, side: [] }
  const flat = !BOXES.some(box => others.includes(box))
  if (others.length + Number(flat) <= 4) return { head: flat ? [] : head, signs: [], digits, side: [...others, ...(flat ? ['delete'] : [])] }
  const across = others.length <= 7 ? others.length : Math.ceil(others.length / 2)
  return { head, signs: [others.slice(0, across), others.slice(across)].filter(row => row.length), digits, side: [] }
}
/** The two signs that every sum has, then a letter, a point and the fraction. Any other sign comes before them. */
const placeOf = (key: string) => (/^[a-zA-Z]$/.test(key) ? 3 : ['', 'plus', 'minus', '', '.', 'fraction'].indexOf(key))
/** Where a key beside the digits stands: its row, and what it takes of the block. */
const besides = (side: readonly string[], i: number): CSSProperties => {
  const wide = side.length > 2 ? 2 : 1
  if (side.length === 1) return { gridArea: '1 / 6 / 3 / 7' }
  if (side.length === 3 && i === 2) return { gridArea: '2 / 6 / 3 / 8' }
  return { gridArea: `${Math.floor(i / wide) + 1} / ${6 + (i % wide)}` }
}
/** How a key is grouped, for its colour: digits, signs and boxes, or the keys that move and delete. */
const groupOf = (key: string) => (/^[0-9.]$/.test(key) ? 'digit' : key === 'left' || key === 'right' || key === 'delete' ? 'move' : /^[a-zA-Z]$/.test(key) ? 'letter' : 'sign')

type Work = Pick<ViewProps<Q, KeypadState>, 'input' | 'state' | 'standing' | 'act'> & {
  /** What the slot is for, where it is not simply the page's answer: "Find the slope of CM". */
  label?: string
  /** The slot is one of several, and what is typed on the page goes into another. */
  aside?: boolean
  /** For a phone whose picture needs the height: every key but the digits on one row, or in the two rows of the digits
   *  where there are few enough. A tap in the slot goes back. */
  low?: 'row' | 'digits' | false
  /** The keys that are shown, where not all that the page takes are of use here. */
  shows?: readonly string[]
}

/** The slot and its keys, for a page that puts them in places of its own. */
export function useKeypad({ input: q, state, standing, act, label = 'Your answer', aside = false, low = false, shows }: Work) {
  const locked = isSettled(standing) || standing === 'checking'
  // Once a verdict is on the page, the player says it. The last key is no longer news.
  const judged = standing !== 'working'
  const entry = entryOf(state)
  const mark = standing === 'right' ? 'right' : standing === 'wrong-retry' || standing === 'wrong-final' ? 'wrong' : standing === 'shown' ? 'answer' : entry.at === 'tried' ? 'tried' : 'none'
  const pad = useMemo(() => layOut(keysOf(q).filter(key => !shows || shows.includes(key)), q.worked.pad === 'calculator', low), [q, low, shows])
  const about = roundedLine(q, state), aboutId = useId()
  /** The rows as the arrow keys go through them. */
  const rows = useMemo(() => {
    const wide = pad.side.length > 2 ? 2 : 1
    return [pad.head, ...pad.signs, ...pad.digits.map((row, i) => [...row, ...pad.side.slice(i * wide, (i + 1) * wide)])].filter(row => row.length)
  }, [pad])

  const [said, setSaid] = useState({ text: '', turn: 0 })
  const say = (text: string) => setSaid(s => ({ text, turn: s.turn + 1 }))
  const [focusKey, setFocusKey] = useState('1')
  const slot = useRef<HTMLDivElement>(null)
  // A short answer that was wrong stands as if selected: the first key typed takes its place, before Try Again and after it,
  // and an arrow or a press goes into it.
  const [was, setWas] = useState({ standing, entry: state.entry })
  const [chosen, setChosen] = useState(false)
  if (was.standing !== standing) {
    setWas({ standing, entry: state.entry })
    setChosen(was.standing === 'wrong-retry' && standing === 'working' && was.entry === state.entry && state.entry.length <= SHORT)
  }
  const maths = useRef<HTMLSpanElement>(null)
  const keyEls = useRef(new Map<string, HTMLButtonElement>())

  // The drawing: the cursor is shown while the learner is at work, wherever the keyboard is.
  const html = useMemo(() => {
    const latex = entryLatex(state.entry, { cursor: locked || judged ? null : state.cursor, places: !locked })
    return markLetters(katex.renderToString(latex || '\\htmlClass{sx-caret}{\\vphantom{8}}', { throwOnError: false, output: 'html', trust, strict: false }))
  }, [state.entry, state.cursor, locked, judged])

  // Keep the cursor in sight in a long entry, and shrink an entry that is taller than the slot.
  useLayoutEffect(() => {
    const box = slot.current
    const inner = maths.current
    if (!box || !inner) return
    inner.style.transform = ''
    const room = box.clientHeight - 12
    const tall = inner.scrollHeight
    if (tall > room) inner.style.transform = `scale(${room / tall})`
    const caret = inner.querySelector<HTMLElement>('.sx-caret')
    const scroller = box.querySelector<HTMLElement>('.sx-keypad-slot-scroll')
    // The slot grows with what is in it, so only an entry wider than the page scrolls.
    if (scroller && inner.offsetWidth <= scroller.clientWidth + 1) scroller.scrollLeft = 0
    else if (caret && scroller) {
      const c = caret.getBoundingClientRect()
      const s = scroller.getBoundingClientRect()
      if (c.right > s.right - 8) scroller.scrollLeft += c.right - s.right + 24
      else if (c.left < s.left + 8) scroller.scrollLeft -= s.left - c.left + 24
    }
  })

  // ---- Pressing a key ------------------------------------------------------------------------

  /** What a key press did, in words, worked out from the state before and after. */
  function describe(key: string): string {
    const after = pressKey(state, key)
    const row = rowAt(state.entry, state.cursor.path)
    const before = row[state.cursor.at - 1]
    switch (key) {
      case 'fraction': return `Fraction. Cursor ${cursorWords(after)}.`
      case 'power': return `Power. Cursor ${cursorWords(after)}.`
      case 'root': return `Square root. Cursor ${cursorWords(after)}.`
      case 'left': case 'right': return `Cursor ${cursorWords(after)}.`
      case 'delete': {
        if (after === state || (after.entry === state.entry && placeName(after.cursor) === placeName(state.cursor))) return 'Nothing to delete here.'
        if (after.entry === state.entry) return `Cursor ${cursorWords(after)}.`
        if (isBox(before)) return `Deleted the empty ${BOX_WORDS[before.box]}.`
        if (before !== undefined) return `Deleted ${entryWords([before])}.`
        return `Deleted the empty box. Cursor ${cursorWords(after)}.`
      }
      default: return KEY_WORDS[key] ?? key
    }
  }

  const press = (key: string) => {
    if (locked || !key) return
    const old = chosen || (standing === 'wrong-retry' && state.entry.length <= SHORT)
    const words = old && key === 'delete' ? 'The old answer is gone.' : describe(key)
    setChosen(false)
    if (old && key !== 'left' && key !== 'right') act({ action: 'clear' })
    if (!old || key !== 'delete') act({ action: 'press', key })
    say(words)
  }
  const moveTo = (c: Cursor, words?: string) => {
    if (locked) return
    act({ action: 'cursor', to: placeName(c) })
    if (words) say(words)
  }

  // ---- The slot ------------------------------------------------------------------------------

  /** A press on the drawing: the cursor goes to the nearest place, or into the empty box pressed. */
  const onSlotPointer = (e: React.PointerEvent) => {
    if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return
    setChosen(false)
    const inner = maths.current
    if (!inner) return
    // After Try Again a press on the old answer goes to its end, so that delete takes it away. The arrows still go inside.
    if (mark === 'tried' && state.entry.length <= SHORT) return moveTo({ path: [], at: state.entry.length })
    const c = placePressed(inner, e.clientX, e.clientY)
    if (!c) return moveTo({ path: [], at: state.entry.length })
    act({ action: 'cursor', to: placeName(c) })
    say(`Cursor ${cursorWords({ entry: state.entry, cursor: c })}.`)
  }

  /** Typing on a physical keyboard, into the slot or while on a key of the pad. */
  const onType = (e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'preventDefault'>, onPad: boolean) => {
    if (locked || e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key
    let key: string | null = null
    const word = q.worked.extra && WORD_KEY[k.toLowerCase()], row = rowAt(state.entry, state.cursor.path), last = state.cursor.path.at(-2)
    const around = last === undefined ? undefined : rowAt(state.entry, state.cursor.path.slice(0, -2))[last]
    // "sin(35)" typed out: the box is there from its first letter, so the rest of the word and its bracket are already said.
    if (!onPad && q.worked.extra && isFn(around)) {
      if (!row.length && (k === '(' || around.box.includes(k.toLowerCase()))) return e.preventDefault()
      if (k === ')' && state.cursor.at === row.length && row.filter(item => item === '(').length <= row.filter(item => item === ')').length) { e.preventDefault(); return press('right') }
    }
    if (!onPad && q.worked.extra?.includes('pi') && k === 'i' && row[state.cursor.at - 1] === 'π') return e.preventDefault()
    if (/^[0-9]$/.test(k)) key = k
    else if (TYPED_KEY[k]) key = TYPED_KEY[k]!
    else if (word && q.worked.extra!.includes(word)) key = word
    else if (/^[a-zA-Z]$/.test(k)) {
      if (q.worked.letters.includes(k)) key = k
      else if (!onPad) {
        e.preventDefault()
        say(q.worked.letters.length ? `This keypad has no ${k}. Its ${q.worked.letters.length === 1 ? 'letter is' : 'letters are'} ${q.worked.letters.join(', ')}.` : `This answer is a number. It has no letters.`)
        return
      }
    } else if (!onPad && k === 'Backspace') key = 'delete'
    else if (!onPad && (k === 'ArrowLeft' || k === 'ArrowRight')) key = k === 'ArrowLeft' ? 'left' : 'right'
    if (key) {
      e.preventDefault()
      if (!keysOf(q).includes(key)) {
        say(`This keypad has no ${KEY_WORDS[key] ?? key} key.`)
        return
      }
      if (onPad) slot.current?.focus()
      press(key)
      return
    }
    if (onPad) return
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault()
      act({ action: 'cursor', to: k === 'ArrowUp' ? 'up' : 'down' })
    } else if (k === 'Home' || k === 'End') {
      e.preventDefault()
      act({ action: 'cursor', to: k === 'Home' ? 'start' : 'end' })
    } else if (k === 'Delete') {
      e.preventDefault()
      const row = rowAt(state.entry, state.cursor.path)
      const next = row[state.cursor.at]
      // Delete takes what is after the cursor: one step right, then the delete key. A box that
      // still holds something is gone into, not deleted.
      if (next === undefined && !state.cursor.path.length) return say('Nothing to delete here.')
      act({ action: 'press', key: 'right' })
      if (next !== undefined && (!isBox(next) || next.rows.every(r => !r.length))) act({ action: 'press', key: 'delete' })
    }
  }

  // Whatever is typed on the page goes into the slot, also while the keyboard stands on nothing or on the lesson's button.
  const typed = useRef(onType)
  typed.current = onType
  const off = useRef(aside)
  off.current = aside
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const at = event.target
      if (off.current || event.defaultPrevented || !/^(?:[^ ]|Backspace|Arrow(?:Left|Right))$/.test(event.key) || slot.current?.closest('[aria-hidden=true], [inert]')) return
      // Safari gives the keyboard to whatever stands behind a button that is clicked.
      if (at instanceof Element && at.closest(OWN_KEYS) && !at.matches('[data-testid="lesson-action"]')) return
      typed.current(event, false)
      if (event.defaultPrevented) slot.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  // ---- The keypad, one stop for the keyboard ---------------------------------------------------

  const onPadKey = (e: React.KeyboardEvent, key: string) => {
    const at = rows.findIndex(r => r.includes(key))
    const col = rows[at]!.indexOf(key)
    let to: string | undefined
    const pick = (r: number, c: number) => {
      const row = rows[Math.max(0, Math.min(rows.length - 1, r))]!
      const filled = row.map((k, i) => ({ k, i })).filter(x => x.k)
      return filled.reduce((a, b) => (Math.abs(b.i - c) < Math.abs(a.i - c) ? b : a)).k
    }
    if (e.key === 'ArrowRight') to = rows[at]!.slice(col + 1).find(Boolean) ?? rows[at + 1]?.find(Boolean)
    else if (e.key === 'ArrowLeft') to = [...rows[at]!.slice(0, col)].reverse().find(Boolean) ?? [...(rows[at - 1] ?? [])].reverse().find(Boolean)
    else if (e.key === 'ArrowDown') to = at < rows.length - 1 ? pick(at + 1, col) : undefined
    else if (e.key === 'ArrowUp') to = at > 0 ? pick(at - 1, col) : undefined
    else if (e.key === 'Home') to = rows[0]!.find(Boolean)
    else if (e.key === 'End') to = [...rows[rows.length - 1]!].reverse().find(Boolean)
    else return onType(e, true)
    e.preventDefault()
    if (to) {
      setFocusKey(to)
      keyEls.current.get(to)?.focus()
    }
  }

  const words = entryWords(state.entry)
  const faceOf = (key: string) => FACES[key] ?? (key === 'pi' ? <span className="sx-pad-key-sign">π</span> : key in FN_WORDS ? <span className="sx-pad-key-word">{key.slice(-3)}{key.length > 3 && <sup>−1</sup>}</span> : null) ?? (SIGN_FACES[key] !== undefined ? <span className="sx-pad-key-sign">{SIGN_FACES[key]}</span> : /^[a-zA-Z]$/.test(key) ? <Tex latex={key} /> : key)

  const keyOf = (key: string, style?: CSSProperties) => (
    <button
      type="button"
      className="sx-pad-key"
      key={key}
      ref={el => { if (el) keyEls.current.set(key, el); else keyEls.current.delete(key) }}
      data-press={key}
      style={style}
      data-sort={groupOf(key)}
      disabled={locked}
      tabIndex={key === focusKey ? 0 : -1}
      aria-label={KEY_WORDS[key] ?? key}
      // A press with the mouse or a finger leaves the keyboard where it was, so the slot keeps it.
      onMouseDown={e => e.preventDefault()}
      onFocus={() => setFocusKey(key)}
      onClick={() => press(key)}
      onKeyDown={e => onPadKey(e, key)}
      >
      {faceOf(key)}
    </button>
  )

  /** Typeset maths with a cursor. It is a text box to a screen reader, named by what it holds in words. */
  const slotBox = (
    <div
      ref={slot}
      className="sx-keypad-slot"
      data-chosen={chosen || undefined}
      role="textbox"
      tabIndex={0}
      // Its name is what it holds, read in words, so it is heard on arriving and after each change.
      aria-label={`${label}${MARK_WORDS[mark]}: ${words || 'empty'}.`}
      aria-describedby={about ? aboutId : undefined}
      aria-readonly={locked || undefined}
      onKeyDown={e => onType(e, false)}
      onPointerDown={onSlotPointer}
    >
      <span className="sx-keypad-slot-scroll">
        <span ref={maths} className="sx-keypad-slot-maths" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      </span>
      {/* Right and wrong are never told by colour alone. */}
      {(mark === 'right' || mark === 'answer' || mark === 'wrong') && <span className="sx-keypad-slot-mark" aria-hidden="true">{mark === 'wrong' ? <Cross /> : <Tick />}</span>}
    </div>
  )
  const keys = (
    <div className="sx-pad" role="group" aria-label="Keypad">
      {[...(pad.head.length ? [pad.head] : []), ...pad.signs].map((row, r) => <div key={r} className="sx-pad-row" data-head={row === pad.head || undefined}>{row.map(key => keyOf(key))}</div>)}
      <div className="sx-pad-block" style={{ '--across': Math.max(...pad.digits.map(row => row.length)) + (pad.side.length > 2 ? 2 : pad.side.length ? 1 : 0) } as CSSProperties}>
        {pad.digits.flatMap((row, r) => row.map((key, i) => keyOf(key, r === 0 && i === row.length - 1 && row.length < pad.digits[1]!.length ? { gridColumn: 'span 2' } : undefined)))}
        {pad.side.map((key, i) => keyOf(key, besides(pad.side, i)))}
      </div>
    </div>
  )
  /** What just happened, said to a screen reader. A turn that repeats the same words is still said. */
  const status = <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true" data-said="">{judged ? '' : `${said.text}${said.turn % 2 ? '\u00a0' : ''}`}</p>
  return { box: slotBox, keys, status, mark, about, aboutId, focus: () => slot.current?.focus({ preventScroll: true }) }
}

export function KeypadView(props: ViewProps<Q, KeypadState>) {
  const { input: q } = props
  const { box, keys, status, mark, about, aboutId } = useKeypad(props)
  return (
    <div className="sx-keypad" role="group" aria-label="Type your answer" data-mark={mark} data-pad={q.worked.pad}>
      <div className="sx-answer-line">
        {q.before && <span className="sx-answer-side"><Tex latex={q.before} /></span>}
        {box}
        {q.after && <span className="sx-answer-side"><Tex latex={q.after} /></span>}
        {about !== null && <span className="sx-answer-about" id={aboutId}>{about}</span>}
      </div>
      {keys}
      {status}
    </div>
  )
}
