import { useEffect, useRef, useState, type RefObject } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { Sema, type SemaLookPoint } from '../sema/Sema'

export interface HomeSemaProps {
  /** Home shows a choice or a message in the middle of the page instead of the lead. */
  lookingAtStateButton?: boolean
  size?: number
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reducedMotion
}

export function useInView(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin: '64px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return inView
}

/** How long the pointer rests on Sema before Sema turns curious and follows it, and how long after it leaves Sema lets go. */
export const HOVER_IN_MS = 220
export const HOVER_OUT_MS = 450

export function HomeSema({ lookingAtStateButton = false, size = 40 }: HomeSemaProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pageVisible = usePageVisible()
  const inView = useInView(hostRef)
  const reducedMotion = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  // Hover is an event with hold times: it starts once the pointer rests on Sema and ends a beat after it leaves, so a
  // pointer passing over Sema does not flip the face between two moods and two looks (E1, faceState.ts).
  const hoverTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(hoverTimer.current), [])
  const [pausedForReduced, setPausedForReduced] = useState(false)

  const restingLook: SemaLookPoint = lookingAtStateButton
    ? { x: 0.3, y: 0.3 }
    : { x: 0.22, y: 0.28 }

  const [lookAt, setLookAt] = useState<SemaLookPoint>(() =>
    reducedMotion ? restingLook : { x: 0.04, y: 0.06 },
  )

  useEffect(() => {
    if (reducedMotion) {
      setLookAt(restingLook)
      setPausedForReduced(false)
      const timer = window.setTimeout(() => {
        setPausedForReduced(true)
      }, 140)
      return () => window.clearTimeout(timer)
    }

    setPausedForReduced(false)
    const timer = window.setTimeout(() => {
      setLookAt(restingLook)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [reducedMotion, restingLook.x, restingLook.y])

  return (
    <div
      ref={hostRef}
      className="sx-home-sema"
      aria-hidden="true"
      data-testid="home-sema"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-animation-paused={pausedForReduced ? 'true' : 'false'}
      onPointerEnter={event => {
        if (event.pointerType !== 'mouse' || reducedMotion) return
        window.clearTimeout(hoverTimer.current)
        hoverTimer.current = window.setTimeout(() => setHovered(true), HOVER_IN_MS)
      }}
      onPointerLeave={event => {
        if (event.pointerType !== 'mouse') return
        window.clearTimeout(hoverTimer.current)
        hoverTimer.current = window.setTimeout(() => setHovered(false), HOVER_OUT_MS)
      }}
    >
      <Sema
        size={size}
        state="idle"
        expression={hovered ? 'curious' : 'attentive'}
        shape="classic"
        skin="blueberry"
        interactive={!reducedMotion}
        followCursor={!reducedMotion}
        lookAt={hovered ? null : lookAt}
        showTail={true}
        animationPaused={pausedForReduced || !pageVisible || !inView}
        decorative={true}
      />
    </div>
  )
}
