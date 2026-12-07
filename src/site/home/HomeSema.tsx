import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sema, type SemaLookPoint } from '../../mpm2d/mascot/Sema'

export interface HomeSemaProps {
  /** Whether Home is currently showing a centred state block instead of the lead. */
  lookingAtStateButton?: boolean
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function HomeSema({ lookingAtStateButton = false }: HomeSemaProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [pausedForReduced, setPausedForReduced] = useState(false)

  const restingLook: SemaLookPoint = lookingAtStateButton
    ? { x: 0.48, y: 0.86 }
    : { x: 0.28, y: 0.78 }

  // On arrival, glance once toward the lead (~200ms glide) then rest there.
  const [lookAt, setLookAt] = useState<SemaLookPoint>(() =>
    reducedMotion ? restingLook : { x: 0.05, y: 0.14 },
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      setLookAt(restingLook)
      // Paint at least one settled gaze frame before pausing rAF so Sema renders
      // visibly with eyes resting on the lead and never glances or blinks.
      setPausedForReduced(false)
      const timer = window.setTimeout(() => {
        setPausedForReduced(true)
      }, 120)
      return () => window.clearTimeout(timer)
    }

    setPausedForReduced(false)
    const timer = window.setTimeout(() => {
      setLookAt(restingLook)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [reducedMotion, restingLook.x, restingLook.y])

  // Keep Sema.tsx unmodified while guaranteeing Sema is never a keyboard stop
  // and never spoken by assistive technology on Home (home.md sections 5.2 & 8).
  useLayoutEffect(() => {
    const svg = wrapRef.current?.querySelector('svg')
    if (!svg) return
    svg.setAttribute('tabindex', '-1')
    svg.setAttribute('aria-hidden', 'true')
    svg.removeAttribute('role')
    svg.removeAttribute('aria-label')
  }, [reducedMotion, pausedForReduced])

  return (
    <div
      ref={wrapRef}
      className="sx-home-sema"
      aria-hidden="true"
      data-testid="home-sema"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-animation-paused={pausedForReduced ? 'true' : 'false'}
    >
      <Sema
        size={34}
        state="idle"
        expression="neutral"
        interactive={!reducedMotion}
        followCursor={false}
        lookAt={lookAt}
        showTail={true}
        animationPaused={pausedForReduced}
      />
    </div>
  )
}
