import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import { usePageVisible } from '../frame/pageVisibility'
import '../components/capsule/capsule.css'
import {
  stripKeyLabel,
  subjectStripKey,
  type LibraryStripKey,
  type LibraryStripState,
} from './libraryModel'

export interface LibraryStripProps {
  /** Progress choices first ("All", "In progress", ...). */
  states: readonly LibraryStripState[]
  /** Then the subjects (map 8). Choosing one shows all of that subject. */
  subjects?: readonly string[]
  /** The marked choice: a state, or `subject:<name>`. */
  activeState: LibraryStripKey
  onSelect: (next: LibraryStripKey) => void
}

interface ItemMetric {
  left: number
  right: number
}

const EDGE_ALLOWANCE_PX = 44
const NO_SUBJECTS: readonly string[] = []

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function LibraryStrip({ states: progressStates, subjects = NO_SUBJECTS, activeState, onSelect }: LibraryStripProps) {
  const states = useMemo<LibraryStripKey[]>(
    () => [...progressStates, ...subjects.map(subjectStripKey)],
    [progressStates, subjects],
  )
  const scrollRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const itemMetricsRef = useRef<Map<LibraryStripKey, ItemMetric>>(new Map())
  const pill = useSlidingPill<LibraryStripKey>(activeState, [scrollRef, trackRef])
  const { itemFor, measure: syncPill, ready } = pill

  const [hasLeft, setHasLeft] = useState(false)
  const [hasRight, setHasRight] = useState(false)
  const [dimmedSet, setDimmedSet] = useState<Set<LibraryStripKey>>(() => new Set())

  // Measure button geometry outside the scroll path so scrolling avoids forced layout reads.
  const measureItemMetrics = useCallback(() => {
    const next = new Map<LibraryStripKey, ItemMetric>()
    for (const state of states) {
      const btn = itemFor(state)
      if (!btn) continue
      const left = btn.offsetLeft
      const width = btn.offsetWidth
      if (width > 0) {
        next.set(state, { left, right: left + width })
      }
    }
    itemMetricsRef.current = next
  }, [states, itemFor])

  const syncEdges = useCallback(() => {
    const scroller = scrollRef.current
    if (!scroller) return

    const clientWidth = scroller.clientWidth
    const scrollWidth = scroller.scrollWidth
    const scrollLeft = scroller.scrollLeft
    const maxScroll = Math.max(0, scrollWidth - clientWidth)
    const nextLeft = scrollLeft > 2
    const nextRight = scrollLeft < maxScroll - 2
    setHasLeft(nextLeft)
    setHasRight(nextRight)

    // Populate metrics lazily if a test/browser injected geometry after mount.
    if (itemMetricsRef.current.size === 0 && clientWidth > 0) {
      measureItemMetrics()
    }

    const safeLeft = scrollLeft + (nextLeft ? EDGE_ALLOWANCE_PX : 0)
    const safeRight = scrollLeft + clientWidth - (nextRight ? EDGE_ALLOWANCE_PX : 0)

    const nextDimmed = new Set<LibraryStripKey>()
    if (clientWidth > 0) {
      for (const state of states) {
        if (state === activeState) continue
        const metric = itemMetricsRef.current.get(state)
        if (!metric) continue
        const coveredLeft = nextLeft && metric.left < safeLeft - 0.5
        const coveredRight = nextRight && metric.right > safeRight + 0.5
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
  }, [states, activeState, measureItemMetrics])

  const pageVisible = usePageVisible()

  useLayoutEffect(() => {
    if (!pageVisible) return
    syncPill()
    measureItemMetrics()
    syncEdges()
  }, [pageVisible, syncPill, measureItemMetrics, syncEdges, states, activeState])

  useEffect(() => {
    if (!pageVisible) return
    const scroller = scrollRef.current
    const track = trackRef.current
    if (!scroller || !track) return

    const onScroll = () => syncEdges()
    scroller.addEventListener('scroll', onScroll, { passive: true })

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        measureItemMetrics()
        syncEdges()
      })
      ro.observe(scroller)
      ro.observe(track)
    }

    const onResize = () => {
      syncPill()
      measureItemMetrics()
      syncEdges()
    }
    window.addEventListener('resize', onResize)

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
    }
  }, [pageVisible, syncPill, measureItemMetrics, syncEdges])

  const scrollStripTo = useCallback(
    (targetLeft: number) => {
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
      if (instant) {
        syncEdges()
      }
    },
    [syncEdges],
  )

  const bringWordIntoView = useCallback(
    (state: LibraryStripKey) => {
      const scroller = scrollRef.current
      const btn = itemFor(state)
      if (!scroller || !btn) return
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
      if (maxScroll <= 2) return

      const pad = EDGE_ALLOWANCE_PX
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
    [scrollStripTo, itemFor],
  )

  useEffect(() => {
    if (!pageVisible) return
    bringWordIntoView(activeState)
  }, [pageVisible, activeState, bringWordIntoView])

  const handlePageStep = useCallback(
    (direction: -1 | 1) => {
      const scroller = scrollRef.current
      if (!scroller) return
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
      if (maxScroll <= 2) return

      const pad = EDGE_ALLOWANCE_PX
      const viewLeft = scroller.scrollLeft
      const viewRight = viewLeft + scroller.clientWidth

      if (direction === 1) {
        const nextWord = states
          .map(s => itemFor(s))
          .find(btn => btn && btn.offsetLeft + btn.offsetWidth > viewRight - pad)
        if (nextWord) {
          const target = Math.min(maxScroll, Math.max(0, nextWord.offsetLeft - pad))
          if (target > viewLeft + 4) {
            scrollStripTo(target)
            return
          }
        }
        const fallback = Math.max(120, scroller.clientWidth - pad * 2)
        scrollStripTo(viewLeft + fallback)
      } else {
        const hiddenLeft = [...states]
          .reverse()
          .map(s => itemFor(s))
          .find(btn => btn && btn.offsetLeft < viewLeft + pad)
        if (hiddenLeft) {
          const target = Math.max(
            0,
            hiddenLeft.offsetLeft + hiddenLeft.offsetWidth - scroller.clientWidth + pad,
          )
          if (target < viewLeft - 4) {
            scrollStripTo(target)
            return
          }
        }
        const fallback = Math.max(120, scroller.clientWidth - pad * 2)
        scrollStripTo(viewLeft - fallback)
      }
    },
    [scrollStripTo, states, itemFor],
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
    itemFor(nextState)?.focus()
  }

  return (
    <div
      className={`sx-capsule sx-lib-strip-shell${ready ? ' is-ready' : ''}${hasLeft ? ' has-left' : ''}${hasRight ? ' has-right' : ''}`}
      data-ready={ready ? 'true' : undefined}
      data-testid="library-strip"
    >
      <div
        ref={scrollRef}
        className="sx-lib-strip-scroll"
        data-testid="library-strip-scroll"
      >
        <div
          ref={trackRef}
          className="sx-capsule-track sx-lib-strip-track"
          role="tablist"
          aria-label="Show"
          onKeyDown={handleKeyDown}
        >
          <span
            className="sx-capsule-pill"
            data-place="measured"
            aria-hidden="true"
            data-testid="library-strip-pill"
            ref={pill.pillRef}
            style={pill.pillStyle}
          />
          {states.map(state => {
            const isActive = state === activeState
            const isDimmed = dimmedSet.has(state)
            return (
              <button
                key={state}
                ref={pill.register(state)}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                data-strip-state={state}
                data-dimmed={isDimmed ? 'true' : undefined}
                className={`sx-capsule-item sx-lib-strip-btn${isDimmed ? ' is-dimmed' : ''}`}
                onClick={() => {
                  if (isDimmed) {
                    bringWordIntoView(state)
                  }
                  onSelect(state)
                }}
              >
                {stripKeyLabel(state)}
              </button>
            )
          })}
        </div>
      </div>

      <button
        type="button"
        className="sx-lib-strip-arrow is-prev"
        aria-label="Show previous filters"
        tabIndex={hasLeft ? 0 : -1}
        aria-hidden={hasLeft ? undefined : 'true'}
        data-testid="library-strip-prev"
        data-visible={hasLeft ? 'true' : 'false'}
        onClick={() => handlePageStep(-1)}
      >
        <span className="sx-lib-strip-arrow-disc" aria-hidden="true">
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </span>
      </button>

      <button
        type="button"
        className="sx-lib-strip-arrow is-next"
        aria-label="Show more filters"
        tabIndex={hasRight ? 0 : -1}
        aria-hidden={hasRight ? undefined : 'true'}
        data-testid="library-strip-next"
        data-visible={hasRight ? 'true' : 'false'}
        onClick={() => handlePageStep(1)}
      >
        <span className="sx-lib-strip-arrow-disc" aria-hidden="true">
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </span>
      </button>
    </div>
  )
}
