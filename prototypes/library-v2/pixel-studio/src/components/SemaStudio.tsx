import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  renderSema3D,
  SEMA_H,
  SEMA_W,
  type SemaDitherMode,
  type SemaMood,
  type SemaPageLight,
  type SemaSkinId,
} from '../engine/sema3d'
import { HUE_BASE_HEX, type SyntaxHue } from '../engine/palette'

export function Sema3DCanvas({
  skin = 'blueberry',
  dither = 'stitch',
  mood = 'calm',
  dark,
  gazeX = 0,
  gazeY = 0,
  lights,
  lightStrength = 1,
  enablePageLight = true,
  width,
  height,
  className,
  frameIntervalMs = 45,
}: {
  skin?: SemaSkinId
  dither?: SemaDitherMode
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
  frameIntervalMs?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const optsRef = useRef({
    skin,
    dither,
    mood,
    dark,
    gazeX,
    gazeY,
    lights,
    lightStrength,
    enablePageLight,
  })
  optsRef.current = {
    skin,
    dither,
    mood,
    dark,
    gazeX,
    gazeY,
    lights,
    lightStrength,
    enablePageLight,
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = SEMA_W
    canvas.height = SEMA_H
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let handle = 0
    let lastDraw = 0
    const t0 = performance.now()

    const paint = (now: number, force = false) => {
      if (!force && now - lastDraw < frameIntervalMs) return
      lastDraw = now
      const sec = reduced ? 0.2 : (now - t0) / 1000
      renderSema3D(ctx, {
        ...optsRef.current,
        time: sec,
      })
    }

    paint(performance.now(), true)

    const loop = (now: number) => {
      paint(now, false)
      handle = requestAnimationFrame(loop)
    }
    handle = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(handle)
  }, [])

  // Instant redraw whenever interactive props change so dragging lights feels 1:1 with zero delay
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    renderSema3D(ctx, {
      skin,
      dither,
      mood,
      dark,
      gazeX,
      gazeY,
      lights,
      lightStrength,
      enablePageLight,
      time: performance.now() / 1000,
    })
  }, [skin, dither, mood, dark, gazeX, gazeY, lights, lightStrength, enablePageLight])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Sema mascot in 3D dithered pixel art"
      style={{
        width: `${width}px`,
        height: `${height}px`,
        display: 'block',
        imageRendering: 'pixelated',
      }}
    />
  )
}

interface DraggableLight {
  id: string
  label: string
  hex: string
  /** Stage coordinates in normalized 0..100 percent */
  x: number
  y: number
  intensity: number
}

type PresetId = 'dual' | 'classroom' | 'sunset' | 'emerald'

const LIGHT_PRESETS: Record<PresetId, readonly DraggableLight[]> = {
  dual: [
    { id: 'cyan', label: 'Sky Card', hex: '#38ccff', x: 18, y: 42, intensity: 0.95 },
    { id: 'coral', label: 'Coral Card', hex: '#ff6b78', x: 82, y: 54, intensity: 0.95 },
  ],
  classroom: [
    { id: 'blue', label: 'Math 9', hex: '#4892ff', x: 18, y: 48, intensity: 0.85 },
    { id: 'teal', label: 'Science 9', hex: '#28d8bc', x: 82, y: 42, intensity: 0.9 },
  ],
  sunset: [
    { id: 'rose', label: 'Optics', hex: '#ff5c9c', x: 18, y: 38, intensity: 0.92 },
    { id: 'amber', label: 'Solar Orbit', hex: '#ffc04a', x: 82, y: 48, intensity: 0.92 },
  ],
  emerald: [
    { id: 'mint', label: 'Physics 11', hex: '#30e6a2', x: 18, y: 46, intensity: 0.95 },
    { id: 'sky', label: 'Geometry', hex: '#52beff', x: 82, y: 38, intensity: 0.85 },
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
  const [dither, setDither] = useState<SemaDitherMode>('stitch')
  const [mood, setMood] = useState<SemaMood>('calm')
  const [preset, setPreset] = useState<PresetId>('dual')
  const [enablePageLight, setEnablePageLight] = useState(true)
  const [lightStrength, setLightStrength] = useState(0.9)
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

  // Convert draggable 2D stage nodes into normalized 3D directional lights around Sema (centered at 50%, 50%)
  const stageLights: SemaPageLight[] = useMemo(() => {
    return nodes.map(n => {
      const vx = (n.x - 50) / 38
      const vy = (n.y - 50) / 38
      const dist = Math.hypot(vx, vy)
      const falloff = Math.max(0.45, Math.min(1.4, 1.32 / (0.65 + dist * 0.58)))
      return {
        id: n.id,
        label: n.label,
        hex: n.hex,
        dx: vx,
        dy: vy,
        dz: 0.42,
        intensity: n.intensity * falloff,
      }
    })
  }, [nodes])

  // Real page-context lights for the bottom strip showing Sema nestled between coloured course tiles
  const contextLights: SemaPageLight[] = useMemo(() => {
    return CONTEXT_CARDS.map((c, idx) => {
      const isHovered = contextHover === c.id
      const baseIntensity = isHovered ? 1.45 : contextHover ? 0.25 : 0.72
      const dx = c.side === 'left' ? -1 : 1
      const dy = idx % 2 === 0 ? -0.35 : 0.35
      return {
        id: c.id,
        label: c.title,
        hex: dark ? HUE_BASE_HEX[c.hue].dark : HUE_BASE_HEX[c.hue].light,
        dx,
        dy,
        dz: 0.45,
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
          <h1 className="ps-heading">Sema 3D Pixel Lighting</h1>
          <p className="ps-lead">
            Drag any coloured light around Sema to test directional page lighting, ordered Bayer
            dithering, 3D comma shading, and shifting ground shadows.
          </p>
        </div>

        <button
          type="button"
          className={`ps-pill-btn sx-pressable${enablePageLight ? ' is-on' : ''}`}
          onClick={() => setEnablePageLight(v => !v)}
        >
          <span>{enablePageLight ? 'Page Lighting On' : 'Page Lighting Off'}</span>
        </button>
      </div>

      <div className="sm-layout">
        {/* ================= INTERACTIVE 3D LIGHTING STAGE ================= */}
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

          {/* Crisp 6x Integer-Scaled True-Resolution 3D Pixel Sema (24px head) */}
          <div className="sm-hero-sema">
            <Sema3DCanvas
              skin={skin}
              dither={dither}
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

          {/* Draggable Coloured Light Orbs */}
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
                  [0.55, 'Whisper'],
                  [0.9, 'Studio Rim'],
                  [1.25, 'Accent'],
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
              <span className="sm-compare-tag">Crisp Cel (No Rim)</span>
              <Sema3DCanvas
                skin={skin}
                dither="cel"
                mood={mood}
                dark={dark}
                lights={[]}
                enablePageLight={false}
                width={SEMA_W * 3}
                height={SEMA_H * 3}
              />
            </div>
            <div className="sm-compare-card is-lit">
              <span className="sm-compare-tag">Shadow Stitch + Rim</span>
              <Sema3DCanvas
                skin={skin}
                dither={dither === 'cel' ? 'stitch' : dither}
                mood={mood}
                dark={dark}
                lights={stageLights}
                lightStrength={lightStrength}
                enablePageLight={true}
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
          <h2 className="sm-context-title">Live Page Lighting Around Real Course Cards</h2>
          <p className="sm-context-sub">
            Hover or tap any surrounding course tile. Sema turns toward it and catches its colour
            directly on its 3D head, comma tail, and ground shadow.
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
              mood={contextHover ? 'curious' : mood}
              dark={dark}
              gazeX={contextGaze.x}
              gazeY={contextGaze.y}
              lights={contextLights}
              lightStrength={0.92}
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
