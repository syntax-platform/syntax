import { useEffect, useRef, useState, type RefObject } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { Sema, type SemaLookPoint } from '../sema/Sema'

export interface HomeSemaProps {
  /** Whether Home is currently showing a centred state block instead of the lead. */
  lookingAtStateButton?: boolean
  size?: number
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isPhoneViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 639px)').matches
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

function useIsPhone(): boolean {
  const [phone, setPhone] = useState<boolean>(isPhoneViewport)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = () => setPhone(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return phone
}

function useInView(ref: RefObject<HTMLElement | null>): boolean {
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

export function HomeSema({ lookingAtStateButton = false, size }: HomeSemaProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pageVisible = usePageVisible()
  const inView = useInView(hostRef)
  const reducedMotion = useReducedMotion()
  const isPhone = useIsPhone()
  const [hovered, setHovered] = useState(false)
  const [pausedForReduced, setPausedForReduced] = useState(false)

  const resolvedSize = size ?? (isPhone ? 64 : 88)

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
        if (event.pointerType === 'mouse' && !reducedMotion) setHovered(true)
      }}
      onPointerLeave={event => {
        if (event.pointerType === 'mouse') setHovered(false)
      }}
    >
      <Sema
        size={resolvedSize}
        state="idle"
        expression={hovered ? 'curious' : 'attentive'}
        shape="classic"
        tail="original"
        skin="blueberry"
        interactive={!reducedMotion}
        followCursor={hovered && !reducedMotion}
        lookAt={hovered ? null : lookAt}
        showTail={true}
        animationPaused={pausedForReduced || !pageVisible || !inView}
        decorative={true}
      />
    </div>
  )
}

const LEAD_SEMA_LOOK_AT: SemaLookPoint = { x: -0.22, y: -0.08 }

export function LeadSema() {
  const hostRef = useRef<HTMLDivElement>(null)
  const pageVisible = usePageVisible()
  const inView = useInView(hostRef)
  const reducedMotion = useReducedMotion()
  const isPhone = useIsPhone()
  const resolvedSize = isPhone ? 44 : 52

  return (
    <div
      ref={hostRef}
      className="sx-home-lead-sema"
      aria-hidden="true"
      data-testid="home-lead-sema"
    >
      <Sema
        size={resolvedSize}
        state="idle"
        expression="attentive"
        shape="classic"
        tail="original"
        skin="blueberry"
        interactive={false}
        followCursor={false}
        lookAt={LEAD_SEMA_LOOK_AT}
        showTail={true}
        animationPaused={reducedMotion || !pageVisible || !inView}
        decorative={true}
      />
    </div>
  )
}
