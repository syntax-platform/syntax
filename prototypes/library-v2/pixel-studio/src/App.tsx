import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Check, Moon, Pause, Play, Sparkles, Sun, ZoomIn } from 'lucide-react'
import { ALL_HUES, HUE_BASE_HEX, type SyntaxHue } from './engine/palette'
import { PixelSceneCanvas } from './engine/PixelSceneCanvas'
import {
  ALL_SCENES,
  drawLegacyPerpendicularComparison,
  type SceneId,
  type SceneMeta,
} from './engine/scenes'

type StudioTab = 'wall' | 'inspector' | 'pockets'

function InteractivePixelCard({
  meta,
  dark,
  forceFinished,
  slow,
  onInspect,
}: {
  meta: SceneMeta
  dark: boolean
  forceFinished: boolean
  slow: boolean
  onInspect: (meta: SceneMeta) => void
}) {
  const [light, setLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const picRef = useRef<HTMLDivElement>(null)
  const finished = forceFinished || Boolean(meta.finished)
  const colorPair = HUE_BASE_HEX[meta.defaultHue]

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    const el = picRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2))
    el.style.setProperty('--rx', `${(ny * 4).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(-nx * 4).toFixed(2)}deg`)
    setLight({ x: nx, y: ny, active: true })
  }

  const onLeave = () => {
    const el = picRef.current
    if (el) {
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
    }
    setLight({ x: 0, y: 0, active: false })
  }

  return (
    <button
      type="button"
      className={`ps-card${finished ? ' is-finished' : ''}`}
      style={
        {
          ['--course-l' as string]: colorPair.light,
          ['--course-d' as string]: colorPair.dark,
        } as CSSProperties
      }
      onClick={() => onInspect(meta)}
    >
      <div
        ref={picRef}
        className="ps-card-pic-shell"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <div className="ps-card-pic">
          <PixelSceneCanvas
            scene={meta.id}
            hue={meta.defaultHue}
            dark={dark}
            finished={finished}
            slow={slow}
            lightOffset={light}
          />

          {finished && (
            <span className="ps-done-disc" aria-hidden="true">
              <Check size={14} strokeWidth={3} />
            </span>
          )}

          {!finished && meta.progress !== undefined && meta.progress > 0 && (
            <div className="ps-bar" aria-hidden="true">
              <span
                className="ps-bar-fill"
                style={{ transform: `scaleX(${meta.progress})` }}
              />
            </div>
          )}

          <span className="ps-zoom-hint" aria-hidden="true">
            <ZoomIn size={13} strokeWidth={2.2} />
          </span>
        </div>
      </div>

      <div className="ps-card-caption">
        <span className="ps-card-title">{meta.title}</span>
        <span className="ps-card-meta">{meta.subject}</span>
      </div>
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
      aria-label="Old flat 48x36 perpendicular line"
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
  hues: [SyntaxHue, SyntaxHue, SyntaxHue]
}> = [
  {
    id: 'math-9',
    name: 'Math 9',
    teacher: 'Teacher A',
    hue: 'blue',
    live: 'Perpendicular Lines, Tomorrow',
    scenes: ['lines-and-slope', 'perpendicular-lines', 'parabolas-and-curves'],
    hues: ['blue', 'sky', 'amber'],
  },
  {
    id: 'science-9',
    name: 'Science 9',
    teacher: 'Teacher B',
    hue: 'teal',
    live: 'Patterns in Sound, Wednesday',
    scenes: ['orbits-and-gravity', 'patterns-in-sound', 'light-and-prisms'],
    hues: ['teal', 'orange', 'coral'],
  },
  {
    id: 'computing-10',
    name: 'Computing 10',
    teacher: 'Teacher C',
    hue: 'indigo',
    live: 'Circuits That Decide, Friday',
    scenes: ['boolean-circuits', 'sorting-and-order', 'modular-clocks'],
    hues: ['indigo', 'plum', 'rose'],
  },
  {
    id: 'physics-11',
    name: 'Physics 11',
    teacher: 'Teacher D',
    hue: 'emerald',
    live: 'Springs and Pendulums, Tuesday',
    scenes: ['springs-and-pendulums', 'charts-that-tell-truth', 'counting-arrangements'],
    hues: ['emerald', 'green', 'violet'],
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
  const [inspectorFinished, setInspectorFinished] = useState<boolean>(false)
  const [wallAllFoil, setWallAllFoil] = useState<boolean>(false)
  const [paused, setPaused] = useState<boolean>(false)
  const [slow, setSlow] = useState<boolean>(false)
  const [inspectorLight, setInspectorLight] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [hoveredPocket, setHoveredPocket] = useState<string | null>(null)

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

  const selectedMeta = ALL_SCENES.find(s => s.id === selectedId) ?? ALL_SCENES[0]!

  const openInspector = (meta: SceneMeta) => {
    setSelectedId(meta.id)
    setActiveHue(meta.defaultHue)
    setInspectorFinished(Boolean(meta.finished))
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

  return (
    <div className="ps-root">
      <header className="ps-bar">
        <div className="ps-bar-inner">
          <div className="ps-bar-left">
            <span className="ps-wordmark">Syntax</span>
            <span className="ps-subtitle">Pixel Art Studio</span>
          </div>

          <nav className="sx-capsule" aria-label="Studio Views">
            <div className="sx-capsule-track">
              {(
                [
                  ['wall', 'Album Wall'],
                  ['inspector', 'Studio Inspector'],
                  ['pockets', 'Class Pockets'],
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
              className={`ps-pill-btn sx-pressable${wallAllFoil ? ' is-on' : ''}`}
              onClick={() => {
                setWallAllFoil(f => !f)
                setInspectorFinished(f => !f)
              }}
            >
              <Sparkles size={14} strokeWidth={2.1} aria-hidden="true" />
              <span>Earned Foil</span>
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
                <h1 className="ps-heading">3D Shaded Pixel Art Covers</h1>
                <p className="ps-lead">
                  Crafted with crisp straight lines, real lighting and shading that follows your pointer,
                  cast shadows, and glowing effects. Move over any card or click one to inspect up close.
                </p>
              </div>
              <button
                type="button"
                className="ps-compare-cta sx-pressable"
                onClick={() => openInspector(ALL_SCENES[1]!)}
              >
                <span>Compare Perpendicular Lines</span>
              </button>
            </div>

            <div className="ps-wall-grid">
              {ALL_SCENES.map(meta => (
                <InteractivePixelCard
                  key={meta.id}
                  meta={meta}
                  dark={dark}
                  forceFinished={wallAllFoil}
                  slow={slow}
                  onInspect={openInspector}
                />
              ))}
            </div>
          </section>
        )}

        {tab === 'inspector' && (
          <section className="ps-section">
            <div className="ps-inspector-layout">
              {/* Left: Giant 4x Zoom Live-Lit Canvas */}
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
                    finished={inspectorFinished}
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

              {/* Right: Controls */}
              <div className="ps-inspector-controls">
                <div className="ps-ctrl-block">
                  <h2 className="ps-ctrl-title">{selectedMeta.title}</h2>
                  <p className="ps-ctrl-desc">{selectedMeta.blurb}</p>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">Motion and Effects</div>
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
                    <button
                      type="button"
                      className={`ps-pill-btn sx-pressable${inspectorFinished ? ' is-on' : ''}`}
                      onClick={() => setInspectorFinished(f => !f)}
                    >
                      <Sparkles size={14} />
                      <span>Earned Foil</span>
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
                        aria-label={`Hue ${h}`}
                        onClick={() => setActiveHue(h)}
                      />
                    ))}
                  </div>
                </div>

                <div className="ps-ctrl-block">
                  <div className="ps-ctrl-label">All 12 Scenes</div>
                  <div className="ps-scene-list">
                    {ALL_SCENES.map(s => (
                      <button
                        key={s.id}
                        type="button"
                        className={`ps-scene-chip${selectedId === s.id ? ' is-selected' : ''}`}
                        onClick={() => {
                          setSelectedId(s.id)
                          setActiveHue(s.defaultHue)
                          setInspectorFinished(Boolean(s.finished))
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

        {tab === 'pockets' && (
          <section className="ps-section">
            <div className="ps-intro-row">
              <div>
                <h1 className="ps-heading">Inside Class Pockets</h1>
                <p className="ps-lead">
                  How the new 3D-shaded animated pixel covers sit fanned behind Syntax&apos;s sculpted class pockets.
                  Point at any pocket to lift its cards.
                </p>
              </div>
            </div>

            <div className="ps-pockets-grid">
              {DEMO_POCKETS.map(p => {
                const isHov = hoveredPocket === p.id
                const colorPair = HUE_BASE_HEX[p.hue]
                return (
                  <div
                    key={p.id}
                    className={`ps-pocket${isHov ? ' is-hovered' : ''}`}
                    style={
                      {
                        ['--class-l' as string]: colorPair.light,
                        ['--class-d' as string]: colorPair.dark,
                      } as CSSProperties
                    }
                    onMouseEnter={() => setHoveredPocket(p.id)}
                    onMouseLeave={() => setHoveredPocket(null)}
                  >
                    <div className="ps-pocket-back" aria-hidden="true" />
                    <div className="ps-pocket-fan" aria-hidden="true">
                      {p.scenes.map((sc, idx) => (
                        <div key={sc} className={`ps-fan-card is-slot-${idx}`}>
                          <PixelSceneCanvas
                            scene={sc}
                            hue={p.hues[idx]!}
                            dark={dark}
                            slow={slow}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="ps-pocket-front">
                      <div className="ps-pocket-name">{p.name}</div>
                      <div className="ps-pocket-teacher">{p.teacher}</div>
                      <div className="ps-pocket-line" />
                      <div className="ps-pocket-live">{p.live}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
