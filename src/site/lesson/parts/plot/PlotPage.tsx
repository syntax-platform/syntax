// A plot the learner changes: sliders under it, points to drag on it, curves that follow. The page's
// data and its goal come from the course core (kinds/plot.ts); this file only draws and handles hands.
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { curvesAt, plotInput, startValues, type PlotInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { useDrag } from '../core/drag'
import { Rich } from '../core/Rich'
import './plot.css'

const W = 480
const H = 360
const PAD = 28
/** The left margin is wider, so the numbers up the side sit beside the axis and not on it. */
const LEFT = 56

/** The page's input, or null when it is not a plot the core accepts. */
export function readPlot(raw: unknown): PlotInput | null {
  const parsed = plotInput.safeParse(raw)
  return parsed.success ? parsed.data : null
}

/** Grid spacing that gives about 10 lines across a range. */
function tickStep(span: number): number {
  const raw = span / 10
  const power = 10 ** Math.floor(Math.log10(raw))
  for (const step of [1, 2, 5, 10]) if (raw <= step * power) return step * power
  return 10 * power
}

function snapTo(value: number, step: number): number {
  return Math.round(Math.round(value / step) * step * 1e9) / 1e9
}

function format(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100).replace('-', '−')
}

export function PlotPage({ raw, context }: { raw: unknown; context: PageContext }) {
  const input = useMemo(() => readPlot(raw), [raw])
  if (!input) {
    return (
      <p className="sx-page-note" role="status">
        This plot could not be drawn. Continue to the next page.
      </p>
    )
  }
  return <Plot input={input} context={context} />
}

function Plot({ input, context }: { input: PlotInput; context: PageContext }) {
  const { answer, setAnswer } = context
  const start = useMemo(() => startValues(input), [input])
  const revealed = answer.evaluation === 'revealed'
  // After a miss the next move is the next try, like every other question.
  const locked = answer.evaluation === 'correct' || revealed
  const values = (answer.value as Record<string, number> | undefined) ?? start
  const svgRef = useRef<SVGSVGElement>(null)
  const clip = useId()
  const [dragging, setDragging] = useState<string | null>(null)
  const drag = useDrag()
  const latest = useRef(values)
  latest.current = values

  const sx = (x: number) => LEFT + ((x - input.x.min) / (input.x.max - input.x.min)) * (W - LEFT - PAD)
  const sy = (y: number) => H - PAD - ((y - input.y.min) / (input.y.max - input.y.min)) * (H - 2 * PAD)

  const set = (key: string, value: number) => {
    if (locked) return
    setAnswer({ value: { ...values, [key]: value }, evaluation: 'unsubmitted' })
  }

  const curves = curvesAt(input, values)
  const paths = input.curves.map(curve => {
    const fn = curves[curve.name]
    if (!fn) return ''
    const span = input.y.max - input.y.min
    let d = ''
    let pen = false
    let last = NaN
    for (let i = 0; i <= 240; i += 1) {
      const x = input.x.min + ((input.x.max - input.x.min) * i) / 240
      const y = fn(x)
      // A jump bigger than the plot (1/x near 0) lifts the pen instead of drawing a wall.
      if (!Number.isFinite(y) || Math.abs(y) > span * 50 || (pen && Math.abs(y - last) > span * 2)) {
        pen = false
        last = y
        continue
      }
      d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`
      pen = true
      last = y
    }
    return d
  })

  const xStep = tickStep(input.x.max - input.x.min)
  const yStep = tickStep(input.y.max - input.y.min)
  const xs: number[] = []
  for (let x = Math.ceil(input.x.min / xStep) * xStep; x <= input.x.max + 1e-9; x += xStep) xs.push(snapTo(x, xStep))
  const ys: number[] = []
  for (let y = Math.ceil(input.y.min / yStep) * yStep; y <= input.y.max + 1e-9; y += yStep) ys.push(snapTo(y, yStep))

  const toPlot = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return null
    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    return {
      x: input.x.min + ((point.x - LEFT) / (W - LEFT - PAD)) * (input.x.max - input.x.min),
      y: input.y.min + ((H - PAD - point.y) / (H - 2 * PAD)) * (input.y.max - input.y.min),
    }
  }

  const movePoint = (name: string, x: number | null, y: number | null) => {
    const point = input.points.find(item => item.name === name)
    if (!point || point.drag === 'none' || locked) return
    const now = latest.current
    const next = { ...now }
    const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
    if (x !== null && (point.drag === 'both' || point.drag === 'x')) next[`${name}.x`] = clamp(snapTo(x, point.step), input.x.min, input.x.max)
    if (y !== null && (point.drag === 'both' || point.drag === 'y')) next[`${name}.y`] = clamp(snapTo(y, point.step), input.y.min, input.y.max)
    if (next[`${name}.x`] === now[`${name}.x`] && next[`${name}.y`] === now[`${name}.y`]) return
    setAnswer({ value: next, evaluation: 'unsubmitted' })
  }

  const onPointKey = (name: string, step: number) => (event: KeyboardEvent<SVGGElement>) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    movePoint(name, values[`${name}.x`]! + move[0] * step, values[`${name}.y`]! + move[1] * step)
  }

  const mark = answer.evaluation === 'correct' ? 'right' : revealed ? 'shown' : answer.evaluation === 'incorrect-retry' ? 'wrong' : undefined

  return (
    <div className="sx-plot" data-testid="page-plot" data-mark={mark}>
      <p className="sx-page-prompt"><Rich text={input.prompt} /></p>
      <div className="sx-plot-frame">
      {input.y.label ? <p className="sx-plot-axis" data-axis="y"><span aria-hidden="true">↑</span> {input.y.label}</p> : null}
      <svg
        ref={svgRef}
        className="sx-plot-canvas"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${input.prompt} ${input.x.label ? `Across: ${input.x.label}. ` : ''}${input.y.label ? `Up: ${input.y.label}. ` : ''}${input.curves.map(curve => curve.label ?? curve.formula).join(', ')}`}
      >
        <g className="sx-plot-grid">
          {xs.map(x => (
            <line key={`x${x}`} x1={sx(x)} x2={sx(x)} y1={PAD} y2={H - PAD} data-axis={x === 0 ? '' : undefined} />
          ))}
          {ys.map(y => (
            <line key={`y${y}`} x1={LEFT} x2={W - PAD} y1={sy(y)} y2={sy(y)} data-axis={y === 0 ? '' : undefined} />
          ))}
        </g>
        <g className="sx-plot-ticks" aria-hidden="true">
          {xs.filter(x => x !== 0).map(x => (
            <text key={`tx${x}`} x={sx(x)} y={Math.min(H - PAD + 16, Math.max(PAD + 14, sy(0) + 16))} textAnchor="middle">
              {format(x)}
            </text>
          ))}
          {ys.filter(y => y !== 0).map(y => (
            <text key={`ty${y}`} x={Math.min(W - PAD - 4, Math.max(LEFT - 7, sx(0) - 7))} y={sy(y) + 4} textAnchor="end">
              {format(y)}
            </text>
          ))}
        </g>
        {/* A steep curve stops at the plot's edge instead of running over the margins. */}
        <clipPath id={clip}>
          <rect x={LEFT} y={PAD} width={W - LEFT - PAD} height={H - 2 * PAD} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          {paths.map((d, i) => (
            <path key={input.curves[i]!.name} className="sx-plot-curve" data-index={i} d={d} />
          ))}
        </g>
        {input.points.map(point => {
          const x = values[`${point.name}.x`]!
          const y = values[`${point.name}.y`]!
          const movable = point.drag !== 'none' && !locked
          return (
            <g
              key={point.name}
              className="sx-plot-point"
              data-movable={movable ? '' : undefined}
              data-dragging={dragging === point.name ? '' : undefined}
              transform={`translate(${sx(x)} ${sy(y)})`}
              tabIndex={movable ? 0 : undefined}
              role={movable ? 'slider' : undefined}
              aria-label={movable ? `Point ${point.label ?? point.name}, at ${format(x)}, ${format(y)}. Arrow keys move it.` : undefined}
              aria-valuetext={movable ? `${format(x)}, ${format(y)}` : undefined}
              onKeyDown={movable ? onPointKey(point.name, point.step) : undefined}
              onPointerDown={event => {
                if (!movable) return
                // It keeps the distance between the finger and its middle, so taking hold never moves it.
                let off = { x: 0, y: 0 }
                drag(event, {
                  lift(px, py) {
                    const at = toPlot(px, py)
                    if (at) off = { x: x - at.x, y: y - at.y }
                    setDragging(point.name)
                  },
                  move(px, py) {
                    const at = toPlot(px, py)
                    if (at) movePoint(point.name, at.x + off.x, at.y + off.y)
                  },
                  end() { setDragging(null) },
                })
              }}
            >
              {movable ? <circle className="sx-plot-reach" r={22} /> : null}
              <circle className="sx-plot-dot" r={movable ? 9 : 6} />
              <text className="sx-plot-label" x={12} y={-12}>
                {point.label ?? point.name}
              </text>
            </g>
          )
        })}
      </svg>
      {input.x.label ? <p className="sx-plot-axis" data-axis="x">{input.x.label} <span aria-hidden="true">→</span></p> : null}
      </div>
      {input.curves.some(curve => curve.label) ? (
        <ul className="sx-plot-legend" aria-label="Curves">
          {input.curves.map((curve, i) =>
            curve.label ? (
              <li key={curve.name} data-index={i}>
                {curve.label}
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {input.sliders.length > 0 ? (
        <div className="sx-plot-sliders">
          {input.sliders.map(slider => (
            <label key={slider.name} className="sx-plot-slider">
              <span className="sx-plot-slider-name">{slider.label}</span>
              <input
                type="range"
                min={slider.min}
                max={slider.max}
                step={slider.step}
                value={values[slider.name]}
                disabled={locked}
                onChange={event => set(slider.name, snapTo(Number(event.target.value), slider.step))}
              />
              <output className="sx-plot-slider-value">{format(values[slider.name]!)}</output>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  )
}
