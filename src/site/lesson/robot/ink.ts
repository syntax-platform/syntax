// What the robot draws on a page while it reads: a soft mark that goes from word to word, and a ring its pen draws round
// the thing it speaks of. It lies over the page and moves nothing on it.
import { prefersReducedMotion } from '../../core/theme/reducedMotion'

export interface Place { x: number; y: number }
export interface Box extends Place { w: number; h: number }
const AHEAD = 'sx-unsaid'
const [RING_MS, FLIES_MS, OUT, LINE] = [430, 190, 11, 2.8]
/** It goes along a line as a marker does: slower, and broad enough to be seen round it. */
const [ALONG_MS, BROAD, PALE] = [800, 15, 0.26]
/** Round it, a line under it, or along it. */
export type Stroke = 'round' | 'under' | 'along'

/** All of it that stands on the line it begins on, from the page's own corner. */
export const boxOf = (range: Range, from: DOMRect): Box => {
  const [first, ...rest] = range.getClientRects()
  if (!first) return { x: 0, y: 0, w: 0, h: 0 }
  const line = [first, ...rest.filter(({ top, bottom }) => top < first.bottom && bottom > first.top)]
  const [left, right] = [Math.min(...line.map(one => one.left)), Math.max(...line.map(one => one.right))]
  const [top, bottom] = [Math.min(...line.map(one => one.top)), Math.max(...line.map(one => one.bottom))]
  return { x: left - from.left, y: top - from.top, w: right - left, h: bottom - top }
}

/** What is still to come is quiet. */
export const quiet = (ranges: readonly Range[]) => {
  if (typeof Highlight === 'undefined' || !CSS.highlights) return
  if (ranges.length) CSS.highlights.set(AHEAD, new Highlight(...ranges))
  else CSS.highlights.delete(AHEAD)
}

export function inkOn(page: HTMLElement) {
  const layer = document.createElement('div'), mark = document.createElement('div'), ring = document.createElement('canvas'), spark = document.createElement('i')
  layer.className = 'sx-robot-ink'
  layer.setAttribute('aria-hidden', 'true')
  mark.className = 'sx-robot-mark'
  spark.className = 'sx-robot-spark'
  layer.append(mark, ring, spark)
  page.append(layer)
  const pen = ring.getContext('2d')
  const colour = getComputedStyle(layer).color
  let last: Box | null = null
  let round: { box: Box; at: number; how: Stroke; along: readonly Place[] } | null = null

  /** Where the pen is on its way round: a loop drawn by hand, which ends a little past where it began. */
  const point = ({ x, y, w, h }: Box, done: number, how: Stroke, along: readonly Place[]): Place => {
    if (how === 'along') return along[Math.round(done * (along.length - 1))]!
    if (how === 'under') return { x: x - 2 + (w + 4) * done, y: y + h + 1.5 - 1.6 * Math.sin(done * 2.9) + 0.8 * Math.sin(done * 9) }
    const a = -2.2 + done * 6.75, out = 1 + 0.02 * Math.sin(a * 1.7 + 1) - 0.035 * done + 0.03
    // A circle round a place. Round a word it is nearly a box, so that it goes round the corners and not through them.
    const [cos, sin] = [Math.cos(a), Math.sin(a)], place = w === h, far = place ? 1 : (Math.abs(cos) ** 3 + Math.abs(sin) ** 3) ** (-1 / 3)
    return { x: x + w / 2 + cos * far * (w / 2 + OUT * 0.8) * out, y: y + h / 2 + sin * far * (h / 2 + OUT * (place ? 0.8 : 0.5)) * out }
  }
  const draws = (done: number) => {
    if (!round || !pen) return
    const { box, how, along } = round, sharp = ring.width / (box.w + OUT * 4)
    pen.setTransform(sharp, 0, 0, sharp, (OUT * 2 - box.x) * sharp, (OUT * 2 - box.y) * sharp)
    pen.clearRect(box.x - OUT * 2, box.y - OUT * 2, box.w + OUT * 4, box.h + OUT * 4)
    pen.strokeStyle = colour
    pen.lineWidth = how === 'along' ? BROAD : LINE
    pen.globalAlpha = how === 'along' ? PALE : 1
    pen.lineCap = pen.lineJoin = 'round'
    pen.beginPath()
    for (let i = 0; i <= 56 * done; i++) { const at = point(box, i / 56, how, along); pen.lineTo(at.x, at.y) }
    pen.stroke()
  }

  return {
    page,
    /** Along one line it goes from word to word. To the next line it does not fly across the page. */
    at(box: Box | null) {
      mark.toggleAttribute('data-shown', !!box)
      if (!box) { last = null; return }
      mark.style.cssText = `transform:translate(${box.x - 3}px,${box.y}px);width:${box.w + 6}px;height:${box.h}px`
      if (last && Math.abs(last.y - box.y) < 6 && !prefersReducedMotion())
        mark.animate([{ transform: `translate(${last.x - 3}px, ${last.y}px) scaleX(${(last.w + 6) / (box.w + 6)})` }, { transform: `translate(${box.x - 3}px,${box.y}px)` }], { duration: 130, easing: 'cubic-bezier(.2, .8, .2, 1)' })
      last = box
    },
    /** A spark goes from its finger to the thing, and the pen begins where it lands. */
    draws(box: Box, how: Stroke, from: Place, along: readonly Place[] = []) {
      const sharp = Math.min(how === 'along' ? 2 : 3, window.devicePixelRatio || 1), calm = prefersReducedMotion()
      ring.width = Math.round((box.w + OUT * 4) * sharp)
      ring.height = Math.round((box.h + OUT * 4) * sharp)
      ring.style.cssText = `transform:translate(${box.x - OUT * 2}px,${box.y - OUT * 2}px);width:${box.w + OUT * 4}px;height:${box.h + OUT * 4}px`
      ring.toggleAttribute('data-shown', true)
      round = { box, how, along, at: calm ? -1e6 : performance.now() + FLIES_MS }
      if (calm) return draws(1)
      const to = point(box, 0, how, along)
      spark.animate([
        { transform: `translate(${from.x}px,${from.y}px) scale(.5)`, opacity: 0 }, { opacity: 1, offset: 0.25 },
        { transform: `translate(${to.x}px,${to.y}px) scale(1)`, opacity: 1 },
      ], { duration: FLIES_MS, easing: 'cubic-bezier(.45, 0, .7, .6)' })
    },
    /** Goes on with the ring, and says where the pen is while it draws. */
    goes(now: number): Place | null {
      if (!round) return null
      const past = (now - round.at) / (round.how === 'along' ? ALONG_MS : RING_MS)
      if (past > 1.3) return null
      const done = Math.min(1, Math.max(0, past)), eased = done < 0.5 ? 2 * done * done : 1 - 2 * (1 - done) ** 2
      if (past > 0) draws(eased)
      return point(round.box, eased, round.how, round.along)
    },
    lets() { ring.removeAttribute('data-shown'); round = null },
    end() { layer.remove(); quiet([]) },
  }
}
export type Ink = ReturnType<typeof inkOn>
