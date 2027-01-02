// A page that goes on with the program or the graph of the page before it. The same picture is never taken away and brought
// back: it goes from where it stood to where it stands now, and only what is new in it comes in.
const GLIDES: KeyframeAnimationOptions = { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }
const COMES: KeyframeAnimationOptions = { duration: 260, delay: 140, easing: 'ease-out', fill: 'backwards' }
const FADES: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }]

/** Takes `part` from a place `across` and `down` of its own, where it was `size` as large, to where it stands. `left` and
 *  `top` are the corner that is measured. Nothing moves for less than half a pixel. */
function glide(part: Element, box: DOMRect, [left, top]: readonly [number, number], across: number, down: number, size: number): void {
  if (!box.width) return
  if (Math.max(Math.abs(across), Math.abs(down)) <= 0.5 && Math.abs(size - 1) <= 0.01) return
  const [x, y] = [across + (left - box.left - box.width / 2) * (1 - size), down + (top - box.top - box.height / 2) * (1 - size)]
  part.animate([{ transform: `translate(${x}px, ${y}px) scale(${size})` }, { transform: 'none' }], GLIDES)
}

/** Every part of `whole` that is neither in `kept` nor round it. */
export function allBut(kept: Element, whole: Element): Element[] {
  const rest: Element[] = []
  for (let at = kept; at !== whole && at.parentElement; at = at.parentElement) rest.push(...[...at.parentElement.children].filter(other => other !== at))
  return rest
}

/** For each new line the old one that it is, or -1: the longest row of lines that both have, in turn. */
export function sameLines(old: readonly string[], now: readonly string[]): number[] {
  const most = Array.from({ length: old.length + 1 }, () => new Array<number>(now.length + 1).fill(0))
  for (let i = old.length - 1; i >= 0; i--) for (let j = now.length - 1; j >= 0; j--) most[i]![j] = old[i] === now[j] ? most[i + 1]![j + 1]! + 1 : Math.max(most[i + 1]![j]!, most[i]![j + 1]!)
  const found = now.map(() => -1)
  for (let i = 0, j = 0; i < old.length && j < now.length;) {
    if (old[i] === now[j]) found[j++] = i++
    else if (most[i + 1]![j]! >= most[i]![j + 1]!) i++
    else j++
  }
  return found
}

/** Moves the picture of `column` from where the page before it had the same one. Returns that picture, or null. */
export function pictureStays(before: HTMLElement | null, column: Element, less: boolean): Element | null {
  const stays = before && (programStays(before, column, less) ?? graphStays(before, column, less))
  // What was under the old picture fades behind the new one.
  if (stays) before!.style.zIndex = '-1'
  return stays
}

const LINE = '.sx-run-line'
function programStays(before: Element, column: Element, less: boolean): Element | null {
  const [old, now] = [before, column].map(page => page.querySelector<HTMLElement>('.sx-console-body'))
  if (!old || !now) return null
  const [was, is] = [old, now].map(program => [...program.querySelectorAll<HTMLElement>(LINE)])
  const [said, says] = [was!, is!].map(lines => lines.map(line => line.querySelector('code')?.textContent ?? ''))
  const same = sameLines(said!, says!)
  const kept = same.filter(at => at >= 0).length
  // Another program may share a line with this one.
  if (kept < Math.min(said!.length, says!.length) / 2) return null
  const [from, to] = [old, now].map(program => program.getBoundingClientRect())
  const places = [was!, is!].map(lines => lines.map(line => line.getBoundingClientRect()))
  const indents = [was!, is!].map(lines => lines.map(line => parseFloat(getComputedStyle(line).paddingLeft) || 0))
  old.style.visibility = 'hidden'
  const [across, down] = [from!.left - to!.left, from!.top - to!.top]
  if (!less) glide(now, to!, [to!.left, to!.top], across, down, 1)
  is!.forEach((line, i) => {
    if (same[i]! < 0) return void line.animate(FADES, less ? { duration: 120 } : COMES)
    const [stood, stands] = [places[0]![same[i]!]!, places[1]![i]!]
    // Put inside a loop it goes in with its own indent, and its number stays where the numbers are.
    const inward = indents[0]![same[i]!]! - indents[1]![i]!
    if (!less && Math.abs(inward) > 2) line.querySelector('code')?.animate([{ transform: `translateX(${inward}px)` }, { transform: 'none' }], GLIDES)
    if (!less) glide(line, stands, [stands.left, stands.top], 0, stood.top - stands.top - down, stood.height / stands.height)
  })
  return now
}

const GRAPH = 'svg[data-plane]'
/** What is on a graph, each kind in the order it was written: what is new comes after what was there. */
const ON_GRAPH = ['.sx-plot-curve', '.sx-plot-point', '.sx-plot-labels > *']
function graphStays(before: Element, column: Element, less: boolean): Element | null {
  const [old, now] = [before, column].map(page => page.querySelector<SVGSVGElement>(GRAPH))
  if (!old || !now) return null
  const [was, is] = [old, now].map(graph => graph.dataset.plane!.split(' ').map(Number))
  if (was!.slice(0, 4).join() !== is!.slice(0, 4).join()) return null
  /** Where the plane itself lies on the screen: its left, its top and its width. */
  const planeOf = (graph: SVGSVGElement, [, , , , left, right, top]: number[]) => {
    const box = graph.getBoundingClientRect()
    const unit = box.width / (graph.viewBox.baseVal.width || box.width)
    return { box, left: box.left + left! * unit, top: box.top + top! * unit, width: (right! - left!) * unit }
  }
  const [from, to] = [planeOf(old, was!), planeOf(now, is!)]
  // The ground it lies on goes with it, by its upper edge, and the old one fades behind that.
  const [under, ground] = [old, now].map(graph => graph.closest<HTMLElement>('.sx-lesson-view'))
  const lifts = under && ground ? under.getBoundingClientRect().top - ground.getBoundingClientRect().top : 0
  ;(old.closest<HTMLElement>('.sx-plot-sheet') ?? old).style.visibility = 'hidden'
  if (!less && Math.abs(lifts) > 0.5) ground!.animate([{ transform: `translateY(${lifts}px)` }, { transform: 'none' }], GLIDES)
  if (!less) glide(now, to.box, [to.left, to.top], from.left - to.left, from.top - to.top - lifts, from.width / to.width)
  for (const kind of ON_GRAPH) {
    const had = old.querySelectorAll(kind).length
    now.querySelectorAll(kind).forEach((one, i) => {
      if (i >= had) one.animate(FADES, less ? { duration: 120 } : COMES)
      // A name that was there does not come in again.
      else one.getAnimations?.().forEach(comes => comes.finish())
    })
  }
  return now
}
