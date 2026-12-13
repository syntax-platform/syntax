import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Award, Check, Moon, Pause, Play, Sparkles, Star, Sun, ZoomIn } from 'lucide-react'
import { ALL_HUES, HUE_BASE_HEX, type SyntaxHue } from './engine/palette'
import { PixelSceneCanvas } from './engine/PixelSceneCanvas'
import {
  ALL_SCENES,
  drawLegacyPerpendicularComparison,
  type CardTier,
  type SceneId,
  type SceneMeta,
} from './engine/scenes'

type StudioTab = 'wall' | 'pockets' | 'inspector'

const SCENE_MAP = new Map<SceneId, SceneMeta>(ALL_SCENES.map(s => [s.id, s]))

function TradingCourseCard({
  meta,
  dark,
  tierOverride,
  slow,
  compact,
  onInspect,
}: {
  meta: SceneMeta
  dark: boolean
  tierOverride?: CardTier | null
  slow: boolean
  compact?: boolean
  onInspect?: (meta: SceneMeta) => void
}) {
  const [light, setLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const shellRef = useRef<HTMLDivElement>(null)
  const tier: CardTier = tierOverride ?? meta.tier
  const hasFoil = tier === 'foil' || tier === 'gold'
  const isGold = tier === 'gold'
  const colorPair = HUE_BASE_HEX[meta.defaultHue]

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || e.pointerType !== 'mouse') return
    const el = shellRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2))
    el.style.setProperty('--rx', `${(ny * 5.5).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(-nx * 5.5).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${((nx + 1) * 50).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((ny + 1) * 50).toFixed(1)}%`)
    setLight({ x: nx, y: ny, active: true })
  }

  const onLeave = () => {
    const el = shellRef.current
    if (el) {
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
      el.style.setProperty('--gx', '30%')
      el.style.setProperty('--gy', '20%')
    }
    setLight({ x: 0, y: 0, active: false })
  }

  const doneCount = hasFoil ? meta.lessonsTotal : meta.lessonsDone
  const progress = hasFoil ? 1 : (meta.progress ?? 0)
  const statusLabel = isGold
    ? 'Gold Master'
    : hasFoil
      ? 'Earned Foil'
      : doneCount > 0
        ? `${doneCount} of ${meta.lessonsTotal} Done`
        : `${meta.lessonsTotal} Lessons`

  const cardInner = (
    <div
      ref={shellRef}
      className={`ps-tcard-shell is-tier-${tier}${compact ? ' is-compact' : ''}`}
      style={
        {
          ['--course-l' as string]: colorPair.light,
          ['--course-d' as string]: colorPair.dark,
        } as CSSProperties
      }
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div className="ps-tcard">
        {/* Top half: Framed 3D Shaded Pixel Art Window */}
        <div className="ps-tcard-art-frame">
          <div className="ps-tcard-art">
            <PixelSceneCanvas
              scene={meta.id}
              hue={meta.defaultHue}
              dark={dark}
              finished={hasFoil}
              slow={slow}
              lightOffset={light}
            />

            {!compact && hasFoil && (
              <span className="ps-done-disc" aria-hidden="true">
                {isGold ? <Star size={12} fill="currentColor" strokeWidth={2.2} /> : <Check size={13} strokeWidth={3} />}
              </span>
            )}

            {!compact && (
              <span className="ps-zoom-hint" aria-hidden="true">
                <ZoomIn size={13} strokeWidth={2.2} />
              </span>
            )}
          </div>
        </div>

        {/* Bottom half: Designed Collector Info Plate (like a Pokemon card) */}
        <div className="ps-tcard-plate">
          <div className="ps-tcard-head">
            <span className="ps-tcard-class">
              <span className="ps-tcard-dot" aria-hidden="true" />
              <span>{meta.classTag}</span>
            </span>
            <span className="ps-tcard-no">No. {meta.cardNo}</span>
          </div>

          <div className="ps-tcard-title">{meta.title}</div>

          {!compact && <p className="ps-tcard-note">{meta.shortNote}</p>}

          <div className="ps-tcard-foot">
            {!compact && progress > 0 && !hasFoil && (
              <div className="ps-tcard-prog" aria-hidden="true">
                <span className="ps-tcard-prog-fill" style={{ transform: `scaleX(${progress})` }} />
              </div>
            )}
            <div className="ps-tcard-foot-row">
              <span className="ps-tcard-status">{statusLabel}</span>
              <span className="ps-tcard-gems" aria-hidden="true">
                {isGold ? (
                  <Award size={14} strokeWidth={2.2} />
                ) : hasFoil ? (
                  <Sparkles size={13} strokeWidth={2.2} />
                ) : (
                  <span className="ps-tcard-dots">
                    <i className={doneCount > 0 ? 'is-lit' : ''} />
                    <i className={doneCount >= Math.ceil(meta.lessonsTotal / 2) ? 'is-lit' : ''} />
                    <i />
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Transform-animated holographic card sheen (zero repaint, stays smooth in motion) */}
        {hasFoil && <div className="ps-tcard-foil" aria-hidden="true" />}
        {!compact && <div className="ps-tcard-glare" aria-hidden="true" />}
      </div>
    </div>
  )

  if (compact || !onInspect) {
    return cardInner
  }

  return (
    <button type="button" className="ps-tcard-btn" onClick={() => onInspect(meta)}>
      {cardInner}
    </button>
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

const DEMO_POCKETS: ReadonlyArray<{
  id: string
  name: string
  teacher: string
  hue: SyntaxHue
  live: string
  scenes: [SceneId, SceneId, SceneId]
}> = [
  {
    id: 'math-9',
    name: 'Math 9',
    teacher: 'Teacher A',
    hue: 'blue',
    live: 'Perpendicular Lines, Tomorrow',
    scenes: ['lines-and-slope', 'perpendicular-lines', 'parabolas-and-curves'],
  },
  {
    id: 'science-9',
    name: 'Science 9',
    teacher: 'Teacher B',
    hue: 'teal',
    live: 'Patterns in Sound, Wednesday',
    scenes: ['orbits-and-gravity', 'patterns-in-sound', 'light-and-prisms'],
  },
  {
    id: 'computing-10',
    name: 'Computing 10',
    teacher: 'Teacher C',
    hue: 'indigo',
    live: 'Circuits That Decide, Friday',
    scenes: ['boolean-circuits', 'sorting-and-order', 'modular-clocks'],
  },
  {
    id: 'physics-11',
    name: 'Physics 11',
    teacher: 'Teacher D',
    hue: 'emerald',
    live: 'Springs and Pendulums, Tuesday',
    scenes: ['springs-and-pendulums', 'charts-that-tell-truth', 'counting-arrangements'],
  },
]

export function App() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false
    return document.documentElement.dataset.theme === 'dark'
  })
  const [tab, setTab] = useState<StudioTab>('wall')
  const [selectedId, setSelectedId] = useState<SceneId>('perpendicular-lines')
  const [activeHue, setActiveHue] = useState<SyntaxHue>('sky')
  const [wallTier, setWallTier] = useState<CardTier | null>(null)
  const [inspectorTier, setInspectorTier] = useState<CardTier>('standard')
  const [paused, setPaused] = useState<boolean>(false)
  const [slow, setSlow] = useState<boolean>(false)
  const [inspectorLight, setInspectorLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [hoveredPocket, setHoveredPocket] = useState<string | null>(null)
  const [peekedPocket, setPeekedPocket] = useState<string | null>(null)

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

  const openInspector = (meta: SceneMeta) => {
    setSelectedId(meta.id)
    setActiveHue(meta.defaultHue)
    setInspectorTier(meta.tier)
    setTab('inspector')
  }

  const onBigMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = bigRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2))
    setInspectorLight({ x: nx, y: ny, active: true })
  }

  const cycleWallTier = () => {
    setWallTier(cur => (cur === null ? 'foil' : cur === 'foil' ? 'gold' : null))
  }

  const wallTierLabel =
    wallTier === null ? 'Natural Tiers' : wallTier === 'foil' ? 'All Earned Foil' : 'All Gold Master'

  return (
    <div className="ps-root">
      <header className="ps-bar">
        <div className="ps-bar-inner">
          <div className="ps-bar-left">
            <span className="ps-wordmark">Syntax</span>
            <span className="ps-subtitle">Pixel Cards</span>
          </div>

          <nav className="sx-capsule ps-nav-capsule" aria-label="Studio Views">
            <div className="sx-capsule-track">
              {(
                [
                  ['wall', 'Course Cards'],
                  ['pockets', 'Class Pockets'],
                  ['inspector', 'Studio Inspector'],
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
              className={`ps-pill-btn sx-pressable${wallTier !== null ? ' is-on' : ''}`}
              onClick={cycleWallTier}
            >
              <Sparkles size={14} strokeWidth={2.1} aria-hidden="true" />
              <span>{wallTierLabel}</span>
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
        {tab === 'wall' && (
          <section className="ps-section">
            <div className="ps-intro-row">
              <div>
                <h1 className="ps-heading">Collectable 3D Pixel Cards</h1>
                <p className="ps-lead">
                  Tall trading cards with animated 3D pixel art on top and a designed info plate below.
                  Finish a course to unlock Earned Foil and Gold Master editions. Point at any card to shift its light.
                </p>
              </div>
              <div className="ps-intro-actions">
                <button
                  type="button"
                  className="ps-compare-cta sx-pressable"
                  onClick={() => setTab('pockets')}
                >
                  <span>See Inside Class Pockets</span>
                </button>
                <button
                  type="button"
                  className="ps-compare-cta sx-pressable"
                  onClick={() => openInspector(ALL_SCENES[1]!)}
                >
                  <span>Compare Perpendicular Lines</span>
                </button>
              </div>
            </div>

            <div className="ps-wall-grid">
              {ALL_SCENES.map(meta => (
                <TradingCourseCard
                  key={meta.id}
                  meta={meta}
                  dark={dark}
                  tierOverride={wallTier}
                  slow={slow}
                  onInspect={openInspector}
                />
              ))}
            </div>
          </section>
        )}

        {tab === 'pockets' && (
          <section className="ps-section">
            <div className="ps-intro-row">
              <div>
                <h1 className="ps-heading">Tall Cards Tucked Inside Class Pockets</h1>
                <p className="ps-lead">
                  Each tall card sits deep inside its class pocket so only the top half shows above the lip,
                  never floating. Point at or click any pocket to slide the cards higher.
                </p>
              </div>
            </div>

            <div className="ps-pockets-grid">
              {DEMO_POCKETS.map(p => {
                const isUp = hoveredPocket === p.id || peekedPocket === p.id
                const colorPair = HUE_BASE_HEX[p.hue]
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`ps-pocket${isUp ? ' is-hovered' : ''}`}
                    style={
                      {
                        ['--class-l' as string]: colorPair.light,
                        ['--class-d' as string]: colorPair.dark,
                      } as CSSProperties
                    }
                    onMouseEnter={() => setHoveredPocket(p.id)}
                    onMouseLeave={() => setHoveredPocket(null)}
                    onClick={() => setPeekedPocket(cur => (cur === p.id ? null : p.id))}
                  >
                    <div className="ps-pocket-back" aria-hidden="true" />
                    <div className="ps-pocket-clip" aria-hidden="true">
                      <div className="ps-pocket-fan">
                        {p.scenes.map((sc, idx) => {
                          const meta = SCENE_MAP.get(sc)!
                          return (
                            <div key={sc} className={`ps-fan-card is-slot-${idx}`}>
                              <TradingCourseCard
                                meta={meta}
                                dark={dark}
                                tierOverride={wallTier}
                                slow={slow}
                                compact
                              />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                    <div className="ps-pocket-front">
                      <div className="ps-pocket-name">{p.name}</div>
                      <div className="ps-pocket-teacher">{p.teacher}</div>
                      <div className="ps-pocket-line" />
                      <div className="ps-pocket-live">{p.live}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {tab === 'inspector' && (
          <section className="ps-section">
            <div className="ps-inspector-layout">
              {/* Left: Giant Zoom Live-Lit Canvas + Before vs After */}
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
                    finished={inspectorTier !== 'standard'}
                    paused={paused}
                    slow={slow}
                    lightOffset={inspectorLight}
                  />
                  <div className="ps-light-hint">
                    Move Your Pointer to Shift the Light
                  </div>
                </div>

                {/* Before vs After Perpendicular Lines Proof */}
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

              {/* Right: Live Full Trading Card Preview + Controls */}
              <div className="ps-inspector-controls">
                <div className="ps-ctrl-block">
                  <h2 className="ps-ctrl-title">{selectedMeta.title}</h2>
                  <p className="ps-ctrl-desc">{selectedMeta.blurb}</p>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">Card Edition</div>
                  <div className="ps-ctrl-row">
                    {(
                      [
                        ['standard', 'Standard'],
                        ['foil', 'Earned Foil'],
                        ['gold', 'Gold Master'],
                      ] as const
                    ).map(([tId, label]) => (
                      <button
                        key={tId}
                        type="button"
                        className={`ps-pill-btn sx-pressable${inspectorTier === tId ? ' is-on' : ''}`}
                        onClick={() => setInspectorTier(tId)}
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
                          setInspectorTier(s.tier)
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
    </div>
  )
}
