import './carry.css'

/**
 * The course that is open on a page and leads Home is one thing, so between the two it changes place and size and is never
 * swapped: its wall, its picture and its name go from one to the other over the page, and only the words around them come
 * and go. What moves is a copy on a layer of its own, because the page is a sheet that passes over Home.
 */
interface Face {
  root: HTMLElement
  wall: HTMLElement
  picture: HTMLCanvasElement
  name: HTMLElement
  words: HTMLElement[]
}

const FACES = {
  home: { root: '.sx-home-lead[data-course-id]', wall: '.sx-press-face', picture: '.sx-home-lead-object', name: '.sx-home-lead-course', words: '.sx-home-lead-top, .sx-home-lead-stage, .sx-home-lead-foot' },
  open: { root: '.sx-site-main .sx-open-head', wall: '.sx-course-ground', picture: '.sx-open-object', name: '.sx-open-name', words: '.sx-open-line, .sx-open-blurb, .sx-open-far, .sx-open-menu' },
  row: { root: '.sx-site-main .sx-crow[data-unfolded] .sx-crow-press', wall: '.sx-course-ground', picture: '.sx-crow-object', name: '.sx-crow-name', words: '.sx-crow-line' },
} as const

function face(kind: keyof typeof FACES): Face | null {
  const { root: at, wall: on, picture: drawn, name: called, words } = FACES[kind]
  const root = [...document.querySelectorAll<HTMLElement>(at)].find(el => el.checkVisibility())
  const [wall, picture, name] = [on, drawn, called].map(part => root?.querySelector<HTMLElement>(part))
  if (!root || !wall || !name || !(picture instanceof HTMLCanvasElement)) return null
  return { root, wall, picture, name, words: [...root.querySelectorAll<HTMLElement>(words)] }
}

const courseOf = ({ root }: Face) => root.closest<HTMLElement>('[data-course-id]')?.dataset.courseId

interface Box { left: number; top: number; width: number; height: number }
/** Where the first line of a name starts, its middle, and how large its letters are. */
interface Line { left: number; middle: number; size: number }
/** Where the course is, and how much of each side's own words is seen. */
export interface Carried { wall: Box; picture: Box; name: Line; home: number; page: number }

const boxOf = (el: HTMLElement): Box => el.getBoundingClientRect()

/** A picture stands on the bottom of its box, in the middle, as large as fits. */
function drawnBox(canvas: HTMLCanvasElement): Box {
  const box = boxOf(canvas)
  const scale = Math.min(box.width / canvas.width, box.height / canvas.height)
  const [width, height] = [canvas.width * scale, canvas.height * scale]
  return { left: box.left + (box.width - width) / 2, top: box.top + box.height - height, width, height }
}

function lineOf(el: HTMLElement): Line {
  const box = boxOf(el)
  const style = getComputedStyle(el)
  const scale = el.offsetWidth ? box.width / el.offsetWidth : 1
  const size = parseFloat(style.fontSize)
  return { left: box.left, middle: box.top + ((parseFloat(style.lineHeight) || size * 1.2) / 2) * scale, size: size * scale }
}

/** The transform that stands a box where another one is; it is scaled from its own corner. */
const stand = (own: Box, at: Box) => `translate(${at.left - own.left}px, ${at.top - own.top}px) scale(${at.width / own.width}, ${at.height / own.height})`
const standLine = (own: Line, at: Line) => `translate(${at.left - own.left}px, ${at.middle - own.middle}px) scale(${at.size / own.size})`
/** Words keep their distance to the bottom left corner of the wall. */
const follow = (own: Box, at: Box) => `translate(${at.left - own.left}px, ${at.top + at.height - own.top - own.height}px)`

let layer: { el: HTMLElement; home: Face; page: Face; hidden: HTMLElement[] } | null = null

/** Where the course is on its way just now, for a movement that is turned round. */
export function carriedNow(): Carried | null {
  if (!layer) return null
  const { home, page } = layer
  const seen = (word: HTMLElement | undefined) => (word ? Number(getComputedStyle(word).opacity) : 0)
  return { wall: boxOf(home.wall), picture: drawnBox(home.picture), name: lineOf(home.name), home: seen(home.words[0]), page: seen(page.words[0]) }
}

export function putDown(): void {
  layer?.el.remove()
  for (const el of layer?.hidden ?? []) delete el.dataset.carried
  layer = null
}

/** A copy that stands where the original is, whatever it is inside of. */
function copy<T extends HTMLElement>(el: T): T {
  const twin = el.cloneNode(true) as T
  const box = boxOf(el)
  const [from, to] = [el, twin].map(one => [one, ...one.querySelectorAll<HTMLElement>('*')]) as [HTMLElement[], HTMLElement[]]
  from.forEach((one, i) => {
    const own = to[i]!
    own.removeAttribute('id')
    own.removeAttribute('data-testid')
    if (one instanceof HTMLCanvasElement) (own as HTMLCanvasElement).getContext('2d')?.drawImage(one, 0, 0)
    // Sizes that are a part of the box around it would be another size here.
    if (one.textContent && one instanceof HTMLElement) own.style.fontSize = getComputedStyle(one).fontSize
  })
  Object.assign(twin.style, { position: 'absolute', inset: 'auto', left: `${box.left}px`, top: `${box.top}px`, // A name is a part of a pixel wider than it says, and would wrap.
    width: `${el.offsetWidth + (el.textContent ? 1 : 0)}px`, height: `${el.offsetHeight}px`, margin: '0', transform: 'none' })
  return twin
}

/** The original's own surroundings without their boxes, so a copy is styled as the original is. */
function around(root: HTMLElement, layer: HTMLElement): HTMLElement {
  const chain: HTMLElement[] = []
  for (let el: HTMLElement | null = root; el && !el.matches('.sx-home-first, .sx-library, .sx-library-list, .sx-site-main'); el = el.parentElement) chain.unshift(el)
  return chain.reduce<HTMLElement>((parent, el) => {
    const shell = el.cloneNode(false) as HTMLElement
    for (const name of ['id', 'data-testid', 'href']) shell.removeAttribute(name)
    shell.classList.add('sx-carry-around')
    return parent.appendChild(shell)
  }, layer)
}

function twinOf(real: Face, layer: HTMLElement): Face {
  const root = around(real.root, layer)
  const wall = copy(real.wall.matches('.sx-course-ground') ? real.wall : real.wall.querySelector<HTMLElement>('.sx-course-ground')!)
  wall.classList.add('sx-carry-wall')
  const round = [real.wall, real.root].map(el => getComputedStyle(el).borderRadius).find(radius => radius !== '0px')
  if (round) wall.style.borderRadius = round
  const floor = real.root.querySelector<HTMLElement>('.sx-home-lead-words')
  if (floor) {
    const twin = floor.cloneNode(false) as HTMLElement
    twin.classList.add('sx-carry-floor')
    twin.style.height = `${floor.offsetHeight}px`
    wall.append(twin)
    wall.classList.add('sx-carry-raised')
  }
  const [picture, name, words] = [copy(real.picture), copy(real.name), real.words.map(copy)]
  root.append(wall, picture, name, ...words)
  return { root, wall, picture, name, words }
}

/** Takes the course along, or null when it is not on both sides, or not in sight on the page. */
export function carry(way: 'home' | 'into', was: Carried | null, under: number, clock: { duration: number; easing: string }): Animation[] {
  putDown()
  const home = face('home')
  const page = face('open') ?? face('row')
  if (!home || !page || courseOf(home) !== courseOf(page)) return []
  const seen: Carried = { wall: boxOf(page.wall), picture: drawnBox(page.picture), name: lineOf(page.name), home: 0, page: 1 }
  const own: Carried = { wall: boxOf(home.wall), picture: drawnBox(home.picture), name: lineOf(home.name), home: 1, page: 0 }
  const middle = seen.wall.top + seen.wall.height / 2
  if (!was && (middle < under || seen.wall.top > window.innerHeight * 0.8)) return []
  const [from, to] = way === 'home' ? [was ?? seen, own] : [was ?? own, seen]

  const el = document.createElement('div')
  el.className = 'sx-carry'
  el.setAttribute('aria-hidden', 'true')
  el.inert = true
  // Home's wall lies under the page's, which goes as the course leaves the page and comes as it arrives there.
  const twins = { home: twinOf(home, el), page: twinOf(page, el) }
  twins.page.picture.remove()
  const hidden = [home.root, page.root]
  for (const one of hidden) one.dataset.carried = ''
  document.querySelector('.sx-shell')!.append(el)
  layer = { el, home: twins.home, page: twins.page, hidden }

  const go = (one: HTMLElement, transforms: [string, string], origin = '0 0') => {
    one.style.transformOrigin = origin
    return one.animate({ transform: transforms }, { ...clock, fill: 'both' })
  }
  const sight = (one: HTMLElement, frames: Keyframe[]) => one.animate(frames, { duration: clock.duration, fill: 'both' })
  const drawn = boxOf(home.picture)
  const moves = [
    go(twins.home.wall, [stand(own.wall, from.wall), stand(own.wall, to.wall)]),
    go(twins.page.wall, [stand(seen.wall, from.wall), stand(seen.wall, to.wall)]),
    go(twins.home.picture, [stand(own.picture, from.picture), stand(own.picture, to.picture)], `${own.picture.left - drawn.left}px ${own.picture.top - drawn.top}px`),
    // Home's wall is a raised key and the page's lies flat, so only one of them is seen at the page's end.
    sight(twins.home.wall, way === 'home' ? [{ opacity: 0 }, { opacity: 1, offset: 0.05 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: 0.62 }, { opacity: 0, offset: 0.75 }, { opacity: 0 }]),
    sight(twins.page.wall, [{ opacity: from.page }, { opacity: to.page, offset: way === 'home' ? 0.4 : 0.6 }, { opacity: to.page }]),
  ]
  const changes = way === 'home' ? 0.36 : 0.08
  for (const [side, at] of [['home', own], ['page', seen]] as const) {
    const twin = twins[side]
    const comes = to[side] === 1
    const half = parseFloat(getComputedStyle(twin.name).lineHeight) / 2 || at.name.size * 0.6
    moves.push(
      go(twin.name, [standLine(at.name, from.name), standLine(at.name, to.name)], `0 ${half}px`),
      // The small name on Home is gone before it has grown.
      sight(twin.name, [{ opacity: from[side] }, { opacity: from[side], offset: changes }, { opacity: to[side], offset: changes + 0.06 }, { opacity: to[side] }]),
      ...twin.words.flatMap(word => [
        go(word, [follow(at.wall, from.wall), follow(at.wall, to.wall)]),
        sight(word, comes ? [{ opacity: from[side] }, { opacity: from[side], offset: 0.38 }, { opacity: 1, offset: 0.72 }, { opacity: 1 }] : [{ opacity: from[side] }, { opacity: 0, offset: 0.16 }, { opacity: 0 }]),
      ]),
    )
  }
  return moves
}
