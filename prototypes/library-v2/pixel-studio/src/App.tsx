import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Moon,
  Pause,
  Play,
  Sun,
  Unlock,
  X,
} from 'lucide-react'
import { ALL_HUES, HUE_BASE_HEX, type SyntaxHue } from './engine/palette'
import { PixelSceneCanvas } from './engine/PixelSceneCanvas'
import {
  ALL_SCENES,
  drawLegacyPerpendicularComparison,
  type CardEdition,
  type SceneId,
  type SceneMeta,
} from './engine/scenes'
import { HoloCard, HoloCardPopover } from './components/HoloCard'

type StudioTab = 'pockets' | 'wall' | 'inspector'

const SCENE_MAP = new Map<SceneId, SceneMeta>(ALL_SCENES.map(s => [s.id, s]))

interface PocketDef {
  id: string
  name: string
  teacher: string
  hue: SyntaxHue
  live: string
  scenes: readonly SceneId[]
}

const DEMO_POCKETS: readonly PocketDef[] = [
  {
    id: 'math-9',
    name: 'Math 9',
    teacher: 'Teacher A',
    hue: 'blue',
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
    teacher: 'Teacher B',
    hue: 'teal',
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
    teacher: 'Teacher C',
    hue: 'indigo',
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
    teacher: 'Teacher D',
    hue: 'emerald',
    live: 'Springs and Pendulums, Tuesday',
    scenes: [
      'springs-and-pendulums',
      'charts-that-tell-truth',
      'orbits-and-gravity',
      'light-and-prisms',
    ],
  },
]

function wrapIndex(i: number, len: number): number {
  return ((i % len) + len) % len
}

/**
 * Compute shortest circular offset in [-floor(len/2), +floor(len/2)]
 */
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
  onLockedTap,
  onOpenClass,
}: {
  pocket: PocketDef
  dark: boolean
  forceUnlocked: boolean
  slow: boolean
  onOpenCardHero: (meta: SceneMeta, rect: DOMRect) => void
  onLockedTap: (meta: SceneMeta) => void
  onOpenClass: (pocket: PocketDef) => void
}) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [hoveredFan, setHoveredFan] = useState(false)
  const [showSubtleArrows, setShowSubtleArrows] = useState(false)
  const [dragDx, setDragDx] = useState(0)

  const hoverTimerRef = useRef<number | null>(null)
  const touchStartRef = useRef<{ x: number; y: number; lockedAxis: 'x' | 'y' | null } | null>(null)
  const wheelCoolRef = useRef<number>(0)

  const colorPair = HUE_BASE_HEX[pocket.hue]
  const count = pocket.scenes.length

  const stepCarousel = (delta: number) => {
    setActiveIdx(i => wrapIndex(i + delta, count))
  }

  // Subtle desktop arrows appear ONLY after resting pointer over the cards for 650ms
  const onFanEnter = () => {
    setHoveredFan(true)
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = window.setTimeout(() => {
      setShowSubtleArrows(true)
    }, 650)
  }

  const onFanLeave = () => {
    setHoveredFan(false)
    setShowSubtleArrows(false)
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current)
    }
  }, [])

  // Mobile finger swipe directly across the top cards!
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
    if (!start.lockedAxis) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        start.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      }
    }
    if (start.lockedAxis === 'x') {
      setDragDx(Math.max(-96, Math.min(96, dx)))
    }
  }

  const onTouchEnd = () => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start?.lockedAxis === 'x') {
      if (dragDx <= -32) stepCarousel(1)
      else if (dragDx >= 32) stepCarousel(-1)
    }
    setDragDx(0)
  }

  // Smooth horizontal trackpad swipe on desktop
  const onFanWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return
    const now = performance.now()
    if (now - wheelCoolRef.current < 260) return
    wheelCoolRef.current = now
    stepCarousel(e.deltaX > 0 ? 1 : -1)
  }

  return (
    <div
      className={`ps-pocket${hoveredFan ? ' is-fan-hovered' : ''}`}
      style={
        {
          ['--class-l' as string]: colorPair.light,
          ['--class-d' as string]: colorPair.dark,
        } as CSSProperties
      }
    >
      <div className="ps-pocket-back" aria-hidden="true" />

      {/* TOP HALF: Interactive Carousel of Tall French-Fries Trading Cards */}
      <div
        className="ps-pocket-clip"
        onMouseEnter={onFanEnter}
        onMouseLeave={onFanLeave}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onFanWheel}
      >
        <div className="ps-pocket-fan">
          {pocket.scenes.map((scId, idx) => {
            const meta = SCENE_MAP.get(scId)!
            const off = circularOffset(idx, activeIdx, count)
            const isFront = off === 0
            // Spread cards cleanly inside the pocket width so all cards show without spilling past the sleeve!
            const absOff = Math.abs(off)
            const xShift =
              (absOff === 0 ? 0 : Math.sign(off) * (absOff === 1 ? 46 : 68)) + dragDx * 0.42
            const yShift = absOff === 0 ? (hoveredFan ? -18 : -6) : absOff === 1 ? (hoveredFan ? 2 : 9) : 18
            const rot = (absOff === 2 ? Math.sign(off) * 11 : off * 7.5) + dragDx * 0.05
            const scale = isFront ? 1 : absOff === 1 ? 0.91 : 0.83
            const zIndex = isFront ? 8 : absOff === 1 ? 5 - (off > 0 ? 1 : 0) : 2

            return (
              <div
                key={`${pocket.id}-${scId}-${idx}`}
                className={`ps-fan-card${isFront ? ' is-front' : ' is-side'}`}
                style={{
                  transform: `translate3d(${xShift}px, ${yShift}px, 0) rotate(${rot}deg) scale(${scale})`,
                  zIndex,
                  transition: dragDx !== 0 ? 'none' : undefined,
                }}
                onClick={e => {
                  e.stopPropagation()
                  if (!isFront) {
                    // Clicking any side card moves it cleanly to the front like a carousel!
                    setActiveIdx(idx)
                    return
                  }
                  const unlocked = forceUnlocked || meta.unlocked
                  if (!unlocked) {
                    onLockedTap(meta)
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
                  maxTilt={0}
                />
              </div>
            )
          })}
        </div>

        {/* Subtle delayed desktop edge arrows (invisible until pointer rests on cards for 650ms) */}
        <button
          type="button"
          className={`ps-fan-edge is-prev${showSubtleArrows ? ' is-shown' : ''}`}
          aria-label={`Previous card in ${pocket.name}`}
          onClick={e => {
            e.stopPropagation()
            stepCarousel(-1)
          }}
        >
          <ChevronLeft size={16} strokeWidth={2.2} />
        </button>
        <button
          type="button"
          className={`ps-fan-edge is-next${showSubtleArrows ? ' is-shown' : ''}`}
          aria-label={`Next card in ${pocket.name}`}
          onClick={e => {
            e.stopPropagation()
            stepCarousel(1)
          }}
        >
          <ChevronRight size={16} strokeWidth={2.2} />
        </button>
      </div>

      {/* BOTTOM HALF: Sculpted Class Pocket Front (clicking here opens the class!) */}
      <button
        type="button"
        className="ps-pocket-front"
        onClick={() => onOpenClass(pocket)}
        aria-label={`Open ${pocket.name}`}
      >
        <div className="ps-pocket-pips" aria-hidden="true">
          {pocket.scenes.map((scId, i) => (
            <span key={scId} className={`ps-pocket-pip${i === activeIdx ? ' is-active' : ''}`} />
          ))}
        </div>
        <div className="ps-pocket-name">{pocket.name}</div>
        <div className="ps-pocket-teacher">{pocket.teacher}</div>
        <div className="ps-pocket-line" />
        <div className="ps-pocket-live">{pocket.live}</div>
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
  const [selectedId, setSelectedId] = useState<SceneId>('perpendicular-lines')
  const [activeHue, setActiveHue] = useState<SyntaxHue>('sky')
  const [inspectorEdition, setInspectorEdition] = useState<CardEdition>('cosmos')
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
  const [whisper, setWhisper] = useState<string | null>(null)

  const whisperTimerRef = useRef<number | null>(null)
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

  const showWhisper = (msg: string) => {
    setWhisper(msg)
    if (whisperTimerRef.current) window.clearTimeout(whisperTimerRef.current)
    whisperTimerRef.current = window.setTimeout(() => setWhisper(null), 2400)
  }

  const selectedMeta = SCENE_MAP.get(selectedId) ?? ALL_SCENES[0]!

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
            <span className="ps-subtitle">Collector Cards</span>
          </div>

          <nav className="sx-capsule ps-nav-capsule" aria-label="Studio Views">
            <div className="sx-capsule-track">
              {(
                [
                  ['pockets', 'Class Pockets'],
                  ['wall', 'Card Collection'],
                  ['inspector', 'Pixel Inspector'],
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
              {forceUnlocked ? <Unlock size={14} strokeWidth={2.1} /> : <Lock size={14} strokeWidth={2.1} />}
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
              <div>
                <h1 className="ps-heading">Class Pockets and Card Carousel</h1>
                <p className="ps-lead">
                  Click any side card (or swipe across the top on a phone) to bring it forward. Click the
                  front earned card to flip it open huge with holographic shimmer. Click the coloured pocket
                  below to open the class. Unfinished courses stay greyed out and locked until completed.
                </p>
              </div>
              <button
                type="button"
                className="ps-compare-cta sx-pressable"
                onClick={() => setTab('wall')}
              >
                <span>Open Full Card Collection</span>
              </button>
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
                  onLockedTap={meta =>
                    showWhisper(`${meta.title} is locked. Finish the course to unlock its collector card.`)
                  }
                  onOpenClass={pk => setOpenedClass(pk)}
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
                    <div className="ps-class-drawer-eyebrow">Opened Class Pocket</div>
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
                        onLockedTap={m =>
                          showWhisper(`${m.title} is locked. Finish the course to unlock its collector card.`)
                        }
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
                <h1 className="ps-heading">Earned Collector Cards</h1>
                <p className="ps-lead">
                  Cards are unlocked only when a course is fully finished. Unfinished courses remain sealed
                  and greyed out so the holographic artwork stays a real reward. Click any unlocked card to
                  flip it open huge.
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
                  onLockedTap={m =>
                    showWhisper(`${m.title} is locked. Finish the course to unlock its collector card.`)
                  }
                />
              ))}
            </div>
          </section>
        )}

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
                  <div className="ps-ctrl-label">Live Collector Card Preview</div>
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
                  <div className="ps-ctrl-label">Card Foil Edition</div>
                  <div className="ps-ctrl-row">
                    {(
                      [
                        ['holo', 'Holo Rare'],
                        ['cosmos', 'Cosmos Foil'],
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

      {whisper && (
        <div className="ps-whisper" role="status" aria-live="polite">
          <Lock size={14} strokeWidth={2.2} />
          <span>{whisper}</span>
        </div>
      )}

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
