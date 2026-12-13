import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  Atom,
  BarChart3,
  Compass,
  Cpu,
  Crown,
  Lock,
  RotateCw,
  Sparkles,
  Star,
  X,
} from 'lucide-react'
import { HUE_BASE_HEX, type SyntaxHue } from '../engine/palette'
import { PixelSceneCanvas } from '../engine/PixelSceneCanvas'
import type { CardEdition, SceneMeta } from '../engine/scenes'

function SubjectGlyph({ subject, size = 12 }: { subject: SceneMeta['subject']; size?: number }) {
  if (subject === 'Math') return <Compass size={size} strokeWidth={2.3} />
  if (subject === 'Physics') return <Atom size={size} strokeWidth={2.3} />
  if (subject === 'Computing') return <Cpu size={size} strokeWidth={2.3} />
  return <BarChart3 size={size} strokeWidth={2.3} />
}

function EditionBadge({ edition }: { edition: CardEdition }) {
  if (edition === 'gold') {
    return (
      <span className="hc-ed-pill is-gold">
        <Crown size={10} strokeWidth={2.4} />
        <span>GOLD</span>
      </span>
    )
  }
  if (edition === 'cosmos') {
    return (
      <span className="hc-ed-pill is-cosmos">
        <Sparkles size={10} strokeWidth={2.4} />
        <span>COSMOS</span>
      </span>
    )
  }
  return (
    <span className="hc-ed-pill is-holo">
      <Star size={10} fill="currentColor" strokeWidth={2} />
      <span>HOLO</span>
    </span>
  )
}

interface SpringState {
  rx: number
  ry: number
  mx: number
  my: number
  o: number
  vrx: number
  vry: number
  vmx: number
  vmy: number
  vo: number
  trx: number
  try: number
  tmx: number
  tmy: number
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
  maxTilt = 12,
  onSelect,
  onLockedTap,
}: HoloCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [light, setLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [lockedShake, setLockedShake] = useState(false)

  const unlocked = forceUnlocked || meta.unlocked
  const edition: CardEdition = editionOverride ?? meta.edition
  const hue = hueOverride ?? meta.defaultHue
  const colorPair = HUE_BASE_HEX[hue]

  // Spring-damped 3D pointer & optical foil rig (zero React re-renders per pointer frame!)
  const springRef = useRef<SpringState>({
    rx: 0,
    ry: 0,
    mx: 50,
    my: 50,
    o: 0,
    vrx: 0,
    vry: 0,
    vmx: 0,
    vmy: 0,
    vo: 0,
    trx: 0,
    try: 0,
    tmx: 50,
    tmy: 50,
    to: 0,
  })
  const rafRef = useRef<number>(0)
  const lastLightUpdateRef = useRef<number>(0)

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
    ;[s.mx, s.vmx] = upd(s.mx, s.vmx, s.tmx)
    ;[s.my, s.vmy] = upd(s.my, s.vmy, s.tmy)
    ;[s.o, s.vo] = upd(s.o, s.vo, s.to)

    const bgx = 50 + (s.mx - 50) * 0.52
    const bgy = 50 + (s.my - 50) * 0.52
    const bgx2 = 50 - (s.mx - 50) * 0.44
    const bgy2 = 50 - (s.my - 50) * 0.44
    const hyp = Math.min(1, Math.hypot((s.mx - 50) / 50, (s.my - 50) / 50))

    el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`)
    el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`)
    el.style.setProperty('--mx', `${s.mx.toFixed(1)}%`)
    el.style.setProperty('--my', `${s.my.toFixed(1)}%`)
    el.style.setProperty('--bgx', `${bgx.toFixed(1)}%`)
    el.style.setProperty('--bgy', `${bgy.toFixed(1)}%`)
    el.style.setProperty('--bgx2', `${bgx2.toFixed(1)}%`)
    el.style.setProperty('--bgy2', `${bgy2.toFixed(1)}%`)
    el.style.setProperty('--hyp', hyp.toFixed(3))
    el.style.setProperty('--o', s.o.toFixed(3))

    const settled =
      Math.abs(s.rx - s.trx) < 0.04 &&
      Math.abs(s.ry - s.try) < 0.04 &&
      Math.abs(s.mx - s.tmx) < 0.08 &&
      Math.abs(s.my - s.tmy) < 0.08 &&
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
    }
  }, [])

  const updatePointer = (clientX: number, clientY: number) => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    const nx = (px - 0.5) * 2
    const ny = (py - 0.5) * 2

    const s = springRef.current
    const tilt = unlocked ? maxTilt : Math.min(4, maxTilt * 0.35)
    s.trx = ny * tilt
    s.try = -nx * tilt
    s.tmx = px * 100
    s.tmy = py * 100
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
    s.tmx = 50
    s.tmy = 50
    s.to = 0
    kickSpring()
    setLight({ x: 0, y: 0, active: false })
  }

  const handleClick = () => {
    if (hero) return
    if (!unlocked) {
      setLockedShake(true)
      window.setTimeout(() => setLockedShake(false), 380)
      onLockedTap?.(meta)
      return
    }
    if (onSelect && rootRef.current) {
      onSelect(meta, rootRef.current.getBoundingClientRect())
    }
  }

  const rarityStars = edition === 'gold' ? 3 : edition === 'cosmos' ? 2 : 1

  return (
    <div
      ref={rootRef}
      className={[
        'hc-shell',
        unlocked ? `is-unlocked is-ed-${edition}` : 'is-locked',
        compact ? 'is-compact' : '',
        hero ? 'is-hero' : '',
        flipped ? 'is-flipped' : '',
        lockedShake ? 'is-shake' : '',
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
          ? `${meta.title}, ${edition === 'gold' ? 'Gold' : edition === 'cosmos' ? 'Cosmos' : 'Holo'} card`
          : `${meta.title}, Locked card. Finish course to unlock.`
      }
    >
      <div className="hc-rotator">
        {/* ================= FRONT FACE ================= */}
        <div className="hc-face hc-front">
          {unlocked ? (
            <>
              {/* Metallic foil outer rim + rich card face */}
              <div className="hc-card-inner">
                {/* 1. Top Collector Header Bar */}
                <div className="hc-header">
                  <div className="hc-header-left">
                    <EditionBadge edition={edition} />
                    <span className="hc-name">{meta.title}</span>
                  </div>
                  <div className="hc-header-right">
                    <span className="hc-score">{meta.masteryScore}</span>
                    <span className="hc-energy" aria-hidden="true">
                      <SubjectGlyph subject={meta.subject} size={compact ? 9 : 11} />
                    </span>
                  </div>
                </div>

                {/* 2. Sculpted Metallic Art Window housing our 3D Pixel Scene */}
                <div className="hc-art-bezel">
                  <div className="hc-art-viewport">
                    <PixelSceneCanvas
                      scene={meta.id}
                      hue={hue}
                      dark={dark}
                      finished={true}
                      slow={slow}
                      paused={paused}
                      lightOffset={light}
                    />
                  </div>
                </div>

                {/* 3. Etched Specimen Nameplate directly under art */}
                <div className="hc-specimen">{meta.specimenTag}</div>

                {/* 4. Rich Designed Collector Bottom Half (Skills + Watermark + Footer) */}
                <div className="hc-body">
                  <div className={`hc-watermark is-subj-${meta.subject.toLowerCase()}`} aria-hidden="true" />
                  <div className="hc-skills">
                    {meta.skills.map((sk, idx) => (
                      <div key={sk.name} className={`hc-skill-row${idx === 1 ? ' is-second' : ''}`}>
                        <div className="hc-skill-pips" aria-hidden="true">
                          {Array.from({ length: sk.pips }).map((_, i) => (
                            <span key={i} className="hc-pip">
                              <SubjectGlyph subject={meta.subject} size={compact ? 7 : 9} />
                            </span>
                          ))}
                        </div>
                        <div className="hc-skill-copy">
                          <div className="hc-skill-name">{sk.name}</div>
                          {!compact && <div className="hc-skill-detail">{sk.detail}</div>}
                        </div>
                        <div className="hc-skill-stat">{sk.stat}</div>
                      </div>
                    ))}
                  </div>

                  {/* 5. Engraved Collector Footer */}
                  <div className="hc-footer">
                    <span className="hc-foot-school">{meta.classTag}</span>
                    <span className="hc-foot-stars" aria-hidden="true">
                      {Array.from({ length: rarityStars }).map((_, i) => (
                        <Star key={i} size={compact ? 7 : 9} fill="currentColor" strokeWidth={1.5} />
                      ))}
                    </span>
                    <span className="hc-foot-serial">{meta.cardNo}/12</span>
                  </div>
                </div>
              </div>

              {/* Multi-Layer Optical Shimmer Stack (100% original Syntax CSS holo engine!) */}
              <div className="hc-foil-prism" aria-hidden="true" />
              <div className="hc-foil-cosmos" aria-hidden="true" />
              <div className="hc-foil-glare" aria-hidden="true" />
            </>
          ) : (
            /* ================= LOCKED / SEALED VAULT CARD ================= */
            <div className="hc-locked-inner">
              <div className="hc-locked-head">
                <span className="hc-locked-tag">LOCKED</span>
                <span className="hc-locked-no">No. {meta.cardNo}</span>
              </div>

              <div className="hc-locked-vault">
                <div className="hc-locked-pattern" aria-hidden="true" />
                <div className="hc-locked-medallion" aria-hidden="true">
                  <Lock size={compact ? 15 : 22} strokeWidth={2.1} />
                </div>
                {!compact && <span className="hc-locked-veil-text">Sealed Design</span>}
              </div>

              <div className="hc-locked-body">
                <div className="hc-locked-title">{meta.title}</div>
                {!compact && (
                  <div className="hc-locked-hint">Finish this course to unlock its card</div>
                )}
                <div className="hc-locked-foot">
                  <span>{meta.classTag}</span>
                  <span>{meta.cardNo}/12</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================= ORNATE SYNTAX COLLECTOR CARD BACK ================= */}
        <div className="hc-face hc-back" aria-hidden={!flipped}>
          <div className="hc-back-frame">
            <div className="hc-back-rays" />
            <div className="hc-back-ring is-outer" />
            <div className="hc-back-ring is-inner" />
            <div className="hc-back-crest">
              <span className="hc-back-mark">S</span>
              <span className="hc-back-word">SYNTAX</span>
              <span className="hc-back-sub">COLLECTOR EDITION</span>
            </div>
            <div className="hc-back-corner is-tl" />
            <div className="hc-back-corner is-tr" />
            <div className="hc-back-corner is-bl" />
            <div className="hc-back-corner is-br" />
          </div>
          <div className="hc-foil-glare" />
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   HERO POPOVER FLIP-OPEN MODAL
   Flies smoothly from the clicked card's exact DOMRect (even out of a pocket!),
   performs a silky 360-degree 3D spin revealing the Syntax card back, and
   lands huge in the center of the screen with full interactive holo tilt!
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

  const targetW = Math.min(350, Math.round(window.innerWidth * 0.84))
  const targetH = Math.round(targetW * 1.4)
  const startDx = originRect.left + originRect.width / 2 - window.innerWidth / 2
  const startDy = originRect.top + originRect.height / 2 - window.innerHeight / 2
  const startScale = Math.max(0.25, Math.min(0.95, originRect.width / targetW))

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
          transform: `translate3d(${startDx * 0.35}px, ${startDy * 0.35 - 32}px, 120px) scale(${(startScale + 1) * 0.55}) rotateY(190deg)`,
          offset: 0.48,
        },
        {
          transform: 'translate3d(0px, 0px, 0px) scale(1) rotateY(360deg)',
        },
      ],
      {
        duration: 680,
        easing: 'cubic-bezier(0.2, 0.9, 0.22, 1)',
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
          opacity: 0.2,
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
      aria-label={`${meta.title} Collector Card`}
    >
      <div className="hc-popover-center">
        <div
          ref={stageRef}
          className="hc-popover-stage"
          style={{ width: `${targetW}px`, height: `${targetH}px` }}
        >
          <HoloCard
            meta={meta}
            dark={dark}
            editionOverride={edition}
            forceUnlocked={true}
            slow={slow}
            hero={true}
            flipped={flipped}
            maxTilt={17}
          />
        </div>

        <div className={`hc-popover-bar${phase === 'open' ? ' is-shown' : ''}`}>
          <button
            type="button"
            className="hc-pop-btn"
            onClick={() => setFlipped(f => !f)}
          >
            <RotateCw size={14} strokeWidth={2.2} />
            <span>{flipped ? 'Show Front' : 'Flip Card'}</span>
          </button>

          <div className="hc-pop-sep" aria-hidden="true" />

          {(['holo', 'cosmos', 'gold'] as const).map(ed => (
            <button
              key={ed}
              type="button"
              className={`hc-pop-btn${edition === ed ? ' is-active' : ''}`}
              onClick={() => setEdition(ed)}
            >
              <span>{ed === 'holo' ? 'Holo' : ed === 'cosmos' ? 'Cosmos' : 'Gold'}</span>
            </button>
          ))}

          <div className="hc-pop-sep" aria-hidden="true" />

          <button
            type="button"
            className="hc-pop-btn is-close"
            onClick={handleClose}
            aria-label="Close card"
          >
            <X size={15} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  )
}
