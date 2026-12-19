import { useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Sema } from '../../sema/Sema'
import { OnboardingUnitCircle, type WelcomeBeat } from '../OnboardingUnitCircle'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

const TITLES = ['Drag to 30°', 'Find the Other One', 'Earn the Card'] as const

/**
 * The warm-up the owner approved (AGREED R5): one unit circle on stage for three beats. It stays
 * mounted across the beats, so the circle moves on instead of being drawn again.
 */
export function ScenesStep({ beat, next, showSema }: StepProps & { beat: WelcomeBeat }) {
  const reduced = Boolean(useReducedMotion())
  const check = useRef<(() => void) | null>(null)
  const [status, setStatus] = useState({ beat0Hit: false, beat1Solved: false })
  const [mood, setMood] = useState<'happy' | 'curious' | 'excited'>('happy')
  // Beat two asks a question: the key checks the answer until it is right.
  const checking = beat === 1 && !status.beat1Solved
  return (
    <Step
      testId={`onboarding-scene-${beat}`}
      wide
      action={
        checking
          ? { label: 'Check', testId: 'uc-beat1-check', onPress: () => check.current?.() }
          : { label: beat === 2 ? 'Get Started' : 'Next', testId: 'onboarding-next', onPress: () => next() }
      }
    >
      <OnboardingUnitCircle
        beat={beat}
        reduced={reduced}
        checkRef={check}
        onBeatStatusChange={setStatus}
        onSemaReact={setMood}
        headerSlot={
          <div className="sx-onb-head">
            {showSema && (
              <Sema variant="full" size={56} state={beat === 2 ? 'celebrate' : 'idle'} expression={beat === 2 ? 'excited' : mood} shape="classic" skin="blueberry" showTail={true} interactive={false} followCursor={false} animationPaused={reduced} decorative={true} />
            )}
            <h1 key={beat} className="sx-onb-title is-beat" tabIndex={-1}>
              {TITLES[beat]}
            </h1>
          </div>
        }
      />
    </Step>
  )
}
