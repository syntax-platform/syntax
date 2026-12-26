// Type an answer on a keypad: how it is drawn. The rules are in declaration.ts; nothing here decides
// anything. Every way of working ends in one of the kind's four actions.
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
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX } from 'react'
import { isSettled } from '@syntax-platform/course/parts/core/contract'
import { Cross, Tick } from '../core/Marks'
import { markLetters, Tex } from '../core/Rich'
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

/** Keys on a physical keyboard, by the key a keypad would press. */
const TYPED_KEY: Record<string, string> = { '+': 'plus', '-': 'minus', '*': 'times', ':': 'divide', '÷': 'divide', '×': 'times', '/': 'fraction', '^': 'power', '(': 'open', ')': 'close', '.': '.', ',': '.' }

/** The first letter of a key that is a word. The letters after it are typed too, and do nothing. */
const WORD_KEY: Record<string, string> = { s: 'sin', c: 'cos', t: 'tan', p: 'pi' }

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
/** The drawn faces of the keys that are not a character. */
const FACES: Record<string, JSX.Element> = {
  fraction: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><path d="M5 14h18" {...S} strokeWidth={2.2} /><rect x="9.5" y="2.5" width="9" height="8" rx="2" fill="currentColor" /><rect x="9.5" y="17.5" width="9" height="8" rx="2" {...S} /></svg>,
  power: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><rect x="4" y="10.5" width="13" height="13" rx="2.5" {...S} /><rect x="19" y="3.5" width="7" height="7" rx="1.8" fill="currentColor" /></svg>,
  root: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><path d="M2.5 15.5h3l3.6 8L13.5 4.5H26" {...S} strokeWidth={2.2} /><rect x="15.5" y="10" width="9" height="11" rx="2" fill="currentColor" /></svg>,
  left: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" {...S} strokeWidth={2} /></svg>,
  right: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m9.5 6 6 6-6 6" {...S} strokeWidth={2} /></svg>,
  delete: <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5h11a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H9l-6.5-7z" {...S} /><path d="m11.5 9.5 5 5m0-5-5 5" {...S} /></svg>,
}
const SIGN_FACES: Record<string, string> = { plus: '+', minus: '−', times: '×', divide: '÷', open: '(', close: ')', '.': '.' }
/** An answer this short is typed over again, not mended in its middle. */
const SHORT = 3

interface Laid { head: string[]; signs: string[][]; digits: string[][]; side: string[] }
const BOXES = ['fraction', 'power', 'root']
/** The keys as they lie. Two rows of five digits, and beside them up to four others: one alone is as tall as both rows,
 *  and of three the last is as wide as two. Where there are boxes to go into and out of, or too many others, the keys that
 *  move and delete stand on top, and the rest get rows of their own over the digits. */
function layOut(keys: string[], calculator: boolean): Laid {
  const head = ['left', 'right', 'delete']
  // A calculator has its four signs beside the digits, which keeps it one row lower.
  if (calculator) {
    const [extra, boxes, ...digits] = padRows('calculator', [], keys.filter(key => key in FN_WORDS || key === 'pi')).slice(0, -1) as [string[], string[], ...string[][]]
    const angles = extra.filter(key => key in FN_WORDS)
    return { head, signs: [angles, [...extra.slice(angles.length), ...boxes]].filter(row => row.length), digits, side: [] }
  }
  const digits = [['1', '2', '3', '4', '5'], ['6', '7', '8', '9', '0']]
  const others = keys.filter(key => !head.includes(key) && !/^[0-9]$/.test(key)).sort((a, b) => placeOf(a) - placeOf(b))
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

export function KeypadView({ input: q, state, standing, act }: ViewProps<Q, KeypadState>) {
  const locked = isSettled(standing) || standing === 'checking'
  // Once a verdict is on the page, the player says it. The last key is no longer news.
  const judged = standing !== 'working'
  const entry = entryOf(state)
  const mark = standing === 'right' ? 'right' : standing === 'wrong-retry' || standing === 'wrong-final' ? 'wrong' : standing === 'shown' ? 'answer' : entry.at === 'tried' ? 'tried' : 'none'
  const pad = useMemo(() => layOut(keysOf(q), q.worked.pad === 'calculator'), [q])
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
    const x = e.clientX
    const y = e.clientY
    const hole = [...inner.querySelectorAll<HTMLElement>('[data-row]')].find(el => { const r = el.getBoundingClientRect(); return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4 })
    if (hole) {
      const numbers = hole.dataset.row!.split('.').map(Number)
      const c = { path: numbers, at: 0 }
      act({ action: 'cursor', to: placeName(c) })
      say(`Cursor ${cursorWords({ entry: state.entry, cursor: c })}.`)
      return
    }
    // The smallest item under the press, or the nearest one beside it.
    let best: { el: HTMLElement; r: DOMRect; area: number; far: number } | null = null
    for (const el of inner.querySelectorAll<HTMLElement>('[data-place]')) {
      const r = el.getBoundingClientRect()
      const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
      const far = inside ? 0 : Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
      const area = r.width * r.height
      if (!best || far < best.far || (far === best.far && area < best.area)) best = { el, r, area, far }
    }
    if (!best) {
      moveTo({ path: [], at: state.entry.length })
      return
    }
    const numbers = best.el.dataset.place!.split('.').map(Number)
    const k = numbers[numbers.length - 1]!
    const c = { path: numbers.slice(0, -1), at: x < best.r.left + best.r.width / 2 ? k : k + 1 }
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
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const at = event.target
      if (event.defaultPrevented || !/^(?:[^ ]|Backspace|Arrow(?:Left|Right))$/.test(event.key) || slot.current?.closest('[aria-hidden=true], [inert]')) return
      if (at !== document.body && !(at instanceof Element && at.matches('[data-testid="lesson-action"]'))) return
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

  return (
    <div className="sx-keypad" role="group" aria-label="Type your answer" data-mark={mark} data-pad={q.worked.pad}>
      <div className="sx-answer-line">
        {q.before && <span className="sx-answer-side"><Tex latex={q.before} /></span>}
        {/* The slot: typeset maths with a cursor. It is a text box to a screen reader, named by what it holds in words. */}
        <div
          ref={slot}
          className="sx-keypad-slot"
          data-chosen={chosen || undefined}
          role="textbox"
          tabIndex={0}
          // Its name is what it holds, read in words, so it is heard on arriving and after each change.
          aria-label={`Your answer${MARK_WORDS[mark]}: ${words || 'empty'}.`}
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
        {q.after && <span className="sx-answer-side"><Tex latex={q.after} /></span>}
        {about !== null && <span className="sx-answer-about" id={aboutId}>{about}</span>}
      </div>

      <div className="sx-pad" role="group" aria-label="Keypad">
        {[...(pad.head.length ? [pad.head] : []), ...pad.signs].map((row, r) => <div key={r} className="sx-pad-row" data-head={row === pad.head || undefined}>{row.map(key => keyOf(key))}</div>)}
        <div className="sx-pad-block" style={{ '--across': Math.max(...pad.digits.map(row => row.length)) + (pad.side.length > 2 ? 2 : pad.side.length ? 1 : 0) } as CSSProperties}>
          {pad.digits.flat().map(key => keyOf(key))}
          {pad.side.map((key, i) => keyOf(key, besides(pad.side, i)))}
        </div>
      </div>

      {/* What just happened, said to a screen reader. A turn that repeats the same words is still said. */}
      <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true" data-said="">{judged ? '' : `${said.text}${said.turn % 2 ? ' ' : ''}`}</p>
    </div>
  )
}
