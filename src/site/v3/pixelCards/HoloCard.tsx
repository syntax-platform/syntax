import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { TeacherAvatar } from '../TeacherAvatar'
import type { DemoTeacher } from '../demoData'
import { OfficialSeal, type OfficialSealProps } from './OfficialSeal'
import { HUE_BASE_HEX, type SyntaxHue } from './palette'
import { PixelSceneCanvas } from './PixelSceneCanvas'
import { ALL_SCENES, type CardEdition, type SceneId, type SceneMeta } from './scenes'
import './holoCard.css'

export { OfficialSeal, type OfficialSealProps }

export interface HoloCardTeacher {
  name: string
  avatar?: DemoTeacher['avatar']
}

export interface HoloCardOfficial {
  kind: 'syntax' | 'school'
  label?: string
  schoolName?: string
  schoolMark?: string
}

export interface HoloCardProps {
  /** Pixel art scene id for the front art window (e.g. 'unit-circle', 'orbits-and-gravity'). */
  scene?: SceneId
  /** Optional custom front artwork node (replaces PixelSceneCanvas when provided). */
  frontArt?: ReactNode
  /** Lesson title shown on both front and back faces. */
  title?: string
  /** Subject label shown on the front caption (e.g. 'Math', 'Science'). */
  subject?: string
  /** Up to three facts from the lesson maker, displayed on the card back. */
  facts?: readonly string[]
  /** Date earned displayed on the card back (e.g. 'Earned Thursday 12 Dec'). */
  earnedDate?: string | null
  /** Class name displayed on the card back (e.g. 'Math'). */
  classLabel?: string | null
  /** Teacher or maker displayed on the card back with their face avatar. */
  teacher?: HoloCardTeacher | null
  /** Official seal on front corner and back footer: true for Official Syntax, or object for school/syntax. */
  official?: boolean | HoloCardOfficial
  /** Two looks only (R9): Earned (false) or Foil (true, when every answer was right first time). */
  foil?: boolean
  /** Whether the card is unlocked/earned (defaults to true when meta is omitted). */
  unlocked?: boolean
  /** Subject colour hue for cardstock and pixel art palette. */
  hue?: SyntaxHue

  /** Optional SceneMeta record (backwards-compatible fallback when clean props are omitted). */
  meta?: SceneMeta
  dark: boolean
  hueOverride?: SyntaxHue
  editionOverride?: CardEdition | null
  forceUnlocked?: boolean
  slow?: boolean
  paused?: boolean
  staticOnly?: boolean
  compact?: boolean
  hero?: boolean
  /** When true, flips smoothly 180deg to show the true unmirrored back face. */
  flipped?: boolean
  spinEnter?: boolean
  maxTilt?: number
  /** Increment to trigger the animated lock rattle externally (e.g. from a Class Pocket). */
  lockedPulseKey?: number
  onSelect?: (meta: SceneMeta, rect: DOMRect) => void
  onLockedTap?: (meta: SceneMeta) => void
  /** Simple click handler when using the card directly (e.g. toggling flip). */
  onClick?: () => void
}

interface SpringState {
  rx: number
  ry: number
  tx: number
  ty: number
  o: number
  vrx: number
  vry: number
  vtx: number
  vty: number
  vo: number
  trx: number
  try: number
  ttx: number
  tty: number
  to: number
}

function AnimatedPadlock({ compact, rattling }: { compact: boolean; rattling: boolean }) {
  const size = compact ? 18 : 28
  return (
    <div className={`hc-padlock-wrap${rattling ? ' is-rattling' : ''}`} aria-hidden="true">
      <span className="hc-lock-ripple" />
      <svg
        className="hc-padlock-svg"
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          className="hc-padlock-shackle"
          d="M9.2 12.2V9.3C9.2 6.65 11.35 4.5 14 4.5C16.65 4.5 18.8 6.65 18.8 9.3V12.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <g className="hc-padlock-body">
          <rect
            x="6.2"
            y="12"
            width="15.6"
            height="11.6"
            rx="3.2"
            stroke="currentColor"
            strokeWidth="2"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <circle cx="14" cy="17.1" r="1.5" fill="currentColor" />
          <path
            d="M14 18.3V20.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  )
}

function SyntaxMiniEmblem() {
  return (
    <svg className="hc-back-mark" width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="5.5" r="2.6" fill="currentColor" />
      <path
        d="M10 10.5C11.7 10.5 12.8 11.7 12.6 13.4C12.3 15.2 10.8 16.9 8.4 17.8C9.8 16.2 10.4 14.8 9.9 13.6C8.6 13.3 7.8 12.3 8 11.3C8.2 10.7 9 10.5 10 10.5Z"
        fill="currentColor"
      />
    </svg>
  )
}

/**
 * Two-sided 5:7 Syntax Collector Card (AGREED.md R9).
 * - True front and back faces with backface-visibility: hidden (never mirrored text).
 * - Two looks only: Earned, and Foil (when every answer was right first time).
 * - Back displays the maker's three facts, date earned, class and teacher face, and Official seal.
 * - No rarity tiers, no serial numbers, no scores.
 */
export function HoloCard({
  scene,
  frontArt,
  title,
  subject,
  facts,
  earnedDate,
  classLabel,
  teacher,
  official,
  foil,
  unlocked: unlockedProp,
  hue: hueProp,
  meta,
  dark,
  hueOverride,
  editionOverride,
  forceUnlocked = false,
  slow = false,
  paused = false,
  staticOnly = false,
  compact = false,
  hero = false,
  flipped = false,
  spinEnter = false,
  maxTilt = 12,
  lockedPulseKey = 0,
  onSelect,
  onLockedTap,
  onClick,
}: HoloCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const rotatorRef = useRef<HTMLDivElement>(null)
  const [light, setLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [lockedNote, setLockedNote] = useState(false)
  const [lockedRattle, setLockedRattle] = useState(false)

  const fallbackMeta =
    meta ??
    ALL_SCENES.find(s => s.id === (scene ?? 'unit-circle')) ??
    ALL_SCENES[0]!

  const resolvedScene: SceneId = scene ?? fallbackMeta.id
  const resolvedTitle = title ?? fallbackMeta.title
  const resolvedSubject = subject ?? fallbackMeta.subject
  const resolvedHue: SyntaxHue = hueProp ?? hueOverride ?? fallbackMeta.defaultHue
  const colorPair = HUE_BASE_HEX[resolvedHue]
  const unlocked = forceUnlocked || (unlockedProp !== undefined ? unlockedProp : meta ? meta.unlocked : true)

  // Two looks only (R9): Earned (false) or Foil (true)
  const isFoil: boolean =
    foil !== undefined
      ? foil
      : editionOverride != null
        ? editionOverride !== 'holo'
        : meta
          ? meta.edition !== 'holo'
          : false
  const lookLabel = isFoil ? 'Foil' : 'Earned'
  const canvasEdition: CardEdition = isFoil ? 'cosmos' : 'holo'

  const resolvedFacts: readonly string[] = (facts !== undefined ? facts : (fallbackMeta.facts ?? []))
    .map(f => f.trim())
    .filter(Boolean)
    .slice(0, 3)

  const resolvedEarnedDate =
    earnedDate !== undefined ? earnedDate : meta ? meta.earnedDate : null

  const resolvedClassLabel =
    classLabel !== undefined ? classLabel : meta ? meta.classTag : null

  const resolvedOfficial: HoloCardOfficial | null =
    official === false
      ? null
      : official === true || official === undefined
        ? { kind: 'syntax' }
        : official

  const effectiveMeta: SceneMeta = meta ?? {
    ...fallbackMeta,
    id: resolvedScene,
    title: resolvedTitle,
    defaultHue: resolvedHue,
    unlocked,
    edition: canvasEdition,
    earnedDate: resolvedEarnedDate ?? '',
    facts: resolvedFacts,
  }

  const springRef = useRef<SpringState>({
    rx: 0,
    ry: 0,
    tx: 0,
    ty: 0,
    o: 0,
    vrx: 0,
    vry: 0,
    vtx: 0,
    vty: 0,
    vo: 0,
    trx: 0,
    try: 0,
    ttx: 0,
    tty: 0,
    to: 0,
  })
  const rafRef = useRef<number>(0)
  const flipRafRef = useRef<number>(0)
  const flipValRef = useRef<number>(flipped ? 180 : 0)
  const lastLightUpdateRef = useRef<number>(0)
  const lockedTimerRef = useRef<number | null>(null)
  const rattleTimerRef = useRef<number | null>(null)
  const lastPulseRef = useRef<number>(lockedPulseKey)

  const stepSpring = () => {
    const el = rootRef.current
    if (!el) {
      rafRef.current = 0
      return
    }
    const s = springRef.current
    const k = hero ? 0.14 : 0.16
    const damp = hero ? 0.72 : 0.74

    const upd = (val: number, vel: number, tgt: number): [number, number] => {
      const nv = (vel + (tgt - val) * k) * damp
      return [val + nv, nv]
    }

    ;[s.rx, s.vrx] = upd(s.rx, s.vrx, s.trx)
    ;[s.ry, s.vry] = upd(s.ry, s.vry, s.try)
    ;[s.tx, s.vtx] = upd(s.tx, s.vtx, s.ttx)
    ;[s.ty, s.vty] = upd(s.ty, s.vty, s.tty)
    ;[s.o, s.vo] = upd(s.o, s.vo, s.to)

    el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`)
    el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`)
    el.style.setProperty('--sx', `${(s.tx * 28).toFixed(2)}%`)
    el.style.setProperty('--sy', `${(s.ty * 24).toFixed(2)}%`)
    el.style.setProperty('--gx', `${(s.tx * 34).toFixed(2)}%`)
    el.style.setProperty('--gy', `${(s.ty * 30).toFixed(2)}%`)
    el.style.setProperty('--o', s.o.toFixed(3))

    const settled =
      Math.abs(s.rx - s.trx) < 0.04 &&
      Math.abs(s.ry - s.try) < 0.04 &&
      Math.abs(s.tx - s.ttx) < 0.004 &&
      Math.abs(s.ty - s.tty) < 0.004 &&
      Math.abs(s.o - s.to) < 0.006 &&
      Math.abs(s.vrx) < 0.04 &&
      Math.abs(s.vry) < 0.04

    if (settled) {
      rafRef.current = 0
    } else {
      rafRef.current = requestAnimationFrame(stepSpring)
    }
  }

  const kickSpring = () => {
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(stepSpring)
    }
  }

  // Weighty, interruptible 3D flip with subtle physical lift and gentle overshoot settle
  useEffect(() => {
    const el = rootRef.current
    const target = flipped ? 180 : 0
    if (flipRafRef.current) {
      cancelAnimationFrame(flipRafRef.current)
      flipRafRef.current = 0
    }
    if (!el) return
    const from = flipValRef.current
    el.style.setProperty('--flip', `${from.toFixed(1)}deg`)
    el.style.setProperty('--flip-lift', '0')
    if (Math.abs(target - from) < 0.05) {
      flipValRef.current = target
      el.style.setProperty('--flip', `${target.toFixed(1)}deg`)
      el.style.setProperty('--flip-lift', '0')
      return
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      flipValRef.current = target
      el.style.setProperty('--flip', `${target.toFixed(1)}deg`)
      el.style.setProperty('--flip-lift', '0')
      return
    }

    // Weighty 620ms 3D turn: smooth acceleration, brisk mid-turn lift, ~7.5deg overshoot settle
    const dur = Math.max(280, Math.round((Math.abs(target - from) / 180) * 620))
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      let eased: number
      if (p < 0.72) {
        // Accelerate with weight and push slightly past 1.0 (overshoot to 1.045)
        const u = p / 0.72
        const smooth = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
        eased = smooth * 1.045
      } else {
        // Settle gently back from 1.045 to 1.000
        const u = (p - 0.72) / 0.28
        const settle = 1 - Math.pow(1 - u, 3)
        eased = 1.045 - 0.045 * settle
      }
      const lift = Math.sin(Math.min(1, p / 0.78) * Math.PI)
      const val = from + (target - from) * eased
      flipValRef.current = val
      el.style.setProperty('--flip', `${val.toFixed(1)}deg`)
      el.style.setProperty('--flip-lift', Math.max(0, lift).toFixed(3))
      if (p < 1) {
        flipRafRef.current = requestAnimationFrame(tick)
      } else {
        flipValRef.current = target
        el.style.setProperty('--flip', `${target.toFixed(1)}deg`)
        el.style.setProperty('--flip-lift', '0')
        flipRafRef.current = 0
      }
    }
    flipRafRef.current = requestAnimationFrame(tick)
    return () => {
      if (flipRafRef.current) {
        cancelAnimationFrame(flipRafRef.current)
        flipRafRef.current = 0
      }
    }
  }, [flipped])

  // Optional 360-degree celebratory spin on entrance
  useEffect(() => {
    if (!spinEnter || !rootRef.current) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const el = rootRef.current
    const dur = 740
    const t0 = performance.now()
    let handle = 0

    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
      el.style.setProperty('--spin', `${(eased * 360).toFixed(1)}deg`)
      if (p < 1) {
        handle = requestAnimationFrame(frame)
      } else {
        el.style.setProperty('--spin', '0deg')
      }
    }
    handle = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(handle)
      el.style.setProperty('--spin', '0deg')
    }
  }, [spinEnter])

  const triggerLockedFeedback = () => {
    setLockedRattle(false)
    requestAnimationFrame(() => {
      setLockedRattle(true)
    })
    setLockedNote(true)
    if (rattleTimerRef.current) window.clearTimeout(rattleTimerRef.current)
    rattleTimerRef.current = window.setTimeout(() => setLockedRattle(false), 480)
    if (lockedTimerRef.current) window.clearTimeout(lockedTimerRef.current)
    lockedTimerRef.current = window.setTimeout(() => setLockedNote(false), 1900)
  }

  useEffect(() => {
    if (lockedPulseKey !== lastPulseRef.current) {
      lastPulseRef.current = lockedPulseKey
      if (!unlocked) triggerLockedFeedback()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedPulseKey, unlocked])

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (lockedTimerRef.current) window.clearTimeout(lockedTimerRef.current)
      if (rattleTimerRef.current) window.clearTimeout(rattleTimerRef.current)
    }
  }, [])

  const updatePointer = (clientX: number, clientY: number) => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height - 0.5) * 2))

    const s = springRef.current
    const tilt = unlocked ? maxTilt : Math.min(3, maxTilt * 0.25)
    // Flip horizontal tilt direction when viewing the back face so tilt stays natural.
    const ySign = flipped ? 1 : -1
    s.trx = ny * tilt
    s.try = ySign * nx * tilt
    s.ttx = nx
    s.tty = ny
    s.to = 1
    kickSpring()

    const now = performance.now()
    if (unlocked && !flipped && now - lastLightUpdateRef.current > 45) {
      lastLightUpdateRef.current = now
      setLight({ x: nx, y: ny, active: true })
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || maxTilt <= 0) return
    if (e.pointerType === 'touch' && !hero) return
    updatePointer(e.clientX, e.clientY)
  }

  const onPointerLeave = () => {
    const s = springRef.current
    s.trx = 0
    s.try = 0
    s.ttx = 0
    s.tty = 0
    s.to = 0
    kickSpring()
    setLight({ x: 0, y: 0, active: false })
  }

  const isInteractive = Boolean(onClick || onSelect || onLockedTap)

  const handleClick = () => {
    if (!unlocked) {
      triggerLockedFeedback()
      onLockedTap?.(effectiveMeta)
      return
    }
    if (onClick) {
      onClick()
      return
    }
    if (hero) return
    if (onSelect && rootRef.current) {
      onSelect(effectiveMeta, rootRef.current.getBoundingClientRect())
    }
  }

  const recordClassTeacher = [resolvedClassLabel, teacher?.name].filter(Boolean).join(' · ')
  const skills = fallbackMeta.skills

  return (
    <div
      ref={rootRef}
      className={[
        'hc-shell',
        unlocked ? (isFoil ? 'is-unlocked is-look-foil' : 'is-unlocked is-look-earned') : 'is-locked',
        compact ? 'is-compact' : '',
        hero ? 'is-hero' : '',
        flipped ? 'is-flipped' : '',
        lockedRattle ? 'is-locked-rattle' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-look={unlocked ? (isFoil ? 'foil' : 'earned') : 'locked'}
      data-flipped={flipped ? 'true' : 'false'}
      style={
        {
          ['--course-l' as string]: colorPair.light,
          ['--course-d' as string]: colorPair.dark,
        } as CSSProperties
      }
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onClick={isInteractive ? handleClick : undefined}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleClick()
              }
            }
          : undefined
      }
      aria-label={
        unlocked
          ? `${resolvedTitle}, ${lookLabel} card`
          : `${resolvedTitle}, Locked until finished`
      }
    >
      <div ref={rotatorRef} className="hc-rotator">
        {/* ================= FRONT FACE ================= */}
        <div className="hc-face hc-front" aria-hidden={flipped || undefined}>
          {unlocked && isFoil && !staticOnly && !paused && (
            <div className="hc-edge-shimmer" aria-hidden="true">
              <div className="hc-edge-beam" />
            </div>
          )}

          <div className="hc-face-clip">
            {unlocked ? (
              <div className="hc-card-body">
                {isFoil && <div className="hc-foil-etch" aria-hidden="true" />}

                {/* 1. Title and corner Official seal */}
                <div className="hc-head">
                  <span className="hc-title">{resolvedTitle}</span>
                  {resolvedOfficial ? (
                    <span className="hc-head-seal">
                      <OfficialSeal
                        kind={resolvedOfficial.kind}
                        schoolName={resolvedOfficial.schoolName}
                        schoolMark={resolvedOfficial.schoolMark}
                        ringText={resolvedOfficial.label}
                        size={24}
                      />
                    </span>
                  ) : teacher?.avatar ? (
                    <span className="hc-head-maker">
                      <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} />
                    </span>
                  ) : null}
                </div>

                {/* 2. Sculpted 4:3 Pixel Art Window */}
                <div className="hc-bezel">
                  <div className="hc-window">
                    {frontArt ?? (
                      <PixelSceneCanvas
                        scene={resolvedScene}
                        hue={resolvedHue}
                        dark={dark}
                        portrait={false}
                        edition={canvasEdition}
                        finished={isFoil}
                        slow={slow}
                        paused={paused || flipped}
                        staticOnly={staticOnly}
                        priority={hero}
                        lightOffset={light}
                      />
                    )}
                    {!isFoil && <div className="hc-sheen-layer is-window" aria-hidden="true" />}
                  </div>
                </div>

                {/* 3. Hairline Caption */}
                <div className="hc-meta-line">
                  <span className="hc-meta-class">{resolvedClassLabel ?? resolvedSubject}</span>
                  <span className="hc-meta-subject">
                    {resolvedClassLabel && resolvedClassLabel !== resolvedSubject ? resolvedSubject : ''}
                  </span>
                </div>

                {/* 4. Lower Concept Highlights */}
                <div className="hc-concepts">
                  {skills.map((sk, idx) => (
                    <div key={sk.name} className={`hc-concept${idx === 1 ? ' is-sep' : ''}`}>
                      <span className="hc-concept-dot" aria-hidden="true" />
                      <div className="hc-concept-copy">
                        <div className="hc-concept-name">{sk.name}</div>
                        <div className="hc-concept-desc">{sk.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 5. Clean Footer: Two looks only (Earned or Foil), zero serials or scores */}
                <div className="hc-foot">
                  <span className="hc-foot-tier">
                    {isFoil && <span className="hc-diamond" aria-hidden="true" />}
                    <span>{lookLabel}</span>
                  </span>
                  {resolvedOfficial && (
                    <span className="hc-foot-official">
                      {resolvedOfficial.kind === 'school'
                        ? resolvedOfficial.schoolName ?? 'Official School'
                        : 'Official Syntax'}
                    </span>
                  )}
                </div>

                {isFoil && <div className="hc-sheen-layer" aria-hidden="true" />}
                <div className="hc-lamp-layer" aria-hidden="true" />
              </div>
            ) : (
              /* ================= LOCKED CARD ================= */
              <div className="hc-locked-body">
                <div className="hc-locked-head">
                  <span className="hc-locked-title">{resolvedTitle}</span>
                </div>

                <div className={`hc-locked-window${lockedNote ? ' is-revealed' : ''}`}>
                  <AnimatedPadlock compact={compact} rattling={lockedRattle} />
                  {!compact && (
                    <span className={`hc-locked-whisper${lockedNote ? ' is-shown' : ''}`}>
                      Finish lesson to unlock
                    </span>
                  )}
                </div>

                <div className="hc-locked-foot">
                  <span className={`hc-locked-caption${lockedNote ? ' is-active' : ''}`}>
                    {lockedNote && compact ? 'Finish to unlock' : resolvedClassLabel ?? resolvedSubject}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ================= TRUE BACK FACE (ALWAYS RENDERED FOR UNLOCKED CARDS, NEVER MIRRORED) ================= */}
        {unlocked && (
          <div className="hc-face hc-back" data-testid="holo-card-back" aria-hidden={!flipped || undefined}>
            {isFoil && !staticOnly && !paused && (
              <div className="hc-edge-shimmer is-back" aria-hidden="true">
                <div className="hc-edge-beam" />
              </div>
            )}

            <div className="hc-face-clip">
              <div className="hc-back-body">
                <div className="hc-back-grid" aria-hidden="true" />
                <div className="hc-back-frame" aria-hidden="true" />
                {isFoil && <div className="hc-foil-etch" aria-hidden="true" />}

                {/* Designed Collector Back Header Plaque */}
                <div className="hc-back-top">
                  <span className="hc-back-brand-row">
                    <SyntaxMiniEmblem />
                    <span className="hc-back-brand">
                      {resolvedOfficial?.kind === 'school'
                        ? resolvedOfficial.schoolName ?? 'Official School'
                        : 'Syntax'}
                    </span>
                  </span>
                  <span className="hc-back-look-pill">{lookLabel}</span>
                </div>

                {/* Title Plaque + Subject Rule */}
                <div className="hc-back-title-block">
                  <h3 className="hc-back-title">{resolvedTitle}</h3>
                  <div className="hc-back-subject-rule">
                    <span className="hc-back-rule-line" aria-hidden="true" />
                    <span className="hc-back-subject-text">{resolvedSubject}</span>
                    <span className="hc-back-rule-line" aria-hidden="true" />
                  </div>
                </div>

                {/* Maker's Three Facts in Structured Editorial Rows */}
                {resolvedFacts.length > 0 && (
                  <ol className="hc-back-facts" aria-label="Lesson facts">
                    {resolvedFacts.map((fact, idx) => (
                      <li key={idx} className="hc-back-fact">
                        <span className="hc-back-fact-num" aria-hidden="true">
                          {idx + 1}
                        </span>
                        <span className="hc-back-fact-text">{fact}</span>
                      </li>
                    ))}
                  </ol>
                )}

                {/* Certificate Record Footer: Earned Line, Class & Teacher Face, and Official Seal */}
                <div className="hc-back-record">
                  <div className="hc-back-record-meta">
                    {resolvedEarnedDate && (
                      <span className="hc-back-date">{resolvedEarnedDate}</span>
                    )}
                    {recordClassTeacher && (
                      <span className="hc-back-attribution">
                        {teacher?.avatar && (
                          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} className="hc-back-avatar" />
                        )}
                        <span className="hc-back-class-teacher">{recordClassTeacher}</span>
                      </span>
                    )}
                  </div>

                  {resolvedOfficial && (
                    <div className="hc-back-seal">
                      <OfficialSeal
                        kind={resolvedOfficial.kind}
                        schoolName={resolvedOfficial.schoolName}
                        schoolMark={resolvedOfficial.schoolMark}
                        ringText={resolvedOfficial.label}
                        size={60}
                      />
                    </div>
                  )}
                </div>

                {isFoil && <div className="hc-sheen-layer" aria-hidden="true" />}
                <div className="hc-lamp-layer" aria-hidden="true" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
