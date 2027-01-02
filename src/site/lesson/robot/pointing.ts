// What the robot points at. A word of the page can speak of a part of the program, a place on the graph, a whole picture
// or an equation, and a sentence that is only said can name one (`point`). Each comes out as a place on the page, and how
// it is shown there: with the pen round it, under it or along it, with a finger, or with the open hand.
import { sameWriting, type AloudWord, type Pointed } from '@syntax-platform/course/aloud'
import { boxOf, type Box, type Place, type Stroke } from './ink'
import { rangeOf, textIn, type ScreenWord } from './words'

export interface Thing { box: Box; pen?: Stroke; /** The places a line goes through, for a pen that goes along it. */ along?: readonly Place[]; /** Too large for a finger. */ large?: true }

const bare = (word: string) => word.replace(/^[("'“]+|[)"'”.,;:!?]+$/g, '').toLowerCase()
/** What people call a sign, and what it encloses. What comes before the sign is the first group: Safari before 16.4 has no look behind. */
const SIGNS: readonly [name: RegExp, sign: RegExp][] = [
  [/^equals$/, /(^|[^=!<>])=(?!=)/],
  [/^(?:brackets?|parentheses)$/, /\(.*\)/],
  [/^(?:quotes|quotation)$/, /"[^"\n]*"|'[^'\n]*'/],
  [/^colon$/, /:(?=\s*$)/],
]
const signAt = (match: RegExpExecArray | null) => {
  if (!match) return null
  const before = match[1]?.length ?? 0
  return { at: match.index + before, length: match[0].length - before }
}
/** Whatever draws a picture on a page says so with `data-picture`. */
const PICTURES: readonly [name: RegExp, where: string][] = [
  [/^(?:graph|picture|drawing|diagram|figure|lines|curve)$/, '[data-picture]'],
  [/^table$/, '.sx-lesson-table, table'],
]
const PLACE = /^\$?\(\s*([-−]?\d+(?:\.\d+)?)\s*,\s*([-−]?\d+(?:\.\d+)?)\s*\)\$?[.,;:!?]*$/

/** Where a named part stands, from the page's corner: its box, and for a line or a curve the places it goes through. */
export interface Spot { box: Box; along?: readonly Place[] }
const STEPS = 160
/** A piece says in `data-part` what it draws. An empty one is a part of a drawing that only goes quiet. */
function partNamed(page: Element, name: string, from: DOMRect): Spot | null {
  const part = [...page.querySelectorAll<HTMLElement | SVGElement>('[data-part]')].find(one => one.dataset.part === name)
  if (!part) return null
  const line = part instanceof SVGGeometryElement ? part : part.querySelector<SVGPathElement>('path'), on = line?.getScreenCTM?.()
  const length = on && part instanceof SVGElement && !part.querySelector('circle') ? line!.getTotalLength() : 0
  // What is taken hold of is larger than it looks.
  if (!length) return { box: whole((part.matches('.sx-hand') && part.querySelector('.sx-handle')) || part, from) }
  // A curve is drawn on past the edge of its graph, where nobody sees it.
  const graph = line!.ownerSVGElement!, edges = planeOn(graph, from), sheet = edges ?? whole(graph, from)
  const along = Array.from({ length: STEPS + 1 }, (_, n) => line!.getPointAtLength(length * n / STEPS).matrixTransform(on!))
    .map(({ x, y }) => ({ x: x - from.left, y: y - from.top })).filter(({ x, y }) => x >= sheet.x - 1 && x <= sheet.x + sheet.w + 1 && y >= sheet.y - 1 && y <= sheet.y + sheet.h + 1)
  return along.length ? { box: whole(part, from), along } : null
}
/** Everything that a picture of this page draws and gives a name. */
export const spotsOn = (page: Element, from: DOMRect): Spot[] => [...page.querySelectorAll<HTMLElement | SVGElement>('[data-part]')].flatMap(({ dataset: { part } }) => (part ? partNamed(page, part, from) ?? [] : []))
/** Where a part that can be pressed stands. */
export function spotOf(page: Element, from: DOMRect, at: Pointed): Spot | null {
  if (at.on === 'part') return partNamed(page, at.name, from)
  if (at.on === 'place') return placeOn(page, at.x, at.y, from)
  return at.on === 'line' || at.on === 'code' ? codeOn(page, from, at) : null
}

interface Line { on: Element; nodes: Text[]; code: string; printed: boolean }
/** The lines of each program on the page, and what a program has printed. */
function programOn(page: Element): Line[] {
  const lines = [...page.querySelectorAll('.sx-code-panel .sx-code-line, .sx-code-panel .cm-line')]
  return [...(lines.length ? lines : page.querySelectorAll('.sx-code-panel pre, .sx-code-panel code')), ...page.querySelectorAll('.sx-lesson-output')].map(on => {
    const nodes = textIn(on, '.sx-code-number, .sx-code-pins')
    return { on, nodes, code: nodes.map(node => node.data).join(''), printed: on.matches('.sx-lesson-output') }
  })
}
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth']
/** A sentence about "the last line" or "line 2" is read in that line. */
function linesMeant(program: Line[], words: readonly string[]): Line[] {
  const code = program.filter(({ printed }) => !printed)
  const meant = words.flatMap((word, n) => {
    if (word !== 'line') return []
    const before = words[n - 1] ?? '', at = before === 'last' ? code.length - 1 : ORDER.includes(before) ? ORDER.indexOf(before) : /^\d+$/.test(words[n + 1] ?? '') ? Number(words[n + 1]) - 1 : -1
    return code[at] ?? []
  })
  return meant.length ? meant : program
}
const partOf = (from: DOMRect, { nodes }: Line, at: number, length: number): Thing => ({ box: boxOf(rangeOf(nodes, at, at + length), from), pen: 'round' })

const whole = (on: Element, from: DOMRect): Box => {
  const { left, top, width, height } = on.getBoundingClientRect()
  return { x: left - from.left, y: top - from.top, w: width, h: height }
}
function pictureOf(page: Element, name: string, from: DOMRect): Thing | null {
  const where = PICTURES.find(([is]) => is.test(name))?.[1]
  const picture = where && [...page.querySelectorAll(where)].find(one => one.getBoundingClientRect().width > 120)
  return picture ? { box: whole(picture, from), large: true } : null
}
/** A graph says in `data-plane` which numbers its edges stand for, and where those edges are. */
function planeOn(plane: SVGSVGElement, from: DOMRect) {
  if (!plane.dataset.plane) return null
  const [x0, x1, y0, y1, left, right, top, bottom] = plane.dataset.plane.split(' ').map(Number) as [number, number, number, number, number, number, number, number]
  const on = whole(plane, from), sharp = on.w / (plane.viewBox.baseVal.width || on.w)
  return { x0, x1, y0, y1, x: on.x + left * sharp, y: on.y + top * sharp, w: (right - left) * sharp, h: (bottom - top) * sharp }
}
function placeOn(page: Element, x: number, y: number, from: DOMRect): Thing | null {
  const plane = page.querySelector<SVGSVGElement>('[data-plane]'), on = plane && planeOn(plane, from)
  if (!on || x < on.x0 || x > on.x1 || y < on.y0 || y > on.y1) return null
  const [px, py] = [on.x + (x - on.x0) / (on.x1 - on.x0) * on.w, on.y + on.h - (y - on.y0) / (on.y1 - on.y0) * on.h]
  return { box: { x: px - 8, y: py - 8, w: 16, h: 16 }, pen: 'round' }
}

const spokenPlace = (text: string) => { const [, x, y] = PLACE.exec(text) ?? []; return x && y ? [x, y].map(number => Number(number.replace('−', '-'))) as [number, number] : null }

/** What each word of a sentence speaks of, by the number of the word. */
export function thingsIn(page: Element, from: DOMRect, words: readonly AloudWord[], places: readonly (ScreenWord | null)[]): Map<number, Thing> {
  const found = new Map<number, Thing>()
  const said = words.map(({ seen }) => bare(seen)), program = linesMeant(programOn(page), said)
  let bold: Element | null = null
  places.forEach((place, n) => {
    if (!place) return
    const name = bare(place.text), parent = place.range.startContainer.parentElement
    const inCode = parent?.closest('.sx-code')?.textContent
    // "No quotes" has none to show.
    const sign = /^(?:no|without)$/.test(said[n - 1] ?? '') ? undefined : SIGNS.find(([is]) => is.test(name))?.[1]
    for (const line of program) {
      const hit = inCode ? { at: line.code.indexOf(inCode), length: inCode.length } : sign ? signAt(sign.exec(line.code)) : null
      if (hit && hit.at >= 0) return void found.set(n, partOf(from, line, hit.at, hit.length))
    }
    const spoken = spokenPlace(words[n]!.seen), thing = (spoken && placeOn(page, ...spoken, from)) ?? pictureOf(page, name, from)
    if (thing) return void found.set(n, thing)
    // An equation on a line of its own.
    const on = place.range.commonAncestorContainer, step = (on instanceof Element ? on : on.parentElement)?.closest('.sx-step')
    if (step) return void found.set(n, { box: boxOf(place.range, from) })
    // A new name is in bold, once.
    const strong = parent?.closest('strong') ?? null
    if (strong && strong !== bold) {
      const range = document.createRange()
      range.selectNodeContents(strong)
      found.set(n, { box: boxOf(range, from), pen: 'under' })
    }
    bold = strong
  })
  return found
}

function codeOn(page: Element, from: DOMRect, at: Extract<Pointed, { code: string }>): Thing | null {
  const program = programOn(page), line = at.on === 'line' ? program[at.line - 1] : undefined
  if (line) return { box: boxOf(rangeOf(line.nodes, 0, line.code.length), from), pen: 'round' }
  for (const one of program) { const first = one.code.indexOf(at.code.trim()); if (first >= 0) return partOf(from, one, first, at.code.trim().length) }
  return null
}

/** What a sentence that is only said points at. The words of the page are `words`, and each stands at its place. */
export function thingNamed(page: Element, from: DOMRect, at: Pointed, words: readonly AloudWord[], places: readonly (ScreenWord | null)[]): Thing | null {
  if (at.on === 'place') return placeOn(page, at.x, at.y, from) ?? pictureOf(page, 'graph', from)
  if (at.on === 'part') {
    const spot = partNamed(page, at.name, from), along = spot?.along
    if (!along) return spot ? { box: spot.box, pen: 'round' } : pictureOf(page, 'graph', from)
    // A ring says "here", and a line is no one place.
    const [xs, ys] = [along.map(({ x }) => x), along.map(({ y }) => y)], [x, y] = [Math.min(...xs), Math.min(...ys)]
    return { box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }, pen: 'along', along }
  }
  if (at.on === 'line' || at.on === 'code') return codeOn(page, from, at)
  if (at.on !== 'words') return pictureOf(page, at.on, from)
  // Words of the page may be several, and a part of an equation is shown as the whole of it.
  const wanted = sameWriting(at.words), all = words.map(({ seen }) => sameWriting(seen))
  for (let first = 0; wanted && first < all.length; first++) {
    let text = ''
    for (let last = first; last < all.length && text.length < wanted.length + 40; last++) {
      text += all[last]
      if (!text.includes(wanted)) continue
      while (first < last && all.slice(first + 1, last + 1).join('').includes(wanted)) first += 1
      const [a, z] = [places[first], places[last]]
      if (!a || !z) return null
      const range = a.range.cloneRange()
      range.setEnd(z.bare.endContainer, z.bare.endOffset)
      return { box: boxOf(range, from), pen: last === first ? 'round' : 'under' }
    }
  }
  return null
}
