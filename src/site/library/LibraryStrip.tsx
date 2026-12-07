import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { STRIP_STATE_LABELS, type LibraryStripState } from './libraryModel'

export interface LibraryStripProps {
  states: readonly LibraryStripState[]
  activeState: LibraryStripState
  onSelect: (next: LibraryStripState) => void
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function LibraryStrip({ states, activeState, onSelect }: LibraryStripProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Map<LibraryStripState, HTMLButtonElement>>(new Map())

  const [ready, setReady] = useState(false)
  const [hasLeft, setHasLeft] = useState(false)
  const [hasRight, setHasRight] = useState(false)
  const [dimmedSet, setDimmedSet] = useState<Set<LibraryStripState>>(() => new Set())
  const [pillRect, setPillRect] = useState<{ left: number; width: number }>({ left: 0, width: 0 })

  const syncPill = useCallback(() => {
    const activeBtn = buttonRefs.current.get(activeState)
    if (!activeBtn) return
    setPillRect(prev => {
      const nextLeft = activeBtn.offsetLeft
      const nextWidth = activeBtn.offsetWidth
      if (prev.left === nextLeft && prev.width === nextWidth) return prev
      return { left: nextLeft, width: nextWidth }
    })
  }, [activeState])

  const syncEdges = useCallback(() => {
    const scroller = scrollRef.current
    if (!scroller) return

    const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
    const nextLeft = scroller.scrollLeft > 2
    const nextRight = scroller.scrollLeft < maxScroll - 2
    setHasLeft(nextLeft)
    setHasRight(nextRight)

    const sr = scroller.getBoundingClientRect()
    const glassAllowance = 42
    const safeLeft = sr.left + (nextLeft ? glassAllowance : 0)
    const safeRight = sr.right - (nextRight ? glassAllowance : 0)

    const nextDimmed = new Set<LibraryStripState>()
    if (sr.width > 0) {
      for (const state of states) {
        const btn = buttonRefs.current.get(state)
        if (!btn) continue
        const br = btn.getBoundingClientRect()
        if (br.width === 0) continue
        const coveredLeft = nextLeft && br.left < safeLeft - 0.5
        const coveredRight = nextRight && br.right > safeRight + 0.5
        if (coveredLeft || coveredRight) {
          nextDimmed.add(state)
        }
      }
    }

    setDimmedSet(prev => {
      if (prev.size === nextDimmed.size && [...prev].every(item => nextDimmed.has(item))) {
        return prev
      }
      return nextDimmed
    })
  }, [states])

  useLayoutEffect(() => {
    syncPill()
    syncEdges()
  }, [syncPill, syncEdges, states, activeState])

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const scroller = scrollRef.current
    const track = trackRef.current
    if (!scroller || !track) return

    const onScroll = () => syncEdges()
    scroller.addEventListener('scroll', onScroll, { passive: true })

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        syncPill()
        syncEdges()
      })
      ro.observe(scroller)
      ro.observe(track)
    }

    const onResize = () => {
      syncPill()
      syncEdges()
    }
    window.addEventListener('resize', onResize)

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
    }
  }, [syncPill, syncEdges])

  const scrollStripTo = useCallback((targetLeft: number) => {
    const scroller = scrollRef.current
    if (!scroller) return
    const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
    const clamped = Math.max(0, Math.min(maxScroll, targetLeft))
    const instant = prefersReducedMotion()
    if (typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ left: clamped, behavior: instant ? 'auto' : 'smooth' })
    } else {
      scroller.scrollLeft = clamped
    }
    // Sync edges immediately when instant (or in jsdom where scroll event may be sync)
    if (instant) {
      syncEdges()
    }
  }, [syncEdges])

  const bringWordIntoView = useCallback(
    (state: LibraryStripState) => {
      const scroller = scrollRef.current
      const btn = buttonRefs.current.get(state)
      if (!scroller || !btn) return
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
      if (maxScroll <= 2) return

      const pad = 44
      const btnLeft = btn.offsetLeft
      const btnRight = btnLeft + btn.offsetWidth
      const viewLeft = scroller.scrollLeft
      const viewRight = viewLeft + scroller.clientWidth

      if (btnLeft < viewLeft + pad) {
        scrollStripTo(Math.max(0, btnLeft - pad))
      } else if (btnRight > viewRight - pad) {
        scrollStripTo(Math.min(maxScroll, btnRight - scroller.clientWidth + pad))
      }
    },
    [scrollStripTo],
  )

  const handlePageStep = useCallback(
    (direction: -1 | 1) => {
      const scroller = scrollRef.current
      if (!scroller) return
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
      if (maxScroll <= 2) return

      const glassPad = 44
      const viewLeft = scroller.scrollLeft
      const viewRight = viewLeft + scroller.clientWidth

      if (direction === 1) {
        // First button that is not wholly clear of the right glass becomes the first whole word at left
        const nextWord = states
          .map(s => buttonRefs.current.get(s))
          .find(btn => btn && btn.offsetLeft + btn.offsetWidth > viewRight - glassPad)
        if (nextWord) {
          const target = Math.min(maxScroll, Math.max(0, nextWord.offsetLeft - glassPad))
          if (target > viewLeft + 4) {
            scrollStripTo(target)
            return
          }
        }
        const fallback = Math.max(120, scroller.clientWidth - glassPad * 2)
        scrollStripTo(viewLeft + fallback)
      } else {
        // Step one page left so the last hidden word on the left lands cleanly clear of the right glass
        const hiddenLeft = [...states]
          .reverse()
          .map(s => buttonRefs.current.get(s))
          .find(btn => btn && btn.offsetLeft < viewLeft + glassPad)
        if (hiddenLeft) {
          const target = Math.max(
            0,
            hiddenLeft.offsetLeft + hiddenLeft.offsetWidth - scroller.clientWidth + glassPad,
          )
          if (target < viewLeft - 4) {
            scrollStripTo(target)
            return
          }
        }
        const fallback = Math.max(120, scroller.clientWidth - glassPad * 2)
        scrollStripTo(viewLeft - fallback)
      }
    },
    [scrollStripTo, states],
  )

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = states.indexOf(activeState)
    if (currentIndex === -1) return

    let nextIndex = -1
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % states.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + states.length) % states.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = states.length - 1
    } else {
      return
    }

    event.preventDefault()
    const nextState = states[nextIndex]
    if (!nextState) return
    bringWordIntoView(nextState)
    onSelect(nextState)
    buttonRefs.current.get(nextState)?.focus()
  }

  return (
    <div
      className={`sx-lib-strip-shell${ready ? ' is-ready' : ''}${hasLeft ? ' has-left' : ''}${hasRight ? ' has-right' : ''}`}
      data-testid="library-strip"
    >
      <div
        ref={scrollRef}
        className="sx-lib-strip-scroll"
        data-testid="library-strip-scroll"
      >
        <div
          ref={trackRef}
          className="sx-lib-strip-track"
          role="tablist"
          aria-label="Show"
          onKeyDown={handleKeyDown}
        >
          <span
            className="sx-lib-strip-pill"
            aria-hidden="true"
            data-testid="library-strip-pill"
            style={{
              width: pillRect.width > 0 ? `${pillRect.width}px` : undefined,
              transform: `translateX(${pillRect.left}px)`,
            }}
          />
          {states.map(state => {
            const isActive = state === activeState
            const isDimmed = dimmedSet.has(state)
            return (
              <button
                key={state}
                ref={el => {
                  if (el) buttonRefs.current.set(state, el)
                  else buttonRefs.current.delete(state)
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                data-strip-state={state}
                data-dimmed={isDimmed ? 'true' : undefined}
                className={`sx-lib-strip-btn${isDimmed ? ' is-dimmed' : ''}`}
                onClick={() => {
                  if (isDimmed) {
                    bringWordIntoView(state)
                  }
                  onSelect(state)
                }}
              >
                {STRIP_STATE_LABELS[state]}
              </button>
            )
          })}
        </div>
      </div>

      <button
        type="button"
        className="sx-lib-strip-arrow is-prev"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="library-strip-prev"
        data-visible={hasLeft ? 'true' : 'false'}
        onClick={() => handlePageStep(-1)}
      >
        <ChevronLeft size={14} strokeWidth={2.4} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="sx-lib-strip-arrow is-next"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="library-strip-next"
        data-visible={hasRight ? 'true' : 'false'}
        onClick={() => handlePageStep(1)}
      >
        <ChevronRight size={14} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  )
}
