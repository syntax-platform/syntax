// The loop that rests, the letters as things to hit, and picking things up with the mouse are adapted from T3 Code's
// marketing home physics, lib/logoPhysics.ts (MIT, see THIRD-PARTY-NOTICES.md). What happens here is Syntax's.
import Matter from 'matter-js'
import { aimAt, aimed, at, FASTEST, frontUp, PULL, SCENES, start, type Point, type Shape, type Throw } from './world'

const { Bodies, Body, Composite, Constraint, Engine, Events } = Matter

const STEP = 1000 / 120
const STAR = 0b0001
const RUBBLE = 0b0010
const FRONT = 0b0100
const TITLE = 0b1000
/** ING. Until READ is down a star flies past in front of it, so it is never in the way. */
const STAYS = 0b10000
/** The most stars that stay lying about. The oldest goes first. */
const LYING = 9
/** How far the star is pulled back for the fastest throw, in art pixels. */
const REACH = { wide: 36, narrow: 28 } satisfies Record<Shape, number>

/** The fall of READ, in seconds after the hit. */
const HOLD_STILL = 0.09
const RECOIL = 0.16
const TEETER = 0.62
/** From letting go of the hill to DO coming down. */
const CLEARED = 0.62

type Part = 'learn' | 'read' | 'ing' | 'do'

/** A letter of the title. It rocks about its foot, or its rope about the top of the screen, and always comes back. */
interface Piece {
  el: HTMLElement
  part: Part
  body: Matter.Body
  x: number
  y: number
  w: number
  h: number
  rest: number
  lean: number
  speed: number
  lift: number
  rise: number
}

/** Something loose, that lies where it fell. */
interface Loose {
  el: HTMLElement
  body: Matter.Body
  w: number
  h: number
  /** Where its element is without a transform. */
  left: number
  top: number
  hard: number
}

interface Bit {
  x: number
  up: number
  vx: number
  vup: number
  size: number
  life: number
  born: number
  colour: string
  heavy: boolean
}

const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const between = (a: number, b: number) => a + Math.random() * (b - a)

export function play(world: HTMLElement) {
  const land = world.querySelector<HTMLElement>('.land')!
  const sign = world.querySelector<HTMLElement>('.sign')!
  const canvas = world.querySelector('canvas')!
  const held = world.querySelector<HTMLButtonElement>('.held')!
  const again = world.querySelector<HTMLButtonElement>('.again')!
  const ctx = canvas.getContext('2d')!

  let shape: Shape = 'narrow'
  let scene = SCENES.narrow
  let p = 3
  /** The picture's left edge and foot, from the world's corner. */
  let west = 0
  let foot = 0
  let seen = 0

  /** Keeps what fell clear of the slingshot. */
  let beside: Matter.Body
  const engine = Engine.create({ positionIterations: 10, velocityIterations: 8 })
  let pieces: Piece[] = []
  let loose: Loose[] = []
  let bits: Bit[] = []

  let state: 'set' | 'going' | 'done' = 'set'
  /** Seconds since the hit; negative before one. */
  let since = -1
  let struck = 0
  let push = 1
  let coming: { piece: Piece; at: number; landed: boolean }[] = []

  let pulled: Point = { x: 0, up: 0 }
  let hold: 'rest' | 'hand' | 'keys' | 'show' | 'spring' | 'gone' = 'rest'
  let aim: Throw | null = null
  let flight: { star: Loose; thrown: Throw; from: Point; time: number; touched: boolean; down: boolean } | null = null
  let miss: { thrown: Throw; from: Point; time: number; age: number } | null = null
  let grip: Matter.Constraint | null = null
  let touched = false
  let frame = 0
  let last = 0
  let calm = 0
  let was: number[] = []

  const toX = (x: number) => west + (scene.w / 2 + x) * p
  const toY = (up: number) => foot - up * p
  const toArt = (x: number, y: number): Point => ({ x: (x - west) / p - scene.w / 2, up: (foot - y) / p })

  // ---- Setting it up ----

  function measure() {
    const style = getComputedStyle(world)
    shape = style.getPropertyValue('--shape').trim() as Shape
    scene = SCENES[shape]
    p = Number(style.getPropertyValue('--p'))
    const [box, picture] = [world.getBoundingClientRect(), land.getBoundingClientRect()]
    west = picture.left - box.left
    foot = picture.bottom - box.top
    seen = box.width
    canvas.width = scene.w
    canvas.height = scene.h
  }

  function setUp() {
    measure()
    Composite.clear(engine.world, false)
    engine.gravity.y = (PULL * p) / 1000
    for (const { el } of loose) if (el.classList.contains('thrown')) el.remove()
    loose = []
    bits = []
    coming = []
    flight = miss = grip = null
    since = -1
    const box = world.getBoundingClientRect()
    pieces = [...world.querySelectorAll<HTMLElement>('.letter')].map(el => {
      el.style.transform = 'none'
      const rect = el.getBoundingClientRect()
      const lean = getComputedStyle(el).getPropertyValue('--lean')
      const part = el.dataset.part as Part
      const [x, y] = [rect.left - box.left + rect.width / 2, rect.top - box.top + rect.height / 2]
      const body = Bodies.rectangle(x, y, rect.width, rect.height, { isStatic: true, restitution: 0.3, collisionFilter: { category: part === 'ing' ? STAYS : TITLE, mask: STAR } })
      return { el, part, body, x, y, w: rect.width, h: rect.height, rest: (Number.parseFloat(lean) * Math.PI) / 180, lean: 0, speed: 0, lift: 0, rise: 0 }
    })
    // The ground in front, in short straight pieces, and a wall at each side of the screen.
    const ground: Matter.Body[] = []
    const step = scene.w / 60
    for (let x = -scene.w / 2; x < scene.w / 2; x += step) {
      const [a, b] = [frontUp(scene, x), frontUp(scene, x + step)]
      ground.push(Bodies.rectangle(toX(x + step / 2), toY((a + b) / 2) + 150, step * p + 4, 300, { isStatic: true, angle: -Math.atan2(b - a, step), friction: 0.9, collisionFilter: { category: FRONT, mask: STAR | RUBBLE } }))
    }
    const wall = (x: number, mask = STAR | RUBBLE) => Bodies.rectangle(x, 0, 200, 9000, { isStatic: true, restitution: 0.3, collisionFilter: { category: FRONT, mask } })
    beside = wall(toX(scene.seat + 17) - 100, RUBBLE)
    Composite.add(engine.world, [...ground, wall(p * 2 - 100), wall(seen + 100 - p * 6), ...pieces.filter(piece => piece.part !== 'do').map(piece => piece.body)])
    for (const piece of pieces) {
      piece.el.style.visibility = piece.part === 'do' ? 'hidden' : 'visible'
      if (piece.part === 'read') crack(piece, false)
      show(piece)
    }
    state = 'set'
    again.hidden = true
    hold = 'rest'
    pulled = { x: 0, up: 0 }
    held.style.visibility = ''
    wake()
  }

  const of = (part: Part) => pieces.filter(piece => piece.part === part)

  function crack({ el }: Piece, broken: boolean) {
    for (const [selector, attribute] of [['source', 'srcset'], ['img', 'src']] as const) {
      const image = el.querySelector<HTMLElement>(selector)!
      const other = image.dataset.cracked!
      if (broken === ('whole' in image.dataset)) continue
      if (broken) {
        image.dataset.whole = image.getAttribute(attribute)!
        image.setAttribute(attribute, other)
      } else {
        image.setAttribute(attribute, image.dataset.whole!)
        delete image.dataset.whole
      }
    }
  }

  function show(piece: Piece) {
    const { el, part, x, y, h, rest, lean, lift } = piece
    const angle = rest + lean
    // The sign turns about the top of the screen, the others about the edge they are leaning over.
    const arm = part === 'learn' ? -y : h / 2
    const side = part === 'learn' ? 0 : Math.sign(angle) * piece.w * 0.5
    const [dx, dy] = [-side, -arm]
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const cx = side + dx * cos - dy * sin
    const cy = arm + dx * sin + dy * cos - lift
    el.style.transform = `translate(${cx}px, ${cy}px) rotate(${angle}rad)`
    Body.setPosition(piece.body, { x: x + cx, y: y + cy })
    Body.setAngle(piece.body, angle)
  }

  // ---- The hit ----

  function knock(piece: Piece, star: Matter.Body) {
    state = 'going'
    since = 0
    miss = null
    const read = of('read')
    struck = read.indexOf(piece)
    push = Math.sign(star.velocity.x) || 1
    crack(piece, true)
    const hit = toArt(star.position.x, star.position.y)
    burst(hit, 16, ['#707290', '#aaaec6', '#3a3854'], 150, true)
    burst(hit, 8, ['#ffffff', '#ffe27a'], 210, false)
    shake(5)
    Body.setVelocity(star, { x: star.velocity.x * -0.35, y: -Math.abs(star.velocity.y) * 0.3 - 3 })
    for (const { body } of read) Composite.remove(engine.world, body)
  }

  /** Back from the blow against ING, then the other way, slower and slower to the point where it might stay, and over. */
  function topple(dt: number) {
    since += dt
    const t = since - HOLD_STILL
    if (t < 0) return
    const read = of('read')
    const [first] = read
    if (first && t >= RECOIL && t - dt < RECOIL) for (const piece of of('ing')) piece.speed += push * 0.5
    let over = true
    for (const [i, piece] of read.entries()) {
      const mine = t - Math.abs(i - struck) * 0.05
      const far = 1 - Math.abs(i - struck) * 0.12
      if (mine < 0) {
        over = false
        continue
      }
      if (mine < RECOIL) piece.lean = push * 0.11 * far * Math.sin((mine / RECOIL) * Math.PI * 0.5)
      else {
        const k = clamp((mine - RECOIL) / TEETER)
        // It swings back past upright, hangs at the edge with a shiver, and only then goes.
        const swing = 1 - (1 - k) ** 2.6
        piece.lean = push * far * (0.11 - swing * 0.36) + Math.sin(k * 26) * 0.012 * (1 - k)
        if (Math.random() < 0.05) burst({ ...toArt(piece.x - push * piece.w * 0.4, piece.y + piece.h / 2) }, 1, ['#707290', '#aaaec6'], 20, true)
        if (k < 1) over = false
      }
      show(piece)
    }
    if (!over) return
    for (const [i, piece] of read.entries()) {
      crack(piece, true)
      const { body, w, h, el } = piece
      const free = Bodies.rectangle(body.position.x, body.position.y, w, h, {
        angle: body.angle, restitution: 0.18, friction: 0.7, density: 0.006, frictionAir: 0.002, chamfer: { radius: 3 },
        collisionFilter: { category: RUBBLE, mask: RUBBLE | FRONT | STAR },
      })
      // Each one towards its own piece of ground, in the time it takes to get there.
      const [here, to] = [toArt(body.position.x, body.position.y), scene.falls[i]!]
      const takes = Math.sqrt((2 * (here.up - frontUp(scene, to))) / PULL)
      Body.setVelocity(free, { x: (((to - here.x) / takes) * p) / 60, y: -p * between(0.2, 0.6) })
      Body.setAngularVelocity(free, -push * between(0.02, 0.045))
      Composite.add(engine.world, free)
      loose.push({ el, body: free, w, h, left: piece.x - w / 2, top: piece.y - h / 2, hard: 0 })
      grabbable(el, free)
    }
    pieces = pieces.filter(piece => piece.part !== 'read')
    since = -1
    Composite.add(engine.world, beside)
    coming = of('do').map((piece, i) => ({ piece, at: -CLEARED - i * 0.24, landed: false }))
  }

  /** DO comes down out of the sky, a letter at a time, and everything feels it. */
  function comeDown(dt: number) {
    for (const drop of coming) {
      if (drop.landed) continue
      drop.at += dt
      const { piece } = drop
      const high = piece.y + piece.h
      const takes = Math.sqrt((2 * high) / (PULL * p * 2.6))
      if (drop.at < 0) continue
      piece.el.style.visibility = 'visible'
      const k = drop.at / takes
      piece.lift = Math.max(0, high * (1 - k * k))
      show(piece)
      if (k < 1) continue
      drop.landed = true
      slam(piece)
    }
    if (!coming.length || coming.some(drop => !drop.landed)) return
    coming = []
    state = 'done'
    dispatchEvent(new Event('syntax:done'))
    setTimeout(() => {
      if (state === 'done') again.hidden = false
    }, 1400)
  }

  function slam(piece: Piece) {
    Composite.add(engine.world, piece.body)
    const under = toArt(piece.x, piece.y + piece.h / 2)
    for (const side of [-1, 1])
      for (let i = 0; i < 13; i++)
        bits.push({ x: under.x + side * between(0, piece.w / p / 2), up: under.up + between(0, 3), vx: side * between(30, 130), vup: between(10, 70), size: Math.random() < 0.4 ? 3 : 2, life: between(0.35, 0.8), born: 0, colour: ['#ffffff', '#e8e6f8', '#c9c6e2'][i % 3]!, heavy: false })
    burst({ x: under.x, up: under.up + piece.h / p / 2 }, 9, ['#ffe27a', '#ffffff'], 190, false)
    shake(9)
    for (const other of pieces) {
      if (other === piece) continue
      if (other.part === 'learn') other.speed += between(-0.55, 0.55)
      else {
        other.rise = p * between(34, 46)
        other.speed += Math.sign(other.x - piece.x) * between(0.7, 1.3)
      }
    }
    for (const { body, hard } of loose) if (hard > 0.3 || body.speed < 1) Body.setVelocity(body, { x: body.velocity.x + between(-1, 1), y: -p * between(0.9, 1.7) })
  }

  function shake(px: number) {
    const beat = [0, px, -px * 0.6, px * 0.35, -px * 0.15, 0].map(y => ({ transform: `translateY(${Math.round(y)}px)` }))
    for (const el of [land, sign]) el.animate(beat, { duration: 240, easing: 'steps(6)' })
  }

  function burst(from: Point, count: number, colours: string[], speed: number, heavy: boolean) {
    for (let i = 0; i < count; i++) {
      const a = between(0, Math.PI * 2)
      const fast = between(0.3, 1) * speed
      bits.push({ ...from, vx: Math.cos(a) * fast, vup: Math.sin(a) * fast + (heavy ? speed * 0.3 : 0), size: heavy ? Math.ceil(between(1, 4)) : 2, life: between(0.3, heavy ? 1.1 : 0.6), born: 0, colour: colours[i % colours.length]!, heavy })
    }
  }

  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB } of pairs) {
      const star = [bodyA, bodyB].find(body => body.collisionFilter.category === STAR)
      const other = star === bodyA ? bodyB : bodyA
      if (star && flight?.star.body === star) flight.touched ||= (other.collisionFilter.category & (TITLE | STAYS)) > 0 || !flight.down
      const piece = star && pieces.find(({ body }) => body === other)
      if (piece && star) {
        if (piece.part === 'read' && state === 'set') knock(piece, star)
        else if (star.speed > 1) {
          const above = (piece.y - star.position.y) / piece.h
          piece.speed += (star.velocity.x / p) * (piece.part === 'learn' ? 0.05 : 0.09 * (0.6 + above))
          burst(toArt(star.position.x, star.position.y), 5, ['#ffffff', '#ffe27a'], 90, false)
        }
      }
      for (const body of [bodyA, bodyB]) {
        const fallen = loose.find(item => item.body === body && item.el.classList.contains('letter'))
        if (!fallen || body.speed < p * 1.1) continue
        // Stone comes down on the ground.
        const under = toArt(body.position.x, body.bounds.max.y)
        if (fallen.hard < 2) {
          fallen.hard++
          shake(fallen.hard === 1 ? 4 : 2)
          for (let i = 0; i < 9; i++) bits.push({ x: under.x + between(-10, 10), up: under.up + 1, vx: between(-70, 70), vup: between(8, 46), size: i % 3 ? 2 : 3, life: between(0.3, 0.6), born: 0, colour: ['#e8e6f8', '#c9c6e2', '#aaaec6'][i % 3]!, heavy: false })
        }
      }
    }
  })

  // ---- Throwing ----

  /** What the star may touch of READ, in art pixels. */
  function reaches(thrown: Throw, from: Point): boolean {
    const read = of('read').map(({ x, y, w, h }) => ({ ...toArt(x, y), w: w / p / 2, h: h / p / 2 }))
    for (let t = 0; t < 2.5; t += 1 / 120) {
      const s = at(from, thrown, t)
      if (pieces.some(({ part, x, y, w, h }) => part === 'learn' && Math.abs(toX(s.x) - x) < w / 2 && Math.abs(toY(s.up) - y) < h / 2)) return false
      if (read.some(r => Math.abs(s.x - r.x) < r.w + 5 && Math.abs(s.up - r.up) < r.h + 4)) return true
      if (s.up < 0) return false
    }
    return false
  }

  /** Any fair throw finds READ: the nearest one that does, if it is not far from the one that was made. */
  function helped(thrown: Throw, from: Point): Throw {
    if (state !== 'set' || reaches(thrown, from)) return thrown
    for (let off = 1; off <= 24; off++)
      for (const side of [1, -1])
        for (const more of [1, 1.12, 0.88]) {
          const near = { angle: thrown.angle + (side * off * Math.PI) / 180, speed: Math.min(FASTEST, thrown.speed * more) }
          if (reaches(near, from)) return near
        }
    return thrown
  }

  /** Straight at READ: what a tap does, and what the star does when it is left alone. */
  function straight(): Throw {
    const read = of('read')
    const target = read[1] ?? of('do')[0] ?? of('ing')[0]!
    return aimAt(start(scene), { ...toArt(target.x, target.y + target.h * 0.12) }, FASTEST * 0.86)
  }

  function go(made: Throw) {
    if (hold === 'gone') return
    const from = start(scene)
    const thrown = helped(made, from)
    const el = document.createElement('span')
    el.className = 'thrown'
    el.append(held.firstElementChild!.cloneNode(true))
    held.before(el)
    const size = held.firstElementChild!.clientWidth
    // Five points: what meets the ground is a pentagon.
    const body = Bodies.polygon(toX(from.x), toY(from.up), 5, size * 0.42, { restitution: 0.45, friction: 0.6, frictionAir: 0, density: 0.004, collisionFilter: { category: STAR, mask: STAR | RUBBLE | FRONT | TITLE | (state === 'set' ? 0 : STAYS) } })
    const speed = (thrown.speed * p) / 60
    Body.setVelocity(body, { x: Math.cos(thrown.angle) * speed, y: -Math.sin(thrown.angle) * speed })
    Body.setAngularVelocity(body, 0.16 * (Math.sign(Math.cos(thrown.angle)) || 1))
    Composite.add(engine.world, body)
    const star = { el, body, w: 0, h: 0, left: west, top: foot - scene.h * p, hard: 0 }
    loose.push(star)
    grabbable(el, body)
    flight = { star, thrown, from, time: 0, touched: false, down: false }
    miss = null
    aim = null
    hold = 'gone'
    held.style.visibility = 'hidden'
    const stars = loose.filter(item => item.el.classList.contains('thrown'))
    for (const old of stars.slice(0, Math.max(0, stars.length - LYING))) {
      Composite.remove(engine.world, old.body)
      old.el.remove()
      loose = loose.filter(item => item !== old)
    }
    void next()
    wake()
  }

  /** The next star drops into the slingshot. */
  async function next() {
    await wait(700)
    if (hold !== 'gone') return
    pulled = { x: 0, up: 0 }
    hold = 'rest'
    held.style.visibility = ''
    held.firstElementChild!.animate([{ transform: 'translateY(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' })
    wake()
  }

  held.addEventListener('pointerdown', event => {
    if (event.button !== 0 || hold === 'gone') return
    event.preventDefault()
    held.setPointerCapture(event.pointerId)
    touched = true
    hold = 'hand'
    aim = null
    const reach = REACH[shape]
    const from = { x: event.clientX - pulled.x * p, y: event.clientY + pulled.up * p }
    let moved = false
    let trail = [{ x: event.clientX, y: event.clientY, at: event.timeStamp }]
    const move = (to: PointerEvent) => {
      const by = { x: (to.clientX - from.x) / p, up: (from.y - to.clientY) / p }
      const far = Math.hypot(by.x, by.up)
      moved ||= Math.hypot(to.clientX - event.clientX, to.clientY - event.clientY) > 6
      trail = [...trail.filter(point => to.timeStamp - point.at < 90), { x: to.clientX, y: to.clientY, at: to.timeStamp }]
      // Back or down is a pull on the band, which gives less and less. The other way it is only in the hand.
      const give = far > reach ? (reach + (far - reach) * 0.12) / far : 1
      const back = by.x < 0 || by.up < 0
      pulled = back ? { x: by.x * give, up: by.up * give } : by
      aim = moved && back && far > 2 ? { angle: Math.atan2(-by.up, -by.x), speed: FASTEST * clamp(0.35 + (far / reach) * 0.65) } : null
      wake()
    }
    const letGo = (end: PointerEvent) => {
      held.removeEventListener('pointermove', move)
      held.removeEventListener('pointerup', letGo)
      held.removeEventListener('pointercancel', letGo)
      if (hold !== 'hand') return
      const pull = aim
      aim = null
      const first = trail[0]!
      const time = Math.max(8, end.timeStamp - first.at)
      const flick = { x: (end.clientX - first.x) / time, up: (first.y - end.clientY) / time }
      const fast = Math.hypot(flick.x, flick.up)
      if (end.type === 'pointercancel') hold = 'spring'
      else if (!moved) go(straight())
      else if (pull) go(pull)
      // Tossed by hand: the way it was moving, as fast as it was moving.
      else if (fast > 0.3) go({ angle: Math.atan2(flick.up, flick.x), speed: FASTEST * clamp(0.55 + fast / 4) })
      else hold = 'spring'
      wake()
    }
    held.addEventListener('pointermove', move)
    held.addEventListener('pointerup', letGo)
    held.addEventListener('pointercancel', letGo)
    wake()
  })

  let keyed: Throw | null = null
  function pullTo(thrown: Throw | null) {
    aim = thrown
    const far = thrown ? (thrown.speed / FASTEST) * REACH[shape] * 0.8 : 0
    pulled = thrown ? { x: -Math.cos(thrown.angle) * far, up: -Math.sin(thrown.angle) * far } : { x: 0, up: 0 }
  }
  held.addEventListener('keydown', event => {
    const turn = { ArrowUp: 3, ArrowDown: -3 }[event.key] ?? 0
    const more = { ArrowLeft: 0.05, ArrowRight: -0.05 }[event.key] ?? 0
    if ((!turn && !more) || hold === 'gone') return
    event.preventDefault()
    touched = true
    keyed ??= straight()
    keyed = { angle: clamp(keyed.angle + (turn * Math.PI) / 180, -0.2, 1.9), speed: clamp(keyed.speed + more * FASTEST, FASTEST * 0.35, FASTEST) }
    hold = 'keys'
    pullTo(keyed)
    wake()
  })
  held.addEventListener('blur', () => {
    if (hold !== 'keys') return
    keyed = null
    hold = 'spring'
    aim = null
    wake()
  })
  // A pointer throws when it lets go, so a click that reaches here came from the keyboard or a screen reader.
  held.addEventListener('click', event => {
    if (event.detail !== 0) return
    touched = true
    go(keyed ?? straight())
    keyed = null
  })

  again.addEventListener('click', () => {
    touched = true
    setUp()
    for (const piece of of('read')) piece.el.animate([{ translate: '0 -40px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' })
    held.focus({ preventScroll: true })
  })

  /** With the mouse anything loose can be picked up and thrown. A finger stays free for scrolling. */
  function grabbable(el: HTMLElement, body: Matter.Body) {
    el.style.pointerEvents = 'auto'
    el.style.cursor = 'grab'
    el.onpointerdown = event => {
      if (event.pointerType === 'touch' || event.button !== 0) return
      event.preventDefault()
      touched = true
      el.setPointerCapture(event.pointerId)
      const box = world.getBoundingClientRect()
      const point = (e: PointerEvent) => ({ x: e.clientX - box.left, y: e.clientY - box.top })
      const from = point(event)
      grip = Constraint.create({ pointA: from, bodyB: body, pointB: { x: from.x - body.position.x, y: from.y - body.position.y }, length: 0, stiffness: 0.12, damping: 0.1 })
      Composite.add(engine.world, grip)
      el.onpointermove = to => {
        if (grip) grip.pointA = point(to)
        wake()
      }
      el.onlostpointercapture = () => {
        if (grip) Composite.remove(engine.world, grip)
        grip = null
        el.onpointermove = null
        wake()
      }
      wake()
    }
  }

  // ---- Drawing, in the picture's own pixels ----

  const dot = (x: number, up: number, size = 1) => ctx.fillRect(Math.round(scene.w / 2 + x), Math.round(scene.h - up), size, size)
  function line(a: Point, b: Point, dash = 1, gap = 0) {
    const far = Math.hypot(b.x - a.x, b.up - a.up)
    for (let d = 0; d <= far; d++) if (d % (dash + gap) < dash) dot(a.x + ((b.x - a.x) * d) / (far || 1), a.up + ((b.up - a.up) * d) / (far || 1))
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (miss) {
      // A miss: where it was aimed, and how far it had fallen below that at every moment.
      const { thrown, from, time, age } = miss
      const grown = 1 - (1 - clamp(age / 0.45)) ** 3
      ctx.fillStyle = '#ffd34d'
      for (let t = 0; t < time; t += 0.02) dot(at(from, thrown, t).x, at(from, thrown, t).up)
      ctx.fillStyle = '#ffffff'
      line(from, aimed(from, thrown, time * grown), 3, 3)
      ctx.fillStyle = '#ff5470'
      for (let i = 1; i <= 7; i++) {
        const k = clamp((age - 0.35 - i * 0.09) / 0.3)
        if (!k) continue
        const [top, end] = [aimed(from, thrown, (time * i) / 7), at(from, thrown, (time * i) / 7)]
        line({ x: Math.round(top.x), up: top.up }, { x: Math.round(top.x), up: top.up - (top.up - end.up) * k * k }, 1, 1)
        dot(Math.round(top.x) - 0.5, top.up + 0.5, 2)
        if (k === 1) for (const dx of [-1, 0, 1]) dot(Math.round(end.x) + dx, end.up)
      }
    }
    if (flight && !flight.touched && !flight.down) {
      ctx.fillStyle = '#ffd34d'
      for (let t = 0; t < flight.time; t += 0.02) dot(at(flight.from, flight.thrown, t).x, at(flight.from, flight.thrown, t).up)
    }
    if (hold !== 'gone') {
      const seat = start(scene)
      ctx.fillStyle = '#3a1420'
      for (const side of [-8, 9]) for (const thick of [0, 1]) line({ x: seat.x + side, up: seat.up - thick }, { x: seat.x + pulled.x, up: seat.up + pulled.up - thick })
      if (aim) {
        ctx.fillStyle = '#ffffff'
        for (let i = 3; i <= 4 + (aim.speed / FASTEST) * 6; i++) dot(seat.x + Math.cos(aim.angle) * i * 5, seat.up + Math.sin(aim.angle) * i * 5, i < 7 ? 2 : 1)
      }
    }
    for (const bit of bits) {
      ctx.fillStyle = bit.colour
      dot(bit.x, bit.up, bit.born > bit.life * 0.65 ? Math.max(1, bit.size - 1) : bit.size)
    }
  }

  // ---- Moving ----

  function step(dt: number) {
    if (since >= 0) topple(dt)
    if (coming.length) comeDown(dt)
    // The world holds its breath for a moment at the hit.
    if (since >= 0 && since < HOLD_STILL) return
    for (const piece of pieces) {
      if ((piece.part === 'read' && since >= 0) || (piece.part === 'do' && coming.length && !coming.some(drop => drop.piece === piece && drop.landed))) continue
      if (!piece.lean && !piece.speed && !piece.lift && !piece.rise) continue
      const [stiff, slow, most] = piece.part === 'learn' ? [38, 1.7, 0.09] : [190, 9, 0.13]
      piece.speed += (-piece.lean * stiff - piece.speed * slow) * dt
      piece.lean = clamp(piece.lean + piece.speed * dt, -most, most)
      piece.rise -= PULL * p * dt * 1.4
      piece.lift = Math.max(0, piece.lift + piece.rise * dt)
      if (!piece.lift) piece.rise = 0
      if (Math.abs(piece.lean) < 0.0006 && Math.abs(piece.speed) < 0.006) piece.lean = piece.speed = 0
      show(piece)
    }
    if (flight && !flight.down) {
      flight.time += dt
      const { body } = flight.star
      const here = toArt(body.position.x, body.position.y)
      if (flight.time > 0.1 && here.up - 8 <= frontUp(scene, here.x)) {
        flight.down = true
        if (!flight.touched) miss = { thrown: flight.thrown, from: flight.from, time: flight.time, age: 0 }
      }
    }
    if (miss) miss.age += dt
    for (const bit of bits) {
      bit.born += dt
      bit.x += bit.vx * dt
      bit.up += bit.vup * dt
      if (bit.heavy) bit.vup -= PULL * dt
      else [bit.vx, bit.vup] = [bit.vx * 0.95, bit.vup * 0.95]
    }
    bits = bits.filter(bit => bit.born < bit.life && bit.up > 0)
    Engine.update(engine, STEP)
  }

  function tick(now: number) {
    frame = 0
    for (let spent = Math.min(now - last, 34); spent > 0; spent -= STEP) step(STEP / 1000)
    last = now
    if (hold === 'spring') {
      pulled = { x: pulled.x * 0.7, up: pulled.up * 0.7 }
      if (Math.hypot(pulled.x, pulled.up) < 0.3) {
        pulled = { x: 0, up: 0 }
        hold = 'rest'
      }
    }
    for (const { el, body, w, h, left, top } of loose) el.style.transform = `translate(${body.position.x - left - w / 2}px, ${body.position.y - top - h / 2}px)${w ? '' : ' translate(-50%, -50%)'} rotate(${body.angle}rad)`
    const seat = start(scene)
    held.style.transform = `translate(${(scene.w / 2 + seat.x + pulled.x) * p}px, ${(scene.h - seat.up - pulled.up) * p}px) translate(-50%, -50%)`
    draw()

    // At rest means nothing went anywhere for half a second. Contacts can tremble forever.
    const places = loose.flatMap(({ body }) => [body.position.x, body.position.y, body.angle * 40])
    const moved = places.length !== was.length || places.some((v, i) => Math.abs(v - was[i]!) > 1)
    if (moved) was = places
    const busy = moved || grip || bits.length || coming.length || since >= 0 || hold === 'spring' || hold === 'show' || hold === 'hand' || (miss && miss.age < 1.6) || pieces.some(({ lean, speed, lift }) => lean || speed || lift)
    if (busy) calm = now
    if (now - calm < 500) frame = requestAnimationFrame(tick)
  }

  function wake() {
    calm = performance.now()
    if (frame) return
    last = calm
    frame = requestAnimationFrame(tick)
  }

  // ---- Left alone ----

  async function pullSlowly(to: Throw, ms: number, keep: number): Promise<boolean> {
    if (touched || hold !== 'rest') return false
    hold = 'show'
    const from = performance.now()
    wake()
    return new Promise(resolve => {
      const pull = (now: number) => {
        if (hold !== 'show') return resolve(false)
        const k = clamp((now - from) / ms)
        const ease = k * k * (3 - 2 * k)
        pullTo({ angle: to.angle, speed: Math.max(1, to.speed * ease) })
        if (now - from < ms + keep) requestAnimationFrame(pull)
        else resolve(true)
      }
      requestAnimationFrame(pull)
    })
  }

  /** It shows that it can be pulled, twice. If still nobody has touched or scrolled anything, it does it itself, slowly. */
  async function alone() {
    const idle = () => !touched && scrollY < 8 && !document.hidden && state === 'set'
    for (const pause of [1100, 2300]) {
      await wait(pause)
      if (!idle()) return
      if (!(await pullSlowly({ ...straight(), speed: FASTEST * 0.5 }, 520, 160))) return
      aim = null
      hold = 'spring'
      wake()
    }
    await wait(3600)
    if (!idle()) return
    const thrown = straight()
    if (await pullSlowly(thrown, 1300, 420)) {
      hold = 'rest'
      go(thrown)
    }
  }

  setUp()
  let builtFor = `${innerWidth}`
  addEventListener('resize', () => {
    // A phone's bars come and go; only another width is another picture.
    if (builtFor === `${innerWidth}` && matchMedia('(hover: none)').matches) return
    builtFor = `${innerWidth}`
    const over = state !== 'set'
    setUp()
    if (over) finish()
  })

  /** As it is afterwards, at once. */
  function finish() {
    for (const piece of of('read')) {
      piece.el.style.visibility = 'hidden'
      Composite.remove(engine.world, piece.body)
    }
    for (const piece of of('do')) {
      piece.el.style.visibility = 'visible'
      Composite.add(engine.world, piece.body)
    }
    state = 'done'
    again.hidden = false
  }
  void alone()
}
