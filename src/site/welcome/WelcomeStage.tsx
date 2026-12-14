import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import type { SemaLookPoint } from '../sema/Sema'
import { WelcomeSema, type WelcomeSemaMove } from './WelcomeSema'
import { WelcomeTry, type TryAnswer } from './WelcomeTry'
import './welcome.css'

/**
 * The welcome's two pages (plan/blueprints/onboarding-v2.md): Sema's page and the form's page, side
 * by side on a desk like an open book, stacked on a phone. It plays the arrival once: an ink
 * semicolon falls into the middle of the screen, wakes up as Sema, and Sema glides to its page
 * while the words and the form come in. Any key or press skips to the end. On a phone the same
 * design folds up so the whole form fits, and opens again. Only transform and opacity move (N41):
 * the fold is laid out by the browser and animated from where things were by framer-motion.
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
/** How long Sema "types" before a line: the first line of the welcome, and every later one. */
const TYPING_FIRST = 0.6
const TYPING_NEXT = 0.3
/** What Sema says when it is tapped, in turn. */
const POKE_LINES = ['Boop.', 'Hehe, that tickles.', 'Again!'] as const
/** The headline's size on a folded phone. */
const FOLDED_TITLE = 26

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

/**
 * The headline's size in pixels, from the window's width and height within limits, so a small
 * window gets a smaller headline before anything is cut. Sema stands at the end of it as its
 * semicolon, so Sema is sized from the same number. Read on resize only.
 */
function useTitleSize(phone: boolean, folded: boolean): number {
  const read = () => {
    if (typeof window === 'undefined') return 120
    const { innerWidth: w, innerHeight: h } = window
    if (phone) return folded ? FOLDED_TITLE : Math.round(Math.min(46, Math.max(30, Math.min(w * 0.105, h * 0.052))))
    return Math.round(Math.min(164, Math.max(80, Math.min(w * 0.1, h * 0.165))))
  }
  const [size, setSize] = useState(read)
  useEffect(() => {
    const onResize = () => setSize(read())
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // read depends only on phone and folded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, folded])
  return size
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
  /** A key for the form page's content: a new key fades the old content out and raises the new in. */
  pageKey: string
  /** On a phone, the top may fold up so the form fits (the account step only). */
  foldable?: boolean
  channelLabel?: string | null
  /** Called once the arrival has finished (or was skipped). */
  onArrived?: () => void
  /** Settings' Show Sema. Off, the welcome keeps its words and says Sema's lines plainly. */
  showSema?: boolean
  /** Offer the small question on Sema's page (on a desk, before the account). */
  showTry?: boolean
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
  showTry = false,
  foldable = false,
  testId = 'welcome',
}: WelcomeStageProps) {
  const reduced = Boolean(useReducedMotion())
  const phone = usePhone()
  const [kind] = useState<ArrivalKind>(readArrivalKind)
  const [skipped, setSkipped] = useState(false)
  const [arrived, setArrived] = useState(false)
  const instant = reduced || skipped
  const [crtDone, setCrtDone] = useState(instant)
  const full = kind === 'full' && !instant
  const crtActive = !instant && !crtDone

  useEffect(() => {
    if (!crtActive) {
      setCrtDone(true)
      return
    }
    const timer = window.setTimeout(() => setCrtDone(true), 700)
    return () => window.clearTimeout(timer)
  }, [crtActive])
  const rootRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLSpanElement>(null)
  // Where the middle of the screen is, from Sema's own place: the arrival starts there.
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null)
  // A phone folds the top up so the whole form fits; see the fold below.
  const [folded, setFolded] = useState(false)
  const canFold = phone && foldable
  const isFolded = canFold && folded
  useEffect(() => {
    if (!canFold) setFolded(false)
  }, [canFold])
  const titleSize = useTitleSize(phone, isFolded)
  // Sema is the headline's semicolon: a little larger than a letter, so its face reads.
  const semaSize = Math.round(titleSize * (phone ? 1.45 : 0.98))

  // What Sema says about the small question or a poke, until the welcome says something new.
  const [said, setSaid] = useState<{ text: string; move?: WelcomeSemaMove; key: number } | null>(null)
  useEffect(() => setSaid(null), [bubble, pageKey])
  const onTry = (answer: TryAnswer) =>
    setSaid(prev => ({ text: answer.say, move: answer.right ? 'cheer' : 'curious', key: (prev?.key ?? 0) + 1 }))
  const pokes = useRef(0)
  const onPoke = () => {
    const text = POKE_LINES[pokes.current % POKE_LINES.length]!
    pokes.current += 1
    setSaid(prev => ({ text, key: (prev?.key ?? 0) + 1 }))
  }
  const shownBubble = said?.text ?? bubble
  const shownMove = said?.move ?? move
  const shownMoveKey = said?.move ? -said.key : moveKey

  // The fold. Swiping or scrolling up, or touching anything on the sheet, folds it; tapping the
  // folded top, or pulling down at the top of the page, opens it again. A touch that starts on
  // Sema is a pull on Sema, not a swipe.
  const touchY = useRef<number | null>(null)
  const fold = () => {
    if (canFold && !folded) setFolded(true)
  }
  const unfold = () => {
    if (canFold && folded) setFolded(false)
  }
  const atTop = () => (rootRef.current?.scrollTop ?? 0) <= 0
  const foldHandlers = canFold
    ? {
        onScroll: () => {
          if ((rootRef.current?.scrollTop ?? 0) > 4) fold()
        },
        onWheel: (event: React.WheelEvent) => {
          if (event.deltaY > 0) fold()
          else if (event.deltaY < 0 && atTop()) unfold()
        },
        onTouchStart: (event: React.TouchEvent) => {
          const onSema = event.target instanceof Element && event.target.closest('.sx-pixel-sema')
          touchY.current = onSema ? null : (event.touches[0]?.clientY ?? null)
        },
        onTouchMove: (event: React.TouchEvent) => {
          const start = touchY.current
          const y = event.touches[0]?.clientY
          if (start === null || y === undefined) return
          if (y - start < -10) fold()
          else if (y - start > 48 && atTop()) {
            touchY.current = null
            unfold()
          }
        },
      }
    : {}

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
  // The first line waits for Sema to arrive; every later one comes at once.
  const bubbleDelay = arrived ? 0 : at(ARRIVAL.bubble)
  const rise = (i: number) => ({
    initial: instant ? false : ({ opacity: 0, y: 14 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, ease: EASE_RISE, delay: at(ARRIVAL.words + i * 0.06) },
  })

  const sema = showSema && (
    <span ref={anchorRef} className="sx-wel-sema-anchor" style={{ width: semaSize }}>
      {offset && (
        <m.span
          className="sx-wel-sema-glide"
          initial={full ? { x: offset.x, y: offset.y, scale: phone ? 2.2 : 1.6 } : instant ? false : { opacity: 0 }}
          animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          transition={full ? { duration: 0.7, delay: ARRIVAL.glide, ease: EASE_GLIDE } : { duration: instant ? 0 : 0.4 }}
        >
          {full && <InkSemicolon size={semaSize} />}
          <m.span
            className="sx-wel-sema-live"
            initial={full ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, delay: full ? ARRIVAL.wake : 0 }}
          >
            <WelcomeSema
              size={semaSize}
              move={!arrived && full ? 'idle' : shownMove}
              moveKey={shownMoveKey}
              lookAt={lookAt}
              reducedMotion={reduced}
              onPoke={onPoke}
            />
          </m.span>
          <Burst playKey={burstKey} reduced={reduced} />
        </m.span>
      )}
      <SemaSays text={shownBubble} delay={bubbleDelay} first={!arrived} reduced={instant} hidden={isFolded} />
    </span>
  )

  return (
    <div className="sx-wel-crt-stage" data-crt={crtActive ? 'playing' : 'done'} data-testid="welcome-crt-stage">
      {crtActive && <span className="sx-wel-crt-beam" aria-hidden="true" data-testid="welcome-crt-beam" />}
      <m.div
        ref={rootRef}
        layoutScroll
        className={crtActive ? 'sx-wel sx-wel-crt' : 'sx-wel'}
        data-testid={testId}
        data-arrival={instant ? 'done' : kind}
        data-arrived={arrived ? 'true' : 'false'}
        data-layout={phone ? 'phone' : 'desk'}
        data-folded={isFolded ? 'true' : 'false'}
        style={{ ['--wel-title' as string]: `${titleSize}px` }}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'sx-wel-crt-in') {
            setCrtDone(true)
          }
        }}
        {...foldHandlers}
      >
      <section
        className="sx-wel-sema-page"
        aria-label="Welcome to Syntax"
        onClick={event => {
          if (event.target instanceof Element && event.target.closest('.sx-pixel-sema')) return
          unfold()
        }}
      >
        <m.p
          className="sx-wel-wordmark"
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: isFolded ? 0 : 1, y: isFolded ? -12 : 0 }}
          transition={{ duration: isFolded ? 0.2 : 0.4, delay: isFolded ? 0 : at(ARRIVAL.words) }}
        >
          Syntax{channelLabel ? <span className="sx-wel-channel"> {channelLabel}</span> : null}
        </m.p>

        {/* What Sema says, for screen readers: the bubble itself is only for the eye. */}
        <p className="sx-wel-said" role="status" data-testid="welcome-said">
          {shownBubble}
        </p>
        {!showSema && (
          <AnimatePresence mode="wait" initial={false}>
            <m.p
              key={shownBubble}
              className="sx-wel-bubble"
              data-plain="true"
              aria-hidden="true"
              data-testid="welcome-bubble"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              {shownBubble}
            </m.p>
          </AnimatePresence>
        )}

        <div className="sx-wel-hero">
          <m.h1 className="sx-wel-title" aria-label="Learn by doing." layout={phone ? true : undefined} transition={PAGE_SPRING}>
            <m.span className="sx-wel-word" {...rise(0)}>
              Learn{' '}
            </m.span>
            <m.span className="sx-wel-word" {...rise(1)}>
              by{' '}
            </m.span>
            <span className="sx-wel-word is-last">
              <m.span className="sx-wel-word-text" {...rise(2)}>
                doing
              </m.span>
              {sema || <span aria-hidden="true">.</span>}
            </span>
          </m.h1>
          {showTry && !phone && (
            <m.div className="sx-wel-try-slot" {...rise(4)}>
              <WelcomeTry onAnswer={onTry} />
            </m.div>
          )}
        </div>
      </section>

      <m.section
        className="sx-wel-form-page"
        aria-label="Your account"
        layout={phone ? 'position' : undefined}
        onPointerDown={fold}
        onFocusCapture={fold}
        initial={instant ? false : phone ? { y: '100%' } : { opacity: 0, x: 40 }}
        animate={phone ? { y: 0 } : { opacity: 1, x: 0 }}
        transition={
          phone
            ? { duration: instant ? 0 : 0.6, ease: [0.16, 1, 0.3, 1], delay: at(ARRIVAL.page - 0.1), layout: PAGE_SPRING }
            : { ...PAGE_SPRING, delay: at(ARRIVAL.page), opacity: { duration: 0.3, delay: at(ARRIVAL.page) } }
        }
      >
        <div className="sx-wel-form-column">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={pageKey}
              className="sx-wel-moment"
              data-testid={`welcome-moment-${pageKey}`}
              initial={{ opacity: 0, y: reduced ? 0 : 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.3, ease: EASE_RISE }}
            >
              {children}
            </m.div>
          </AnimatePresence>
        </div>
      </m.section>
      {crtActive && <span className="sx-wel-crt-flash" aria-hidden="true" data-testid="welcome-crt-flash" />}
    </m.div>
    </div>
  )
}

/**
 * Sema's line, like a message being typed: a bubble with three dots, then the line's own bubble
 * springs out of Sema's side and its words pop in one after another. Reduced motion: the line at once.
 */
function SemaSays({ text, delay, first, reduced, hidden }: { text: string; delay: number; first: boolean; reduced: boolean; hidden: boolean }) {
  // The line whose typing has finished. A new line is typed before it is said.
  const [typed, setTyped] = useState<string | null>(reduced ? text : null)
  useEffect(() => {
    if (reduced) {
      setTyped(text)
      return
    }
    const timer = window.setTimeout(() => setTyped(text), (delay + (first ? TYPING_FIRST : TYPING_NEXT)) * 1000)
    return () => window.clearTimeout(timer)
  }, [text, delay, first, reduced])
  const said = typed === text
  const words = text.split(' ')
  return (
    <m.span
      className="sx-wel-says"
      aria-hidden="true"
      initial={false}
      animate={{ opacity: hidden ? 0 : 1, scale: hidden ? 0.6 : 1 }}
      transition={{ duration: 0.2 }}
      style={{ pointerEvents: 'none' }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {said ? (
          <m.span
            key={`said:${text}`}
            className="sx-wel-bubble"
            data-testid="welcome-bubble"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
            transition={reduced ? { duration: 0.15 } : { ...BUBBLE_SPRING, opacity: { duration: 0.12 } }}
          >
            {words.map((word, i) => (
              <span key={i}>
                {i > 0 ? ' ' : null}
                <m.span
                  className={/^Sema\b/.test(word) ? 'sx-wel-says-word is-name' : 'sx-wel-says-word'}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: EASE_RISE, delay: 0.06 + i * 0.04 }}
                >
                  {word}
                </m.span>
              </span>
            ))}
            <BubbleTail />
          </m.span>
        ) : (
          <m.span
            key={`typing:${text}`}
            className="sx-wel-bubble is-typing"
            data-testid="welcome-bubble-typing"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.1 } }}
            transition={{ ...BUBBLE_SPRING, delay, opacity: { duration: 0.12, delay } }}
          >
            {[0, 1, 2].map(i => (
              <m.span
                key={i}
                className="sx-wel-dot"
                animate={{ y: [0, -4, 0], opacity: [0.35, 1, 0.35] }}
                transition={{ duration: 0.54, repeat: Infinity, ease: 'easeInOut', delay: i * 0.12 }}
              />
            ))}
            <BubbleTail />
          </m.span>
        )}
      </AnimatePresence>
    </m.span>
  )
}

/** The bubble's tail, curling down toward Sema's head. Its fill covers the bubble's edge where they join. */
function BubbleTail() {
  return (
    <svg className="sx-wel-tail" viewBox="0 0 22 18" aria-hidden="true">
      <path className="sx-wel-tail-fill" d="M3 0C4 7 3 12 0 17C8 15 15 9 19 0Z" />
      <path className="sx-wel-tail-line" d="M3 0C4 7 3 12 0 17C8 15 15 9 19 0" />
    </svg>
  )
}

/** Sema before it wakes: a plain ink semicolon that falls in, dot first, then the comma. */
function InkSemicolon({ size }: { size: number }) {
  const fall = typeof window === 'undefined' ? 400 : window.innerHeight * 0.55
  return (
    <m.span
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
    </m.span>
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
