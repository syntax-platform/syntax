import { useCallback, useEffect, useRef, useState } from 'react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import {
  Sema,
  SEMA_STRETCH_PRESET_LIST,
  SEMA_TIERS,
  selectSemaTier,
  type SemaLookPoint,
  type SemaRenderInfo,
  type SemaSkin,
  type SemaStretchPreset,
  type SemaVariant,
} from '../sema/Sema'
import { CORE_MOODS, MIN_SEMA_SIZE, resolveArtPixelSize, type CoreMood } from '../sema/pixel/tiers'
import type { SemaMove } from '../sema/pixel/turn'
import type { ColorModePreference } from '../theme/colorMode'
import { Button } from '../ui/action'
import { CountMark } from '../ui/countMark'
import { Island, IslandHeader } from '../ui/island'
import './devSema.css'

export interface DevSemaPageProps {
  colorMode?: ColorModePreference
  onChangeColorMode?: (next: ColorModePreference) => void
}

type BenchView = 'stage' | 'grid'
type LookMode = 'cursor' | 'pad'
type GridLookFilter = 'all' | 'center' | 'left' | 'right' | 'up' | 'down'

const VIEW_CHOICES: readonly CapsuleChoice<BenchView>[] = [
  { value: 'stage', label: 'Stage' },
  { value: 'grid', label: 'Grid' },
]

const THEME_CHOICES: readonly CapsuleChoice<'light' | 'dark'>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

function TurnSection({ skin }: { skin: SemaSkin }) {
  const [tierSize, setTierSize] = useState(128)
  const [yaw, setYaw] = useState(0)
  const [pitch, setPitch] = useState(0)
  const [playback, setPlayback] = useState<{ move: SemaMove; run: number } | null>(null)
  const run = useRef(0)

  return (
    <Island className="sx-dev-sema-turn" aria-labelledby="sema-turn-title">
      <IslandHeader title="Turn" titleId="sema-turn-title" />
      <div className="sx-dev-sema-turn-body">
        <div className="sx-dev-sema-turn-preview">
          <Sema
            key={playback?.run ?? 0}
            size={tierSize}
            skin={skin}
            expression="neutral"
            interactive={false}
            followCursor={false}
            move={playback?.move}
            rotation={playback ? undefined : { yaw, pitch }}
            ariaLabel="Sema turn preview"
          />
        </div>
        <div className="sx-dev-sema-turn-controls">
          <label>
            Size
            <select value={tierSize} onChange={event => setTierSize(Number(event.currentTarget.value))}>
              {SEMA_TIERS.map(tier => (
                <option key={tier.id} value={tier.nominalSize}>{tier.label}</option>
              ))}
            </select>
          </label>
          <label>
            Yaw <output>{yaw}?</output>
            <input type="range" min={-180} max={180} value={yaw} onChange={event => {
              setPlayback(null)
              setYaw(Number(event.currentTarget.value))
            }} />
          </label>
          <label>
            Pitch <output>{pitch}?</output>
            <input type="range" min={-90} max={90} value={pitch} onChange={event => {
              setPlayback(null)
              setPitch(Number(event.currentTarget.value))
            }} />
          </label>
          <div className="sx-dev-sema-action-row">
            <Button size="compact" variant="outline" onClick={() => setPlayback({ move: 'turn', run: ++run.current })}>
              Play turn
            </Button>
            <Button size="compact" variant="outline" onClick={() => setPlayback({ move: 'loader', run: ++run.current })}>
              Play loader
            </Button>
          </div>
        </div>
      </div>
    </Island>
  )
}

const SKIN_CHOICES: readonly CapsuleChoice<SemaSkin>[] = [
  { value: 'blueberry', label: 'Blueberry' },
  { value: 'cream', label: 'Cream' },
  { value: 'ink', label: 'Ink' },
]

const VARIANT_CHOICES: readonly CapsuleChoice<SemaVariant>[] = [
  { value: 'full', label: 'Full' },
  { value: 'face', label: 'Face' },
]

const DPR_CHOICES: readonly CapsuleChoice<'1' | '2'>[] = [
  { value: '1', label: '1x DPR' },
  { value: '2', label: '2x DPR' },
]

const LOOK_MODE_CHOICES: readonly CapsuleChoice<LookMode>[] = [
  { value: 'cursor', label: 'Live cursor' },
  { value: 'pad', label: 'Look pad' },
]

const ATTENTION_CHOICES: readonly CapsuleChoice<'off' | 'on'>[] = [
  { value: 'off', label: 'Rest' },
  { value: 'on', label: 'Attention' },
]

const PLAYBACK_CHOICES: readonly CapsuleChoice<'live' | 'paused'>[] = [
  { value: 'live', label: 'Live' },
  { value: 'paused', label: 'Paused' },
]

const ZOOM_CHOICES: readonly CapsuleChoice<'4' | '8'>[] = [
  { value: '4', label: '4x' },
  { value: '8', label: '8x' },
]

const STRETCH_CHOICES: readonly CapsuleChoice<SemaStretchPreset>[] = SEMA_STRETCH_PRESET_LIST.map(p => ({
  value: p.id,
  label: p.label,
}))

const GRID_LOOK_CHOICES: readonly CapsuleChoice<GridLookFilter>[] = [
  { value: 'all', label: 'All looks' },
  { value: 'center', label: 'Center' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'up', label: 'Up' },
  { value: 'down', label: 'Down' },
]

const LOOK_DIRECTIONS: { id: Exclude<GridLookFilter, 'all'>; label: string; point: SemaLookPoint }[] = [
  { id: 'center', label: 'Center', point: { x: 0, y: 0 } },
  { id: 'left', label: 'Left', point: { x: -1, y: 0 } },
  { id: 'right', label: 'Right', point: { x: 1, y: 0 } },
  { id: 'up', label: 'Up', point: { x: 0, y: -1 } },
  { id: 'down', label: 'Down', point: { x: 0, y: 1 } },
]

const FACE_AVATAR_SIZES = [42, 96, 120, 144] as const

function detectTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

export function DevSemaPage({ colorMode, onChangeColorMode }: DevSemaPageProps) {
  const [view, setView] = useState<BenchView>('stage')
  const [localTheme, setLocalTheme] = useState<'light' | 'dark'>(detectTheme)
  const [skin, setSkin] = useState<SemaSkin>('blueberry')
  const [variant, setVariant] = useState<SemaVariant>('full')
  const [size, setSize] = useState<number>(128)
  const [mood, setMood] = useState<CoreMood>('neutral')
  const [dpr, setDpr] = useState<'1' | '2'>(() =>
    typeof window !== 'undefined' && window.devicePixelRatio >= 2 ? '2' : '1',
  )
  const [lookMode, setLookMode] = useState<LookMode>('cursor')
  const [padPoint, setPadPoint] = useState<SemaLookPoint>({ x: 0, y: 0 })
  const [attention, setAttention] = useState<boolean>(false)
  const [stretchPreset, setStretchPreset] = useState<SemaStretchPreset>('rest')
  const [paused, setPaused] = useState<boolean>(false)
  const [stepSignal, setStepSignal] = useState<number>(0)
  const [blinking, setBlinking] = useState<boolean>(false)
  const [holdBlink, setHoldBlink] = useState<boolean>(false)
  const [zoomScale, setZoomScale] = useState<'4' | '8'>('4')
  const [gridLook, setGridLook] = useState<GridLookFilter>('all')
  const [gridStretch, setGridStretch] = useState<SemaStretchPreset>('rest')

  const [telemetry, setTelemetry] = useState<{
    lookX: number
    lookY: number
    headTiltX: number
    headTiltY: number
    squashed: false | 'tight' | 'extreme'
    clock: number
  }>({
    lookX: 0,
    lookY: 0,
    headTiltX: 0,
    headTiltY: 0,
    squashed: false,
    clock: 0,
  })

  const zoomCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const lastHeadCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const blinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const padRef = useRef<HTMLDivElement | null>(null)
  const padDraggingRef = useRef(false)

  const activeTheme: 'light' | 'dark' =
    colorMode === 'dark' ? 'dark' : colorMode === 'light' ? 'light' : localTheme

  const handleThemeChange = (next: 'light' | 'dark') => {
    setLocalTheme(next)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next)
    }
    onChangeColorMode?.(next)
  }

  useEffect(() => {
    return () => {
      if (blinkTimerRef.current !== null) clearTimeout(blinkTimerRef.current)
    }
  }, [])

  const paintZoom = useCallback((source: HTMLCanvasElement | null, mult: number) => {
    const dest = zoomCanvasRef.current
    if (!dest || !source || source.width <= 0 || source.height <= 0) return
    const ctx = dest.getContext('2d')
    if (!ctx) return
    const targetW = source.width * mult
    const targetH = source.height * mult
    if (dest.width !== targetW || dest.height !== targetH) {
      dest.width = targetW
      dest.height = targetH
    }
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, targetW, targetH)
    ctx.drawImage(source, 0, 0, targetW, targetH)
  }, [])

  const zoomMult = zoomScale === '8' ? 8 : 4

  useEffect(() => {
    paintZoom(lastHeadCanvasRef.current, zoomMult)
  }, [zoomMult, paintZoom])

  const handleFrameRender = useCallback(
    (info: SemaRenderInfo) => {
      lastHeadCanvasRef.current = info.headCanvas
      paintZoom(info.headCanvas, zoomMult)
      setTelemetry(prev => {
        if (
          prev.lookX === info.lookX &&
          prev.lookY === info.lookY &&
          prev.headTiltX === info.headTiltX &&
          prev.headTiltY === info.headTiltY &&
          prev.squashed === info.squashed &&
          Math.abs(prev.clock - info.clock) < 0.02
        ) {
          return prev
        }
        return {
          lookX: info.lookX,
          lookY: info.lookY,
          headTiltX: info.headTiltX,
          headTiltY: info.headTiltY,
          squashed: info.squashed,
          clock: info.clock,
        }
      })
    },
    [paintZoom, zoomMult],
  )

  const triggerBlink = () => {
    if (blinkTimerRef.current !== null) clearTimeout(blinkTimerRef.current)
    setBlinking(true)
    blinkTimerRef.current = setTimeout(() => {
      setBlinking(false)
      blinkTimerRef.current = null
    }, 220)
  }

  const handleStepFrame = () => {
    setPaused(true)
    setStepSignal(n => n + 1)
  }

  const updatePadFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1))
    const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1))
    setLookMode('pad')
    setPadPoint({ x: Math.round(nx * 100) / 100, y: Math.round(ny * 100) / 100 })
  }

  const tier = selectSemaTier(size)
  const artPx = resolveArtPixelSize(size, variant)
  const effectiveLid = holdBlink || blinking ? 1 : 0
  const activeGridLooks =
    gridLook === 'all' ? LOOK_DIRECTIONS : LOOK_DIRECTIONS.filter(item => item.id === gridLook)

  return (
    <section className="sx-dev-sema-page" data-testid="page-dev-sema">
      <header className="sx-dev-sema-head">
        <div className="sx-dev-sema-head-left">
          <div className="sx-dev-sema-title-row">
            <h1 className="sx-dev-sema-title">Sema bench</h1>
            <CountMark>{SEMA_TIERS.length} tiers</CountMark>
          </div>
          <p className="sx-dev-sema-lead">
            Inspect every Sema tier, face stamp, stretch preset, look step, and face avatar circle.
          </p>
        </div>
        <div className="sx-dev-sema-head-controls">
          <CapsuleControl
            choices={VIEW_CHOICES}
            value={view}
            onChange={setView}
            ariaLabel="Bench view"
            size="small"
            testId="bench-view-switch"
          />
          <CapsuleControl
            choices={THEME_CHOICES}
            value={activeTheme}
            onChange={handleThemeChange}
            ariaLabel="Theme"
            size="small"
            testId="bench-theme-switch"
          />
          <CapsuleControl
            choices={SKIN_CHOICES}
            value={skin}
            onChange={setSkin}
            ariaLabel="Skin"
            size="small"
            testId="bench-skin-switch"
          />
        </div>
      </header>

      {view === 'stage' ? (
        <>
          <div className="sx-dev-sema-bench-grid">
            <Island className="sx-dev-sema-stage-island" data-testid="bench-stage-island">
              <IslandHeader
                title="Live stage"
                subtitle="Drag Sema to stretch, or tap Sema to activate full-screen cursor attention."
                count={<CountMark>{size} px / Tier {tier.id}</CountMark>}
                action={
                  <CapsuleControl
                    choices={VARIANT_CHOICES}
                    value={variant}
                    onChange={setVariant}
                    ariaLabel="Variant"
                    size="small"
                    testId="bench-variant-switch"
                  />
                }
              />

              <div className="sx-dev-sema-stage-arena" data-testid="bench-stage-arena">
                <Sema
                  size={size}
                  variant={variant}
                  skin={skin}
                  expression={mood}
                  interactive={true}
                  followCursor={lookMode === 'cursor'}
                  attention={attention}
                  onAttentionChange={setAttention}
                  lookAt={lookMode === 'pad' ? padPoint : null}
                  stretchPreset={stretchPreset}
                  lidOverride={effectiveLid}
                  dprOverride={dpr === '2' ? 2 : 1}
                  animationPaused={paused}
                  stepSignal={stepSignal}
                  onFrameRender={handleFrameRender}
                  ariaLabel={`Interactive Sema at ${size} px`}
                />
              </div>

              <div className="sx-dev-sema-telemetry" data-testid="bench-telemetry">
                <span>Grid {artPx}px</span>
                <span>Look ({telemetry.lookX}, {telemetry.lookY})</span>
                <span>Tilt ({telemetry.headTiltX}, {telemetry.headTiltY})</span>
                <span>Squash {telemetry.squashed || 'none'}</span>
                <span>Attention {attention ? 'on' : 'off'}</span>
                <span>DPR {dpr}x</span>
              </div>

              <div className="sx-dev-sema-zoom-block">
                <div className="sx-dev-sema-zoom-head">
                  <span className="sx-dev-sema-subhead">Nearest-neighbour zoom</span>
                  <CapsuleControl
                    choices={ZOOM_CHOICES}
                    value={zoomScale}
                    onChange={setZoomScale}
                    ariaLabel="Zoom factor"
                    size="small"
                    testId="bench-zoom-switch"
                  />
                </div>
                <div className="sx-dev-sema-zoom-viewport" data-testid="bench-zoom-viewport">
                  <canvas
                    ref={zoomCanvasRef}
                    className="sx-dev-sema-zoom-canvas"
                    aria-label={`Sema head zoomed ${zoomScale}x`}
                  />
                </div>
              </div>
            </Island>

            <Island className="sx-dev-sema-controls-island" data-testid="bench-controls-island">
              <IslandHeader
                title="Controls"
                subtitle="Snap to any tier or slide freely between sizes."
              />

              <div className="sx-dev-sema-control-section">
                <div className="sx-dev-sema-row-head">
                  <label htmlFor="sema-size-slider" className="sx-dev-sema-label">
                    Size
                  </label>
                  <CountMark>{size} px</CountMark>
                </div>
                <input
                  id="sema-size-slider"
                  type="range"
                  min={MIN_SEMA_SIZE}
                  max={180}
                  step={1}
                  value={size}
                  onChange={e => setSize(Number(e.target.value))}
                  className="sx-dev-sema-slider"
                  data-testid="bench-size-slider"
                />
                <div className="sx-dev-sema-tier-snaps" role="group" aria-label="Snap to tier">
                  {SEMA_TIERS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`sx-dev-sema-chip${size === item.nominalSize ? ' is-active' : ''}`}
                      onClick={() => setSize(item.nominalSize)}
                      data-testid={`bench-snap-${item.id}`}
                    >
                      {item.nominalSize}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sx-dev-sema-control-section">
                <div className="sx-dev-sema-row-head">
                  <span className="sx-dev-sema-label">Mood</span>
                  <span className="sx-dev-sema-hint">{mood}</span>
                </div>
                <div className="sx-dev-sema-mood-grid" role="group" aria-label="Mood">
                  {CORE_MOODS.map(item => (
                    <button
                      key={item}
                      type="button"
                      className={`sx-dev-sema-chip${mood === item ? ' is-active' : ''}`}
                      onClick={() => setMood(item)}
                      data-testid={`bench-mood-${item}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sx-dev-sema-control-section">
                <div className="sx-dev-sema-row-head">
                  <span className="sx-dev-sema-label">Look &amp; attention</span>
                  <CapsuleControl
                    choices={LOOK_MODE_CHOICES}
                    value={lookMode}
                    onChange={setLookMode}
                    ariaLabel="Look input mode"
                    size="small"
                    testId="bench-look-mode"
                  />
                </div>
                <div className="sx-dev-sema-look-row">
                  <div
                    ref={padRef}
                    className={`sx-dev-sema-look-pad${lookMode === 'pad' ? ' is-active' : ''}`}
                    role="slider"
                    aria-label="Look direction pad"
                    aria-valuetext={`${padPoint.x}, ${padPoint.y}`}
                    tabIndex={0}
                    data-testid="bench-look-pad"
                    onPointerDown={e => {
                      padDraggingRef.current = true
                      e.currentTarget.setPointerCapture?.(e.pointerId)
                      updatePadFromClient(e.clientX, e.clientY)
                    }}
                    onPointerMove={e => {
                      if (!padDraggingRef.current) return
                      updatePadFromClient(e.clientX, e.clientY)
                    }}
                    onPointerUp={e => {
                      padDraggingRef.current = false
                      e.currentTarget.releasePointerCapture?.(e.pointerId)
                    }}
                  >
                    <span className="sx-dev-sema-pad-axis-h" aria-hidden="true" />
                    <span className="sx-dev-sema-pad-axis-v" aria-hidden="true" />
                    <span
                      className="sx-dev-sema-pad-dot"
                      style={{
                        left: `${(padPoint.x + 1) * 50}%`,
                        top: `${(padPoint.y + 1) * 50}%`,
                      }}
                    />
                  </div>
                  <div className="sx-dev-sema-look-side">
                    <div className="sx-dev-sema-dir-grid" role="group" aria-label="Quick look directions">
                      {LOOK_DIRECTIONS.map(dir => (
                        <button
                          key={dir.id}
                          type="button"
                          className={`sx-dev-sema-chip${
                            lookMode === 'pad' &&
                            padPoint.x === dir.point.x &&
                            padPoint.y === dir.point.y
                              ? ' is-active'
                              : ''
                          }`}
                          onClick={() => {
                            setLookMode('pad')
                            setPadPoint(dir.point)
                          }}
                          data-testid={`bench-look-${dir.id}`}
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>
                    <CapsuleControl
                      choices={ATTENTION_CHOICES}
                      value={attention ? 'on' : 'off'}
                      onChange={v => setAttention(v === 'on')}
                      ariaLabel="Attention mode"
                      size="small"
                      testId="bench-attention-switch"
                    />
                  </div>
                </div>
              </div>

              <div className="sx-dev-sema-control-section">
                <div className="sx-dev-sema-row-head">
                  <span className="sx-dev-sema-label">Stretch preset</span>
                </div>
                <CapsuleControl
                  choices={STRETCH_CHOICES}
                  value={stretchPreset}
                  onChange={setStretchPreset}
                  ariaLabel="Stretch preset"
                  size="small"
                  testId="bench-stretch-switch"
                />
              </div>

              <div className="sx-dev-sema-control-section">
                <div className="sx-dev-sema-row-head">
                  <span className="sx-dev-sema-label">Frame, blink &amp; DPR</span>
                  <CapsuleControl
                    choices={DPR_CHOICES}
                    value={dpr}
                    onChange={setDpr}
                    ariaLabel="Device pixel ratio"
                    size="small"
                    testId="bench-dpr-switch"
                  />
                </div>
                <div className="sx-dev-sema-action-row">
                  <CapsuleControl
                    choices={PLAYBACK_CHOICES}
                    value={paused ? 'paused' : 'live'}
                    onChange={v => setPaused(v === 'paused')}
                    ariaLabel="Animation playback"
                    size="small"
                    testId="bench-playback-switch"
                  />
                  <button
                    type="button"
                    className="sx-dev-sema-btn"
                    onClick={handleStepFrame}
                    data-testid="bench-frame-step"
                  >
                    Step +1 frame
                  </button>
                  <button
                    type="button"
                    className={`sx-dev-sema-btn${blinking ? ' is-active' : ''}`}
                    onClick={triggerBlink}
                    data-testid="bench-blink-btn"
                  >
                    Blink
                  </button>
                  <button
                    type="button"
                    className={`sx-dev-sema-btn${holdBlink ? ' is-active' : ''}`}
                    onClick={() => setHoldBlink(v => !v)}
                    data-testid="bench-hold-blink-btn"
                  >
                    {holdBlink ? 'Eyes closed' : 'Hold blink'}
                  </button>
                </div>
              </div>
            </Island>
          </div>

          <TurnSection skin={skin} />
          <Island className="sx-dev-sema-face-island" data-testid="bench-face-island">
            <IslandHeader
              title="Face avatar"
              subtitle="Head fills 86% of the inner circle with elastic clamped stretch and border drawn on top. Drag any circle."
              count={<CountMark>42 / 96 / 120 / 144 px</CountMark>}
            />
            <div className="sx-dev-sema-face-strip" data-testid="dev-sema-face-strip">
              {FACE_AVATAR_SIZES.map(sz => (
                <div key={sz} className="sx-dev-sema-face-slot" data-testid={`bench-face-${sz}`}>
                  <Sema
                    variant="face"
                    size={sz}
                    skin={skin}
                    expression={mood}
                    interactive={true}
                    followCursor={true}
                    dprOverride={dpr === '2' ? 2 : 1}
                    ariaLabel={`Draggable Sema face at ${sz} px`}
                  />
                  <span className="sx-dev-sema-slot-tag">
                    {sz} px{sz === 144 ? ' (desk)' : sz === 120 ? ' (phone)' : ''}
                  </span>
                </div>
              ))}
            </div>
            <div className="sx-dev-sema-face-moods">
              {(['neutral', 'happy', 'angry', 'sad', 'suspicious', 'sleepy'] as const).map(item => (
                <div key={item} className="sx-dev-sema-face-slot">
                  <Sema
                    variant="face"
                    size={42}
                    skin={skin}
                    expression={item}
                    interactive={true}
                    followCursor={false}
                    ariaLabel={`42 px ${item} Sema face`}
                  />
                  <span className="sx-dev-sema-slot-tag">42 px {item}</span>
                </div>
              ))}
            </div>
          </Island>
        </>
      ) : (
        <Island className="sx-dev-sema-grid-island" data-testid="bench-grid-island">
          <IslandHeader
            title="Every tier by mood and look"
            subtitle="All 6 size tiers across all 8 core moods and quantized look directions at once."
            count={<CountMark>{SEMA_TIERS.length * CORE_MOODS.length * activeGridLooks.length} cells</CountMark>}
            action={
              <div className="sx-dev-sema-grid-filters">
                <CapsuleControl
                  choices={GRID_LOOK_CHOICES}
                  value={gridLook}
                  onChange={setGridLook}
                  ariaLabel="Grid look filter"
                  size="small"
                  testId="bench-grid-look-filter"
                />
                <CapsuleControl
                  choices={STRETCH_CHOICES}
                  value={gridStretch}
                  onChange={setGridStretch}
                  ariaLabel="Grid stretch preset"
                  size="small"
                  testId="bench-grid-stretch-filter"
                />
              </div>
            }
          />
          <div className="sx-dev-sema-matrix-wrap">
            <table className="sx-dev-sema-matrix" data-testid="dev-sema-mood-matrix">
              <thead>
                <tr>
                  <th scope="col">Mood</th>
                  {SEMA_TIERS.map(item => (
                    <th key={item.id} scope="col">
                      {item.nominalSize} px
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CORE_MOODS.map(m => (
                  <tr key={m} data-testid={`dev-sema-mood-${m}`}>
                    <th scope="row" className="sx-dev-sema-mood-name">
                      {m}
                    </th>
                    {SEMA_TIERS.map(t => (
                      <td key={t.id} className="sx-dev-sema-cell">
                        <div className="sx-dev-sema-cell-looks">
                          {activeGridLooks.map(dir => (
                            <div
                              key={dir.id}
                              className="sx-dev-sema-cell-item"
                              title={`${m} ${t.nominalSize}px look ${dir.label}`}
                            >
                              <Sema
                                size={t.nominalSize}
                                skin={skin}
                                expression={m}
                                lookAt={dir.point}
                                stretchPreset={gridStretch}
                                animationPaused={true}
                                followCursor={false}
                                decorative={true}
                              />
                            </div>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Island>
      )}
    </section>
  )
}
