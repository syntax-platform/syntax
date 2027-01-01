// One typed line of maths, typeset as it is typed. A computer's keyboard types into it; a hand uses the pad at the foot.
import katex from 'katex'
import { memo, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type Ref } from 'react'
import { asTyped, cursorFits, type Cursor } from '@syntax-platform/course/parts/keypad/entry'
import { placePressed } from '../keypad/slot'
import { canHold, mathsLatex, mathsWords, onward, pasteMaths, pressMaths, type Row, type Typed } from './maths'
import './maths.css'

export interface LineHandle {
  press(key: string): void
  focus(): void
}

export interface MathsLineProps {
  entry: Row
  /** It is the one being typed in. */
  active: boolean
  /** Small low letters are being typed. */
  low: boolean
  setLow: (low: boolean) => void
  placeholder: string
  handle: Ref<LineHandle>
  onFocus: () => void
  onChange: (entry: Row) => void
  /** Enter: a new line under this one. */
  onEnter: () => void
  /** The cursor went into a fraction, a power or a root, or came out of one. */
  onInside?: (inside: boolean) => void
  /** Delete in an empty line. */
  onEmpty: () => void
  /** The arrow keys, past its top or its foot. */
  onLeave: (way: 1 | -1) => void
}

const trust = (context: { command: string }) => context.command === '\\htmlClass' || context.command === '\\htmlData'
const draw = (latex: string) => katex.renderToString(latex, { throwOnError: false, output: 'html', trust, strict: false, displayMode: false })
/** A line that is only read. */
export function MathsSet({ row }: { row: Row }) {
  const html = useMemo(() => draw(mathsLatex(row) || '\\vphantom{8}'), [row])
  return <span className="sx-maths-set" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

const KEYS: Record<string, string> = { '*': '×', '/': 'fraction', '^': 'power', Backspace: 'delete', ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end' }

export const MathsLine = memo(function MathsLine({ entry, active, low, setLow, placeholder, handle, onFocus, onChange, onEnter, onInside, onEmpty, onLeave }: MathsLineProps) {
  const el = useRef<HTMLDivElement>(null)
  const maths = useRef<HTMLSpanElement>(null)
  const [cursor, setCursor] = useState<Cursor>({ path: [], at: entry.length })
  // An undo may have taken away the place it stood in.
  const at = cursorFits(entry, cursor) ? cursor : { path: [], at: entry.length }
  const typed = useRef<Typed>({ entry, cursor: at })
  typed.current = { entry, cursor: at }

  const set = (next: Typed) => {
    typed.current = next
    setCursor(next.cursor)
    if (next.entry !== entry) onChange(next.entry)
  }
  const press = (pressed: string) => {
    // Delete that is held stops where its own line is empty, and never goes on into the one over it.
    const held = pressed === 'delete-held', key = held ? 'delete' : pressed
    if (held && !typed.current.entry.length) return
    if (key === 'enter') return onEnter()
    if (key === 'next') return typed.current.cursor.path.length ? set(onward(typed.current)) : onEnter()
    if (key === 'low') return setLow(!low)
    if (key === 'delete' && !typed.current.entry.length) return onEmpty()
    const before = typed.current
    const next = pressMaths(before, key, low)
    if ((key === 'up' || key === 'down') && next === before) return onLeave(key === 'up' ? -1 : 1)
    // A sign or a space ends the small letters.
    if (low && !/^[0-9a-zA-Z]$/.test(key) && key !== 'delete') setLow(false)
    if (next !== before) set(next)
  }
  useImperativeHandle(handle, () => ({
    press(key) {
      press(key)
      if (key !== 'enter' && key !== 'next') el.current?.focus({ preventScroll: true })
    },
    focus: () => el.current?.focus({ preventScroll: true }),
  }))

  const inside = at.path.length > 0
  const tellInside = useRef(onInside)
  tellInside.current = onInside
  useEffect(() => { if (active) tellInside.current?.(inside) }, [active, inside])

  const html = useMemo(() => draw(mathsLatex(entry, active ? at : null, low) || '\\vphantom{8}'), [entry, active, at.path.join('.'), at.at, low]) // eslint-disable-line react-hooks/exhaustive-deps

  // A long line scrolls inside itself, with the cursor in sight.
  useLayoutEffect(() => {
    const box = el.current, caret = active && maths.current?.querySelector('.sx-caret')
    if (!box || !caret || box.scrollWidth <= box.clientWidth) return
    const c = caret.getBoundingClientRect(), r = box.getBoundingClientRect()
    if (c.right > r.right - 16) box.scrollLeft += c.right - r.right + 40
    else if (c.left < r.left + 16) box.scrollLeft -= r.left - c.left + 40
  }, [html, active])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || (event.altKey && event.key.length > 1)) return
    const { key } = event
    let name: string | null = KEYS[key] ?? null
    if (key === 'Enter') name = 'enter'
    else if (key === 'ArrowUp' || key === 'ArrowDown') name = key === 'ArrowUp' ? 'up' : 'down'
    else if (key === '_') name = 'low'
    else if (!name && canHold(key)) name = key
    if (key === 'Delete') {
      event.preventDefault()
      const next = pressMaths(typed.current, 'right')
      if (next.cursor !== typed.current.cursor) set(pressMaths(next, 'delete'))
      return
    }
    if (!name) return
    event.preventDefault()
    press(name === 'delete' && event.repeat ? 'delete-held' : name)
  }
  const onPaste = (event: ClipboardEvent) => {
    event.preventDefault()
    set(pasteMaths(typed.current, event.clipboardData.getData('text')))
  }
  // Copying is of the whole line: there is nothing else it could mean.
  useEffect(() => {
    if (!active) return
    const onCopy = (event: globalThis.ClipboardEvent) => {
      if (document.activeElement !== el.current || !typed.current.entry.length) return
      event.preventDefault()
      event.clipboardData?.setData('text/plain', asTyped(typed.current.entry))
    }
    document.addEventListener('copy', onCopy)
    return () => document.removeEventListener('copy', onCopy)
  }, [active])

  return (
    <div
      ref={el}
      className="sx-maths-line"
      data-active={active || undefined}
      data-lined=""
      data-testid="maths-line"
      role="textbox"
      tabIndex={0}
      aria-label={`Maths${low ? ', small low letters' : ''}: ${mathsWords(entry) || 'empty'}`}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onPointerDown={event => {
        if (event.pointerType === 'mouse' && event.button) return
        const place = maths.current && placePressed(maths.current, event.clientX, event.clientY)
        setCursor(place ?? { path: [], at: entry.length })
      }}
    >
      <span ref={maths} className="sx-maths-set" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      {!entry.length && <span className="sx-maths-hint" aria-hidden="true">{placeholder}</span>}
    </div>
  )
})
