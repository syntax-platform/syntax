import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sema } from '../../mpm2d/mascot/Sema'
import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../../mpm2d/mascot/bloub'

export interface SettingsSemaProps {
  shape: SemaShapeName
  tail: SemaTailName
  expression: SemaExpressionName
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

export function SettingsSema({ shape, tail, expression }: SettingsSemaProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [pausedForReduced, setPausedForReduced] = useState(false)
  const [isDark, setIsDark] = useState<boolean>(detectDarkTheme)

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
      setPausedForReduced(false)
      const timer = window.setTimeout(() => {
        setPausedForReduced(true)
      }, 140)
      return () => window.clearTimeout(timer)
    }
    setPausedForReduced(false)
    return undefined
  }, [reducedMotion, shape, tail, expression])

  useLayoutEffect(() => {
    const svg = wrapRef.current?.querySelector('svg')
    if (!svg) return
    svg.setAttribute('tabindex', '-1')
    svg.setAttribute('aria-hidden', 'true')
    svg.removeAttribute('role')
    svg.removeAttribute('aria-label')
  }, [reducedMotion, pausedForReduced, isDark, shape, tail, expression])

  return (
    <div
      ref={wrapRef}
      className="sx-settings-sema-stage"
      aria-hidden="true"
      data-testid="settings-sema"
      data-sema-shape={shape}
      data-sema-tail={tail}
      data-sema-expression={expression}
    >
      <Sema
        size={64}
        state="idle"
        expression={expression}
        shape={shape}
        tail={tail}
        accentColor={isDark ? SEMA_BLUE_DARK : SEMA_BLUE_LIGHT}
        interactive={!reducedMotion}
        followCursor={false}
        lookAt={{ x: 0.14, y: 0.08 }}
        showTail={true}
        animationPaused={pausedForReduced}
      />
    </div>
  )
}
