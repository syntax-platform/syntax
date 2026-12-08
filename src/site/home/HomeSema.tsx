import { useEffect, useState } from 'react'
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

export function HomeSema({ lookingAtStateButton = false, size = 120 }: HomeSemaProps) {
  const pageVisible = usePageVisible()
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [pausedForReduced, setPausedForReduced] = useState(false)

  const restingLook: SemaLookPoint = lookingAtStateButton
    ? { x: 0.3, y: 0.3 }
    : { x: 0.22, y: 0.28 }

  const [lookAt, setLookAt] = useState<SemaLookPoint>(() =>
    reducedMotion ? restingLook : { x: 0.04, y: 0.06 },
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
      className="sx-home-sema"
      aria-hidden="true"
      data-testid="home-sema"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-animation-paused={pausedForReduced ? 'true' : 'false'}
    >
      <Sema
        size={size}
        state="idle"
        expression="attentive"
        shape="classic"
        tail="original"
        skin="blueberry"
        interactive={!reducedMotion}
        followCursor={false}
        lookAt={lookAt}
        showTail={true}
        animationPaused={pausedForReduced || !pageVisible}
        decorative={true}
      />
    </div>
  )
}
