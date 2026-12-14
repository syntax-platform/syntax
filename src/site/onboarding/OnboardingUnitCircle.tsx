import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { Check, RotateCw } from 'lucide-react'
import { playSound } from '../core/sound'
import { useColorMode } from '../core/theme/colorMode'
import type { GraphSoundCue } from '../lesson/graph/LessonGraph'
import type { DraggablePointSpec, Viewport } from '../lesson/graph/math'
import { HANDLE_METRICS } from '../lesson/graph/tokens'
import { useHandlePhysics } from '../lesson/graph/useHandlePhysics'
import { readSoundPreference } from '../settings/settingsModel'
import { Key } from '../ui/key'
import { HoloCard } from '../v3/pixelCards/HoloCard'
import '../lesson/graph/lessonGraph.css'

export type WelcomeBeat = 0 | 1 | 2

export interface OnboardingUnitCircleProps {
  beat: WelcomeBeat
  reduced: boolean
  onBeatStatusChange?: (status: { beat0Hit: boolean; beat1Solved: boolean }) => void
  onSemaReact?: (mood: 'happy' | 'curious' | 'excited') => void
  onPointerAngleChange?: (point: { x: number; y: number } | null) => void
}

const C = 180
const R = 124
const STEP_DEG = 15

const UNIT_CIRCLE_VP: Viewport = {
  width: 360,
  height: 360,
  padLeft: 20,
  padRight: 20,
  padTop: 20,
  padBottom: 20,
  plotX: 20,
  plotY: 20,
  plotW: 320,
  plotH: 320,
  scale: R,
  bounds: { xMin: -1.45, xMax: 1.45, yMin: -1.45, yMax: 1.45 },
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

function arcPath(deg: number): string {
  const a = normDeg(deg)
  if (a < 0.5) return ''
  const r = 34
  const x = C + r * Math.cos(toRad(a))
  const y = C - r * Math.sin(toRad(a))
  const large = a > 180 ? 1 : 0
  return `M${C + r} ${C} A${r} ${r} 0 ${large} 0 ${x.toFixed(2)} ${y.toFixed(2)}`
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
    playTone(660, 0.04, 0.022)
    return
  }
  if (cue === 'drag-released') {
    playTone(520, 0.05, 0.018)
    return
  }
  if (special) {
    playTone(1320, 0.09, 0.04)
    playTone(1980, 0.07, 0.016, 0.015)
  } else {
    playTone(880, 0.035, 0.022)
  }
}

/**
 * Single persistent Unit Circle stage for Onboarding Welcome (AGREED.md R5):
 * - Beat 0: Drag to 30° (Exact on hit, built on LessonGraph physics & sounds)
 * - Beat 1: Find the Other One (150°, where sine is also 1/2, with Check & dashed hint line)
 * - Beat 2: Earn the Card (transforms into the two-sided Unit Circle HoloCard and flips once)
 */
export function OnboardingUnitCircle({
  beat,
  reduced,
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
  const [beat0Hit, setBeat0Hit] = useState(false)
  const [beat1Verdict, setBeat1Verdict] = useState<'idle' | 'wrong' | 'right'>('idle')
  const [beat1Note, setBeat1Note] = useState<string | null>(null)
  const [showHintLine, setShowHintLine] = useState(false)
  const [burstKey, setBurstKey] = useState(0)

  // Beat 2 card flip state: auto-flips once to show the true back, then returns front up
  const [cardFlipped, setCardFlipped] = useState(false)
  const manualFlipRef = useRef(false)

  // Prepare angle and feedback cleanly when beat changes while keeping the SAME circle mounted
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
      }, 480)
      const flipToFront = window.setTimeout(() => {
        if (manualFlipRef.current) return
        setCardFlipped(false)
        playSound('flip')
      }, 2400)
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
    { dx: 0, dy: 0 },
    false,
    false,
  )

  const vis = visualHandles.theta ?? {
    id: 'theta',
    x: UNIT_CIRCLE_VP.toPxX(Math.cos(rad)),
    y: UNIT_CIRCLE_VP.toPxY(Math.sin(rad)),
    dotR: HANDLE_METRICS.regular.dotRadius,
  }

  // Keep the rendered point cleanly on the circle rim while tracking the spring handle
  const vx = vis.x - C
  const vy = C - vis.y
  const vLen = Math.hypot(vx, vy)
  const visualDeg = vLen > 1 ? normDeg((Math.atan2(vy, vx) * 180) / Math.PI) : norm
  const px = C + R * Math.cos(toRad(visualDeg))
  const py = C - R * Math.sin(toRad(visualDeg))
  const cosPx = px

  const applySnappedAngle = useCallback(
    (rawDeg: number) => {
      const snapped = normDeg(Math.round(rawDeg / STEP_DEG) * STEP_DEG)
      setHasInteracted(true)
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
    if (!info || info.far < 0.1 || info.far > 1.3) return
    draggingRef.current = true
    setPressedId('theta')
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointer events in tests may not have an active pointerId.
    }
    playUnitCircleSound('drag-started')
    applySnappedAngle(info.deg)
  }

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return
    const info = angleFromPointer(e.clientX, e.clientY)
    if (!info) return
    applySnappedAngle(info.deg)
  }

  const handlePointerEnd = () => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setPressedId(null)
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
      applySnappedAngle(angle + stepDir * STEP_DEG)
      return
    }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault()
      applySnappedAngle(angle + (e.key === 'PageUp' ? 90 : -90))
      return
    }
    if (e.key === 'Home') {
      e.preventDefault()
      applySnappedAngle(0)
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
    const out: Array<{ deg: number; x1: number; y1: number; x2: number; y2: number; special: boolean }> = []
    for (let d = 0; d < 360; d += STEP_DEG) {
      const a = toRad(d)
      const isSpec = isSpecialAngle(d)
      const inner = R - (isSpec ? 6 : 4)
      const outer = R + (isSpec ? 6 : 4)
      out.push({
        deg: d,
        x1: C + inner * Math.cos(a),
        y1: C - inner * Math.sin(a),
        x2: C + outer * Math.cos(a),
        y2: C - outer * Math.sin(a),
        special: isSpec,
      })
    }
    return out
  }, [])

  const target30X = C + R * Math.cos(toRad(30))
  const target30Y = C - R * Math.sin(toRad(30))
  const hintY = C - R * 0.5
  const arcD = arcPath(visualDeg)
  const arcFillD = arcD ? `M${C} ${C} L${C + 34} ${C} ${arcD.slice(arcD.indexOf('A'))} Z` : ''
  const arcLabelRad = toRad(normDeg(visualDeg) / 2)
  const arcLabelX = C + 48 * Math.cos(arcLabelRad) - 5
  const arcLabelY = C - 48 * Math.sin(arcLabelRad) + 4

  const sinText = formatTrigReadout(sinVal, special)
  const cosText = formatTrigReadout(cosVal, special)
  const ariaValueText = `${norm} degrees, sine ${sinText.replace(/−/g, 'minus ')}, cosine ${cosText.replace(/−/g, 'minus ')}`

  const mMetrics = HANDLE_METRICS.regular

  return (
    <div className="sx-uc-stage sx-lesson-graph" data-testid="onboarding-unit-circle" data-beat={beat} data-no-swipe="true">
      <AnimatePresence mode="wait" initial={false}>
        {beat < 2 ? (
          <m.div
            key="unit-circle-interactive"
            className="sx-uc-interactive"
            initial={reduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
            transition={{ duration: reduced ? 0.08 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Beat prompt chip right above the circle (never duplicates the h1 heading) */}
            <div className="sx-uc-prompt-row" role="status" aria-live="polite">
              {beat === 0 ? (
                beat0Hit ? (
                  <span className="sx-uc-goal-chip is-right" data-testid="uc-goal-hit">
                    <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                    Exact · sin 30° = 1/2
                  </span>
                ) : null
              ) : beat1Verdict === 'right' ? (
                <span className="sx-uc-goal-chip is-right" data-testid="uc-beat1-solved">
                  <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                  Exact · sin 150° = 1/2
                </span>
              ) : (
                <span className="sx-uc-goal-chip" data-testid="uc-beat1-prompt">
                  Where else is sine 1/2?
                </span>
              )}
            </div>

            <div className="sx-uc-body">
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
                  className="sx-uc-svg"
                  viewBox="0 0 360 360"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                >
                  <defs>
                    <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#000000" stopOpacity="0.22" />
                      <stop offset="56%" stopColor="#000000" stopOpacity="0.1" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* Coordinate axes */}
                  <line className="sx-uc-axis" x1="22" y1={C} x2="338" y2={C} />
                  <line className="sx-uc-axis" x1={C} y1="22" x2={C} y2="338" />

                  {/* 15-degree rim ticks, bold on special angles */}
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

                  {/* Target 30° cue on Beat 0 (before hit) or pinned 30° mark on Beat 1 */}
                  {beat === 0 && !beat0Hit && (
                    <g aria-hidden="true">
                      <circle className="sx-uc-target-halo" cx={target30X} cy={target30Y} r="13" />
                      <circle className="sx-uc-target-dot" cx={target30X} cy={target30Y} r="4.5" />
                      <text className="sx-uc-target-label" x={target30X + 16} y={target30Y - 6}>
                        30°
                      </text>
                    </g>
                  )}

                  {beat === 1 && (
                    <g aria-hidden="true">
                      <circle className="sx-uc-pinned-dot" cx={target30X} cy={target30Y} r="7" />
                      <text className="sx-uc-pinned-label" x={target30X + 14} y={target30Y - 6}>
                        30°
                      </text>
                    </g>
                  )}

                  {/* Dashed hint line at sine = 1/2 after a wrong try on Beat 1 */}
                  {beat === 1 && (
                    <g className={`sx-uc-hint-group${showHintLine ? ' is-shown' : ''}`} aria-hidden="true">
                      <line
                        className="sx-uc-hint-line"
                        x1={C - R - 16}
                        y1={hintY}
                        x2={C + R + 16}
                        y2={hintY}
                      />
                      <text className="sx-uc-hint-label" x={C + R - 4} y={hintY - 8} textAnchor="end">
                        sine = 1/2
                      </text>
                    </g>
                  )}

                  {/* Angle sector arc */}
                  {arcFillD && <path className="sx-uc-arc-fill" d={arcFillD} />}
                  {arcD && <path className="sx-uc-arc" d={arcD} />}
                  {norm !== 0 && (
                    <text className="sx-uc-arc-label" x={arcLabelX} y={arcLabelY}>
                      θ
                    </text>
                  )}

                  {/* Teal cosine leg (x) & Orange sine leg (y) */}
                  <line className="sx-uc-leg-cos" x1={C} y1={C} x2={cosPx} y2={C} />
                  <line className="sx-uc-leg-sin" x1={cosPx} y1={C} x2={cosPx} y2={py} />

                  {/* Radius line */}
                  <line className="sx-uc-radius" x1={C} y1={C} x2={px} y2={py} />

                  {/* Owner's LessonGraph Handle (HANDLE_METRICS + useHandlePhysics spring nucleus) */}
                  <g className="sx-uc-handle-group">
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
                    {/* White membrane disc matching HandlesLayer */}
                    <circle cx={px} cy={py} r={mMetrics.discRadius} className="bg-drag-disc" />
                    {/* Spring-animated inner cobalt nucleus */}
                    <circle cx={px} cy={py} r={vis.dotR} fill="var(--bg-blue)" />
                  </g>
                </svg>
              </div>

              {/* Live Readouts + Beat 1 Check control */}
              <div className="sx-uc-readout-panel">
                <div className="sx-uc-angle-row">
                  <span className="sx-uc-angle-num" data-testid="uc-angle-value">
                    {norm}°
                  </span>
                  <span className={`sx-uc-exact-badge${special ? ' is-on' : ''}`}>Exact</span>
                </div>

                <dl className="sx-uc-reads">
                  <dt className="is-sin">sin</dt>
                  <dd className="is-sin" data-testid="uc-sin-value">
                    {sinText}
                  </dd>
                  <dt className="is-cos">cos</dt>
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
            className="sx-uc-card-reveal"
            data-testid="onboarding-unit-circle-card"
            initial={reduced ? false : { opacity: 0, scale: 0.86, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            transition={{ duration: reduced ? 0.08 : 0.34, ease: [0.22, 1, 0.36, 1] }}
          >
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
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
