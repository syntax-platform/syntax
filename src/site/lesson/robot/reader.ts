// The robot while it reads a page: which word it is at, what it looks at, where its hand goes and what its pen draws. It
// stays where it stands. Everything is measured once, before the voice begins: nothing on a page moves while it is read.
import type { PageDoc } from '@syntax-platform/course'
import { graphWords, namedOnGraph, pageInWords, pointsTo, type AloudSentence } from '@syntax-platform/course/aloud'
import { boxOf, inkOn, quiet, type Box, type Ink } from './ink'
import { thingNamed, thingsIn, type Thing } from './pointing'
import type { Said } from './speaker'
import type { Standing } from './stage'
import { placesOf, wordsOn } from './words'

interface Scene {
  from: DOMRect
  /** Its canvas as it is at the foot. */ foot: DOMRect
  words: ({ range: Range; box: Box } | null)[][]
  things: Map<number, Thing>[]
}
/** It looks up from the page at you between two sentences. */
const LOOKS_UP = 2
/** How long a page that it moves is on its way. */
const MOVES_MS = 1000
/** How long its hand stays out, for an equation that is read and for what a word names. */
const [STAYS_MS, NAMES_MS] = [1700, 2600]
/** How far its hand goes, so that it is never over a word. */
const SHORT_ARM = 70
/** Under the lesson's bar. */
const UNDER_BAR = 72

export function readerOf(canvas: HTMLCanvasElement, stand: Standing, calm: boolean) {
  let ink: Ink | null = null, scene: Scene | null = null, lines: readonly AloudSentence[] = []
  let [line, word, since] = [-1, -2, 0]
  let thing: Thing | null = null
  let followed: Node | null = null
  /** The page was scrolled since it was measured. When it was not the robot who did that, the page is left where it is. */
  let [moved, left, goes] = [false, false, -1e6]
  const scrolled = ({ target }: Event) => {
    moved = true
    if (performance.now() - goes > MOVES_MS && target instanceof Node && target.contains(ink?.page ?? null)) left = true
  }
  window.addEventListener('scroll', scrolled, { capture: true, passive: true })

  const middleOf = ({ x, y, w, h }: Box) => ({ x: scene!.from.left + x + w / 2, y: scene!.from.top + y + h / 2 })

  const closes = () => { ink?.end(); ink = null; scene = null; thing = null; lines = []; stand.moves.looksAt(null); stand.moves.toYou(false) }

  /** What is read is brought into sight, unless somebody has scrolled this page. */
  const follows = ({ range, box }: { range: Range; box: Box }) => {
    const { from, foot } = scene!, top = from.top + box.y, low = foot.top - 12
    if (left || (top > UNDER_BAR && top + box.h < low) || range.startContainer === followed) return
    followed = range.startContainer
    goes = performance.now()
    range.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
  }
  /** Its hand goes towards a thing, as far as it can without being over a word. */
  const handTo = ({ box: on, large }: Thing) => {
    const { x, y } = middleOf(on)
    return { ...stand.reachTo(x, y, !large, scene!.foot), most: SHORT_ARM }
  }
  const looksTo = (x: number, y: number, hand: boolean) => stand.moves.looksAt(stand.aimAt(x, y, scene!.foot), hand && thing ? handTo(thing) : null)
  const shows = (next: Thing) => {
    thing = next
    since = performance.now()
    if (next.pen) ink!.draws(next.box, next.pen, (({ x, y }) => ({ x: x - scene!.from.left, y: y - scene!.from.top }))(stand.finger(scene!.foot)), next.along)
  }

  return {
    /** False when the page is not there to be read from. */
    opens(page: HTMLElement | null | undefined, doc: PageDoc, written: readonly AloudSentence[]) {
      closes()
      lines = written
      ;[line, word, followed, left] = [-1, -2, null, false]
      if (!page) return
      const from = page.getBoundingClientRect(), at = canvas.getBoundingClientRect()
      const read = written.filter(({ extra }) => !extra), seen = wordsOn(page), stood = placesOf(read, seen)
      const places = written.map(sentence => (sentence.extra ? [] : stood[read.indexOf(sentence)]!))
      // What it says may be no word of the page, and still name some.
      const own = pageInWords(doc), [words, on] = [own.flatMap(sentence => sentence.words), placesOf(own, seen).flat()], graph = namedOnGraph(doc)
      ink = inkOn(page)
      scene = {
        from, foot: at,
        words: places.map(row => row.map(one => one && { range: one.range, box: boxOf(one.bare, from) })),
        things: written.map((sentence, n) => {
          if (!sentence.extra) {
            const things = thingsIn(page, from, sentence.words, places[n]!)
            for (const [word, at] of graphWords(sentence.words, graph)) { const named = thingNamed(page, from, at, words, on); if (named) things.set(word, named) }
            return things
          }
          const at = sentence.point ? pointsTo(doc, sentence.point) : null, named = at && thingNamed(page, from, at, words, on)
          return new Map(named ? [[0, named] as const] : [])
        }),
      }
    },
    closes,
    /** The voice is at this word now. */
    at(said: Said) {
      if (!scene || !ink) return
      if (said.line !== line) { thing = null; ink.lets(); stand.moves.toYou(!!lines[said.line]?.extra) }
      const now = performance.now()
      if (said.line !== line || said.word !== word) {
        if (moved) { moved = false; scene.from = ink.page.getBoundingClientRect() }
        ;[line, word] = [said.line, said.word]
        const row = scene.words[line] ?? [], at = row[word], next = scene.things[line]?.get(word)
        // What it says before the page is no reason to dim the page.
        const begun = lines.slice(0, line + 1).some(({ extra }) => !extra)
        quiet(!begun ? [] : [...row.slice(word + 1), ...scene.words.slice(line + 1).flat()].flatMap(one => (one ? [one.range] : [])))
        ink.at(at?.box ?? null)
        if (at) follows(at)
        if (next) shows(next)
      }
      if (thing && now - since > (thing.pen || thing.large ? NAMES_MS : STAYS_MS)) thing = null
      const pen = ink.goes(now), at = scene.words[line]?.[word]
      if (pen) looksTo(scene.from.left + pen.x, scene.from.top + pen.y, true)
      else if (thing) { const { x, y } = middleOf(thing.box); looksTo(x, y, true) }
      else if (at) { const { x, y } = middleOf(at.box); looksTo(x, y, false) }
      else if (lines[line]?.extra || (word < 0 && line % LOOKS_UP)) stand.moves.looksAt(null)
    },
    /** What it had drawn stood for another size of the page. */
    sized() { if (scene) closes() },
    end() {
      closes()
      window.removeEventListener('scroll', scrolled, true)
    },
  }
}
export type Reader = ReturnType<typeof readerOf>
