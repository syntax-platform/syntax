import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sema, type SemaLookPoint } from '../../mpm2d/mascot/Sema'

export interface HomeSemaProps {
  /** Whether Home is currently showing a centred state block instead of the lead. */
  lookingAtStateButton?: boolean
}

const SEMA_BLUE_LIGHT = '#3b93f0'
const SEMA_BLUE_DARK = '#5aa5ff'

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function detectDarkTheme(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.getAttribute('data-theme') === 'dark'
}

export function HomeSema({ lookingAtStateButton = false }: HomeSemaProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [pausedForReduced, setPausedForReduced] = useState(false)
  const [isDark, setIsDark] = useState<boolean>(detectDarkTheme)

  // Gentle downward-right gaze toward the lead (or centred state button) that keeps
  // both expressive eyes clearly framed on the front of Sema's round head.
  const restingLook: SemaLookPoint = lookingAtStateButton
    ? { x: 0.3, y: 0.3 }
    : { x: 0.22, y: 0.28 }

  const [lookAt, setLookAt] = useState<SemaLookPoint>(() =>
    reducedMotion ? restingLook : { x: 0.04, y: 0.06 },
  )

  useEffect(() => {
    if (typeof document === 'undefined') return
    setIsDark(detectDarkTheme())
    const obs = new MutationObserver(() => {
      setIsDark(detectDarkTheme())
    })
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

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
      // Paint settled gaze frames before pausing rAF so Sema renders visibly
      // with eyes resting on the lead and never glances or blinks.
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

  // Keep Sema.tsx unmodified while guaranteeing Sema is never a keyboard stop
  // and never spoken by assistive technology on Home (home.md sections 5.2 & 8).
  useLayoutEffect(() => {
    const svg = wrapRef.current?.querySelector('svg')
    if (!svg) return
    svg.setAttribute('tabindex', '-1')
    svg.setAttribute('aria-hidden', 'true')
    svg.removeAttribute('role')
    svg.removeAttribute('aria-label')
  }, [reducedMotion, pausedForReduced, isDark])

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
        size={48}
        state="idle"
        expression="attentive"
        shape="classic"
        tail="original"
        accentColor={isDark ? SEMA_BLUE_DARK : SEMA_BLUE_LIGHT}
        interactive={!reducedMotion}
        followCursor={false}
        lookAt={lookAt}
        showTail={true}
        animationPaused={pausedForReduced}
      />
    </div>
  )
}
