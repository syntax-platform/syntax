import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Atom, BarChart3, Compass, Cpu, Lock, RotateCw, X } from 'lucide-react'
import { HUE_BASE_HEX, type SyntaxHue } from '../engine/palette'
import { PixelSceneCanvas, setHeroModalFocus } from '../engine/PixelSceneCanvas'
import type { CardEdition, SceneMeta } from '../engine/scenes'

function SubjectGlyph({ subject, size = 12 }: { subject: SceneMeta['subject']; size?: number }) {
  if (subject === 'Math') return <Compass size={size} strokeWidth={2.2} />
  if (subject === 'Physics') return <Atom size={size} strokeWidth={2.2} />
  if (subject === 'Computing') return <Cpu size={size} strokeWidth={2.2} />
  return <BarChart3 size={size} strokeWidth={2.2} />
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
  onSelect?: (meta: SceneMeta, rect: DOMRect) => void
  onLockedTap?: (meta: SceneMeta) => void
}

/**
 * High-craft collector card built from live poke-holo study findings (100% original Syntax code):
 * - True 3D preserve-3d sibling front & back (never flattened by intermediate perspective!)
 * - Isolated inner clip layers so mix-blend-mode never breaks backface-visibility
 * - 100% GPU transform-only metallic sheen (zero lag, zero polka dots)
 * - Escalating rarity: Locked -> Classic Reverse-Holo -> Full Art Rare -> Secret Gold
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
  const [lockedPress, setLockedPress] = useState(false)

  const unlocked = forceUnlocked || meta.unlocked
  const edition: CardEdition = editionOverride ?? meta.edition
  const hue = hueOverride ?? meta.defaultHue
  const colorPair = HUE_BASE_HEX[hue]
  const isFullArt = edition === 'cosmos' || edition === 'gold'
  const editionLabel =
    edition === 'gold' ? 'Secret Gold' : edition === 'cosmos' ? 'Full Art Rare' : 'Earned'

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

  // Deterministic rAF 360-degree 3D spin via --spin CSS var (immune to WAAPI 3D matrix flip bugs!)
  // Sweeps 0 -> 90 (front away), 90 -> 270 (3D Pixel Card Back showcased big in center!), 270 -> 360 (face-up!)
  useEffect(() => {
    if (!spinEnter || !rootRef.current) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const el = rootRef.current
    const dur = 840
    const t0 = performance.now()
    let handle = 0

    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      // Smooth symmetric S-curve so the back (90..270 deg) holds visibly right through the middle!
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
      const deg = eased * 360
      el.style.setProperty('--spin', `${deg.toFixed(1)}deg`)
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
      <div ref={rotatorRef} className="hc-rotator">
        {/* ================= FRONT FACE ================= */}
        <div className="hc-face hc-front">
          <div className="hc-face-clip">
            {unlocked ? (
              isFullArt ? (
                /* TIER 2 (FULL-ART RARE) & TIER 3 (SECRET GOLD):
                   Pure full-bleed 96x134 portrait pixel art edge-to-edge with crisp floating
                   typography directly over the artwork (no clunky opaque black rectangle!) */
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
                      staticOnly={staticOnly}
                      priority={hero}
                      lightOffset={light}
                    />
                  </div>

                  {/* Soft feathered bottom scrim so floating white typography stays crisp without hiding art! */}
                  <div className="hc-fullart-vignette" aria-hidden="true" />
                  <div className="hc-inner-trim" aria-hidden="true" />

                  {edition === 'gold' && (
                    <>
                      <span className="hc-gold-corner is-tl" aria-hidden="true" />
                      <span className="hc-gold-corner is-tr" aria-hidden="true" />
                      <span className="hc-gold-corner is-bl" aria-hidden="true" />
                      <span className="hc-gold-corner is-br" aria-hidden="true" />
                    </>
                  )}

                  {/* Selective Etched Foil + Pure GPU Transform Sheen & Lamp Glare */}
                  <div className="hc-foil-etch" aria-hidden="true" />
                  <div className="hc-sheen-layer" aria-hidden="true" />
                  <div className="hc-lamp-layer" aria-hidden="true" />

                  {/* Floating Top Collector Title Bar (like Full Art cards in poke-holo!) */}
                  <div className="hc-fa-top">
                    <span className="hc-fa-title">{meta.title}</span>
                    <span className="hc-fa-emblem" aria-hidden="true">
                      <SubjectGlyph subject={meta.subject} size={compact ? 9 : hero ? 14 : 11} />
                    </span>
                  </div>

                  {/* Floating Lower Concepts directly over the full-bleed artwork (no opaque box!) */}
                  {!compact && (
                    <div className="hc-fa-bottom">
                      <div className="hc-fa-skills">
                        {meta.skills.map(sk => (
                          <div key={sk.name} className="hc-fa-skill">
                            <span className="hc-fa-gem" aria-hidden="true" />
                            <div className="hc-fa-skill-copy">
                              <span className="hc-fa-skill-name">{sk.name}</span>
                              <span className="hc-fa-skill-desc">{sk.detail}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="hc-fa-rule" aria-hidden="true" />

                      <div className="hc-fa-foot">
                        <span className="hc-fa-tier">
                          <span className={`hc-diamond${edition === 'cosmos' ? ' is-soft' : ''}`} aria-hidden="true" />
                          <span>{editionLabel}</span>
                        </span>
                        <span className="hc-fa-class">{meta.classTag} · {meta.cardNo}/12</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* TIER 1 (CLASSIC EARNED - inspired by Reverse Holo cards in poke-holo!):
                   Rich subject-tinted textured cardstock, sculpted metallic art bezel,
                   engraved specimen strip, two crisp concepts, and bottom metallic divider bar! */
                <div className="hc-classic-frame">
                  <div className="hc-classic-head">
                    <span className="hc-classic-title">{meta.title}</span>
                    <span className="hc-classic-emblem" aria-hidden="true">
                      <SubjectGlyph subject={meta.subject} size={compact ? 8 : hero ? 13 : 10} />
                    </span>
                  </div>

                  {/* Framed 4:3 Pixel Art Window with metallic bezel */}
                  <div className="hc-classic-bezel">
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
                        staticOnly={staticOnly}
                        priority={hero}
                        lightOffset={light}
                      />
                    </div>
                  </div>

                  {/* Thin metallic engraved caption ribbon tucked right under the art window */}
                  {!compact && (
                    <div className="hc-classic-ribbon">
                      <span>{meta.classTag}</span>
                      <span>{meta.subject}</span>
                    </div>
                  )}

                  {!compact && (
                    <div className="hc-classic-body">
                      {meta.skills.map((sk, idx) => (
                        <div key={sk.name} className={`hc-classic-skill${idx === 1 ? ' is-sep' : ''}`}>
                          <span className="hc-classic-pip" aria-hidden="true">
                            <SubjectGlyph subject={meta.subject} size={hero ? 10 : 8} />
                          </span>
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
                      <span className="hc-classic-tag">Earned</span>
                      <span className="hc-serial">{meta.cardNo} / 12</span>
                    </div>
                  )}

                  <div className="hc-sheen-layer is-classic" aria-hidden="true" />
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
        </div>

        {/* ================= 3D PIXEL-ART COLLECTOR CARD BACK =================
            Mounted ONLY on hero cards (zero background CPU waste!) as a true
            direct 3D sibling of .hc-front inside .hc-rotator! */}
        {hero && (
          <div className="hc-face hc-back" aria-hidden={!flipped}>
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
   Outer stage handles ONLY translate3d + scale; inner .hc-rotator runs the
   true 3D 360-degree Y-spin so the 3D Pixel-Art Card Back clearly turns past!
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

  // Pause background wall/pocket pixel canvases while modal is open for locked 60-120fps!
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
        { transform: `translate3d(${startDx * 0.2}px, ${startDy * 0.2 - 36}px, 0) scale(0.86)`, offset: 0.44 },
        { transform: 'translate3d(0px, 0px, 0px) scale(1)' },
      ],
      {
        duration: 860,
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
        duration: 380,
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
              ['cosmos', 'Full Art'],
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
