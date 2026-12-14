import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  renderSema3D,
  SEMA_H,
  SEMA_W,
  type SemaDitherMode,
  type SemaEdgeMode,
  type SemaMood,
  type SemaPageLight,
  type SemaSkinId,
} from '../engine/sema3d'
import { HUE_BASE_HEX, type SyntaxHue } from '../engine/palette'

/**
 * Hysteresis quantizer so gaze never flickers A-B-A between two adjacent art pixels.
 */
function quantizeWithHysteresis(val: number, prev: number, min: number, max: number): number {
  const deadzone = 0.22
  if (val > prev + 0.5 + deadzone) return Math.min(max, Math.round(val))
  if (val < prev - 0.5 - deadzone) return Math.max(min, Math.round(val))
  return prev
}

export function Sema3DCanvas({
  skin = 'blueberry',
  dither = 'stitch',
  edge = 'smooth',
  mood = 'calm',
  dark,
  gazeX = 0,
  gazeY = 0,
  lights,
  lightStrength = 0.92,
  enablePageLight = true,
  width,
  height,
  className,
  idleFloat = true,
  frameIntervalMs = 0,
}: {
  skin?: SemaSkinId
  dither?: SemaDitherMode
  edge?: SemaEdgeMode
  mood?: SemaMood
  dark: boolean
  gazeX?: number
  gazeY?: number
  lights: readonly SemaPageLight[]
  lightStrength?: number
  enablePageLight?: boolean
  width: number
  height: number
  className?: string
  idleFloat?: boolean
  frameIntervalMs?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gazeStepRef = useRef({ x: 0, y: 0 })
  const optsRef = useRef({
    skin,
    dither,
    edge,
    mood,
    dark,
    gazeX,
    gazeY,
    lights,
    lightStrength,
    enablePageLight,
    width,
    height,
    idleFloat,
    frameIntervalMs,
  })
  const dirtyRef = useRef(true)

  // Always keep latest props in ref & flag dirty for the SINGLE 60fps clock (zero duplicate timers!)
  optsRef.current = {
    skin,
    dither,
    edge,
    mood,
    dark,
    gazeX,
    gazeY,
    lights,
    lightStrength,
    enablePageLight,
    width,
    height,
    idleFloat,
    frameIntervalMs,
  }
  dirtyRef.current = true

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now()
    let handle = 0
    let lastDraw = 0

    const tick = (now: number) => {
      const o = optsRef.current
      const sec = reduced ? 0.25 : (now - t0) / 1000

      // Smooth device-pixel vertical float via CSS transform ONLY (pixel raster NEVER shifts/boils!)
      if (o.idleFloat && !reduced) {
        const amp = o.mood === 'spark' ? 3.2 : o.mood === 'happy' ? 2.6 : 2.0
        const bobPx = Math.sin(sec * 1.85) * amp
        canvas.style.transform = `translate3d(0, ${bobPx.toFixed(2)}px, 0)`
      } else {
        canvas.style.transform = 'translate3d(0, 0, 0)'
      }

      const elapsed = now - lastDraw
      if (dirtyRef.current || elapsed >= o.frameIntervalMs) {
        dirtyRef.current = false
        lastDraw = now

        const nextStepX = quantizeWithHysteresis(o.gazeX * 2.2, gazeStepRef.current.x, -2, 2)
        const nextStepY = quantizeWithHysteresis(o.gazeY * 1.4, gazeStepRef.current.y, -1, 1)
        gazeStepRef.current.x = nextStepX
        gazeStepRef.current.y = nextStepY

        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const scalePx = (o.width / SEMA_W) * dpr

        renderSema3D(ctx, scalePx, {
          skin: o.skin,
          dither: o.dither,
          edge: o.edge,
          mood: o.mood,
          dark: o.dark,
          gazeStepX: nextStepX,
          gazeStepY: nextStepY,
          gazeX: o.gazeX,
          time: sec,
          lights: o.lights,
          lightStrength: o.lightStrength,
          enablePageLight: o.enablePageLight,
        })
      }

      handle = requestAnimationFrame(tick)
    }

    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Sema mascot in 3D pixel art with rim lighting"
      style={{
        width: `${width}px`,
        height: `${height}px`,
        display: 'block',
        willChange: 'transform',
      }}
    />
  )
}

interface DraggableLight {
  id: string
  label: string
  hex: string
  x: number
  y: number
  intensity: number
}

type PresetId = 'dual' | 'classroom' | 'sunset' | 'emerald'

const LIGHT_PRESETS: Record<PresetId, readonly DraggableLight[]> = {
  dual: [
    { id: 'cyan', label: 'Sky Card', hex: '#38ccff', x: 18, y: 42, intensity: 1.0 },
    { id: 'coral', label: 'Coral Card', hex: '#ff6474', x: 82, y: 54, intensity: 1.0 },
  ],
  classroom: [
    { id: 'blue', label: 'Math 9', hex: '#4892ff', x: 18, y: 48, intensity: 0.92 },
    { id: 'teal', label: 'Science 9', hex: '#28d8bc', x: 82, y: 42, intensity: 0.95 },
  ],
  sunset: [
    { id: 'rose', label: 'Optics', hex: '#ff5c9c', x: 18, y: 38, intensity: 0.98 },
    { id: 'amber', label: 'Solar Orbit', hex: '#ffc04a', x: 82, y: 48, intensity: 0.98 },
  ],
  emerald: [
    { id: 'mint', label: 'Physics 11', hex: '#30e6a2', x: 18, y: 46, intensity: 1.0 },
    { id: 'sky', label: 'Geometry', hex: '#52beff', x: 82, y: 38, intensity: 0.92 },
  ],
}

const CONTEXT_CARDS: readonly { id: string; title: string; classTag: string; hue: SyntaxHue; side: 'left' | 'right' }[] = [
  { id: 'math', title: 'Lines and Slope', classTag: 'Math 9', hue: 'blue', side: 'left' },
  { id: 'sound', title: 'Patterns in Sound', classTag: 'Science 9', hue: 'coral', side: 'left' },
  { id: 'orbits', title: 'Orbits and Gravity', classTag: 'Science 9', hue: 'amber', side: 'right' },
  { id: 'physics', title: 'Springs and Motion', classTag: 'Physics 11', hue: 'emerald', side: 'right' },
]

export function SemaStudio({ dark }: { dark: boolean }) {
  const [skin, setSkin] = useState<SemaSkinId>('blueberry')
  const [edge, setEdge] = useState<SemaEdgeMode>('smooth')
  const [dither, setDither] = useState<SemaDitherMode>('stitch')
  const [mood, setMood] = useState<SemaMood>('calm')
  const [preset, setPreset] = useState<PresetId>('dual')
  const [enablePageLight, setEnablePageLight] = useState(true)
  const [lightStrength, setLightStrength] = useState(0.95)
  const [nodes, setNodes] = useState<DraggableLight[]>(() => [...LIGHT_PRESETS.dual])
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [gaze, setGaze] = useState({ x: 0, y: 0 })
  const [contextHover, setContextHover] = useState<string | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)

  const selectPreset = (id: PresetId) => {
    setPreset(id)
    setNodes([...LIGHT_PRESETS[id]])
    setEnablePageLight(true)
  }

  const stageLights: SemaPageLight[] = useMemo(() => {
    return nodes.map(n => {
      const vx = (n.x - 50) / 38
      const vy = (n.y - 50) / 38
      const dist = Math.hypot(vx, vy)
      const falloff = Math.max(0.45, Math.min(1.35, 1.28 / (0.68 + dist * 0.54)))
      return {
        id: n.id,
        label: n.label,
        hex: n.hex,
        dx: vx,
        dy: vy,
        dz: 0.38,
        intensity: n.intensity * falloff,
      }
    })
  }, [nodes])

  const contextLights: SemaPageLight[] = useMemo(() => {
    return CONTEXT_CARDS.map((c, idx) => {
      const isHovered = contextHover === c.id
      const baseIntensity = isHovered ? 1.35 : contextHover ? 0.25 : 0.72
      const dx = c.side === 'left' ? -1 : 1
      const dy = idx % 2 === 0 ? -0.35 : 0.35
      return {
        id: c.id,
        label: c.title,
        hex: dark ? HUE_BASE_HEX[c.hue].dark : HUE_BASE_HEX[c.hue].light,
        dx,
        dy,
        dz: 0.4,
        intensity: baseIntensity,
      }
    })
  }, [contextHover, dark])

  const contextGaze = useMemo(() => {
    if (!contextHover) return { x: 0, y: 0 }
    const hit = CONTEXT_CARDS.find(c => c.id === contextHover)
    if (!hit) return { x: 0, y: 0 }
    return {
      x: hit.side === 'left' ? -0.85 : 0.85,
      y: hit.id === 'math' || hit.id === 'orbits' ? -0.25 : 0.25,
    }
  }, [contextHover])

  const updateDragPos = (clientX: number, clientY: number, nodeId: string) => {
    const el = stageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100))
    const y = Math.max(10, Math.min(90, ((clientY - rect.top) / rect.height) * 100))
    setNodes(prev => prev.map(n => (n.id === nodeId ? { ...n, x, y } : n)))
    setGaze({ x: (x - 50) / 42, y: (y - 50) / 42 })
  }

  const onStageMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current
    if (!el) return
    if (draggingId) {
      updateDragPos(e.clientX, e.clientY, draggingId)
      return
    }
    const rect = el.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    setGaze({ x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)) })
  }

  return (
    <section className="ps-section">
      <div className="ps-intro-row">
        <div>
          <h1 className="ps-heading">Sema 3D Rim Lighting</h1>
          <p className="ps-lead">
            Drag either coloured light around Sema. Chunky 24px pixel art stays rock-steady inside,
            while continuous directional rim light tapers smoothly along Sema's curved edge.
          </p>
        </div>

        <button
          type="button"
          className={`ps-pill-btn sx-pressable${enablePageLight ? ' is-on' : ''}`}
          onClick={() => setEnablePageLight(v => !v)}
        >
          <span>{enablePageLight ? 'Page Rim Light On' : 'Page Rim Light Off'}</span>
        </button>
      </div>

      <div className="sm-layout">
        {/* ================= INTERACTIVE 3D RIM LIGHTING STAGE ================= */}
        <div
          ref={stageRef}
          className="sm-stage"
          onPointerMove={onStageMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => {
            setDraggingId(null)
            setGaze({ x: 0, y: 0 })
          }}
        >
          <div className="sm-stage-auralist" aria-hidden="true">
            {enablePageLight &&
              nodes.map(n => (
                <div
                  key={`glow-${n.id}`}
                  className="sm-light-aura"
                  style={
                    {
                      left: `${n.x}%`,
                      top: `${n.y}%`,
                      ['--light-hex' as string]: n.hex,
                      opacity: Math.min(0.45, 0.14 + lightStrength * 0.2),
                    } as CSSProperties
                  }
                />
              ))}
          </div>

          <div className="sm-hero-sema">
            <Sema3DCanvas
              skin={skin}
              dither={dither}
              edge={edge}
              mood={mood}
              dark={dark}
              gazeX={gaze.x}
              gazeY={gaze.y}
              lights={stageLights}
              lightStrength={lightStrength}
              enablePageLight={enablePageLight}
              width={SEMA_W * 6}
              height={SEMA_H * 6}
            />
          </div>

          {enablePageLight &&
            nodes.map(n => (
              <button
                key={n.id}
                type="button"
                className={`sm-light-node${draggingId === n.id ? ' is-dragging' : ''}`}
                style={
                  {
                    left: `${n.x}%`,
                    top: `${n.y}%`,
                    ['--light-hex' as string]: n.hex,
                  } as CSSProperties
                }
                aria-label={`Drag ${n.label} light`}
                onPointerDown={e => {
                  e.stopPropagation()
                  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                  setDraggingId(n.id)
                }}
              >
                <span className="sm-light-dot" />
                <span className="sm-light-label">{n.label}</span>
              </button>
            ))}

          <div className="sm-stage-hint">Drag coloured lights around Sema</div>
        </div>

        {/* ================= CLEAN STUDIO CONTROLS ================= */}
        <div className="sm-controls">
          <div className="ps-ctrl-block">
            <div className="ps-ctrl-label">Edge Finish</div>
            <div className="ps-ctrl-row">
              {(
                [
                  ['smooth', 'Smooth Sculpted Edge'],
                  ['pixel', 'Crisp Pixel Edge'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ps-pill-btn sx-pressable${edge === id ? ' is-on' : ''}`}
                  onClick={() => setEdge(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ps-ctrl-block">
            <div className="ps-ctrl-label">Shadow Shading</div>
            <div className="ps-ctrl-row">
              {(
                [
                  ['cel', 'Crisp Cel'],
                  ['stitch', 'Shadow Stitch'],
                  ['shadow-bayer', 'Shadow Bayer'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ps-pill-btn sx-pressable${dither === id ? ' is-on' : ''}`}
                  onClick={() => setDither(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ps-ctrl-block">
            <div className="ps-ctrl-label">Page Light Scene</div>
            <div className="ps-ctrl-row">
              {(
                [
                  ['dual', 'Dual Rim'],
                  ['classroom', 'Classroom'],
                  ['sunset', 'Sunset'],
                  ['emerald', 'Emerald Glow'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ps-pill-btn sx-pressable${preset === id && enablePageLight ? ' is-on' : ''}`}
                  onClick={() => selectPreset(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ps-ctrl-block">
            <div className="ps-ctrl-label">Rim Light Polish</div>
            <div className="ps-ctrl-row">
              {(
                [
                  [0.6, 'Whisper'],
                  [0.95, 'Studio Rim'],
                  [1.3, 'Accent'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={label}
                  type="button"
                  className={`ps-pill-btn sx-pressable${Math.abs(lightStrength - val) < 0.05 ? ' is-on' : ''}`}
                  onClick={() => {
                    setEnablePageLight(true)
                    setLightStrength(val)
                  }}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ps-ctrl-block">
            <div className="ps-ctrl-label">Sema Skin</div>
            <div className="ps-ctrl-row">
              {(
                [
                  ['blueberry', 'Blueberry'],
                  ['cream', 'Cream'],
                  ['ink', 'Ink'],
                  ['emerald', 'Emerald'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ps-pill-btn sx-pressable${skin === id ? ' is-on' : ''}`}
                  onClick={() => setSkin(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ps-ctrl-block">
            <div className="ps-ctrl-label">Expression</div>
            <div className="ps-ctrl-row">
              {(
                [
                  ['calm', 'Calm'],
                  ['curious', 'Curious'],
                  ['happy', 'Happy'],
                  ['spark', 'Spark'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ps-pill-btn sx-pressable${mood === id ? ' is-on' : ''}`}
                  onClick={() => setMood(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sm-compare-row">
            <div className="sm-compare-card">
              <span className="sm-compare-tag">Pixel Edge (No Rim)</span>
              <Sema3DCanvas
                skin={skin}
                dither="cel"
                edge="pixel"
                mood={mood}
                dark={dark}
                lights={[]}
                enablePageLight={false}
                idleFloat={false}
                width={SEMA_W * 3}
                height={SEMA_H * 3}
              />
            </div>
            <div className="sm-compare-card is-lit">
              <span className="sm-compare-tag">Smooth Edge + Rim</span>
              <Sema3DCanvas
                skin={skin}
                dither={dither}
                edge="smooth"
                mood={mood}
                dark={dark}
                lights={stageLights}
                lightStrength={lightStrength}
                enablePageLight={true}
                idleFloat={false}
                width={SEMA_W * 3}
                height={SEMA_H * 3}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ================= LIVE PAGE-CONTEXT DEMO ================= */}
      <div className="sm-context-panel">
        <div className="sm-context-head">
          <h2 className="sm-context-title">Live Page Rim Lighting Around Real Course Cards</h2>
          <p className="sm-context-sub">
            Hover or tap any surrounding course tile. Sema turns toward it and catches a clean
            continuous rim highlight along the side facing that card.
          </p>
        </div>

        <div className="sm-context-grid" onMouseLeave={() => setContextHover(null)}>
          <div className="sm-context-col">
            {CONTEXT_CARDS.filter(c => c.side === 'left').map(c => (
              <button
                key={c.id}
                type="button"
                className={`sm-ctx-tile${contextHover === c.id ? ' is-lit' : ''}`}
                style={
                  {
                    ['--tile-l' as string]: HUE_BASE_HEX[c.hue].light,
                    ['--tile-d' as string]: HUE_BASE_HEX[c.hue].dark,
                  } as CSSProperties
                }
                onMouseEnter={() => setContextHover(c.id)}
                onClick={() => setContextHover(prev => (prev === c.id ? null : c.id))}
              >
                <span className="sm-ctx-class">{c.classTag}</span>
                <span className="sm-ctx-name">{c.title}</span>
              </button>
            ))}
          </div>

          <div className="sm-context-center">
            <Sema3DCanvas
              skin={skin}
              dither={dither}
              edge={edge}
              mood={contextHover ? 'curious' : mood}
              dark={dark}
              gazeX={contextGaze.x}
              gazeY={contextGaze.y}
              lights={contextLights}
              lightStrength={0.95}
              enablePageLight={enablePageLight}
              width={SEMA_W * 3}
              height={SEMA_H * 3}
            />
          </div>

          <div className="sm-context-col">
            {CONTEXT_CARDS.filter(c => c.side === 'right').map(c => (
              <button
                key={c.id}
                type="button"
                className={`sm-ctx-tile${contextHover === c.id ? ' is-lit' : ''}`}
                style={
                  {
                    ['--tile-l' as string]: HUE_BASE_HEX[c.hue].light,
                    ['--tile-d' as string]: HUE_BASE_HEX[c.hue].dark,
                  } as CSSProperties
                }
                onMouseEnter={() => setContextHover(c.id)}
                onClick={() => setContextHover(prev => (prev === c.id ? null : c.id))}
              >
                <span className="sm-ctx-class">{c.classTag}</span>
                <span className="sm-ctx-name">{c.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
