import { SYNTAX_S } from '../../components/SyntaxLogo'
import { makeClock } from './clock'

/**
 * The two halves of the S between an open Home, where they hold the ends of the row, and a page, where they are the S in
 * the corner. Each is a hook: a foot, a bend and a tip. It opens into one stroke, the stroke runs to where the S stands,
 * the upper half as its top and the lower half as its foot, along the very edge of the bar and under every name, and there
 * both fold shut into each other. `q` is how far that is, 0 at the row and 1 locked, so it can turn round anywhere.
 */
export type Way = 'strokes' | 'flight' | 'drawn'

const LOCKS_MS = 280
/** A hook along its line, in the S's units: to the bend, round it, and the tip. */
const FOOT = 20.75
const BEND = 7.25 * Math.PI
const TIP = 6.9
/** The end of each foot from the middle of the S, and from the middle of its own hook as it stands in the row. */
const FEET = { left: { s: [14, -14.5], hook: [16.125, -7.25] }, right: { s: [-14, 14.5], hook: [-16.125, 7.25] } } as const
/** How heavy a running stroke is: the bar under the name you are on. */
const RUNS = 4.5

type Side = keyof typeof FEET
interface Stand { x: number; y: number; unit: number }
interface Track { from: Stand; to: Stand; /** Down to the edge, where names are in the way. */ dip: number }

const clamp = (at: number) => Math.min(1, Math.max(0, at))
const part = (q: number, from: number, to: number) => clamp((q - from) / (to - from))
const mix = (from: number, to: number, at: number) => from + (to - from) * at
const smooth = (at: number) => at * at * (3 - 2 * at)
const hump = (at: number) => Math.sin(Math.PI * clamp(at))
const n = (value: number) => value.toFixed(2)

/** The middle of an element's box in the window. */
const middle = (el: Element) => {
  const box = el.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, high: box.height }
}

/** In a hand the row is at the bottom and the corner at the top, so they run this far from the left edge of the window. */
const ALONG = 5

/** Where a foot is at `q`, and which way its body lies from it. */
function pose(side: Side, { from, to, dip }: Track, q: number, way: Way, go: number): [x: number, y: number, lies: number] {
  const own = side === 'left' ? Math.PI : 0
  if (way !== 'strokes') return [mix(from.x, to.x, go), mix(from.y, to.y, go), own]
  const dips = dip * smooth(part(q, 0, 0.22)) * (1 - smooth(part(q, 0.55, 0.85)))
  if (Math.abs(to.y - from.y) < 200) return [mix(from.x, to.x, go), mix(from.y, to.y, go) + dips, own]
  // Feet first, up the edge of the window: the lower half along the foot of the row to it, and round the corner.
  const settles = smooth(part(q, 0.6, 0.9))
  const [across, up] = [side === 'right' ? from.x - ALONG : 0, from.y + dip - to.y]
  const gone = go * (across + up)
  const x = side === 'right' ? Math.max(ALONG, from.x - gone) : mix(from.x, ALONG, smooth(part(q, 0, 0.25)))
  const y = from.y + dip * smooth(part(q, 0, 0.22)) - Math.max(0, gone - across) * (up - (1 - part(q, 0, 0.22)) * dip) / up
  const turns = side === 'right' ? smooth(part(gone, across - 30, across + 60)) : smooth(part(q, 0, 0.25))
  return [mix(x, to.x, settles), y, mix(mix(own, Math.PI / 2, turns), own, settles)]
}

/** One half at `q`. */
function drawHalf(line: SVGPathElement, side: Side, track: Track, q: number, way: Way): void {
  const runs = way === 'strokes'
  const go = runs ? smooth(part(q, 0.05, 0.76)) : way === 'flight' ? smooth(q) : q < 0.5 ? 0 : 1
  const unit = mix(track.from.unit, track.to.unit, go)
  const fold = runs ? 1 - smooth(part(q, 0, 0.3)) + part(q, 0.6, 1) ** 2 : 1
  const speed = runs ? hump(part(q, 0.05, 0.76)) : 0
  const [x, y, lies] = pose(side, track, q, way, go)
  const foot = FOOT * unit * (1 + speed * 2.6)
  const turn = Math.PI * fold
  const [cx, cy] = [x + foot * Math.cos(lies), y + foot * Math.sin(lies)]
  const bend = BEND * unit
  let path = `M${n(x)} ${n(y)}L${n(cx)} ${n(cy)}`
  let [ex, ey] = [cx + bend * Math.cos(lies), cy + bend * Math.sin(lies)]
  if (turn > 0.02) {
    const round = bend / turn
    const chord = 2 * round * Math.sin(turn / 2)
    ;[ex, ey] = [cx + chord * Math.cos(lies - turn / 2), cy + chord * Math.sin(lies - turn / 2)]
    path += `A${n(round)} ${n(round)} 0 0 0 ${n(ex)} ${n(ey)}`
  }
  path += `L${n(ex + TIP * unit * Math.cos(lies - turn))} ${n(ey + TIP * unit * Math.sin(lies - turn))}`
  line.setAttribute('d', path)
  const heavy = SYNTAX_S.stroke * unit
  line.setAttribute('stroke-width', n(runs ? mix(heavy, RUNS, smooth(part(q, 0, 0.25)) * (1 - smooth(part(q, 0.6, 0.95)))) : heavy))
  const seen = way === 'drawn' ? Math.abs(1 - 2 * q) : 1
  line.setAttribute('stroke-dasharray', seen < 1 ? `${n(seen)} 2` : 'none')
}

export interface Halves {
  to: (q: 0 | 1, at?: 'once') => void
  stop: () => void
}

/** `layer` is drawn on while they are on their way; before and after, the row's own S and the corner's are there. */
export function makeHalves(row: HTMLElement, layer: SVGSVGElement, way: () => Way = () => 'strokes'): Halves {
  const lines = { left: layer.querySelector<SVGPathElement>('[data-half="left"]')!, right: layer.querySelector<SVGPathElement>('[data-half="right"]')! }
  const spark = layer.querySelector<SVGGElement>('[data-spark]')!
  const corner = () => row.closest('.sx-shell')?.querySelector<HTMLElement>('.sx-shell-mark')
  const clock = makeClock(row)
  let q = 0
  let target = 0

  const land = () => {
    delete row.dataset.flying
    layer.style.visibility = ''
    corner()?.removeAttribute('data-awaits')
  }
  const tracks = (mark: HTMLElement): Record<Side, Track> => {
    const s = middle(mark)
    const base = layer.getBoundingClientRect()
    const unit = parseFloat(getComputedStyle(mark).getPropertyValue('--mark-size')) / 38
    // The line on which the bar under a name lies.
    const under = row.querySelector('.sx-place-mark')!.getBoundingClientRect()
    return Object.fromEntries((['left', 'right'] as const).map(side => {
      const slot = middle(row.querySelector(`[data-slot="${side}"]`)!)
      const { s: onS, hook } = FEET[side]
      const big = slot.high / 23
      const from = { x: slot.x + hook[0] * big - base.left, y: slot.y + hook[1] * big - base.top, unit: big }
      const to = { x: s.x + onS[0] * unit - base.left, y: s.y + onS[1] * unit - base.top, unit }
      return [side, { from, to, dip: side === 'right' ? under.top + under.height / 2 - base.top - from.y : 0 }]
    })) as unknown as Record<Side, Track>
  }
  /** Where they touch, for a moment. */
  const strike = ({ to }: Track) => {
    spark.setAttribute('transform', `translate(${n(to.x + 14 * to.unit)} ${n(to.y - 14.5 * to.unit)})`)
    for (const [i, bit] of [...spark.children].entries()) {
      const [x, y] = [[-1, -1], [1, -1], [-1, 1], [1, 1]][i]!
      bit.animate([{ opacity: 1, transform: `translate(${x! * 9}px, ${y! * 4}px)` }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: `translate(${x! * 21}px, ${y! * 13}px)` }], { duration: 230, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' })
    }
  }

  return {
    to: (to, at) => {
      const mark = corner()
      if (at === 'once' || !mark) {
        clock.stop()
        q = target = to
        return land()
      }
      if (to === target) return
      target = to
      const from = q
      const track = tracks(mark)
      const draw = () => {
        for (const side of ['left', 'right'] as const) drawHalf(lines[side], side, track[side], q, way())
      }
      row.dataset.flying = ''
      mark.dataset.awaits = ''
      layer.style.visibility = 'visible'
      draw()
      clock.run(LOCKS_MS * Math.max(0.4, Math.abs(to - from)), t => {
        q = mix(from, to, t)
        if (t < 1) return draw()
        land()
        if (to === 1) strike(track.right)
      })
    },
    stop: () => {
      clock.stop()
      land()
    },
  }
}
