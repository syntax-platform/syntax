import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Lock, RotateCw, X } from 'lucide-react'
import { HUE_BASE_HEX, type SyntaxHue } from '../engine/palette'
import { PixelSceneCanvas } from '../engine/PixelSceneCanvas'
import type { CardEdition, SceneMeta } from '../engine/scenes'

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

export interface HoloCardProps {
  meta: SceneMeta
  dark: boolean
  hueOverride?: SyntaxHue
  editionOverride?: CardEdition | null
  forceUnlocked?: boolean
  slow?: boolean
  paused?: boolean
  compact?: boolean
  hero?: boolean
  flipped?: boolean
  maxTilt?: number
  onSelect?: (meta: SceneMeta, rect: DOMRect) => void
  onLockedTap?: (meta: SceneMeta) => void
}

/**
 * Pure GPU-composited collector card.
 * Zero background-position animations, zero radial polka-dots, zero repaint on pointer move:
 * every tilt and metallic sheen moves strictly with transform: translate3d(...) and opacity!
 */
export function HoloCard({
  meta,
  dark,
  hueOverride,
  editionOverride,
  forceUnlocked = false,
  slow = false,
  paused = false,
  compact = false,
  hero = false,
  flipped = false,
  maxTilt = 11,
  onSelect,
  onLockedTap,
}: HoloCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [light, setLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [lockedNote, setLockedNote] = useState(false)
  const [lockedPress, setLockedPress] = useState(false)

  const unlocked = forceUnlocked || meta.unlocked
  const edition: CardEdition = editionOverride ?? meta.edition
  const hue = hueOverride ?? meta.defaultHue
  const colorPair = HUE_BASE_HEX[hue]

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
  const lastLightUpdateRef = useRef<number>(0)
  const lockedTimerRef = useRef<number | null>(null)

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

    // Strictly GPU transform offsets (percent) + opacity -> 120fps zero-repaint shimmer!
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

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (lockedTimerRef.current) window.clearTimeout(lockedTimerRef.current)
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
    if (unlocked && now - lastLightUpdateRef.current > 40) {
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
      setLockedPress(true)
      setLockedNote(true)
      window.setTimeout(() => setLockedPress(false), 180)
      if (lockedTimerRef.current) window.clearTimeout(lockedTimerRef.current)
      lockedTimerRef.current = window.setTimeout(() => setLockedNote(false), 1800)
      onLockedTap?.(meta)
      return
    }
    if (onSelect && rootRef.current) {
      onSelect(meta, rootRef.current.getBoundingClientRect())
    }
  }

  const editionLabel =
    edition === 'gold' ? 'Secret Gold' : edition === 'cosmos' ? 'Full Art Rare' : 'Earned'
  const isFullArt = edition === 'cosmos' || edition === 'gold'

  return (
    <div
      ref={rootRef}
      className={[
        'hc-shell',
        unlocked ? `is-unlocked is-ed-${edition}` : 'is-locked',
        compact ? 'is-compact' : '',
        hero ? 'is-hero' : '',
        flipped ? 'is-flipped' : '',
        lockedPress ? 'is-locked-press' : '',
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
      <div className="hc-rotator">
        {/* ================= FRONT FACE (ESCALATING RARITY TIERS!) ================= */}
        <div className="hc-face hc-front">
          {unlocked ? (
            isFullArt ? (
              /* TIER 2 (FULL-ART RARE) & TIER 3 (SECRET GOLD): Edge-to-edge 96x134 portrait art + etched foil! */
              <div className="hc-fullart-frame">
                <div className="hc-fullart-canvas">
                  <PixelSceneCanvas
                    scene={meta.id}
                    hue={hue}
                    dark={dark}
                    portrait={true}
                    edition={edition}
                    finished={true}
                    slow={slow}
                    paused={paused}
                    lightOffset={light}
                  />
                </div>

                {/* Sculpted metallic filigree trim + corner ornaments on Gold */}
                <div className="hc-inner-trim" aria-hidden="true" />
                {edition === 'gold' && (
                  <>
                    <span className="hc-gold-corner is-tl" aria-hidden="true" />
                    <span className="hc-gold-corner is-tr" aria-hidden="true" />
                    <span className="hc-gold-corner is-bl" aria-hidden="true" />
                    <span className="hc-gold-corner is-br" aria-hidden="true" />
                  </>
                )}

                {/* Selective GPU-composited Etched Foil + Spectral Sunpillar + Lamp Glare */}
                <div className="hc-foil-etch" aria-hidden="true" />
                <div className="hc-sheen-layer" aria-hidden="true" />
                <div className="hc-lamp-layer" aria-hidden="true" />

                {/* Sculpted Translucent Lower Collector Plate over Full-Bleed Art */}
                <div className="hc-float-plate">
                  <div className="hc-float-head">
                    <div className="hc-float-title">{meta.title}</div>
                    {!compact && <span className="hc-float-class">{meta.classTag}</span>}
                  </div>

                  {!compact && (
                    <div className="hc-float-concepts">
                      {meta.skills.map((sk, idx) => (
                        <div key={sk.name} className={`hc-concept-row${idx === 1 ? ' is-sep' : ''}`}>
                          <span className="hc-concept-mark" aria-hidden="true" />
                          <div className="hc-concept-text">
                            <span className="hc-concept-name">{sk.name}</span>
                            <span className="hc-concept-desc">{sk.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!compact && (
                    <div className="hc-float-foot">
                      <span className="hc-float-tier">
                        <span className={`hc-diamond${edition === 'cosmos' ? ' is-soft' : ''}`} aria-hidden="true" />
                        <span>{editionLabel}</span>
                      </span>
                      <span className="hc-serial">{meta.cardNo} / 12</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* TIER 1 (CLASSIC EARNED): Framed 4:3 Holo Art Window + Structured Matte Collector Cardstock! */
              <div className="hc-classic-frame">
                <div className="hc-classic-head">
                  <span className="hc-classic-title">{meta.title}</span>
                  <span className="hc-classic-dot" aria-hidden="true" />
                </div>

                {/* Shimmering 4:3 pixel artwork window (foil lives cleanly inside the art frame!) */}
                <div className="hc-classic-window">
                  <PixelSceneCanvas
                    scene={meta.id}
                    hue={hue}
                    dark={dark}
                    portrait={false}
                    edition={edition}
                    finished={true}
                    slow={slow}
                    paused={paused}
                    lightOffset={light}
                  />
                  <div className="hc-sheen-layer is-window-only" aria-hidden="true" />
                </div>

                {!compact && (
                  <div className="hc-classic-strip">
                    <span>{meta.classTag}</span>
                    <span>{meta.subject}</span>
                  </div>
                )}

                {!compact && (
                  <div className="hc-classic-body">
                    {meta.skills.map((sk, idx) => (
                      <div key={sk.name} className={`hc-classic-skill${idx === 1 ? ' is-sep' : ''}`}>
                        <span className="hc-classic-bullet" aria-hidden="true" />
                        <div className="hc-classic-skill-copy">
                          <div className="hc-classic-skill-name">{sk.name}</div>
                          <div className="hc-classic-skill-desc">{sk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!compact && (
                  <div className="hc-classic-foot">
                    <span>Earned</span>
                    <span className="hc-serial">{meta.cardNo} / 12</span>
                  </div>
                )}

                <div className="hc-lamp-layer" aria-hidden="true" />
              </div>
            )
          ) : (
            /* ================= QUIET SEALED LOCKED CARD ================= */
            <div className="hc-locked-surface">
              <div className="hc-locked-art">
                <Lock className="hc-locked-icon" size={compact ? 16 : 20} strokeWidth={1.75} />
              </div>

              <div className="hc-locked-plate">
                <div className="hc-locked-title">{meta.title}</div>
                {!compact && (
                  <div className={`hc-locked-caption${lockedNote ? ' is-active' : ''}`}>
                    {lockedNote ? 'Finish this course to unlock' : meta.classTag}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ================= 3D-SHADED PIXEL-ART COLLECTOR CARD BACK ================= */}
        <div className="hc-face hc-back" aria-hidden={!flipped}>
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
              lightOffset={light}
            />
          </div>
          <div className="hc-foil-etch" aria-hidden="true" />
          <div className="hc-sheen-layer" aria-hidden="true" />
          <div className="hc-lamp-layer" aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   HERO POPOVER FLIP-OPEN MODAL
   Lifts smoothly higher out of its exact slot or pocket, turns smoothly in 3D
   so the Syntax card back clearly flashes past, and lands huge in the center.
   Click the card itself or the Flip button to turn between front and back!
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

  const targetW = Math.min(340, Math.round(window.innerWidth * 0.84))
  const targetH = Math.round(targetW * 1.4)
  const startDx = originRect.left + originRect.width / 2 - window.innerWidth / 2
  const startDy = originRect.top + originRect.height / 2 - window.innerHeight / 2
  const startScale = Math.max(0.28, Math.min(0.95, originRect.width / targetW))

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
        {
          transform: `translate3d(${startDx}px, ${startDy}px, 0) scale(${startScale}) rotateY(0deg)`,
        },
        {
          transform: `translate3d(${startDx * 0.5}px, ${startDy * 0.5 - 56}px, 140px) scale(${(startScale + 1) * 0.54}) rotateY(185deg)`,
          offset: 0.46,
        },
        {
          transform: 'translate3d(0px, 0px, 0px) scale(1) rotateY(360deg)',
        },
      ],
      {
        duration: 740,
        easing: 'cubic-bezier(0.2, 0.88, 0.22, 1)',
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
        {
          transform: 'translate3d(0px, 0px, 0px) scale(1) rotateY(0deg)',
          opacity: 1,
        },
        {
          transform: `translate3d(${startDx}px, ${startDy}px, 0) scale(${startScale}) rotateY(-180deg)`,
          opacity: 0.18,
        },
      ],
      {
        duration: 420,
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
              ['cosmos', 'Rare'],
              ['gold', 'Rare Gold'],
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
