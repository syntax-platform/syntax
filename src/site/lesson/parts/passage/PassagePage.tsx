// A long text read in pages. The lesson's own button turns them, with Back at its left and the place at its right, and
// the arrow keys and a swipe do the same. Where the reader is goes into the lesson's own save, as a sentence.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { readPassage, type PassageAnswer, type PassageInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { useMedia } from '../../../ui/useMedia'
import { Leaves, placeSaid, type Opened } from './Leaves'
import { FACING, LOOSE } from './usePages'
import './passage.css'

const OVER = '[role="menu"], [role="dialog"], input, textarea, [contenteditable="true"]'

export function PassagePage({ input, context }: { input: PassageInput; context: PageContext }) {
  const passage = useMemo(() => readPassage(input.text, input.form), [input])
  const root = useRef<HTMLDivElement>(null)
  const facing = useMedia(FACING)
  const [loose, setLoose] = useState(false)
  useLayoutEffect(() => setLoose(!!root.current?.closest(LOOSE)), [])
  const place = (context.answer.value as PassageAnswer | undefined)?.at ?? 0
  const [opened, setOpened] = useState<Opened | null>(null)

  const { onTurn, setAnswer } = context
  const onPlace = useCallback((at: number) => setAnswer({ value: { at }, evaluation: 'unsubmitted' }), [setAnswer])
  useLayoutEffect(() => {
    onTurn?.(!opened || opened.of === opened.last - opened.first + 1 ? null : {
      place: placeSaid(opened),
      next: opened.canGoOn ? () => opened.turn(1) : null,
      back: opened.canGoBack ? quietly => opened.turn(-1, quietly) : null,
    })
  }, [onTurn, opened])
  useLayoutEffect(() => () => onTurn?.(null), [onTurn])

  useEffect(() => {
    if (!onTurn || !opened) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const way = event.key === 'ArrowRight' || event.key === 'PageDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'PageUp' ? -1 : 0
      // Several lessons can stand side by side in Create, and a key is for the one it is pressed in.
      const player = root.current?.closest('.sx-player')
      if (player && !player.contains(event.target as Node)) return
      if (root.current?.closest('[aria-hidden=true]')) return
      if (!way || document.querySelector('[role="menu"], [role="dialog"]') || (event.target instanceof Element && event.target.closest(OVER))) return
      event.preventDefault()
      opened.turn(way)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onTurn, opened])

  return (
    <div ref={root} className="sx-passage" data-testid="page-passage">
      <Leaves input={input} passage={passage} across={facing && !loose ? 2 : 1} place={place} onPlace={onPlace} onOpen={setOpened} />
    </div>
  )
}
