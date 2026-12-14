import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react'
import { Lock, Moon, Pause, Play, Sun, Unlock, X } from 'lucide-react'
import { ALL_HUES, HUE_BASE_HEX, type SyntaxHue } from './engine/palette'
import { PixelSceneCanvas } from './engine/PixelSceneCanvas'
import {
  ALL_SCENES,
  drawLegacyPerpendicularComparison,
  type CardEdition,
  type SceneId,
  type SceneMeta,
} from './engine/scenes'
import type { SchoolCrestId } from './engine/catalog'
import { SEMA_H, SEMA_W, type SemaPageLight } from './engine/sema3d'
import { HoloCard, HoloCardPopover } from './components/HoloCard'
import { Sema3DCanvas, SemaStudio } from './components/SemaStudio'

type StudioTab = 'pockets' | 'wall' | 'sema' | 'inspector'

const SCENE_MAP = new Map<SceneId, SceneMeta>(ALL_SCENES.map(s => [s.id, s]))

interface PocketDef {
  id: string
  name: string
  school: string
  teacher: string
  hue: SyntaxHue
  crest: SchoolCrestId
  live: string
  scenes: readonly SceneId[]
}

const DEMO_POCKETS: readonly PocketDef[] = [
  {
    id: 'math-9',
    name: 'Math 9',
    school: 'Example Academy',
    teacher: 'Teacher A',
    hue: 'blue',
    crest: 'compass',
    live: 'Perpendicular Lines, Tomorrow',
    scenes: [
      'perpendicular-lines',
      'lines-and-slope',
      'counting-arrangements',
      'parabolas-and-curves',
    ],
  },
  {
    id: 'science-9',
    name: 'Science 9',
    school: 'Example Academy',
    teacher: 'Teacher B',
    hue: 'teal',
    crest: 'orbit',
    live: 'Patterns in Sound, Wednesday',
    scenes: [
      'orbits-and-gravity',
      'patterns-in-sound',
      'light-and-prisms',
      'springs-and-pendulums',
    ],
  },
  {
    id: 'computing-10',
    name: 'Computing 10',
    school: 'Example Academy',
    teacher: 'Teacher C',
    hue: 'indigo',
    crest: 'circuit',
    live: 'Circuits That Decide, Friday',
    scenes: [
      'boolean-circuits',
      'modular-clocks',
      'sorting-and-order',
      'lines-and-slope',
    ],
  },
  {
    id: 'physics-11',
    name: 'Physics 11',
    school: 'Northside High',
    teacher: 'Teacher D',
    hue: 'emerald',
    crest: 'prism',
    live: 'Springs and Pendulums, Tuesday',
    scenes: [
      'springs-and-pendulums',
      'charts-that-tell-truth',
      'orbits-and-gravity',
      'light-and-prisms',
    ],
  },
]

function SchoolCrestIcon({ crest }: { crest: SchoolCrestId }) {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      {crest === 'compass' && (
        <>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 4.2L9.6 8L8 11.8L6.4 8L8 4.2Z" fill="currentColor" />
        </>
      )}
      {crest === 'orbit' && (
        <>
          <circle cx="8" cy="8" r="2.2" fill="currentColor" />
          <ellipse
            cx="8"
            cy="8"
            rx="6.2"
            ry="2.8"
            transform="rotate(-28 8 8)"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </>
      )}
      {crest === 'circuit' && (
        <>
          <rect x="4.5" y="4.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 1.8V4.5M8 11.5V14.2M1.8 8H4.5M11.5 8H14.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {crest === 'prism' && (
        <path
          d="M8 2.4L13.6 12.6H2.4L8 2.4Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

function wrapIndex(i: number, len: number): number {
  return ((i % len) + len) % len
}

function circularOffset(idx: number, active: number, len: number): number {
  let d = idx - active
  while (d > len / 2) d -= len
  while (d < -len / 2) d += len
  return d
}

function ClassPocketCarousel({
  pocket,
  dark,
  forceUnlocked,
  slow,
  onOpenCardHero,
  onOpenClass,
  onHoverPocket,
}: {
  pocket: PocketDef
  dark: boolean
  forceUnlocked: boolean
  slow: boolean
  onOpenCardHero: (meta: SceneMeta, rect: DOMRect) => void
  onOpenClass: (pocket: PocketDef) => void
  onHoverPocket?: (pocket: PocketDef | null) => void
}) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null)
  const [dragDx, setDragDx] = useState(0)
  const [lockedHint, setLockedHint] = useState<string | null>(null)
  const [lockedPulseKey, setLockedPulseKey] = useState(0)
  const [pocketSheen, setPocketSheen] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })

  const touchStartRef = useRef<{ x: number; y: number; lockedAxis: 'x' | 'y' | null } | null>(null)
  const wheelCoolRef = useRef<number>(0)
  const hintTimerRef = useRef<number | null>(null)

  const colorPair = HUE_BASE_HEX[pocket.hue]
  const count = pocket.scenes.length

  const stepCarousel = (delta: number) => {
    setActiveIdx(i => wrapIndex(i + delta, count))
  }

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current)
    }
  }, [])

  // Smooth 1:1 finger swipe across the top cards on mobile
  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0]
    if (!t) return
    touchStartRef.current = { x: t.clientX, y: t.clientY, lockedAxis: null }
  }

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    const t = e.touches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (!start.lockedAxis && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
      start.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (start.lockedAxis === 'x') {
      const clamped = Math.max(-110, Math.min(110, dx))
      setDragDx(clamped)
    }
  }

  const onTouchEnd = () => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start?.lockedAxis === 'x') {
      if (dragDx <= -28) stepCarousel(1)
      else if (dragDx >= 28) stepCarousel(-1)
    }
    setDragDx(0)
  }

  // Smooth horizontal trackpad pan on desktop (zero arrows needed)
  const onFanWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 10) return
    const now = performance.now()
    if (now - wheelCoolRef.current < 240) return
    wheelCoolRef.current = now
    stepCarousel(e.deltaX > 0 ? 1 : -1)
  }

  const onFanKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      stepCarousel(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      stepCarousel(-1)
    }
  }

  const showPocketLockedNote = (title: string) => {
    setLockedPulseKey(k => k + 1)
    setLockedHint(`Finish ${title} to unlock`)
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current)
    hintTimerRef.current = window.setTimeout(() => setLockedHint(null), 1900)
  }

  const onPocketFrontMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    setPocketSheen({ x: nx, y: ny, active: true })
  }

  const dragShift = dragDx / 90

  return (
    <div
      className="ps-pocket"
      style={
        {
          ['--class-l' as string]: colorPair.light,
          ['--class-d' as string]: colorPair.dark,
        } as CSSProperties
      }
      onMouseEnter={() => onHoverPocket?.(pocket)}
      onMouseLeave={() => {
        setHoveredCardIdx(null)
        onHoverPocket?.(null)
      }}
    >
      <div className="ps-pocket-back" aria-hidden="true">
        <div className="ps-pocket-inner-rim" />
      </div>

      {/* TOP HALF: Thoughtful Circular-Arc Hand Fan (zero arrows, generous click targets) */}
      <div
        className="ps-pocket-clip"
        tabIndex={0}
        aria-label={`${pocket.name} cards. Use Left and Right arrows or swipe to cycle.`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onFanWheel}
        onKeyDown={onFanKeyDown}
        onMouseLeave={() => setHoveredCardIdx(null)}
      >
        <div className="ps-pocket-fan">
          {pocket.scenes.map((scId, idx) => {
            const meta = SCENE_MAP.get(scId)!
            const rawOff = circularOffset(idx, activeIdx, count)
            const effOff = rawOff + dragShift
            const absRaw = Math.abs(rawOff)
            const isFront = rawOff === 0
            const isSide = absRaw === 1
            const isBack = absRaw >= 2
            const isThisHovered = hoveredCardIdx === idx

            const xBase = isBack ? effOff * 14 : effOff * 58
            const xHover = isThisHovered && isSide ? Math.sign(rawOff) * 7 : 0
            const x = xBase + xHover
            const baseY = isFront ? -18 : isSide ? -2 : 20
            const hoverLift = isThisHovered ? (isFront ? -20 : -23) : 0
            const y = baseY + hoverLift + Math.abs(dragShift) * (isFront ? 6 : -4)
            const rotZ = isBack ? 0 : effOff * 5.2 + (isThisHovered && isSide ? -Math.sign(rawOff) * 2.4 : 0)
            const rotX = isThisHovered ? -7 : 0
            const rotY = isThisHovered ? (isSide ? -Math.sign(rawOff) * 8 : 0) : 0
            const scale = isFront ? (isThisHovered ? 1.035 : 1) : isSide ? (isThisHovered ? 0.985 : 0.93) : 0.85
            const opacity = isBack ? 0.56 : 1
            const zIndex = isFront ? 9 : isSide ? (isThisHovered ? 8 : 5 + (rawOff > 0 ? 1 : 0)) : 2

            return (
              <div
                key={`${pocket.id}-${scId}-${idx}`}
                className={`ps-fan-card${isFront ? ' is-front' : isSide ? ' is-side' : ' is-back'}`}
                style={{
                  transform: `perspective(720px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale})`,
                  opacity,
                  zIndex,
                  transition: dragDx !== 0 ? 'none' : undefined,
                }}
                onMouseEnter={() => setHoveredCardIdx(idx)}
                onClick={e => {
                  e.stopPropagation()
                  if (!isFront) {
                    setActiveIdx(idx)
                    return
                  }
                  const unlocked = forceUnlocked || meta.unlocked
                  if (!unlocked) {
                    showPocketLockedNote(meta.title)
                    return
                  }
                  const cardNode = e.currentTarget.querySelector('.hc-shell') ?? e.currentTarget
                  onOpenCardHero(meta, cardNode.getBoundingClientRect())
                }}
              >
                <HoloCard
                  meta={meta}
                  dark={dark}
                  forceUnlocked={forceUnlocked}
                  slow={slow}
                  compact
                  staticOnly={!isFront}
                  maxTilt={0}
                  lockedPulseKey={isFront ? lockedPulseKey : 0}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* BOTTOM HALF: Sculpted Class Pocket Front with Rim Lighting & Satin Studio Sheen */}
      <button
        type="button"
        className="ps-pocket-front"
        onClick={() => onOpenClass(pocket)}
        onPointerMove={onPocketFrontMove}
        onPointerLeave={() => setPocketSheen({ x: 0, y: 0, active: false })}
        aria-label={`Open ${pocket.name}`}
      >
        {/* Sculpted overhead top-lip specular rim + GPU pointer-reactive satin glow */}
        <span className="ps-pocket-lip-rim" aria-hidden="true" />
        <span
          className="ps-pocket-sheen"
          aria-hidden="true"
          style={{
            opacity: pocketSheen.active ? 0.9 : 0,
            transform: `translate3d(${(pocketSheen.x * 26).toFixed(1)}%, ${(pocketSheen.y * 22).toFixed(1)}%, 0)`,
          }}
        />

        <div className="ps-pocket-top-row">
          <span className="ps-pocket-school">
            <span className="ps-pocket-crest">
              <SchoolCrestIcon crest={pocket.crest} />
            </span>
            <span className="ps-pocket-school-name">{pocket.school}</span>
          </span>

          <span className="ps-pocket-pips" aria-hidden="true">
            {pocket.scenes.map((scId, i) => (
              <span
                key={scId}
                className={`ps-pocket-pip${i === activeIdx ? ' is-active' : ''}`}
                onClick={e => {
                  e.stopPropagation()
                  setActiveIdx(i)
                }}
              />
            ))}
          </span>
        </div>

        <div className="ps-pocket-body-copy">
          <div className="ps-pocket-name">{pocket.name}</div>
          <div className="ps-pocket-teacher">{pocket.teacher}</div>
          <div className="ps-pocket-line" />
          <div className={`ps-pocket-live${lockedHint ? ' is-hint' : ''}`}>
            {lockedHint ?? pocket.live}
          </div>
        </div>
      </button>
    </div>
  )
}

function LegacyComparisonCanvas({ dark }: { dark: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    canvas.width = 48
    canvas.height = 36
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawLegacyPerpendicularComparison(ctx, dark)
  }, [dark])
  return (
    <canvas
      ref={ref}
      aria-label="Old flat perpendicular line"
      style={{ width: '100%', height: '100%', display: 'block', imageRendering: 'pixelated' }}
    />
  )
}

export function App() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false
    return document.documentElement.dataset.theme === 'dark'
  })
  const [tab, setTab] = useState<StudioTab>('pockets')
  const [selectedId, setSelectedId] = useState<SceneId>('orbits-and-gravity')
  const [activeHue, setActiveHue] = useState<SyntaxHue>('teal')
  const [inspectorEdition, setInspectorEdition] = useState<CardEdition>('gold')
  const [forceUnlocked, setForceUnlocked] = useState<boolean>(false)
  const [paused, setPaused] = useState<boolean>(false)
  const [slow, setSlow] = useState<boolean>(false)
  const [inspectorLight, setInspectorLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [heroCard, setHeroCard] = useState<{ meta: SceneMeta; rect: DOMRect } | null>(null)
  const [openedClass, setOpenedClass] = useState<PocketDef | null>(null)
  const [hoveredPocket, setHoveredPocket] = useState<PocketDef | null>(null)

  const bigRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const theme = dark ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem('syntax.libv2.pixelstudio.theme', theme)
    } catch {
      // ignore
    }
  }, [dark])

  const selectedMeta = SCENE_MAP.get(selectedId) ?? ALL_SCENES[0]!

  // Live directional lights for the mini Sema sitting in the Class Pockets header
  const headerSemaLights: SemaPageLight[] = useMemo(() => {
    if (hoveredPocket) {
      const idx = DEMO_POCKETS.findIndex(p => p.id === hoveredPocket.id)
      const dx = (idx - 1.5) * 0.55
      const hex = dark ? HUE_BASE_HEX[hoveredPocket.hue].dark : HUE_BASE_HEX[hoveredPocket.hue].light
      return [
        { id: hoveredPocket.id, label: hoveredPocket.name, hex, dx, dy: 0.85, dz: 0.45, intensity: 1.35 },
      ]
    }
    return [
      {
        id: 'left-classes',
        label: 'Math & Science',
        hex: dark ? HUE_BASE_HEX.blue.dark : HUE_BASE_HEX.blue.light,
        dx: -0.75,
        dy: 0.72,
        dz: 0.4,
        intensity: 0.8,
      },
      {
        id: 'right-classes',
        label: 'Physics',
        hex: dark ? HUE_BASE_HEX.emerald.dark : HUE_BASE_HEX.emerald.light,
        dx: 0.75,
        dy: 0.72,
        dz: 0.4,
        intensity: 0.8,
      },
    ]
  }, [hoveredPocket, dark])

  const headerSemaGaze = useMemo(() => {
    if (!hoveredPocket) return { x: 0, y: 0.25 }
    const idx = DEMO_POCKETS.findIndex(p => p.id === hoveredPocket.id)
    return { x: (idx - 1.5) * 0.45, y: 0.55 }
  }, [hoveredPocket])

  const onBigMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = bigRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2))
    setInspectorLight({ x: nx, y: ny, active: true })
  }

  return (
    <div className="ps-root">
      <header className="ps-bar">
        <div className="ps-bar-inner">
          <div className="ps-bar-left">
            <span className="ps-wordmark">Syntax</span>
            <span className="ps-subtitle">Studio</span>
          </div>

          <nav className="sx-capsule ps-nav-capsule" aria-label="Studio Views">
            <div className="sx-capsule-track">
              {(
                [
                  ['pockets', 'Class Pockets'],
                  ['wall', 'Collection'],
                  ['sema', 'Sema 3D'],
                  ['inspector', 'Pixel Studio'],
                ] as const
              ).map(([id, label]) => {
                const active = tab === id
                return (
                  <button
                    key={id}
                    type="button"
                    className="sx-capsule-item"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setTab(id)}
                  >
                    {active && <span className="sx-capsule-pill" data-place="inside" />}
                    <span className="sx-capsule-label">{label}</span>
                  </button>
                )
              })}
            </div>
          </nav>

          <div className="ps-bar-right">
            <button
              type="button"
              className={`ps-pill-btn sx-pressable${forceUnlocked ? ' is-on' : ''}`}
              onClick={() => setForceUnlocked(u => !u)}
            >
              {forceUnlocked ? <Unlock size={14} strokeWidth={2} /> : <Lock size={14} strokeWidth={2} />}
              <span>{forceUnlocked ? 'All Unlocked' : 'Locked State'}</span>
            </button>

            <button
              type="button"
              className="ps-icon-btn sx-pressable"
              aria-label={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              onClick={() => setDark(d => !d)}
            >
              {dark ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </header>

      <main className="ps-main">
        {tab === 'pockets' && (
          <section className="ps-section">
            <div className="ps-intro-row">
              <div className="ps-intro-with-sema">
                <button
                  type="button"
                  className="ps-header-sema-btn"
                  title="Open Sema 3D Lighting Studio"
                  aria-label="Open Sema 3D Lighting Studio"
                  onClick={() => setTab('sema')}
                >
                  <Sema3DCanvas
                    skin="blueberry"
                    dither="stitch"
                    mood={hoveredPocket ? 'curious' : 'calm'}
                    dark={dark}
                    gazeX={headerSemaGaze.x}
                    gazeY={headerSemaGaze.y}
                    lights={headerSemaLights}
                    lightStrength={0.85}
                    enablePageLight={true}
                    frameIntervalMs={110}
                    width={SEMA_W * 2}
                    height={SEMA_H * 2}
                  />
                </button>
                <div>
                  <h1 className="ps-heading">Class Pockets</h1>
                  <p className="ps-lead">
                    Click any side card (or swipe across the top on a phone) to pull it forward. Click
                    an earned front card to flip it open large; click the pocket body to open the class.
                  </p>
                </div>
              </div>
              <div className="ps-intro-actions">
                <button
                  type="button"
                  className="ps-compare-cta sx-pressable"
                  onClick={() => setTab('sema')}
                >
                  <span>Try Sema 3D</span>
                </button>
                <button
                  type="button"
                  className="ps-compare-cta sx-pressable"
                  onClick={() => setTab('wall')}
                >
                  <span>Open Collection</span>
                </button>
              </div>
            </div>

            <div className="ps-pockets-grid">
              {DEMO_POCKETS.map(p => (
                <ClassPocketCarousel
                  key={p.id}
                  pocket={p}
                  dark={dark}
                  forceUnlocked={forceUnlocked}
                  slow={slow}
                  onOpenCardHero={(meta, rect) => setHeroCard({ meta, rect })}
                  onOpenClass={pk => setOpenedClass(pk)}
                  onHoverPocket={setHoveredPocket}
                />
              ))}
            </div>

            {openedClass && (
              <div
                className="ps-class-drawer"
                style={
                  {
                    ['--class-l' as string]: HUE_BASE_HEX[openedClass.hue].light,
                  } as CSSProperties
                }
              >
                <div className="ps-class-drawer-head">
                  <div>
                    <div className="ps-class-drawer-eyebrow">{openedClass.school}</div>
                    <h2 className="ps-class-drawer-title">
                      {openedClass.name} &middot; {openedClass.teacher}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="ps-icon-btn sx-pressable"
                    aria-label="Close class preview"
                    onClick={() => setOpenedClass(null)}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="ps-class-drawer-cards">
                  {openedClass.scenes.map(scId => {
                    const meta = SCENE_MAP.get(scId)!
                    return (
                      <HoloCard
                        key={scId}
                        meta={meta}
                        dark={dark}
                        forceUnlocked={forceUnlocked}
                        slow={slow}
                        onSelect={(m, rect) => setHeroCard({ meta: m, rect })}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {tab === 'wall' && (
          <section className="ps-section">
            <div className="ps-intro-row">
              <div>
                <h1 className="ps-heading">Card Collection</h1>
                <p className="ps-lead">
                  A card unlocks only when you finish its course. Rare cards carry a live edge shimmer
                  that builds from Earned to Foil Rare to Secret Gold.
                </p>
              </div>
              <button
                type="button"
                className="ps-compare-cta sx-pressable"
                onClick={() => {
                  setSelectedId('perpendicular-lines')
                  setActiveHue('sky')
                  setTab('inspector')
                }}
              >
                <span>Compare Perpendicular Lines</span>
              </button>
            </div>

            <div className="ps-wall-grid">
              {ALL_SCENES.map(meta => (
                <HoloCard
                  key={meta.id}
                  meta={meta}
                  dark={dark}
                  forceUnlocked={forceUnlocked}
                  slow={slow}
                  onSelect={(m, rect) => setHeroCard({ meta: m, rect })}
                />
              ))}
            </div>
          </section>
        )}

        {tab === 'sema' && <SemaStudio dark={dark} />}

        {tab === 'inspector' && (
          <section className="ps-section">
            <div className="ps-inspector-layout">
              <div className="ps-inspector-stage-col">
                <div
                  ref={bigRef}
                  className="ps-big-frame"
                  style={
                    {
                      ['--course-l' as string]: HUE_BASE_HEX[activeHue].light,
                    } as CSSProperties
                  }
                  onPointerMove={onBigMove}
                  onPointerLeave={() => setInspectorLight({ x: 0, y: 0, active: false })}
                >
                  <PixelSceneCanvas
                    scene={selectedId}
                    hue={activeHue}
                    dark={dark}
                    finished={true}
                    paused={paused}
                    slow={slow}
                    lightOffset={inspectorLight}
                  />
                  <div className="ps-light-hint">Move Your Pointer to Shift the Light</div>
                </div>

                <div className="ps-compare-strip">
                  <div className="ps-compare-box">
                    <div className="ps-compare-label">Before (Old Flat Lines)</div>
                    <div className="ps-compare-canvas-wrap">
                      <LegacyComparisonCanvas dark={dark} />
                    </div>
                  </div>
                  <div className="ps-compare-box is-after">
                    <div className="ps-compare-label">After (New 3D Pixel System)</div>
                    <div className="ps-compare-canvas-wrap">
                      <PixelSceneCanvas
                        scene="perpendicular-lines"
                        hue="sky"
                        dark={dark}
                        lightOffset={inspectorLight}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="ps-inspector-controls">
                <div className="ps-ctrl-block">
                  <h2 className="ps-ctrl-title">{selectedMeta.title}</h2>
                  <p className="ps-ctrl-desc">{selectedMeta.blurb}</p>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">Card Preview</div>
                  <div className="ps-inspector-card-slot">
                    <HoloCard
                      meta={selectedMeta}
                      dark={dark}
                      hueOverride={activeHue}
                      editionOverride={inspectorEdition}
                      forceUnlocked={true}
                      slow={slow}
                      paused={paused}
                      onSelect={(m, rect) =>
                        setHeroCard({
                          meta: { ...m, defaultHue: activeHue, edition: inspectorEdition },
                          rect,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">Edition</div>
                  <div className="ps-ctrl-row">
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
                        className={`ps-pill-btn sx-pressable${inspectorEdition === ed ? ' is-on' : ''}`}
                        onClick={() => setInspectorEdition(ed)}
                      >
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">Motion</div>
                  <div className="ps-ctrl-row">
                    <button
                      type="button"
                      className={`ps-pill-btn sx-pressable${!paused ? ' is-on' : ''}`}
                      onClick={() => setPaused(p => !p)}
                    >
                      {paused ? <Play size={14} /> : <Pause size={14} />}
                      <span>{paused ? 'Paused' : 'Playing'}</span>
                    </button>
                    <button
                      type="button"
                      className={`ps-pill-btn sx-pressable${slow ? ' is-on' : ''}`}
                      onClick={() => setSlow(s => !s)}
                    >
                      <span>Slow Motion</span>
                    </button>
                  </div>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">Colour Palette</div>
                  <div className="ps-hue-swatches">
                    {ALL_HUES.map(h => (
                      <button
                        key={h}
                        type="button"
                        className={`ps-hue-dot${activeHue === h ? ' is-selected' : ''}`}
                        style={{ backgroundColor: HUE_BASE_HEX[h].light }}
                        title={h[0]!.toUpperCase() + h.slice(1)}
                        aria-label={`Colour ${h}`}
                        onClick={() => setActiveHue(h)}
                      />
                    ))}
                  </div>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">All 12 Courses</div>
                  <div className="ps-scene-list">
                    {ALL_SCENES.map(s => (
                      <button
                        key={s.id}
                        type="button"
                        className={`ps-scene-chip${selectedId === s.id ? ' is-selected' : ''}`}
                        onClick={() => {
                          setSelectedId(s.id)
                          setActiveHue(s.defaultHue)
                          setInspectorEdition(s.edition)
                        }}
                      >
                        <span
                          className="ps-scene-dot"
                          style={{ backgroundColor: HUE_BASE_HEX[s.defaultHue].light }}
                        />
                        <span>{s.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {heroCard && (
        <HoloCardPopover
          meta={heroCard.meta}
          originRect={heroCard.rect}
          dark={dark}
          slow={slow}
          onClose={() => setHeroCard(null)}
        />
      )}
    </div>
  )
}
