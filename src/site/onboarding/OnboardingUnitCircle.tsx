import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { Check, RotateCw } from 'lucide-react'
import { playSound } from '../core/sound'
import { useColorMode } from '../core/theme/colorMode'
import type { GraphSoundCue } from '../lesson/graph/LessonGraph'
import type { DraggablePointSpec, Viewport } from '../lesson/graph/math'
import { ARROWHEAD_PATH, HANDLE_METRICS, STROKE } from '../lesson/graph/tokens'
import { useHandlePhysics } from '../lesson/graph/useHandlePhysics'
import { readSoundPreference } from '../settings/settingsModel'
import { Key } from '../ui/key'
import { HoloCard } from '../v3/pixelCards/HoloCard'
import '../lesson/graph/lessonGraph.css'

export type WelcomeBeat = 0 | 1 | 2

export interface OnboardingUnitCircleProps {
  beat: WelcomeBeat
  reduced: boolean
  /** Header slot (Sema + Beat Title) placed in the right column on desktop, top on phone. */
  headerSlot?: ReactNode
  onBeatStatusChange?: (status: { beat0Hit: boolean; beat1Solved: boolean }) => void
  onSemaReact?: (mood: 'happy' | 'curious' | 'excited') => void
  onPointerAngleChange?: (point: { x: number; y: number } | null) => void
}

// 520x520 SVG coordinate space matching LessonGraph 1:1 visual scale on desktop (R = 208 -> 80% of frame)
const SVG_SIZE = 520
const C = 260
const R = 208
const PLOT_PAD = 24
const PLOT_MIN = PLOT_PAD
const PLOT_MAX = SVG_SIZE - PLOT_PAD
const STEP_DEG = 15

const GRID_TICKS = [-1, -0.5, 0.5, 1] as const

const UNIT_CIRCLE_VP: Viewport = {
  width: SVG_SIZE,
  height: SVG_SIZE,
  padLeft: PLOT_PAD,
  padRight: PLOT_PAD,
  padTop: PLOT_PAD,
  padBottom: PLOT_PAD,
  plotX: PLOT_MIN,
  plotY: PLOT_MIN,
  plotW: PLOT_MAX - PLOT_MIN,
  plotH: PLOT_MAX - PLOT_MIN,
  scale: R,
  bounds: { xMin: -1.14, xMax: 1.14, yMin: -1.14, yMax: 1.14 },
  toPxX: (x: number) => C + x * R,
  toPxY: (y: number) => C - y * R,
  toMathX: (px: number) => (px - C) / R,
  toMathY: (py: number) => (C - py) / R,
}

const EXACT_TABLE: Readonly<Record<string, string>> = {
  '0': '0',
  '0.5': '1/2',
  '0.7071': '√2/2',
  '0.866': '√3/2',
  '1': '1',
}

export const UNIT_CIRCLE_CARD_FACTS: readonly string[] = [
  'Sine is the height of the point on the circle.',
  'At 30° and 150°, sine is exactly 1/2.',
  'Every point on the circle obeys sin²θ + cos²θ = 1.',
]

function normDeg(d: number): number {
  return ((d % 360) + 360) % 360
}

function toRad(d: number): number {
  return (d * Math.PI) / 180
}

function isSpecialAngle(d: number): boolean {
  const n = normDeg(d)
  return n % 30 === 0 || n % 45 === 0
}

function snapAngleWithDetent(rawDeg: number): number {
  const n = normDeg(rawDeg)
  // Special angles (30°, 45°, 60°, 90°, ...) have a subtle magnetic detent
  const specialStops = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330]
  for (const stop of specialStops) {
    const diff = Math.abs((((n - stop) + 540) % 360) - 180)
    if (diff <= 5.5) return stop
  }
  return normDeg(Math.round(n / STEP_DEG) * STEP_DEG)
}

function formatExactValue(v: number): string | null {
  const key = String(Math.round(Math.abs(v) * 10000) / 10000)
  const word = EXACT_TABLE[key]
  if (!word) return null
  if (word === '0') return '0'
  return (v < 0 ? '−' : '') + word
}

function formatFixed(v: number): string {
  const clean = Math.abs(v) < 0.0005 ? 0 : v
  return clean.toFixed(2).replace('-', '−')
}

function formatTrigReadout(v: number, special: boolean): string {
  if (special) return formatExactValue(v) ?? formatFixed(v)
  return formatFixed(v)
}

function arcPath(deg: number, radius = 56): string {
  const a = normDeg(deg)
  if (a < 0.5) return ''
  const x = C + radius * Math.cos(toRad(a))
  const y = C - radius * Math.sin(toRad(a))
  const large = a > 180 ? 1 : 0
  return `M${C + radius} ${C} A${radius} ${radius} 0 ${large} 0 ${x.toFixed(2)} ${y.toFixed(2)}`
}

// Lightweight Web Audio tones for the owner's graph cues (drag-started, grid-snap, drag-released)
let graphAudioCtx: AudioContext | null = null

function playTone(freq: number, length: number, gainPeak: number, delay = 0): void {
  if (typeof window === 'undefined') return
  if (!readSoundPreference()) return
  try {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return
    graphAudioCtx ??= new AudioCtor()
    if (graphAudioCtx.state === 'suspended') {
      void graphAudioCtx.resume()
    }
    const t = graphAudioCtx.currentTime + delay
    const osc = graphAudioCtx.createOscillator()
    const g = graphAudioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(g).connect(graphAudioCtx.destination)
    osc.start(t)
    osc.stop(t + length + 0.02)
  } catch {
    // Audio unavailable in headless/test environments.
  }
}

function playUnitCircleSound(cue: GraphSoundCue, special = false): void {
  if (cue === 'drag-started') {
    playTone(660, 0.04, 0.024)
    return
  }
  if (cue === 'drag-released') {
    playTone(520, 0.055, 0.02)
    return
  }
  if (special) {
    playTone(1320, 0.095, 0.044)
    playTone(1980, 0.075, 0.018, 0.014)
  } else {
    playTone(880, 0.036, 0.022)
  }
}

/**
 * Single persistent Unit Circle stage for Onboarding Welcome (AGREED.md R5):
 * Built directly on the owner's LessonGraph tokens, grid, axes, handle physics, and cues.
 * - Beat 0: Drag to 30° (Exact on hit, prominent orange sine height & vivid angle arc)
 * - Beat 1: Find the Other One (150°, where sine is also 1/2, with Check & dashed hint line)
 * - Beat 2: Earn the Card (transforms into the two-sided Unit Circle HoloCard and flips once)
 */
export function OnboardingUnitCircle({
  beat,
  reduced,
  headerSlot,
  onBeatStatusChange,
  onSemaReact,
  onPointerAngleChange,
}: OnboardingUnitCircleProps) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const rawUid = useId()
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '')
  const shadowId = `uc-ob-shadow-${uid}`

  const svgRef = useRef<SVGSVGElement>(null)
  const draggingRef = useRef(false)

  const [angle, setAngle] = useState<number>(0)
  const angleRef = useRef<number>(0)
  angleRef.current = angle
  const [hasInteracted, setHasInteracted] = useState(false)
  const [pressedId, setPressedId] = useState<string | null>(null)
  const [isHovered, setIsHovered] = useState(false)
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 })
  const [beat0Hit, setBeat0Hit] = useState(false)
  const [beat1Verdict, setBeat1Verdict] = useState<'idle' | 'wrong' | 'right'>('idle')
  const [beat1Note, setBeat1Note] = useState<string | null>(null)
  const [showHintLine, setShowHintLine] = useState(false)
  const [burstKey, setBurstKey] = useState(0)

  // Beat 2 card flip state: auto-flips once to show the true designed back, then returns front up
  const [cardFlipped, setCardFlipped] = useState(false)
  const manualFlipRef = useRef(false)

  useEffect(() => {
    if (beat === 1) {
      setAngle(prev => (normDeg(prev) === 0 ? 30 : prev))
      setBeat1Verdict('idle')
      setBeat1Note(null)
      setShowHintLine(false)
    } else if (beat === 2) {
      manualFlipRef.current = false
      setCardFlipped(false)
      if (reduced) return
      const flipToBack = window.setTimeout(() => {
        if (manualFlipRef.current) return
        setCardFlipped(true)
        playSound('flip')
      }, 540)
      const flipToFront = window.setTimeout(() => {
        if (manualFlipRef.current) return
        setCardFlipped(false)
        playSound('flip')
      }, 2800)
      return () => {
        window.clearTimeout(flipToBack)
        window.clearTimeout(flipToFront)
      }
    }
    return undefined
  }, [beat, reduced])

  useEffect(() => {
    onBeatStatusChange?.({ beat0Hit, beat1Solved: beat1Verdict === 'right' })
  }, [beat0Hit, beat1Verdict, onBeatStatusChange])

  const norm = normDeg(angle)
  const rad = toRad(norm)
  const sinVal = Math.sin(rad)
  const cosVal = Math.cos(rad)
  const special = isSpecialAngle(norm)

  // Build DraggablePointSpec for the owner's useHandlePhysics hook
  const draggables = useMemo<DraggablePointSpec[]>(
    () => [
      {
        id: 'theta',
        x: Math.cos(rad),
        y: Math.sin(rad),
        label: 'angle',
        color: 'blue',
      },
    ],
    [rad],
  )

  const visualHandles = useHandlePhysics(
    draggables,
    UNIT_CIRCLE_VP,
    pressedId,
    dragOffset,
    false,
    false,
  )

  const vis = visualHandles.theta ?? {
    id: 'theta',
    x: UNIT_CIRCLE_VP.toPxX(Math.cos(rad)),
    y: UNIT_CIRCLE_VP.toPxY(Math.sin(rad)),
    dotR: HANDLE_METRICS.regular.dotRadius,
  }

  // Keep the rendered handle cleanly seated on the unit circle rim while tracking the spring settle
  const vx = vis.x - C
  const vy = C - vis.y
  const vLen = Math.hypot(vx, vy)
  const visualDeg = vLen > 1 ? normDeg((Math.atan2(vy, vx) * 180) / Math.PI) : norm
  const visualRad = toRad(visualDeg)
  const px = C + R * Math.cos(visualRad)
  const py = C - R * Math.sin(visualRad)
  const cosPx = px

  const applySnappedAngle = useCallback(
    (rawDeg: number, withElasticPull = false) => {
      const snapped = withElasticPull
        ? snapAngleWithDetent(rawDeg)
        : normDeg(Math.round(rawDeg / STEP_DEG) * STEP_DEG)
      setHasInteracted(true)

      if (withElasticPull) {
        // Subtle elastic tension toward pointer before snapping; releases into crisp spring settle
        const rawRad = toRad(normDeg(rawDeg))
        const snapRad = toRad(snapped)
        const pullScale = isSpecialAngle(snapped) ? 0.24 : 0.42
        const dx = (C + R * Math.cos(rawRad) - (C + R * Math.cos(snapRad))) * pullScale
        const dy = (C - R * Math.sin(rawRad) - (C - R * Math.sin(snapRad))) * pullScale
        setDragOffset({ dx, dy })
      } else {
        setDragOffset({ dx: 0, dy: 0 })
      }

      if (normDeg(angleRef.current) !== snapped) {
        angleRef.current = snapped
        setAngle(snapped)
        const isSpec = isSpecialAngle(snapped)
        playUnitCircleSound('grid-snap', isSpec)

        if (beat === 0 && snapped === 30) {
          setBeat0Hit(true)
          setBurstKey(k => k + 1)
          playSound('correct')
          onSemaReact?.('excited')
        } else {
          onSemaReact?.('happy')
        }

        if (beat === 1) {
          setBeat1Verdict(cur => (cur === 'wrong' ? 'idle' : cur))
          setBeat1Note(null)
        }
      }
      const r = toRad(snapped)
      onPointerAngleChange?.({ x: Math.cos(r), y: -Math.sin(r) })
    },
    [beat, onSemaReact, onPointerAngleChange],
  )

  const angleFromPointer = (clientX: number, clientY: number): { deg: number; far: number } | null => {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    const dx = clientX - rect.left - rect.width / 2
    const dy = clientY - rect.top - rect.height / 2
    const deg = normDeg((Math.atan2(-dy, dx) * 180) / Math.PI)
    const far = Math.hypot(dx, dy) / (rect.width / 2)
    return { deg, far }
  }

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || beat === 2) return
    const info = angleFromPointer(e.clientX, e.clientY)
    if (!info || info.far < 0.08 || info.far > 1.35) return
    draggingRef.current = true
    setPressedId('theta')
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointer events in tests may not have an active pointerId.
    }
    playUnitCircleSound('drag-started')
    applySnappedAngle(info.deg, true)
  }

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return
    const info = angleFromPointer(e.clientX, e.clientY)
    if (!info) return
    applySnappedAngle(info.deg, true)
  }

  const handlePointerEnd = () => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setPressedId(null)
    // Clear elastic pull so useHandlePhysics executes a crisp spring settle onto the snapped stop
    setDragOffset({ dx: 0, dy: 0 })
    playUnitCircleSound('drag-released')
    onPointerAngleChange?.(null)
  }

  const checkBeat1 = useCallback(() => {
    const current = normDeg(angle)
    if (current === 150) {
      setBeat1Verdict('right')
      setBeat1Note('Right. Both 30° and 150° have sine 1/2.')
      setShowHintLine(false)
      setBurstKey(k => k + 1)
      playSound('correct')
      onSemaReact?.('excited')
      return
    }
    setBeat1Verdict('wrong')
    setShowHintLine(true)
    playSound('wrong')
    onSemaReact?.('curious')
    if (current === 30) {
      setBeat1Note('30° is the first one. Look across the dashed line for the other.')
    } else {
      const shownSin = formatTrigReadout(Math.sin(toRad(current)), isSpecialAngle(current))
      setBeat1Note(`Here sine is ${shownSin}. Look where the dashed line meets the circle.`)
    }
  }, [angle, onSemaReact])

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (beat === 2) return
    const stepDir =
      e.key === 'ArrowRight' || e.key === 'ArrowUp'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? -1
          : 0
    if (stepDir !== 0) {
      e.preventDefault()
      applySnappedAngle(angle + stepDir * STEP_DEG, false)
      return
    }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault()
      applySnappedAngle(angle + (e.key === 'PageUp' ? 90 : -90), false)
      return
    }
    if (e.key === 'Home') {
      e.preventDefault()
      applySnappedAngle(0, false)
      return
    }
    if (e.key === 'Enter' && beat === 1 && beat1Verdict !== 'right') {
      e.preventDefault()
      checkBeat1()
    }
  }

  const handleToggleCardFlip = () => {
    manualFlipRef.current = true
    setCardFlipped(prev => !prev)
    playSound('flip')
    onSemaReact?.('excited')
  }

  const ticks = useMemo(() => {
    const out: Array<{
      deg: number
      x1: number
      y1: number
      x2: number
      y2: number
      rimX: number
      rimY: number
      special: boolean
    }> = []
    for (let d = 0; d < 360; d += STEP_DEG) {
      const a = toRad(d)
      const isSpec = isSpecialAngle(d)
      const inner = R - (isSpec ? 7 : 4.5)
      const outer = R + (isSpec ? 7 : 4.5)
      out.push({
        deg: d,
        x1: C + inner * Math.cos(a),
        y1: C - inner * Math.sin(a),
        x2: C + outer * Math.cos(a),
        y2: C - outer * Math.sin(a),
        rimX: C + R * Math.cos(a),
        rimY: C - R * Math.sin(a),
        special: isSpec,
      })
    }
    return out
  }, [])

  const target30X = C + R * Math.cos(toRad(30))
  const target30Y = C - R * Math.sin(toRad(30))
  const hintY = C - R * 0.5
  const arcR = 56
  const arcD = arcPath(visualDeg, arcR)
  const arcFillD = arcD ? `M${C} ${C} L${C + arcR} ${C} ${arcD.slice(arcD.indexOf('A'))} Z` : ''
  const arcLabelRad = toRad(normDeg(visualDeg) / 2)
  const arcLabelX = C + (arcR + 22) * Math.cos(arcLabelRad)
  const arcLabelY = C - (arcR + 22) * Math.sin(arcLabelRad)

  // Subtle dashed 30° preview guide on Beat 0 before the first drag so the goal is obvious
  const guide30ArcD = arcPath(30, arcR)

  const sinText = formatTrigReadout(sinVal, special)
  const cosText = formatTrigReadout(cosVal, special)
  const ariaValueText = `${norm} degrees, sine ${sinText.replace(/−/g, 'minus ')}, cosine ${cosText.replace(/−/g, 'minus ')}`

  const mMetrics = HANDLE_METRICS.regular
  const visSinPx = Math.abs(C - py)
  const visCosPx = Math.abs(cosPx - C)
  const showRightAngleBox = visSinPx > 22 && visCosPx > 22
  const raSignX = cosPx >= C ? -1 : 1
  const raSignY = py <= C ? -1 : 1
  const raSize = 12

  // Inline sine height label beside the vertical orange segment
  const showInlineSin = visSinPx > 34
  const sinMidY = (C + py) / 2
  const sinLabelRight = cosPx >= C
  const sinLabelX = sinLabelRight ? cosPx + 14 : cosPx - 14

  // Hover swell on the handle nucleus & outer membrane when hovering before pressing
  const activeDotR = pressedId ? vis.dotR : isHovered ? Math.max(vis.dotR, mMetrics.dotRadius + 1.8) : vis.dotR
  const activeDiscR = pressedId ? mMetrics.discRadius + 2 : isHovered ? mMetrics.discRadius + 1 : mMetrics.discRadius

  return (
    <div
      className={`sx-uc-stage sx-lesson-graph${beat === 2 ? ' is-card-beat' : ''}`}
      data-testid="onboarding-unit-circle"
      data-beat={beat}
      data-no-swipe="true"
    >
      <AnimatePresence mode="wait" initial={false}>
        {beat < 2 ? (
          <m.div
            key="unit-circle-interactive"
            className="sx-uc-layout"
            initial={reduced ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
            transition={{ duration: reduced ? 0.08 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Left / Center Stage: Big LessonGraph-native Unit Circle */}
            <div className="sx-uc-graph-col">
              <div className="sx-uc-prompt-row" role="status" aria-live="polite">
                {beat === 0 ? (
                  beat0Hit ? (
                    <span className="sx-uc-goal-chip is-right" data-testid="uc-goal-hit">
                      <Check size={16} strokeWidth={2.8} aria-hidden="true" />
                      Exact · sin 30° = 1/2
                    </span>
                  ) : null
                ) : beat1Verdict === 'right' ? (
                  <span className="sx-uc-goal-chip is-right" data-testid="uc-beat1-solved">
                    <Check size={16} strokeWidth={2.8} aria-hidden="true" />
                    Exact · sin 150° = 1/2
                  </span>
                ) : (
                  <span className="sx-uc-goal-chip" data-testid="uc-beat1-prompt">
                    Where else is sine 1/2?
                  </span>
                )}
              </div>

              <div
                className={`sx-uc-circle-wrap${pressedId ? ' is-dragging' : ''}`}
                role="slider"
                tabIndex={0}
                aria-label="Unit circle angle"
                aria-valuemin={0}
                aria-valuemax={345}
                aria-valuenow={norm}
                aria-valuetext={ariaValueText}
                data-testid="uc-slider"
                onKeyDown={handleKeyDown}
              >
                <svg
                  ref={svgRef}
                  className={`sx-uc-svg bg-graph-svg${pressedId ? ' is-dragging' : ''}`}
                  viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                >
                  <defs>
                    <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#000000" stopOpacity="0.24" />
                      <stop offset="56%" stopColor="#000000" stopOpacity="0.11" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* 1. LessonGraph Grid Lines & Axes (exact AxesLayer tokens & arrowheads) */}
                  <g className="bg-axes-layer" aria-hidden="true">
                    {/* Gridlines at -1, -0.5, 0.5, 1 */}
                    <g className="bg-grid-lines">
                      {GRID_TICKS.map(v => {
                        const gx = UNIT_CIRCLE_VP.toPxX(v)
                        const gy = UNIT_CIRCLE_VP.toPxY(v)
                        return (
                          <g key={`grid-${v}`}>
                            <line
                              x1={gx}
                              y1={PLOT_MIN}
                              x2={gx}
                              y2={PLOT_MAX}
                              className="bg-grid-line"
                              strokeWidth={STROKE.grid}
                              strokeLinecap="round"
                            />
                            <line
                              x1={PLOT_MIN}
                              y1={gy}
                              x2={PLOT_MAX}
                              y2={gy}
                              className="bg-grid-line"
                              strokeWidth={STROKE.grid}
                              strokeLinecap="round"
                            />
                          </g>
                        )
                      })}
                    </g>

                    {/* X Axis + cross-ticks + LessonGraph arrowhead */}
                    <g>
                      {GRID_TICKS.map(v => {
                        const gx = UNIT_CIRCLE_VP.toPxX(v)
                        return (
                          <line
                            key={`xt-${v}`}
                            x1={gx}
                            y1={C - STROKE.tickHalf}
                            x2={gx}
                            y2={C + STROKE.tickHalf}
                            className="bg-axis-stroke"
                            strokeWidth={STROKE.axis}
                            strokeLinecap="round"
                          />
                        )
                      })}
                      <line
                        x1={PLOT_MIN}
                        y1={C}
                        x2={PLOT_MAX}
                        y2={C}
                        className="bg-axis-stroke"
                        strokeWidth={STROKE.axis}
                        strokeLinecap="round"
                      />
                      <g transform={`translate(${PLOT_MAX + 10.25} ${C}) rotate(90) translate(-6 0)`}>
                        <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                          <path d={ARROWHEAD_PATH} className="bg-axis-fill" />
                        </svg>
                      </g>
                      <text
                        x={PLOT_MAX + 10}
                        y={C + 14}
                        textAnchor="end"
                        dominantBaseline="hanging"
                        className="bg-axis-name"
                      >
                        x
                      </text>
                    </g>

                    {/* Y Axis + cross-ticks + LessonGraph arrowhead */}
                    <g>
                      {GRID_TICKS.map(v => {
                        const gy = UNIT_CIRCLE_VP.toPxY(v)
                        return (
                          <line
                            key={`yt-${v}`}
                            x1={C - STROKE.tickHalf}
                            y1={gy}
                            x2={C + STROKE.tickHalf}
                            y2={gy}
                            className="bg-axis-stroke"
                            strokeWidth={STROKE.axis}
                            strokeLinecap="round"
                          />
                        )
                      })}
                      <line
                        x1={C}
                        y1={PLOT_MAX}
                        x2={C}
                        y2={PLOT_MIN}
                        className="bg-axis-stroke"
                        strokeWidth={STROKE.axis}
                        strokeLinecap="round"
                      />
                      <g transform={`translate(${C} ${PLOT_MIN - 10}) translate(-6 0)`}>
                        <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                          <path d={ARROWHEAD_PATH} className="bg-axis-fill" />
                        </svg>
                      </g>
                      <text
                        x={C - 13}
                        y={PLOT_MIN - 10}
                        textAnchor="end"
                        dominantBaseline="hanging"
                        className="bg-axis-name"
                      >
                        y
                      </text>
                    </g>

                    {/* Crisp axis numbers with surface halo (offset slightly clear of the unit circle rim) */}
                    <g className="bg-tick-labels">
                      {GRID_TICKS.map(v => {
                        const label = v < 0 ? `−${Math.abs(v)}` : String(v)
                        const isRim = Math.abs(v) === 1
                        const xNumX = UNIT_CIRCLE_VP.toPxX(v) + (isRim ? (v > 0 ? 12 : -12) : 0)
                        const yNumY = UNIT_CIRCLE_VP.toPxY(v) + (isRim ? (v > 0 ? -11 : 12) : 0)
                        return (
                          <g key={`lbl-${v}`}>
                            <text
                              x={xNumX}
                              y={C + 18}
                              textAnchor="middle"
                              dominantBaseline="central"
                              className="bg-tick-num"
                            >
                              {label}
                            </text>
                            <text
                              x={C - 13}
                              y={yNumY}
                              textAnchor="end"
                              dominantBaseline="central"
                              className="bg-tick-num"
                            >
                              {label}
                            </text>
                          </g>
                        )
                      })}
                    </g>
                  </g>

                  {/* 2. 15-degree rim ticks & live snap lattice dots while dragging */}
                  <g aria-hidden="true">
                    {ticks.map(t => (
                      <line
                        key={t.deg}
                        className={`sx-uc-tick${t.special ? ' is-special' : ''}`}
                        x1={t.x1}
                        y1={t.y1}
                        x2={t.x2}
                        y2={t.y2}
                      />
                    ))}
                  </g>

                  {/* Unit circle rim */}
                  <circle className="sx-uc-rim" cx={C} cy={C} r={R} />

                  {/* Live LessonGraph snap dots appear on the rim while dragging */}
                  {pressedId !== null && (
                    <g className="bg-snap-lattice" aria-hidden="true">
                      {ticks.map(t => {
                        const isTarget = t.deg === norm
                        return (
                          <circle
                            key={`snap-${t.deg}`}
                            cx={t.rimX}
                            cy={t.rimY}
                            r={isTarget ? 4.4 : t.special ? 3.1 : 2.1}
                            className={isTarget ? 'bg-snap-dot is-target' : 'bg-snap-dot'}
                          />
                        )
                      })}
                    </g>
                  )}

                  {/* 3. Beat 0 initial 30° target cue + gentle ghost height/arc guide before first move */}
                  {beat === 0 && !beat0Hit && (
                    <g aria-hidden="true">
                      {norm === 0 && (
                        <>
                          <path className="sx-uc-guide-arc" d={guide30ArcD} />
                          <line
                            className="sx-uc-guide-sin"
                            x1={target30X}
                            y1={C}
                            x2={target30X}
                            y2={target30Y}
                          />
                        </>
                      )}
                      <circle className="sx-uc-target-halo" cx={target30X} cy={target30Y} r="17" />
                      <circle className="sx-uc-target-dot" cx={target30X} cy={target30Y} r="5.5" />
                      <text className="sx-uc-target-label bg-label-text" x={target30X + 20} y={target30Y - 8}>
                        30°
                      </text>
                    </g>
                  )}

                  {/* Beat 1 pinned 30° mark */}
                  {beat === 1 && (
                    <g aria-hidden="true">
                      <line className="sx-uc-pinned-sin" x1={target30X} y1={C} x2={target30X} y2={target30Y} />
                      <circle className="sx-uc-pinned-dot" cx={target30X} cy={target30Y} r="7.5" />
                      <text className="sx-uc-pinned-label bg-label-text" x={target30X + 16} y={target30Y - 8}>
                        30°
                      </text>
                    </g>
                  )}

                  {/* Dashed hint line at sine = 1/2 after a wrong try on Beat 1 */}
                  {beat === 1 && (
                    <g className={`sx-uc-hint-group${showHintLine ? ' is-shown' : ''}`} aria-hidden="true">
                      <line
                        className="sx-uc-hint-line"
                        x1={PLOT_MIN + 6}
                        y1={hintY}
                        x2={PLOT_MAX - 6}
                        y2={hintY}
                      />
                      <text className="sx-uc-hint-label bg-label-text" x={C + R - 6} y={hintY - 10} textAnchor="end">
                        sine = 1/2
                      </text>
                    </g>
                  )}

                  {/* 4. Live Teaching Geometry: Right Triangle, Vivid Angle Arc, Cosine Base, Orange Sine Height */}
                  {visSinPx > 2 && visCosPx > 2 && (
                    <polygon
                      className="sx-uc-tri-fill"
                      points={`${C},${C} ${cosPx},${C} ${px},${py}`}
                      aria-hidden="true"
                    />
                  )}

                  {/* Vivid Angle Sector & Arc */}
                  {arcFillD && <path className="sx-uc-arc-fill" d={arcFillD} aria-hidden="true" />}
                  {arcD && <path className="sx-uc-arc" d={arcD} aria-hidden="true" />}
                  {norm !== 0 && (
                    <text
                      className="sx-uc-arc-label bg-label-text"
                      x={arcLabelX}
                      y={arcLabelY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      aria-hidden="true"
                    >
                      {norm}°
                    </text>
                  )}

                  {/* Right-angle square corner at (cos, 0) */}
                  {showRightAngleBox && (
                    <path
                      className="sx-uc-right-angle"
                      d={`M${cosPx + raSignX * raSize} ${C} L${cosPx + raSignX * raSize} ${C + raSignY * raSize} L${cosPx} ${C + raSignY * raSize}`}
                      aria-hidden="true"
                    />
                  )}

                  {/* Horizontal projection from handle to y-axis so sine = vertical height is unmistakable */}
                  {visSinPx > 6 && (
                    <g aria-hidden="true">
                      <line className="sx-uc-sin-proj" x1={C} y1={py} x2={px} y2={py} />
                      <circle className="sx-uc-sin-axis-dot" cx={C} cy={py} r="4.8" />
                    </g>
                  )}

                  {/* Teal cosine leg (x) */}
                  <line className="sx-uc-leg-cos" x1={C} y1={C} x2={cosPx} y2={C} />

                  {/* Prominent Orange sine height segment (glow underlay + bold vertical bar) */}
                  {visSinPx > 1 && (
                    <g aria-hidden="true">
                      <line className="sx-uc-leg-sin-glow" x1={cosPx} y1={C} x2={cosPx} y2={py} />
                      <line className="sx-uc-leg-sin" x1={cosPx} y1={C} x2={cosPx} y2={py} />
                    </g>
                  )}

                  {/* Live inline sine label right beside the orange height segment */}
                  {showInlineSin && (
                    <text
                      className="sx-uc-inline-sin bg-label-text"
                      x={sinLabelX}
                      y={sinMidY}
                      textAnchor={sinLabelRight ? 'start' : 'end'}
                      dominantBaseline="central"
                      aria-hidden="true"
                    >
                      sin {sinText}
                    </text>
                  )}

                  {/* Radius line + origin anchor */}
                  <line className="sx-uc-radius" x1={C} y1={C} x2={px} y2={py} />
                  <circle className="sx-uc-origin-dot" cx={C} cy={C} r="4" aria-hidden="true" />

                  {/* 5. Owner's LessonGraph Handle (HANDLE_METRICS + useHandlePhysics spring nucleus) */}
                  <g
                    className="sx-uc-handle-group"
                    onPointerEnter={() => setIsHovered(true)}
                    onPointerLeave={() => setIsHovered(false)}
                  >
                    {/* Soft pulse ring before first interaction */}
                    {!hasInteracted && !reduced && (
                      <circle className="sx-uc-intro-pulse" cx={px} cy={py} r={mMetrics.discRadius} />
                    )}
                    {/* Celebration burst ring on right answer */}
                    {burstKey > 0 && !reduced && (
                      <circle key={burstKey} className="sx-uc-burst-ring" cx={px} cy={py} r={mMetrics.discRadius} />
                    )}
                    {/* Soft radial shadow matching HandlesLayer */}
                    <circle cx={px} cy={py + 0.75} r={mMetrics.shadowRadius} fill={`url(#${shadowId})`} />
                    {/* White/surface membrane disc matching HandlesLayer */}
                    <circle cx={px} cy={py} r={activeDiscR} className="bg-drag-disc" />
                    {/* Spring-animated inner cobalt nucleus (grows 3x under pointer) */}
                    <circle cx={px} cy={py} r={activeDotR} fill="var(--bg-blue)" />
                    {/* Generous invisible hit area */}
                    <circle cx={px} cy={py} r={mMetrics.hitRadius + 8} fill="transparent" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Right Column on Desktop (Header + Live Readouts + Beat 1 Check) */}
            <div className="sx-uc-side-col">
              {headerSlot && <div className="sx-uc-header-slot">{headerSlot}</div>}

              <div className="sx-uc-readout-panel">
                <div className="sx-uc-angle-row">
                  <span className="sx-uc-angle-num" data-testid="uc-angle-value">
                    {norm}°
                  </span>
                  <span className={`sx-uc-exact-badge${special ? ' is-on' : ''}`}>Exact</span>
                </div>

                <dl className="sx-uc-reads">
                  <dt className="is-sin">
                    <span className="sx-uc-swatch is-sin" aria-hidden="true" />
                    sin
                  </dt>
                  <dd className="is-sin" data-testid="uc-sin-value">
                    {sinText}
                  </dd>
                  <dt className="is-cos">
                    <span className="sx-uc-swatch is-cos" aria-hidden="true" />
                    cos
                  </dt>
                  <dd className="is-cos" data-testid="uc-cos-value">
                    {cosText}
                  </dd>
                </dl>

                {beat === 1 && (
                  <div className="sx-uc-check-area">
                    {beat1Verdict !== 'right' && (
                      <Key
                        size="small"
                        width="words"
                        data-testid="uc-beat1-check"
                        onClick={checkBeat1}
                      >
                        {beat1Verdict === 'wrong' ? 'Try Again' : 'Check'}
                      </Key>
                    )}
                    {beat1Note && (
                      <p
                        className={`sx-uc-check-note${beat1Verdict === 'right' ? ' is-right' : ' is-wrong'}`}
                        role="status"
                        data-testid="uc-beat1-note"
                      >
                        {beat1Note}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </m.div>
        ) : (
          <m.div
            key="unit-circle-card"
            className="sx-uc-card-layout"
            data-testid="onboarding-unit-circle-card"
            initial={reduced ? false : { opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            transition={{ duration: reduced ? 0.08 : 0.34, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="sx-uc-card-reveal">
              <div className="sx-uc-card-frame">
                <HoloCard
                  scene="unit-circle"
                  title="The Unit Circle"
                  subject="Math"
                  facts={UNIT_CIRCLE_CARD_FACTS}
                  earnedDate="Earned Today"
                  classLabel="Math"
                  official={{ kind: 'syntax', label: 'Official Syntax Lessons' }}
                  foil={false}
                  unlocked={true}
                  hue="blue"
                  dark={dark}
                  flipped={cardFlipped}
                  staticOnly={reduced}
                  onClick={handleToggleCardFlip}
                />
              </div>

              <Key
                tone="quiet"
                size="small"
                width="words"
                data-testid="onboarding-card-flip"
                onClick={handleToggleCardFlip}
              >
                <RotateCw size={15} strokeWidth={2.2} aria-hidden="true" />
                {cardFlipped ? 'Show Front' : 'Flip Card'}
              </Key>
            </div>

            {headerSlot && <div className="sx-uc-card-header-slot">{headerSlot}</div>}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
