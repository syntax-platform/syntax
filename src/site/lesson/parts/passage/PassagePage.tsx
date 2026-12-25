// A long text read in short pages: Next is the lesson's own button, Back is under the words, and the arrow keys and a
// swipe do the same. Where the reader is goes into the lesson's own save, as the piece the page starts with.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type TouchEvent } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { readPassage, type PassageAnswer, type PassageInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { PassageHead, PassageText } from './PassageText'
import { showPieces, usePages } from './usePages'
import './passage.css'

const FAR = 48
const OVER = '[role="menu"], [role="dialog"], input, textarea, [contenteditable="true"]'

export function PassagePage({ input, context }: { input: PassageInput; context: PageContext }) {
  const passage = useMemo(() => readPassage(input.text, input.form), [input])
  const root = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  const cut = usePages(passage, root, words, foot)
  const starts = cut?.starts ?? [0]
  const place = (context.answer.value as PassageAnswer | undefined)?.at ?? 0
  const at = Math.max(0, starts.filter(start => start <= place).length - 1)
  const many = starts.length > 1
  const last = at === starts.length - 1

  const from = starts[at]!
  const to = starts[at + 1] ?? passage.pieces.length
  /** Which way the words come in, and from how far when a finger brought them. */
  const came = useRef<{ way: number; focus: boolean } | null>(null)
  useLayoutEffect(() => {
    const text = words.current
    if (!text || !cut) return
    showPieces(text, passage, from, to)
    text.style.transform = ''
    const turn = came.current
    came.current = null
    if (!turn) return
    const stage = root.current?.closest('.sx-lesson-stage')
    if (stage) stage.scrollTop = 0
    if (turn.focus) text.focus({ preventScroll: true })
    text.animate?.(
      prefersReducedMotion() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${turn.way * 20}px)` }, { opacity: 1, transform: 'none' }],
      { duration: prefersReducedMotion() ? 100 : 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }, [passage, cut, from, to])

  /** The keyboard goes to the words, so Enter is Next again. A key pressed on Back stays there, to go back further. */
  const turn = useCallback((way: 1 | -1, stay = false) => {
    const start = starts[at + way]
    if (start === undefined) return false
    came.current = { way, focus: !stay || starts[at + way * 2] === undefined }
    context.setAnswer({ value: { at: start }, evaluation: 'unsubmitted' })
    return true
  }, [starts, at, context])

  /** One sentence taller than the screen is read by scrolling, and Next goes down it before it goes on. */
  const next = () => {
    const stage = root.current?.closest('.sx-lesson-stage')
    const under = stage ? stage.scrollHeight - stage.clientHeight - stage.scrollTop : 0
    if (stage && under > 24) stage.scrollBy({ top: Math.min(under, stage.clientHeight * 0.85), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    else turn(1)
  }
  const now = useRef({ turn, next })
  now.current = { turn, next }

  // The lesson's button says Next Page until the last one, and then what it always says.
  const { onTurn } = context
  const more = many && !last
  useLayoutEffect(() => {
    onTurn?.(more ? { label: 'Next Page', press: () => now.current.next() } : null)
    return () => onTurn?.(null)
  }, [onTurn, more])

  useEffect(() => {
    if (!onTurn) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const way = event.key === 'ArrowRight' || event.key === 'PageDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'PageUp' ? -1 : 0
      // Several lessons can stand side by side in Create, and a key is for the one it is pressed in.
      const player = root.current?.closest('.sx-player')
      if (player && !player.contains(event.target as Node)) return
      if (!way || document.querySelector('[role="menu"], [role="dialog"]') || (event.target instanceof Element && event.target.closest(OVER))) return
      if (way === 1 ? (now.current.next(), true) : now.current.turn(-1)) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onTurn])

  // The words follow a finger that goes sideways. Down is left to the page.
  const finger = useRef<{ x: number; y: number; dx: number; sideways: boolean | null } | null>(null)
  const down = (event: TouchEvent) => {
    const touch = event.touches[0]!
    finger.current = many && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, dx: 0, sideways: null } : null
  }
  const move = (event: TouchEvent) => {
    const held = finger.current
    const touch = event.touches[0]!
    if (!held || held.sideways === false) return
    const dx = touch.clientX - held.x
    held.sideways ??= Math.hypot(dx, touch.clientY - held.y) < 8 ? null : Math.abs(dx) > Math.abs(touch.clientY - held.y) * 1.3
    if (!held.sideways) return
    held.dx = dx
    const stuck = dx < 0 ? last : at === 0
    if (words.current) words.current.style.transform = `translateX(${stuck ? dx / 6 : dx / 1.6}px)`
  }
  const up = () => {
    const held = finger.current
    finger.current = null
    if (!held?.sideways) return
    if (Math.abs(held.dx) >= FAR && turn(held.dx < 0 ? 1 : -1)) return
    const text = words.current
    if (!text) return
    const from = text.style.transform
    text.style.transform = ''
    if (!prefersReducedMotion()) text.animate?.([{ transform: from }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }

  return (
    <div ref={root} className="sx-passage" data-form={passage.form} data-many={many || undefined} data-testid="page-passage">
      <span data-letter="" className="sx-passage-letter" aria-hidden="true">m</span>
      <div
        ref={words}
        className="sx-passage-text"
        style={many ? { minHeight: cut!.room } : undefined}
        role="group"
        aria-label={many ? `Page ${at + 1} of ${starts.length}` : 'Passage'}
        tabIndex={-1}
        onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up}
      >
        <PassageHead input={input} />
        <PassageText passage={passage} />
      </div>
      <div ref={foot} className="sx-passage-foot" hidden={!many && !!cut}>
        <button type="button" className="sx-key-tool" aria-disabled={at === 0} data-testid="passage-back" onClick={event => turn(-1, event.detail === 0)}>
          <span><ArrowLeft strokeWidth={2.4} aria-hidden="true" />Back</span>
        </button>
        <p className="sx-passage-count" role="status" data-testid="passage-count"><span className="sx-sr-only">Page </span>{at + 1} of {starts.length}</p>
        {onTurn ? <span /> : (
          <button type="button" className="sx-key-tool" aria-disabled={last} data-testid="passage-next" onClick={event => turn(1, event.detail === 0)}>
            <span>Next<ArrowRight strokeWidth={2.4} aria-hidden="true" /></span>
          </button>
        )}
      </div>
    </div>
  )
}
