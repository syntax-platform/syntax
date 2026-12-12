import { useEffect, useRef, useState } from 'react'
import { Sema } from '../sema/Sema'
import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../sema/bloub'

export interface SettingsSemaProps {
  shape: SemaShapeName
  tail: SemaTailName
  expression: SemaExpressionName
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function SettingsSema({ shape, tail, expression }: SettingsSemaProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion)
  const [pausedForReduced, setPausedForReduced] = useState(false)
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) {
          setIsVisible(entry.isIntersecting)
        }
      },
      { threshold: 0.01 },
    )
    observer.observe(el)
    return () => observer.disconnect()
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

  return (
    <div
      ref={stageRef}
      className="sx-settings-sema-stage"
      aria-hidden="true"
      data-testid="settings-sema"
      data-sema-shape={shape}
      data-sema-tail={tail}
      data-sema-expression={expression}
    >
      <Sema
        size={168}
        state="idle"
        expression={expression}
        shape={shape}
        tail={tail}
        skin="blueberry"
        interactive={!reducedMotion}
        followCursor={false}
        lookAt={{ x: 0.14, y: 0.08 }}
        showTail={true}
        animationPaused={pausedForReduced || !isVisible}
        decorative={true}
      />
    </div>
  )
}
