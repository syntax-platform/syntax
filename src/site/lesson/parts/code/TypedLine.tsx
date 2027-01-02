// What the learner says a program prints. A number goes in with the keys of every other number, and words are typed.
import { useEffect, useMemo, useRef, useState } from 'react'
import { isNumber } from '@syntax-platform/course'
import type { ActionCall, Standing } from '@syntax-platform/course/parts/core/contract'
import { asTyped } from '@syntax-platform/course/parts/keypad/entry'
import { Cross, Tick } from '../core/Marks'
import { keypadEntry, type KeypadState } from '../keypad'
import { useKeypad } from '../keypad/KeypadView'

interface Props {
  /** What it really prints, which says only what it is typed with. */
  prints: string
  typed: string
  /** What was typed before and was wrong. */
  missed?: string
  standing: Standing
  onType(typed: string): void
}

const LABEL = 'What it prints'
const PAD = { prompt: '', sameAs: '', form: 'number', mistakes: [], worked: { target: ['0'], shown: ['0'], letters: [], pad: 'numbers', keys: [...'1234567890', 'minus', '.', 'left', 'right', 'delete'] } } as unknown as Parameters<typeof useKeypad>[0]['input']

export function TypedLine(props: Props) {
  return isNumber(props.prints) ? <NumberLine {...props} /> : <WordLine {...props} />
}

function NumberLine({ typed, missed, standing, onType }: Props) {
  const [at, setAt] = useState(typed.length)
  // The slot knows an answer that was not touched by its being the same one.
  const entry = useMemo(() => [...typed], [typed])
  const state: KeypadState = { entry, cursor: { path: [], at: Math.min(at, entry.length) }, tried: missed === undefined ? [] : [missed] }
  // One press can be two moves, the second on what the first left.
  const latest = useRef(state)
  latest.current = state
  const act = (call: ActionCall) => {
    const next = keypadEntry.act(PAD, latest.current, call)
    if (!next.ok) return
    const was = asTyped(latest.current.entry), now = asTyped(next.value.entry)
    latest.current = next.value
    setAt(next.value.cursor.at)
    if (now !== was) onType(now)
  }
  const { box, keys, status, mark } = useKeypad({ input: PAD, state, standing, act, label: LABEL })
  return (
    <div className="sx-keypad" role="group" aria-label="Type your answer" data-mark={mark} data-pad="numbers">
      <div className="sx-answer-line">{box}</div>
      {keys}
      {status}
    </div>
  )
}

const MARKS: Partial<Record<Standing, string>> = { right: 'right', shown: 'answer', 'wrong-retry': 'wrong', 'wrong-final': 'wrong' }
const WRITES = 'a[href], button, input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]'

function WordLine({ typed, missed, standing, onType }: Props) {
  const line = useRef<HTMLInputElement>(null)
  const mark = MARKS[standing] ?? (typed && typed === missed ? 'tried' : 'none')
  const closed = standing === 'right' || standing === 'shown' || standing === 'checking'
  // Whatever is typed on the page goes into the line.
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const at = event.target
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !/^[^ ]$/.test(event.key) || line.current?.closest('[aria-hidden=true], [inert]')) return
      if (at instanceof Element && at.closest(WRITES) && !at.matches('[data-testid="lesson-action"]')) return
      line.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])
  return (
    <div className="sx-keypad" data-mark={mark}>
      <div className="sx-typed-line">
        <input ref={line} className="sx-keypad-slot" value={typed} readOnly={closed} maxLength={60} data-testid="typed-line" data-leaves-enter=""
          aria-label={`${LABEL}${mark === 'wrong' || mark === 'tried' ? ', not right' : mark === 'right' ? ', right' : mark === 'answer' ? ', the answer' : ''}`}
          placeholder="Type what it prints" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" onChange={event => onType(event.target.value)} />
        {mark === 'right' || mark === 'answer' || mark === 'wrong' ? <span className="sx-keypad-slot-mark" aria-hidden="true">{mark === 'wrong' ? <Cross /> : <Tick />}</span> : null}
      </div>
    </div>
  )
}
