import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import type { SemaLookPoint } from '../sema/Sema'
import { WelcomeSema, type WelcomeSemaMove } from './WelcomeSema'
import './welcome.css'

/**
 * The full-screen Sign-In stage (EXPERIENCE.md section 3):
 * Sema's page and the form's page, side by side on a desk like an open book,
 * stacked on a phone. Plays the CRT switch-on when it opens, followed by Sema
 * waking up as the semicolon of "Learn by doing" and a moving line that
 * rewrites itself through what Syntax is for. No speech pop-ups and no Try One.
 */

const SEEN_KEY = 'syntax.welcome.seen.v1'

export const ARRIVAL = {
  dotFall: 0.52,
  commaIn: 0.52,
  wake: 0.9,
  glide: 1.15,
  words: 1.3,
  tagline: 1.48,
  page: 1.56,
  done: 1.9,
} as const

export const REWRITE_LINES = [
  'Graph a line.',
  'Sort a list.',
  'Prove a pattern.',
  'Trace a circuit.',
  'Hear a wave.',
] as const

const EASE_FALL = [0.13, 0.56, 0.49, 0.93] as const
const EASE_GLIDE = [0.32, 0.72, 0, 1] as const
const EASE_RISE = [0.22, 1, 0.36, 1] as const
const PAGE_SPRING = { type: 'spring', damping: 30, mass: 0.9, stiffness: 260 } as const
const FOLDED_TITLE = 26

export type ArrivalKind = 'full' | 'short'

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

function useTitleSize(phone: boolean, folded: boolean): number {
  const read = () => {
    if (typeof window === 'undefined') return 120
    const { innerWidth: w, innerHeight: h } = window
    if (phone) return folded ? FOLDED_TITLE : Math.round(Math.min(46, Math.max(30, Math.min(w * 0.105, h * 0.052))))
    return Math.round(Math.min(156, Math.max(76, Math.min(w * 0.095, h * 0.155))))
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

/**
 * A single calm line that rewrites itself through what Syntax is for
 * ("Graph a line.", "Sort a list.", "Prove a pattern.").
 * Honours prefers-reduced-motion by staying on the first line without looping.
 */
function RewritingTagline({ reduced }: { reduced: boolean }) {
  const [lineIndex, setLineIndex] = useState(0)
  const [charCount, setCharCount] = useState<number>(() => (reduced ? REWRITE_LINES[0].length : 0))
  const [phase, setPhase] = useState<'typing' | 'holding' | 'erasing'>('typing')

  useEffect(() => {
    if (reduced) {
      setLineIndex(0)
      setCharCount(REWRITE_LINES[0].length)
      return
    }
    const line = REWRITE_LINES[lineIndex] ?? REWRITE_LINES[0]
    let delay = 52
    if (phase === 'typing') {
      if (charCount >= line.length) {
        delay = 2100
        const timer = window.setTimeout(() => setPhase('erasing'), delay)
        return () => window.clearTimeout(timer)
      }
      delay = 46
      const timer = window.setTimeout(() => setCharCount(c => c + 1), delay)
      return () => window.clearTimeout(timer)
    }
    if (phase === 'erasing') {
      if (charCount <= 0) {
        delay = 220
        const timer = window.setTimeout(() => {
          setLineIndex(i => (i + 1) % REWRITE_LINES.length)
          setPhase('typing')
        }, delay)
        return () => window.clearTimeout(timer)
      }
      delay = 28
      const timer = window.setTimeout(() => setCharCount(c => Math.max(0, c - 1)), delay)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [reduced, lineIndex, charCount, phase])

  const line = REWRITE_LINES[lineIndex] ?? REWRITE_LINES[0]
  const visibleText = reduced ? REWRITE_LINES[0] : line.slice(0, charCount)

  return (
    <p className="sx-wel-tagline" data-testid="welcome-tagline" aria-live="off">
      <span className="sx-sr-only">{REWRITE_LINES.join(' ')}</span>
      <span aria-hidden="true" className="sx-wel-tagline-text">
        {visibleText}
      </span>
      {!reduced && <span aria-hidden="true" className="sx-wel-tagline-caret" />}
    </p>
  )
}

export interface WelcomeStageProps {
  move: WelcomeSemaMove
  moveKey: number
  lookAt: SemaLookPoint | null
  burstKey?: number
  children: ReactNode
  pageKey: string
  foldable?: boolean
  channelLabel?: string | null
  onArrived?: () => void
  showSema?: boolean
  testId?: string
}

export function WelcomeStage({
  move,
  moveKey,
  lookAt,
  burstKey = 0,
  children,
  pageKey,
  channelLabel,
  onArrived,
  showSema = true,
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
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null)
  const [folded, setFolded] = useState(false)
  const canFold = phone && foldable
  const isFolded = canFold && folded
  useEffect(() => {
    if (!canFold) setFolded(false)
  }, [canFold])
  const titleSize = useTitleSize(phone, isFolded)
  const semaSize = Math.round(titleSize * (phone ? 1.45 : 0.98))

  const [pokeKey, setPokeKey] = useState(0)
  const onPoke = () => setPokeKey(k => k + 1)
  const shownMove: WelcomeSemaMove = pokeKey > 0 ? 'greet' : move
  const shownMoveKey = pokeKey > 0 ? -pokeKey : moveKey

  useEffect(() => {
    setPokeKey(0)
  }, [move, moveKey, pageKey])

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

            {!isFolded && (
              <m.div
                className="sx-wel-tagline-slot"
                initial={instant ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE_RISE, delay: at(ARRIVAL.tagline) }}
              >
                <RewritingTagline reduced={reduced} />
              </m.div>
            )}
          </div>
        </section>

        <m.section
          className="sx-wel-form-page"
          aria-label="Your Account"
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

function InkSemicolon({ size }: { size: number }) {
  return (
    <m.div
      className="sx-wel-ink"
      aria-hidden="true"
      style={{ width: size, ['--ink-size' as string]: `${size}px` }}
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.22, delay: ARRIVAL.wake }}
    >
      <m.span
        className="sx-wel-ink-dot"
        initial={{ y: -220, opacity: 0, scaleX: 1, scaleY: 1 }}
        animate={{
          y: [-220, 0, -14, 0],
          opacity: [0, 1, 1, 1],
          scaleX: [0.9, 1.18, 0.96, 1],
          scaleY: [1.12, 0.84, 1.05, 1],
        }}
        transition={{ duration: ARRIVAL.dotFall, times: [0, 0.52, 0.78, 1], ease: EASE_FALL }}
      />
      <m.svg
        className="sx-wel-ink-comma"
        viewBox="0 0 24 38"
        initial={{ scale: 0, opacity: 0, rotate: -18 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ duration: 0.34, delay: ARRIVAL.commaIn, ease: EASE_RISE }}
      >
        <path d="M8 2 C17 2 22 9 20 18 C18 26 11 33 3 36 C9 29 12 22 10 17 C6 15 4 10 6 5 C6.6 3.2 7.2 2 8 2 Z" />
      </m.svg>
    </m.div>
  )
}

const BURST = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 - Math.PI / 2
  const r = 96 + (i % 3) * 22
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, comma: i % 2 === 1, rotate: (i * 47) % 180 }
})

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
