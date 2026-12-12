// The plot page in the plain lines an AI writes back, read into the plot kind's input. Kept apart
// from read.ts so the shape of one kind's lines lives in one place, beside the example the message shows.
//
//   plot: Move the sliders so the line passes through (2, 3).
//   x: -5 to 5 | Time in seconds
//   curve: f = m*x + b
//   slider: m | Slope m | -3 to 3 | step 0.5 | start 0
//   point: P | 2, 3 | fixed
//   goal: f(2) = 3
//   say: The line passes through (2, 3).
//   why: At x = 2 the line is at 2m + b.

export interface PlotLines {
  prompt: string
  curves: string[]
  sliders: string[]
  points: string[]
  goals: string[]
  say: string
  why: string
  hint: string
  x: string
  y: string
}

export function blankPlotLines(prompt: string): PlotLines {
  return { prompt, curves: [], sliders: [], points: [], goals: [], say: '', why: '', hint: '', x: '', y: '' }
}

/** The keys a plot page adds to the lines. "x" and "y" are read only inside a plot page. */
export const PLOT_KEYS = ['curve', 'slider', 'point', 'goal', 'say', 'hint'] as const

const NUMBER = String.raw`[-−]?\d+(?:\.\d+)?`

function num(text: string): number {
  return Number(text.replace('−', '-'))
}

function rangeOf(text: string): { min: number; max: number } | null {
  const match = new RegExp(`(${NUMBER})\\s*(?:to|\\.\\.|…|,|\\s-\\s|–)\\s*(${NUMBER})`).exec(text)
  if (!match) return null
  const min = num(match[1]!)
  const max = num(match[2]!)
  return max > min ? { min, max } : null
}

function curveOf(line: string, index: number): Record<string, unknown> | null {
  const [main, label] = line.split(/\s+\|\s+/)
  const text = (main ?? '').trim()
  if (!text) return null
  const named = /^([A-Za-z][A-Za-z0-9_]{0,15})\s*(?:\(\s*x\s*\))?\s*=\s*(.+)$/.exec(text)
  const fallbackName = ['f', 'g', 'h'][index] ?? `c${index + 1}`
  const name = named && named[1] !== 'y' ? named[1]! : fallbackName
  const formula = (named ? named[2]! : text).trim()
  // A curve with no name of its own is named by its formula, unless the line says to leave it bare.
  if (/^no label$/i.test(label?.trim() ?? '')) return { name, formula }
  return { name, formula, label: label?.trim() || `y = ${formula}`.slice(0, 40) }
}

function sliderOf(line: string): Record<string, unknown> | null {
  const parts = line.split('|').map(part => part.trim()).filter(Boolean)
  const name = parts[0]
  if (!name || !/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(name)) return null
  const rest = parts.slice(1).join(' | ')
  const range = rangeOf(rest) ?? { min: -5, max: 5 }
  const label = parts.slice(1).find(part => !rangeOf(part) && !/^(step|start)\b/i.test(part)) ?? name
  const step = new RegExp(`step\\s*(${NUMBER})`, 'i').exec(rest)
  const start = new RegExp(`start\\s*(${NUMBER})`, 'i').exec(rest)
  return {
    name,
    label: label.slice(0, 40),
    min: range.min,
    max: range.max,
    step: step ? num(step[1]!) : range.max - range.min > 4 ? 1 : 0.5,
    start: start ? num(start[1]!) : range.min,
  }
}

function pointOf(line: string): Record<string, unknown> | null {
  const parts = line.split('|').map(part => part.trim()).filter(Boolean)
  const name = parts[0]
  if (!name || !/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(name)) return null
  const rest = parts.slice(1).join(' | ')
  const at = new RegExp(`\\(?\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*\\)?`).exec(rest)
  if (!at) return null
  const how = rest.toLowerCase()
  const drag = /fixed|still|cannot move|no drag/.test(how) ? 'none' : /drag\s*x|along x|left and right/.test(how) ? 'x' : /drag\s*y|along y|up and down/.test(how) ? 'y' : 'both'
  const label = parts.slice(1).find(part => /^label\b/i.test(part))?.replace(/^label\s*:?\s*/i, '')
  const step = new RegExp(`step\\s*(${NUMBER})`, 'i').exec(rest)
  return { name, x: num(at[1]!), y: num(at[2]!), drag, ...(step ? { step: num(step[1]!) } : {}), ...(label ? { label: label.slice(0, 40) } : {}) }
}

function goalOf(line: string): Record<string, unknown> | null {
  const within = new RegExp(`within\\s*(${NUMBER})`, 'i').exec(line)
  const plain = line.replace(/\bwithin\s*\S+/i, '').trim()
  const at = plain.lastIndexOf('=')
  if (at < 1) return null
  const value = plain.slice(0, at).trim()
  const equals = num(plain.slice(at + 1).trim())
  if (!value || !Number.isFinite(equals)) return null
  return { value, equals, ...(within ? { within: num(within[1]!) } : {}) }
}

/** An axis line: its range, then what it measures. A name alone keeps the usual range. */
function axisOf(line: string): Record<string, unknown> | null {
  const parts = line.split('|').map(part => part.trim()).filter(Boolean)
  const range = parts.length ? rangeOf(parts[0]!) : null
  const label = range ? parts[1] : parts[0]
  if (!range && !label) return null
  return { ...(range ?? { min: -5, max: 5 }), ...(label ? { label: label.slice(0, 60) } : {}) }
}

/** The plot input from its lines. The plot kind's own checker decides whether it can be used. */
export function plotFromLines(page: PlotLines): Record<string, unknown> {
  const curves = page.curves.map(curveOf).filter(Boolean)
  const sliders = page.sliders.map(sliderOf).filter(Boolean)
  const points = page.points.map(pointOf).filter(Boolean)
  const all = page.goals.map(goalOf).filter(Boolean)
  const x = axisOf(page.x)
  const y = axisOf(page.y)
  return {
    prompt: page.prompt,
    ...(x ? { x } : {}),
    ...(y ? { y } : {}),
    curves,
    sliders,
    points,
    ...(all.length ? { goal: { say: (page.say || page.goals.join(', ')).slice(0, 140), all } } : {}),
    ...(page.why ? { why: page.why.slice(0, 400) } : {}),
    ...(page.hint ? { hint: page.hint.slice(0, 200) } : {}),
  }
}

/** The plot block in the example the message shows. */
export const PLOT_EXAMPLE_LINES = [
  'plot: Move the sliders so the line passes through the point (2, 3).',
  'x: -5 to 5 | Time in seconds',
  'y: -5 to 5 | Height in metres',
  'curve: f = m*x + b',
  'slider: m | Slope m | -3 to 3 | step 0.5 | start 0',
  'slider: b | Start b | -4 to 4 | step 1 | start 0',
  'point: P | 2, 3 | fixed',
  'goal: f(2) = 3',
  'say: The line passes through (2, 3), for example with m = 1 and b = 1.',
  'why: At x = 2 the line is at 2m + b, so any m and b with 2m + b = 3 work.',
]

interface AxisInput { min?: number; max?: number; label?: string }

/** A plot's input written back as the same lines, for asking an AI to change it. */
export function linesFromPlot(input: Record<string, unknown>): string[] {
  const list = (value: unknown) => (Array.isArray(value) ? (value as Record<string, unknown>[]) : [])
  const axis = (name: 'x' | 'y') => {
    const range = input[name] as AxisInput | undefined
    return range ? `${name}: ${range.min ?? -5} to ${range.max ?? 5}${range.label ? ` | ${range.label}` : ''}` : ''
  }
  const drags: Record<string, string> = { none: 'fixed', x: 'drag x', y: 'drag y', both: 'drag' }
  const goal = input.goal as { say?: string; all?: unknown } | undefined
  return [
    `plot: ${input.prompt ?? ''}`,
    axis('x'),
    axis('y'),
    ...list(input.curves).map(c => `curve: ${c.name ?? 'f'} = ${c.formula} | ${c.label ?? 'no label'}`),
    ...list(input.sliders).map(s => `slider: ${s.name} | ${s.label} | ${s.min} to ${s.max} | step ${s.step} | start ${s.start}`),
    ...list(input.points).map(
      p => `point: ${p.name} | ${p.x}, ${p.y} | ${drags[String(p.drag ?? 'both')]}${p.step ? ` | step ${p.step}` : ''}${p.label ? ` | label ${p.label}` : ''}`,
    ),
    ...list(goal?.all).map(g => `goal: ${g.value} = ${g.equals}${g.within === undefined ? '' : ` within ${g.within}`}`),
    goal?.say ? `say: ${goal.say}` : '',
    input.why ? `why: ${input.why}` : '',
    input.hint ? `hint: ${input.hint}` : '',
  ].filter(Boolean)
}
