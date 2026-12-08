import { useEffect, useRef, useState } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { Sema, type SemaExpressionName, type SemaLookPoint } from '../sema/Sema'
import type { OnboardingStep } from './onboardingModel'

export interface OnboardingSemaProps {
  step: OnboardingStep
  lookAt: SemaLookPoint | null
  ackNonce: number
  ackOutcome: 'neutral' | 'correct' | 'retry'
  size?: number
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readIsPhone(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 639px)').matches
}

export function OnboardingSema({
  step,
  lookAt,
  ackNonce,
  ackOutcome,
  size,
}: OnboardingSemaProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pageVisible = usePageVisible()
  const [inView, setInView] = useState(true)
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion)
  const [isPhone, setIsPhone] = useState<boolean>(readIsPhone)
  const [motionPhase, setMotionPhase] = useState<'none' | 'enter' | 'ack' | 'squash'>(() =>
    step === 1 && !readReducedMotion() ? 'enter' : 'none',
  )
  const [motionKey, setMotionKey] = useState(0)
  const [tempExpression, setTempExpression] = useState<SemaExpressionName | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mqPhone = window.matchMedia('(max-width: 639px)')
    const onReduce = () => setReducedMotion(mqReduce.matches)
    const onPhone = () => setIsPhone(mqPhone.matches)
    mqReduce.addEventListener('change', onReduce)
    mqPhone.addEventListener('change', onPhone)
    return () => {
      mqReduce.removeEventListener('change', onReduce)
      mqPhone.removeEventListener('change', onPhone)
    }
  }, [])

  useEffect(() => {
    const el = hostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin: '0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Step 1 entrance: 600 ms enter + 300 ms settle (900 ms total).
  useEffect(() => {
    if (reducedMotion || step !== 1) {
      if (motionPhase === 'enter') setMotionPhase('none')
      return
    }
    setMotionPhase('enter')
    setMotionKey(k => k + 1)
    const timer = window.setTimeout(() => {
      setMotionPhase(prev => (prev === 'enter' ? 'none' : prev))
    }, 920)
    return () => window.clearTimeout(timer)
  }, [step, reducedMotion])

  // Step 2 acknowledgement (up to 1,000 ms) and Step 3 squash (200 ms) + recover (350 ms).
  useEffect(() => {
    if (ackNonce === 0) return
    if (step === 2) {
      setTempExpression('curious')
      if (!reducedMotion) {
        setMotionPhase('ack')
        setMotionKey(k => k + 1)
      }
      const timer = window.setTimeout(() => {
        setTempExpression(null)
        setMotionPhase(prev => (prev === 'ack' ? 'none' : prev))
      }, 950)
      return () => window.clearTimeout(timer)
    }
    if (step === 3) {
      setTempExpression(ackOutcome === 'correct' ? 'happy' : 'curious')
      if (!reducedMotion) {
        setMotionPhase('squash')
        setMotionKey(k => k + 1)
      }
      const squashTimer = window.setTimeout(() => {
        setMotionPhase(prev => (prev === 'squash' ? 'none' : prev))
      }, 570)
      const exprTimer = window.setTimeout(() => {
        setTempExpression(null)
      }, 1200)
      return () => {
        window.clearTimeout(squashTimer)
        window.clearTimeout(exprTimer)
      }
    }
    return undefined
  }, [ackNonce, step, ackOutcome, reducedMotion])

  const resolvedSize = size ?? (isPhone ? 104 : 128)
  const paused = reducedMotion || !pageVisible || !inView
  const activeMotion = reducedMotion || !pageVisible || !inView ? 'none' : motionPhase
  const baseExpression: SemaExpressionName =
    step === 1
      ? 'happy'
      : step === 4
        ? 'proud'
        : step === 3 && ackOutcome === 'correct'
          ? 'happy'
          : 'attentive'
  const expression = tempExpression ?? baseExpression
  const move = step === 4 && !reducedMotion ? 'turn' : undefined

  return (
    <div
      ref={hostRef}
      className="sx-onb-sema"
      data-testid="onboarding-sema"
      data-step={step}
      data-motion={activeMotion}
      data-motion-parity={motionKey % 2}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      aria-hidden="true"
    >
      <div className="sx-onb-sema-stage">
        <Sema
          size={resolvedSize}
          state="idle"
          expression={expression}
          shape="classic"
          tail="original"
          skin="blueberry"
          interactive={!reducedMotion && step !== 4}
          followCursor={false}
          lookAt={step === 4 ? null : lookAt}
          showTail={true}
          move={move}
          animationPaused={paused}
          decorative={true}
        />
      </div>
    </div>
  )
}
