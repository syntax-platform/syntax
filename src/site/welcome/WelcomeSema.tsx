import { m } from 'framer-motion'
import { Sema, type SemaExpressionName, type SemaLookPoint, type SemaState } from '../sema/Sema'

/**
 * Sema on the welcome, behind one small contract so a new Sema (the 3D one being built on
 * feat/sema-3d) can replace what is inside without the welcome changing. The welcome moves the
 * whole body through the page; this component only says what the body itself does for each move.
 * The moves and their timings: private planning notes, onboarding/sema-moves-needed.md.
 */
export type WelcomeSemaMove = 'wake' | 'idle' | 'talk' | 'curious' | 'cheer'

export interface WelcomeSemaProps {
  size: number
  move: WelcomeSemaMove
  /** A new value plays the move again. */
  moveKey: number
  lookAt: SemaLookPoint | null
  reducedMotion: boolean
  paused?: boolean
}

const EXPRESSION: Record<WelcomeSemaMove, SemaExpressionName> = {
  wake: 'happy',
  idle: 'happy',
  talk: 'happy',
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

export function WelcomeSema({ size, move, moveKey, lookAt, reducedMotion, paused = false }: WelcomeSemaProps) {
  const motion = reducedMotion ? { animate: {}, transition: { duration: 0 } } : bodyMotion(move)
  return (
    <m.div
      key={`${move}-${moveKey}`}
      className="sx-wel-sema-body"
      initial={false}
      animate={motion.animate}
      transition={motion.transition}
      style={{ width: size }}
    >
      <Sema
        variant="full"
        size={size}
        state={STATE[move] ?? 'idle'}
        expression={EXPRESSION[move]}
        shape="classic"
        skin="blueberry"
        showTail={true}
        followCursor={false}
        interactive={false}
        lookAt={lookAt}
        blinkKey={move === 'wake' || move === 'cheer' ? moveKey + 1 : 0}
        animationPaused={paused || reducedMotion}
        decorative={true}
      />
    </m.div>
  )
}
