import { useEffect, useRef, useState, type RefObject } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { Sema, type SemaLookPoint } from '../sema/Sema'

export interface HomeSemaProps {
  /** Whether Home is currently showing a centred state block instead of the lead. */
  lookingAtStateButton?: boolean
  /** Larger Sema for the tall signed-out desktop welcome card. */
  prominent?: boolean
  size?: number
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** A phone, or a desk window too low for the large Sema (home.css, the fit). */
const SMALL_SEMA = '(max-width: 639px), (min-width: 1024px) and (max-height: 799px)'

function isSmallViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(SMALL_SEMA).matches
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

function useSmallSema(): boolean {
  const [small, setSmall] = useState<boolean>(isSmallViewport)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(SMALL_SEMA)
    const onChange = () => setSmall(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return small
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

export function HomeSema({ lookingAtStateButton = false, prominent = false, size }: HomeSemaProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pageVisible = usePageVisible()
  const inView = useInView(hostRef)
  const reducedMotion = useReducedMotion()
  const small = useSmallSema()
  const [hovered, setHovered] = useState(false)
  const [welcoming, setWelcoming] = useState(() => !prefersReducedMotion())
  // Hover is an event with hold times: it starts once the pointer rests on Sema and ends a beat after it leaves, so a
  // pointer passing over Sema does not flip the face between two moods and two looks (E1, faceState.ts).
  const hoverTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(hoverTimer.current), [])
  const [pausedForReduced, setPausedForReduced] = useState(false)

  useEffect(() => {
    if (reducedMotion) {
      setWelcoming(false)
      return
    }
    if (!welcoming) return
    const timer = window.setTimeout(() => setWelcoming(false), 1300)
    return () => window.clearTimeout(timer)
  }, [reducedMotion, welcoming])

  const resolvedSize = size ?? (small ? 76 : prominent ? 128 : 108)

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
      className={welcoming && !reducedMotion ? 'sx-home-sema is-welcoming' : 'sx-home-sema'}
      aria-hidden="true"
      data-testid="home-sema"
      data-welcoming={welcoming && !reducedMotion ? 'true' : 'false'}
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
        size={resolvedSize}
        state="idle"
        expression={hovered ? 'curious' : welcoming ? 'happy' : 'attentive'}
        shape="classic"
        skin="blueberry"
        interactive={!reducedMotion}
        followCursor={!reducedMotion}
        lookAt={hovered ? null : lookAt}
        blinkKey={welcoming && !reducedMotion ? 1 : 0}
        showTail={true}
        animationPaused={pausedForReduced || !pageVisible || !inView}
        decorative={true}
      />
    </div>
  )
}
