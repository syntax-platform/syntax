import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import type { SemaLookPoint } from '../sema/Sema'
import { WelcomeSema, type WelcomeSemaMove } from './WelcomeSema'
import './welcome.css'

/**
 * The welcome's two pages (plan/blueprints/onboarding-v2.md): Sema's page and the form's page, side
 * by side on a desk like an open book, stacked on a phone. It plays the arrival once: an ink
 * semicolon falls into the middle of the screen, wakes up as Sema, and Sema glides to its page
 * while the words and the form come in. Any key or press skips to the end. Only transform and
 * opacity move (N41).
 */

/** Seen on this device before: the short arrival. */
const SEEN_KEY = 'syntax.welcome.seen.v1'
/** The arrival's beats, in seconds from the first frame. */
export const ARRIVAL = {
  dotFall: 0.52,
  commaIn: 0.52,
  wake: 0.9,
  glide: 1.15,
  words: 1.3,
  bubble: 1.5,
  page: 1.6,
  done: 1.9,
} as const

const EASE_FALL = [0.13, 0.56, 0.49, 0.93] as const
const EASE_GLIDE = [0.32, 0.72, 0, 1] as const
const EASE_RISE = [0.22, 1, 0.36, 1] as const
const BUBBLE_SPRING = { type: 'spring', damping: 19, mass: 0.95, stiffness: 240 } as const
const PAGE_SPRING = { type: 'spring', damping: 30, mass: 0.9, stiffness: 260 } as const

export type ArrivalKind = 'full' | 'short'

/** Read once per page load: React runs state set-up twice in development, and the second read would always say "seen". */
let arrivalKindOnce: ArrivalKind | null = null

function readArrivalKind(): ArrivalKind {
  if (arrivalKindOnce === null) arrivalKindOnce = readArrivalKindFromStorage()
  return arrivalKindOnce
}

function readArrivalKindFromStorage(): ArrivalKind {
  try {
    const seen = localStorage.getItem(SEEN_KEY) === '1'
    localStorage.setItem(SEEN_KEY, '1')
    return seen ? 'short' : 'full'
  } catch {
    return 'full'
  }
}

const PHONE_QUERY = '(max-width: 899px), (max-height: 559px)'

function usePhone(): boolean {
  const [phone, setPhone] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_QUERY).matches,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(PHONE_QUERY)
    const onChange = () => setPhone(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return phone
}

export interface WelcomeStageProps {
  /** Sema's speech bubble. A new text springs a new bubble. */
  bubble: string
  move: WelcomeSemaMove
  moveKey: number
  lookAt: SemaLookPoint | null
  /** The burst of dots and commas around Sema (You're In). A new value plays it again. */
  burstKey?: number
  /** The form's page. */
  children: ReactNode
  /** A key for the form page's content: a new key slides the old content out and the new in. */
  pageKey: string
  channelLabel?: string | null
  /** Called once the arrival has finished (or was skipped). */
  onArrived?: () => void
  /** Settings' Show Sema. Off, the welcome keeps its words and says Sema's lines plainly. */
  showSema?: boolean
  testId?: string
}

export function WelcomeStage({
  bubble,
  move,
  moveKey,
  lookAt,
  burstKey = 0,
  children,
  pageKey,
  channelLabel,
  onArrived,
  showSema = true,
  testId = 'welcome',
}: WelcomeStageProps) {
  const reduced = Boolean(useReducedMotion())
  const phone = usePhone()
  const [kind] = useState<ArrivalKind>(readArrivalKind)
  const [skipped, setSkipped] = useState(false)
  const [arrived, setArrived] = useState(false)
  const instant = reduced || skipped
  const full = kind === 'full' && !instant
  const anchorRef = useRef<HTMLDivElement>(null)
  // Where the middle of the screen is, from Sema's own place: the arrival starts there.
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null)
  const semaSize = phone ? 112 : 216

  useLayoutEffect(() => {
    const el = anchorRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setOffset({
      x: window.innerWidth / 2 - (rect.left + rect.width / 2),
      y: window.innerHeight / 2 - (rect.top + rect.height / 2),
    })
  }, [])

  // The arrival ends by itself, or at once on any key or press.
  useEffect(() => {
    if (arrived) return
    const end = () => setArrived(true)
    if (instant) {
      end()
      return
    }
    const timer = window.setTimeout(end, (full ? ARRIVAL.done : 0.6) * 1000)
    const skip = () => setSkipped(true)
    window.addEventListener('keydown', skip, { once: true })
    window.addEventListener('pointerdown', skip, { once: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [arrived, instant, full])

  const onArrivedRef = useRef(onArrived)
  onArrivedRef.current = onArrived
  useEffect(() => {
    if (arrived) onArrivedRef.current?.()
  }, [arrived])

  const at = (seconds: number) => (instant ? 0 : full ? seconds : Math.min(seconds, 0.2))
  const words = ['Learn', 'by', 'doing.']
  // The first line waits for Sema to arrive; every later one comes at once.
  const bubbleDelay = arrived ? 0 : at(ARRIVAL.bubble)

  return (
    <div
      className="sx-wel"
      data-testid={testId}
      data-arrival={instant ? 'done' : kind}
      data-arrived={arrived ? 'true' : 'false'}
      data-layout={phone ? 'phone' : 'desk'}
    >
      <section className="sx-wel-sema-page" aria-label="Welcome to Syntax">
        <m.p
          className="sx-wel-wordmark"
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: at(ARRIVAL.words) }}
        >
          Syntax{channelLabel ? <span className="sx-wel-channel"> {channelLabel}</span> : null}
        </m.p>

        <div className="sx-wel-sema-row">
          {showSema && (
            <div ref={anchorRef} className="sx-wel-sema-anchor" style={{ width: semaSize }}>
              {offset && (
                <m.div
                  className="sx-wel-sema-glide"
                  initial={full ? { x: offset.x, y: offset.y, scale: phone ? 1.5 : 1.25 } : instant ? false : { opacity: 0 }}
                  animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                  transition={
                    full
                      ? { duration: 0.7, delay: ARRIVAL.glide, ease: EASE_GLIDE }
                      : { duration: instant ? 0 : 0.4 }
                  }
                >
                  {full && <InkSemicolon size={semaSize} />}
                  <m.div
                    className="sx-wel-sema-live"
                    initial={full ? { opacity: 0 } : false}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25, delay: full ? ARRIVAL.wake : 0 }}
                  >
                    <WelcomeSema
                      size={semaSize}
                      move={!arrived && full ? 'idle' : move}
                      moveKey={moveKey}
                      lookAt={lookAt}
                      reducedMotion={reduced}
                    />
                  </m.div>
                  <Burst playKey={burstKey} reduced={reduced} />
                </m.div>
              )}
            </div>
          )}

          <AnimatePresence mode="wait" initial={!instant}>
            <m.p
              key={bubble}
              className="sx-wel-bubble"
              data-plain={showSema ? undefined : 'true'}
              role="status"
              data-testid="welcome-bubble"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
              transition={{ ...BUBBLE_SPRING, delay: bubbleDelay, opacity: { duration: 0.12, delay: bubbleDelay } }}
            >
              {bubble}
            </m.p>
          </AnimatePresence>
        </div>

        <h1 className="sx-wel-title">
          {words.map((word, i) => (
            <m.span
              key={word}
              className="sx-wel-word"
              initial={instant ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: EASE_RISE, delay: at(ARRIVAL.words + i * 0.06) }}
            >
              {word}
              {i < words.length - 1 ? ' ' : ''}
            </m.span>
          ))}
        </h1>
        <m.p
          className="sx-wel-line"
          initial={instant ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE_RISE, delay: at(ARRIVAL.words + 0.22) }}
        >
          Short lessons you work out yourself.
        </m.p>
      </section>

      <m.section
        className="sx-wel-form-page"
        aria-label="Your account"
        initial={instant ? false : phone ? { y: '100%' } : { opacity: 0, x: 40 }}
        animate={phone ? { y: 0 } : { opacity: 1, x: 0 }}
        transition={
          phone
            ? { duration: instant ? 0 : 0.6, ease: [0.16, 1, 0.3, 1], delay: at(ARRIVAL.page - 0.1) }
            : { ...PAGE_SPRING, delay: at(ARRIVAL.page), opacity: { duration: 0.3, delay: at(ARRIVAL.page) } }
        }
      >
        <div className="sx-wel-form-column">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={pageKey}
              className="sx-wel-moment"
              data-testid={`welcome-moment-${pageKey}`}
              initial={{ opacity: 0, x: reduced ? 0 : 120 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduced ? 0 : -120, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
              transition={PAGE_SPRING}
            >
              {children}
            </m.div>
          </AnimatePresence>
        </div>
      </m.section>
    </div>
  )
}

/** Sema before it wakes: a plain ink semicolon that falls in, dot first, then the comma. */
function InkSemicolon({ size }: { size: number }) {
  const fall = typeof window === 'undefined' ? 400 : window.innerHeight * 0.55
  return (
    <m.div
      className="sx-wel-ink"
      aria-hidden="true"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.25, delay: ARRIVAL.wake }}
      style={{ width: size, ['--ink-size' as string]: `${size}px` }}
    >
      <m.span
        className="sx-wel-ink-dot"
        initial={{ y: -fall, scaleX: 1, scaleY: 1 }}
        animate={{ y: [-fall, 0, 0, 0], scaleX: [1, 1, 1.13, 1], scaleY: [1, 1, 0.87, 1] }}
        transition={{ duration: 0.7, times: [0, ARRIVAL.dotFall / 0.7, 0.86, 1], ease: [EASE_FALL, 'easeOut', 'easeOut'] }}
      />
      <m.svg
        className="sx-wel-ink-comma"
        viewBox="0 0 40 60"
        initial={{ opacity: 0, rotate: -70, scale: 0.6 }}
        animate={{ opacity: 1, rotate: 0, scale: 1 }}
        transition={{ type: 'spring', damping: 18, mass: 0.7, stiffness: 180, delay: ARRIVAL.commaIn, opacity: { duration: 0.1, delay: ARRIVAL.commaIn } }}
      >
        <path d="M20 2c10 0 17 7.5 17 18 0 17-11 32-28 38l-3-6c9-4.5 14.5-11 15.5-18C12 33 4 26.5 4 18 4 9 11 2 20 2z" />
      </m.svg>
    </m.div>
  )
}

const BURST = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 - Math.PI / 2
  const r = 96 + (i % 3) * 22
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, comma: i % 2 === 1, rotate: (i * 47) % 180 }
})

/** Dots and commas thrown out around Sema, then gone. */
function Burst({ playKey, reduced }: { playKey: number; reduced: boolean }) {
  if (!playKey || reduced) return null
  return (
    <div className="sx-wel-burst" aria-hidden="true" key={playKey}>
      {BURST.map((spark, i) => (
        <m.span
          key={i}
          className={spark.comma ? 'sx-wel-spark is-comma' : 'sx-wel-spark'}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
          animate={{
            x: [0, spark.x, spark.x * 1.08],
            y: [0, spark.y, spark.y * 1.08 + 18],
            opacity: [0, 1, 0],
            scale: [0.4, 1, 0.7],
            rotate: [0, spark.rotate, spark.rotate + 40],
          }}
          transition={{ duration: 1, times: [0, 0.45, 1], ease: EASE_RISE, delay: 0.25 + i * 0.03 }}
        />
      ))}
    </div>
  )
}
