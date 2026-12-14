import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { RotateCw, X } from 'lucide-react'
import { HUE_BASE_HEX, type SyntaxHue } from './engine/palette'
import { PixelSceneCanvas, setHeroModalFocus } from './engine/PixelSceneCanvas'
import type { CardEdition, SceneMeta } from './engine/scenes'
import './holoCards.css'

interface SpringState {
  rx: number
  ry: number
  tx: number
  ty: number
  o: number
  flip: number
  vrx: number
  vry: number
  vtx: number
  vty: number
  vo: number
  vflip: number
  trx: number
  try: number
  ttx: number
  tty: number
  to: number
  tflip: number
}

export interface HoloCardProps {
  meta: SceneMeta
  dark: boolean
  hueOverride?: SyntaxHue
  editionOverride?: CardEdition | null
  forceUnlocked?: boolean
  slow?: boolean
  paused?: boolean
  staticOnly?: boolean
  compact?: boolean
  hero?: boolean
  flipped?: boolean
  spinEnter?: boolean
  maxTilt?: number
  /** Increment to trigger the animated lock rattle externally (e.g. from a Class Pocket). */
  lockedPulseKey?: number
  onSelect?: (meta: SceneMeta, rect: DOMRect) => void
  onLockedTap?: (meta: SceneMeta) => void
}

/**
 * Custom two-part SVG padlock whose shackle physically lifts and rattles when tapped.
 */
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

/**
 * Unified, container-proportional (cqw) Syntax Collector Card.
 * - Spring-driven Back <-> Front 3D flip (smooth both directions, interruptible mid-air)
 * - Escalating animated metallic edge shimmer across Earned -> Foil Rare -> Secret Gold
 * - Clean engraved hairline metadata divider (zero synthetic gradient pill box)
 * - Tactile animated padlock rattle + ripple on locked cards
 */
export function HoloCard({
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

  const unlocked = forceUnlocked || meta.unlocked
  const edition: CardEdition = editionOverride ?? meta.edition
  const hue = hueOverride ?? meta.defaultHue
  const colorPair = HUE_BASE_HEX[hue]
  const editionLabel =
    edition === 'gold' ? 'Secret Gold' : edition === 'cosmos' ? 'Foil Rare' : 'Earned'

  const springRef = useRef<SpringState>({
    rx: 0,
    ry: 0,
    tx: 0,
    ty: 0,
    o: 0,
    flip: flipped ? 180 : 0,
    vrx: 0,
    vry: 0,
    vtx: 0,
    vty: 0,
    vo: 0,
    vflip: 0,
    trx: 0,
    try: 0,
    ttx: 0,
    tty: 0,
    to: 0,
    tflip: flipped ? 180 : 0,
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

  // Time-based silky 3D flip in BOTH directions (Front -> Back AND Back -> Front), interruptible mid-air!
  useEffect(() => {
    const el = rootRef.current
    const target = flipped ? 180 : 0
    if (flipRafRef.current) {
      cancelAnimationFrame(flipRafRef.current)
      flipRafRef.current = 0
    }
    if (!el) return
    const from = flipValRef.current
    if (Math.abs(target - from) < 0.05) {
      flipValRef.current = target
      el.style.setProperty('--flip', `${target.toFixed(1)}deg`)
      return
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      flipValRef.current = target
      el.style.setProperty('--flip', `${target.toFixed(1)}deg`)
      return
    }

    const dur = Math.max(240, Math.round((Math.abs(target - from) / 180) * 480))
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      // Smooth collector-card ease-out-back-free quintic ease-in-out
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
      const val = from + (target - from) * eased
      flipValRef.current = val
      el.style.setProperty('--flip', `${val.toFixed(1)}deg`)
      if (p < 1) {
        flipRafRef.current = requestAnimationFrame(tick)
      } else {
        flipValRef.current = target
        el.style.setProperty('--flip', `${target.toFixed(1)}deg`)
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

  // Deterministic rAF 360-degree 3D spin on hero open so the 3D Pixel Card Back clearly sweeps past!
  useEffect(() => {
    if (!spinEnter || !rootRef.current) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
    s.trx = ny * tilt
    s.try = -nx * tilt
    s.ttx = nx
    s.tty = ny
    s.to = 1
    kickSpring()

    const now = performance.now()
    if (unlocked && now - lastLightUpdateRef.current > 45) {
      lastLightUpdateRef.current = now
      setLight({ x: nx, y: ny, active: true })
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (compact) return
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

  const handleClick = () => {
    if (hero) return
    if (!unlocked) {
      triggerLockedFeedback()
      onLockedTap?.(meta)
      return
    }
    if (onSelect && rootRef.current) {
      onSelect(meta, rootRef.current.getBoundingClientRect())
    }
  }

  return (
    <div
      ref={rootRef}
      className={[
        'hc-shell',
        unlocked ? `is-unlocked is-ed-${edition}` : 'is-locked',
        compact ? 'is-compact' : '',
        hero ? 'is-hero' : '',
        flipped ? 'is-flipped' : '',
        lockedRattle ? 'is-locked-rattle' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        {
          ['--course-l' as string]: colorPair.light,
          ['--course-d' as string]: colorPair.dark,
        } as CSSProperties
      }
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onClick={onSelect || onLockedTap ? handleClick : undefined}
      role={onSelect || onLockedTap ? 'button' : undefined}
      tabIndex={onSelect || onLockedTap ? 0 : undefined}
      onKeyDown={
        onSelect || onLockedTap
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
          ? `${meta.title}, ${editionLabel} card`
          : `${meta.title}, Locked until finished`
      }
    >
      <div ref={rotatorRef} className="hc-rotator">
        {/* ================= UNIFIED PRINT-GRADE FRONT FACE ================= */}
        <div className="hc-face hc-front">
          {/* Pure-GPU rotating conic edge shimmer (skip tucked staticOnly side cards for locked 60fps!) */}
          {unlocked && edition !== 'holo' && !staticOnly && (
            <div className="hc-edge-shimmer" aria-hidden="true">
              <div className="hc-edge-beam" />
            </div>
          )}

          <div className="hc-face-clip">
            {unlocked ? (
              <div className="hc-card-body">
                {/* Subtle etched metallic foil texture on Foil Rare & Secret Gold */}
                {edition !== 'holo' && <div className="hc-foil-etch" aria-hidden="true" />}

                {/* Subtle engraved inner corner ticks on Secret Gold only */}
                {edition === 'gold' && !compact && (
                  <div className="hc-gold-corners" aria-hidden="true">
                    <span className="hc-gc is-tl" />
                    <span className="hc-gc is-tr" />
                    <span className="hc-gc is-bl" />
                    <span className="hc-gc is-br" />
                  </div>
                )}

                {/* 1. Clean Top Title (zero top-right clutter) */}
                <div className="hc-head">
                  <span className="hc-title">{meta.title}</span>
                </div>

                {/* 2. Sculpted Metallic 4:3 Pixel Art Window (with live rotating bezel glint on Secret Gold) */}
                <div className="hc-bezel">
                  {edition === 'gold' && !staticOnly && (
                    <div className="hc-bezel-shimmer" aria-hidden="true">
                      <div className="hc-bezel-beam" />
                    </div>
                  )}
                  <div className="hc-window">
                    <PixelSceneCanvas
                      scene={meta.id}
                      hue={hue}
                      dark={dark}
                      portrait={false}
                      edition={edition}
                      finished={true}
                      slow={slow}
                      paused={paused}
                      staticOnly={staticOnly}
                      priority={hero}
                      lightOffset={light}
                    />
                    {/* On Tier 1 (Earned), shimmer stays calmly inside the framed pixel window */}
                    {edition === 'holo' && <div className="hc-sheen-layer is-window" aria-hidden="true" />}
                  </div>
                </div>

                {/* 3. Clean Architectural Hairline Caption (no synthetic glossy pill box) */}
                <div className="hc-meta-line">
                  <span className="hc-meta-class">{meta.classTag}</span>
                  <span className="hc-meta-subject">{meta.subject}</span>
                </div>

                {/* 4. Meticulously Spaced Lower Concept Body (container-proportional cqw -> zero clipping) */}
                <div className="hc-concepts">
                  {meta.skills.map((sk, idx) => (
                    <div key={sk.name} className={`hc-concept${idx === 1 ? ' is-sep' : ''}`}>
                      <span className="hc-concept-dot" aria-hidden="true" />
                      <div className="hc-concept-copy">
                        <div className="hc-concept-name">{sk.name}</div>
                        <div className="hc-concept-desc">{sk.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 5. Clean Engraved Collector Footer */}
                <div className="hc-foot">
                  <span className="hc-foot-tier">
                    {edition !== 'holo' && (
                      <span className={`hc-diamond${edition === 'cosmos' ? ' is-prism' : ''}`} aria-hidden="true" />
                    )}
                    <span>{editionLabel}</span>
                  </span>
                  <span className="hc-serial">{meta.cardNo} / 12</span>
                </div>

                {/* Full-card GPU transform shimmer on Foil Rare & Secret Gold + studio lamp glare on all */}
                {edition !== 'holo' && <div className="hc-sheen-layer" aria-hidden="true" />}
                <div className="hc-lamp-layer" aria-hidden="true" />
              </div>
            ) : (
              /* ================= QUIET SEALED LOCKED CARD WITH ANIMATED PADLOCK ================= */
              <div className="hc-locked-body">
                <div className="hc-locked-head">
                  <span className="hc-locked-title">{meta.title}</span>
                </div>

                <div className={`hc-locked-window${lockedNote ? ' is-revealed' : ''}`}>
                  <AnimatedPadlock compact={compact} rattling={lockedRattle} />
                  {!compact && (
                    <span className={`hc-locked-whisper${lockedNote ? ' is-shown' : ''}`}>
                      Finish course to unlock
                    </span>
                  )}
                </div>

                <div className="hc-locked-foot">
                  <span className={`hc-locked-caption${lockedNote ? ' is-active' : ''}`}>
                    {lockedNote && compact ? 'Finish to unlock' : meta.classTag}
                  </span>
                  <span className="hc-serial">{meta.cardNo} / 12</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ================= 3D PIXEL-ART COLLECTOR CARD BACK ================= */}
        {hero && (
          <div className="hc-face hc-back" aria-hidden={!flipped}>
            <div className="hc-edge-shimmer is-back" aria-hidden="true">
              <div className="hc-edge-beam" />
            </div>
            <div className="hc-face-clip">
              <div className="hc-back-canvas">
                <PixelSceneCanvas
                  scene="card-back"
                  hue={hue}
                  dark={true}
                  portrait={true}
                  edition={edition}
                  finished={true}
                  slow={slow}
                  paused={paused}
                  priority={true}
                  lightOffset={light}
                />
              </div>
              <div className="hc-foil-etch" aria-hidden="true" />
              <div className="hc-sheen-layer" aria-hidden="true" />
              <div className="hc-lamp-layer" aria-hidden="true" />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ==========================================================================
   HERO POPOVER FLIP-OPEN MODAL
   ========================================================================== */
export function HoloCardPopover({
  meta,
  originRect,
  dark,
  slow,
  onClose,
}: {
  meta: SceneMeta
  originRect: DOMRect
  dark: boolean
  slow: boolean
  onClose: () => void
}) {
  const [phase, setPhase] = useState<'entering' | 'open' | 'closing'>('entering')
  const [flipped, setFlipped] = useState(false)
  const [edition, setEdition] = useState<CardEdition>(meta.edition)
  const stageRef = useRef<HTMLDivElement>(null)

  const targetW = Math.min(344, Math.round(window.innerWidth * 0.84))
  const targetH = Math.round(targetW * 1.4)
  const startDx = originRect.left + originRect.width / 2 - window.innerWidth / 2
  const startDy = originRect.top + originRect.height / 2 - window.innerHeight / 2
  const startScale = Math.max(0.28, Math.min(0.95, originRect.width / targetW))

  useEffect(() => {
    setHeroModalFocus(true)
    return () => setHeroModalFocus(false)
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      setPhase('open')
      return
    }

    const anim = el.animate(
      [
        { transform: `translate3d(${startDx}px, ${startDy}px, 0) scale(${startScale})` },
        { transform: `translate3d(${startDx * 0.2}px, ${startDy * 0.2 - 32}px, 0) scale(0.88)`, offset: 0.44 },
        { transform: 'translate3d(0px, 0px, 0px) scale(1)' },
      ],
      {
        duration: 740,
        easing: 'cubic-bezier(0.22, 0.9, 0.24, 1)',
        fill: 'both',
      },
    )
    anim.onfinish = () => {
      anim.cancel()
      setPhase('open')
    }
    return () => anim.cancel()
  }, [startDx, startDy, startScale])

  const handleClose = () => {
    if (phase === 'closing') return
    setPhase('closing')
    const el = stageRef.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!el || reduced) {
      onClose()
      return
    }
    const anim = el.animate(
      [
        { transform: 'translate3d(0px, 0px, 0px) scale(1)', opacity: 1 },
        { transform: `translate3d(${startDx}px, ${startDy}px, 0) scale(${startScale})`, opacity: 0.15 },
      ],
      {
        duration: 340,
        easing: 'cubic-bezier(0.32, 0, 0.25, 1)',
        fill: 'forwards',
      },
    )
    anim.onfinish = () => onClose()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div
      className={`hc-popover-backdrop${phase === 'closing' ? ' is-closing' : ''}`}
      onClick={e => {
        if (e.target === e.currentTarget) handleClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.title} Card`}
    >
      <div className="hc-popover-center">
        <div
          ref={stageRef}
          className="hc-popover-stage"
          style={{ width: `${targetW}px`, height: `${targetH}px` }}
          onClick={() => {
            if (phase === 'open') setFlipped(f => !f)
          }}
        >
          <HoloCard
            meta={meta}
            dark={dark}
            editionOverride={edition}
            forceUnlocked={true}
            slow={slow}
            hero={true}
            spinEnter={true}
            flipped={flipped}
            maxTilt={15}
          />
        </div>

        <div className={`hc-popover-bar${phase === 'open' ? ' is-shown' : ''}`}>
          <button
            type="button"
            className="hc-pop-btn"
            onClick={() => setFlipped(f => !f)}
          >
            <RotateCw size={14} strokeWidth={2} />
            <span>{flipped ? 'Show Front' : 'Flip Back'}</span>
          </button>

          <div className="hc-pop-sep" aria-hidden="true" />

          {(
            [
              ['holo', 'Earned'],
              ['cosmos', 'Foil Rare'],
              ['gold', 'Secret Gold'],
            ] as const
          ).map(([ed, label]) => (
            <button
              key={ed}
              type="button"
              className={`hc-pop-btn${edition === ed ? ' is-active' : ''}`}
              onClick={() => setEdition(ed)}
            >
              <span>{label}</span>
            </button>
          ))}

          <div className="hc-pop-sep" aria-hidden="true" />

          <button
            type="button"
            className="hc-pop-btn is-close"
            onClick={handleClose}
            aria-label="Close card"
          >
            <X size={15} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  )
}
