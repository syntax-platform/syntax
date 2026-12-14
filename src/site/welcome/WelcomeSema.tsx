import { useEffect } from 'react'
import { m, useAnimationControls } from 'framer-motion'
import { Sema, type SemaExpressionName, type SemaLookPoint, type SemaState } from '../sema/Sema'

/**
 * Sema on the welcome, behind one small contract so a new Sema (the 3D one being built on
 * feat/sema-3d) can replace what is inside without the welcome changing. The welcome moves the
 * whole body through the page; this component only says what the body itself does for each move.
 * The moves and their timings: private planning notes, onboarding/sema-moves-needed.md.
 */
export type WelcomeSemaMove = 'wake' | 'idle' | 'talk' | 'greet' | 'curious' | 'cheer'

export interface WelcomeSemaProps {
  size: number
  move: WelcomeSemaMove
  /** A new value plays the move again. */
  moveKey: number
  lookAt: SemaLookPoint | null
  reducedMotion: boolean
  paused?: boolean
  /** A tap on Sema (not a pull). */
  onPoke?: () => void
}

const EXPRESSION: Record<WelcomeSemaMove, SemaExpressionName> = {
  wake: 'happy',
  idle: 'happy',
  talk: 'happy',
  // Sign In: the widest smile, eyes shut in happy arches.
  greet: 'laughing',
  curious: 'curious',
  cheer: 'excited',
}

const STATE: Partial<Record<WelcomeSemaMove, SemaState>> = { cheer: 'celebrate' }

/** The body's own motion for each move: transform only (N41). */
function bodyMotion(move: WelcomeSemaMove) {
  switch (move) {
    case 'wake':
      // One small hop as the eyes open.
      return { animate: { y: [0, -14, 0] }, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const } }
    case 'talk':
      // A lift and settle as a new bubble springs out.
      return { animate: { y: [0, -6, 0], scaleX: [1, 0.975, 1] }, transition: { duration: 0.4, ease: 'easeOut' as const } }
    case 'greet':
      // A small hop that lands with a squash.
      return {
        animate: { y: [0, 3, -16, 0, 0], scaleX: [1, 1.06, 0.97, 1.05, 1], scaleY: [1, 0.93, 1.04, 0.95, 1] },
        transition: { duration: 0.62, times: [0, 0.16, 0.5, 0.78, 1], ease: 'easeOut' as const },
      }
    case 'cheer':
      // Squash, jump with one full roll, land with a squash.
      return {
        animate: {
          y: [0, 6, -64, 0, 0],
          scaleX: [1, 1.12, 0.94, 1.1, 1],
          scaleY: [1, 0.86, 1.06, 0.9, 1],
          rotate: [0, 0, 360, 360, 360],
        },
        transition: { duration: 1.2, times: [0, 0.14, 0.55, 0.78, 1], ease: [0.17, 0.02, 0.06, 0.81] as const },
      }
    default:
      return { animate: { y: 0, scaleX: 1, scaleY: 1, rotate: 0 }, transition: { duration: 0.3 } }
  }
}

export function WelcomeSema({ size, move, moveKey, lookAt, reducedMotion, paused = false, onPoke }: WelcomeSemaProps) {
  // The body's move plays again for each new key. Sema itself stays, so a pull or a poke is never cut short.
  const body = useAnimationControls()
  useEffect(() => {
    if (reducedMotion) return
    const motion = bodyMotion(move)
    void body.start(motion.animate, motion.transition)
  }, [body, move, moveKey, reducedMotion])
  return (
    <m.div className="sx-wel-sema-body" initial={false} animate={body} style={{ width: size }}>
      <Sema
        variant="full"
        size={size}
        state={STATE[move] ?? 'idle'}
        expression={EXPRESSION[move]}
        shape="classic"
        skin="blueberry"
        showTail={true}
        followCursor={false}
        // Press and pull to stretch it, tap to poke it: the same Sema as on Profile.
        interactive={true}
        onPoke={onPoke}
        lookAt={lookAt}
        blinkKey={move === 'wake' || move === 'cheer' || move === 'greet' ? moveKey + 1 : 0}
        animationPaused={paused || reducedMotion}
        decorative={true}
      />
    </m.div>
  )
}
