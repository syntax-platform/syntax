// The loop that rests, letters as things to hit and picking things up are adapted from T3 Code's marketing home physics,
// lib/logoPhysics.ts (MIT, see THIRD-PARTY-NOTICES.md). What happens here is Syntax's.
import Matter from 'matter-js'
import { stone, type Chunk, type Stone } from './stone'
import { aimAt, aimed, at, FASTEST, frontUp, PULL, SCENES, start, type Point, type Shape, type Throw } from './world'

const { Bodies, Body, Composite, Constraint, Engine, Events } = Matter

const STEP = 1000 / 120
const STAR = 0b0001
const RUBBLE = 0b0010
const FRONT = 0b0100
const TITLE = 0b1000
/** A letter of READ that has fallen, and what keeps those out of the slingshot's way. */
const SLAB = 0b10000
const FENCE = 0b100000
/** How far the star is pulled back for the fastest throw, in art pixels. */
const REACH = { wide: 40, narrow: 30 } satisfies Record<Shape, number>
/** How many pieces of READ stay on the ground. The rest go to dust where they land. */
const KEPT = { wide: 6, narrow: 3 } satisfies Record<Shape, number>
/** How many pieces a letter breaks into. */
const PIECES = { wide: 11, narrow: 7 } satisfies Record<Shape, number>
/** Where the next stars wait in the grass, from the slingshot. There is one for each hit that is left. */
const WAITING = { wide: [44, 74], narrow: [-31, -57] } satisfies Record<Shape, number[]>
/** Where a star that drops from the sky lands, from the slingshot: on the side where nothing lies. */
const BESIDE = { wide: -22, narrow: 15 } satisfies Record<Shape, number>
/** The world holds its breath at each hit, longer each time: seconds. */
const BREATH = [0.09, 0.11, 0.3] as const
/** The fall of READ after the first: struck back, then the other way to the point where it might stay, and over. */
const RECOIL = 0.16
const TEETER = 0.5
/** From letting go of the hill to DO coming down. */
const EMPTY = 0.62

const STONE = ['#707290', '#aaaec6', '#3a3854', '#8b8eaa']
const GOLD = ['#ffe27a', '#ffffff', '#ffd34d']
const DUST = ['#ffffff', '#e8e6f8', '#c9c6e2']

/** A star that waits its turn. */
interface Waiting {
  el: HTMLElement
  x: number
  /** Above where it stands, and how fast it goes up. */
  up: number
  speed: number
  late: number
}

type Part = 'learn' | 'by' | 'read' | 'ing' | 'do'

/** A letter of the title. READING rocks on its foot. LEARN BY floats, and drifts. Both always come back. */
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
  /** To the right of its place, and how fast it goes there. Only what floats does. */
  aside: number
  drift: number
  stone?: Stone
}

/** Something loose: a star that was thrown, or a piece of READ. */
interface Loose {
  el: HTMLElement
  body: Matter.Body
  star: boolean
  /** It has hit READ. One star is one hit, however often it bounces. */
  spent?: boolean
  /** The letter it is, if it is a whole one, and how often it has come down hard. */
  slab?: Piece
  thuds?: number
  /** Seconds since it first touched the ground. */
  down: number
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
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!

export function play(world: HTMLElement) {
  const front = world.querySelector<HTMLElement>('.front')!
  const behind = world.querySelector<HTMLElement>('.stars')!
  const hand = world.querySelector<HTMLElement>('.hand')!
  const moving = world.querySelectorAll<HTMLElement>('.land, .sign')
  const canvas = world.querySelector<HTMLCanvasElement>('.ink')!
  const held = world.querySelector<HTMLButtonElement>('.held')!
  const star = held.firstElementChild as HTMLElement
  const again = world.querySelector<HTMLButtonElement>('.again')!
  const ctx = canvas.getContext('2d')!

  let shape: Shape = 'narrow'
  let scene = SCENES.narrow
  let p = 3
  /** The picture's left edge and foot, from the world's corner. */
  let west = 0
  let foot = 0
  let seen = 0
  /** The words on the ground, which nothing may lie behind. */
  let words = { left: 0, right: 0, top: 0 }

  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 })
  let pieces: Piece[] = []
  let loose: Loose[] = []
  let bits: Bit[] = []

  /** READ stands, falls, lies there while DO has taken its place, and is blown to pieces. */
  let state: 'set' | 'falling' | 'down' | 'breaking' | 'done' = 'set'
  let hits = 0
  let since = 0
  let slabsAtStart = 0
  let push = 1
  /** What is left of the held breath, and how fast time goes after it. */
  let breath = 0
  let pace = 1
  let struck: Point = { x: 0, up: 0 }
  let coming: { piece: Piece; at: number; landed: boolean }[] = []

  let pulled: Point = { x: 0, up: 0 }
  let tug: Point = { x: 0, up: 0 }
  let hold: 'rest' | 'hand' | 'keys' | 'show' | 'spring' | 'enter' | 'gone' = 'gone'
  let entering = 0
  let queue: Waiting[] = []
  let comes: Waiting | null = null
  let rings: { from: Point; age: number }[] = []
  let fuse: { item: Loose; left: number }[] = []
  let aim: Throw | null = null
  let flight: { item: Loose; thrown: Throw; from: Point; time: number; touched: boolean; down: boolean } | null = null
  let miss: { thrown: Throw; from: Point; time: number; age: number } | null = null
  let grip: Matter.Constraint | null = null
  let carried: { piece: Piece; aside: number; lift: number } | null = null
  let touched = false
  let went = false
  let frame = 0
  let last = 0
  let calm = 0
  let was: number[] = []

  const toX = (x: number) => west + (scene.w / 2 + x) * p
  const toY = (up: number) => foot - up * p
  const toArt = (x: number, y: number): Point => ({ x: (x - west) / p - scene.w / 2, up: (foot - y) / p })
  const of = (...parts: Part[]) => pieces.filter(piece => parts.includes(piece.part))
  const floats = (piece: Piece) => piece.part === 'learn' || piece.part === 'by'

  // ---- Setting it up ----

  function setUp() {
    const style = getComputedStyle(world)
    shape = style.getPropertyValue('--shape').trim() as Shape
    scene = SCENES[shape]
    p = Number(style.getPropertyValue('--p'))
    const [box, picture] = [world.getBoundingClientRect(), front.getBoundingClientRect()]
    west = picture.left - box.left
    foot = picture.bottom - box.top
    seen = box.width
    const said = world.querySelector('.pitch')!.getBoundingClientRect()
    words = { left: said.left - box.left, right: said.right - box.left, top: said.top - box.top }
    canvas.width = scene.w
    canvas.height = scene.h

    Composite.clear(engine.world, false)
    engine.gravity.y = (PULL * p) / 1000
    for (const { el, slab } of loose) {
      if (!slab) el.remove()
      else {
        slab.stone?.whole()
        Object.assign(el.style, { zIndex: '', pointerEvents: '', cursor: '' })
        el.onpointerdown = null
      }
    }
    for (const piece of pieces) piece.stone?.whole()
    delete world.dataset.down
    loose = []
    bits = []
    coming = []
    flight = miss = grip = carried = null
    rings = []
    fuse = []
    hits = breath = 0
    pace = 1
    pieces = [...world.querySelectorAll<HTMLElement>('.letter[data-part]')].map(el => {
      el.style.transform = 'none'
      el.style.filter = ''
      const rect = el.getBoundingClientRect()
      const part = el.dataset.part as Part
      const [x, y] = [rect.left - box.left + rect.width / 2, rect.top - box.top + rect.height / 2]
      const body = Bodies.rectangle(x, y, rect.width, rect.height, { isStatic: true, restitution: 0.3, collisionFilter: { category: TITLE, mask: STAR } })
      const lean = Number.parseFloat(getComputedStyle(el).getPropertyValue('--lean'))
      return { el, part, body, x, y, w: rect.width, h: rect.height, rest: (lean * Math.PI) / 180, lean: 0, speed: 0, lift: 0, rise: 0, aside: 0, drift: 0 }
    })
    // The ground in front, in short straight pieces, and a wall at each side of the screen.
    const solid = { isStatic: true, friction: 0.9, restitution: 0.3, collisionFilter: { category: FRONT, mask: STAR | RUBBLE | SLAB } }
    const ground: Matter.Body[] = []
    const step = scene.w / 60
    for (let x = -scene.w / 2; x < scene.w / 2; x += step) {
      const [a, b] = [frontUp(scene, x), frontUp(scene, x + step)]
      ground.push(Bodies.rectangle(toX(x + step / 2), toY((a + b) / 2) + 150, step * p + 4, 300, { ...solid, angle: -Math.atan2(b - a, step) }))
    }
    const wall = (x: number) => Bodies.rectangle(x, 0, 200, 9000, solid)
    Composite.add(engine.world, [...ground, wall(p - 100), wall(seen + 100 - p), Bodies.rectangle(toX(scene.seat + (shape === 'wide' ? 24 : -22)), foot - 60 * p, 4 * p, 240 * p, { ...solid, collisionFilter: { category: FENCE, mask: SLAB } }), ...pieces.filter(piece => piece.part !== 'do').map(piece => piece.body)])
    for (const piece of pieces) {
      piece.el.style.visibility = piece.part === 'do' ? 'hidden' : 'visible'
      show(piece)
    }
    state = 'set'
    again.hidden = true
  }

  function show(piece: Piece) {
    const { el, x, y, h, w, rest, lean, lift, aside } = piece
    const angle = rest + lean
    // What floats turns about its middle, what stands about the edge it is leaning over.
    const arm = floats(piece) ? 0 : h / 2
    const side = floats(piece) ? 0 : Math.sign(angle) * w * 0.5
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const cx = aside + side - side * cos + arm * sin
    const cy = arm - side * sin - arm * cos - lift
    el.style.transform = `translate(${cx}px, ${cy}px) rotate(${angle}rad)`
    Body.setPosition(piece.body, { x: x + cx, y: y + cy })
    Body.setAngle(piece.body, angle)
  }

  // ---- READ ----

  const turned = (x: number, y: number, by: number) => ({ x: x * Math.cos(by) - y * Math.sin(by), y: x * Math.sin(by) + y * Math.cos(by) })
  /** A point of the world, in a letter's own picture, however it lies. */
  function onStone({ body, w, h, stone: skin }: Piece, point: Point) {
    const { x, y } = turned(toX(point.x) - body.position.x, toY(point.up) - body.position.y, -body.angle)
    const deep = skin!.h - h / p - 2
    return { x: clamp((x + w / 2) / p + 1, 3, skin!.w - deep - 3), y: clamp((y + h / 2) / p + deep + 1, deep + 3, skin!.h - 3) }
  }
  /** And back. */
  function offStone({ body, w, h, stone: skin }: Piece, x: number, y: number): Point {
    const deep = skin!.h - h / p - 2
    const off = turned((x - 1) * p - w / 2, (y - deep - 1) * p - h / 2, body.angle)
    return toArt(body.position.x + off.x, body.position.y + off.y)
  }

  const slabs = () => loose.filter((item): item is Loose & { slab: Piece } => !!item.slab)

  /** The first hit: it cracks where it was struck, and the row is knocked off its feet. */
  function knock(piece: Piece, body: Matter.Body) {
    hits = 1
    state = 'falling'
    since = 0
    miss = null
    breath = BREATH[0]
    struck = toArt(body.position.x, body.position.y)
    push = Math.sign(body.velocity.x) || 1
    const read = of('read')
    const middle = read.indexOf(piece)
    for (const each of read) {
      each.stone ??= stone(each.el, PIECES[shape])
      const off = Math.abs(read.indexOf(each) - middle)
      const { x, y } = each === piece ? onStone(piece, struck) : { x: push * (read.indexOf(each) - middle) > 0 ? 0 : each.stone.w, y: each.stone.h * 0.5 }
      each.stone.crack(x, y, each.stone.h * (off ? 0.42 : 0.62), false)
      Composite.remove(engine.world, each.body)
    }
    Body.setVelocity(body, { x: body.velocity.x * -0.4, y: -Math.abs(body.velocity.y) * 0.25 - p })
    burst(struck, 18, STONE, 150, true)
    burst(struck, 9, GOLD, 210, false)
    shake(6)
    for (const each of queue) {
      burst({ x: scene.seat + each.x, up: floor(each.x) + each.up }, 10, GOLD, 110, false)
      each.el.remove()
    }
    queue = []
  }

  /** Back from the blow, then the other way, slower and slower to the point where it might stay, and over. */
  function topple(dt: number) {
    const before = since
    since += dt
    const read = of('read')
    const middle = Math.max(0, read.findIndex(({ x }) => Math.abs(toArt(x, 0).x - struck.x) < 24))
    if (since >= RECOIL && before < RECOIL) for (const piece of of('ing')) piece.speed += push * 0.5
    let over = true
    for (const [i, piece] of read.entries()) {
      const off = Math.abs(i - middle)
      const mine = since - off * 0.05
      const far = push * (1 - off * 0.12)
      if (mine < RECOIL) piece.lean = far * 0.11 * Math.sin(clamp(mine / RECOIL) * Math.PI * 0.5)
      else {
        const k = clamp((mine - RECOIL) / TEETER)
        piece.lean = far * (0.11 - (1 - (1 - k) ** 2.6) * 0.36) + Math.sin(k * 26) * 0.012 * (1 - k)
      }
      over &&= mine >= RECOIL + TEETER
      show(piece)
    }
    if (!over) return
    world.dataset.down = ''
    for (const [i, piece] of read.entries()) {
      const { body, w, h, el } = piece
      const free = Bodies.rectangle(body.position.x, body.position.y, w, h, {
        angle: body.angle, restitution: 0.18, friction: 0.7, density: 0.006, frictionAir: 0.002, chamfer: { radius: p },
        collisionFilter: { category: SLAB, mask: SLAB | FRONT | STAR },
      })
      // Each one towards its own piece of ground, in the time it takes to get there.
      const [here, to] = [toArt(body.position.x, body.position.y), scene.falls[i]!]
      const takes = Math.sqrt((2 * Math.max(8, here.up - frontUp(scene, to))) / PULL)
      Body.setVelocity(free, { x: (((to - here.x) / takes) * p) / 60, y: -p * between(0.2, 0.6) })
      Body.setAngularVelocity(free, -push * between(0.02, 0.045))
      Composite.add(engine.world, free)
      piece.body = free
      el.style.zIndex = '3'
      loose.push({ el, body: free, star: false, down: 0, slab: piece, thuds: 0 })
      grabbable(el, free)
    }
    pieces = pieces.filter(piece => piece.part !== 'read')
    coming = of('do').map((piece, i) => ({ piece, at: -EMPTY - i * 0.2, landed: false }))
  }

  /** The second and the third, where it lies: light comes through every crack, and then nothing holds it. */
  function strike(item: Loose & { slab: Piece }, body: Matter.Body) {
    hits++
    miss = null
    struck = toArt(body.position.x, body.position.y)
    push = Math.sign(body.velocity.x) || 1
    breath = BREATH[hits - 1] ?? 0
    Body.setVelocity(body, { x: body.velocity.x * -0.4, y: -Math.abs(body.velocity.y) * 0.25 - p * 2 })
    const near = slabs().sort((a, b) => Math.abs(a.body.position.x - item.body.position.x) - Math.abs(b.body.position.x - item.body.position.x))
    if (hits === 2) {
      for (const [i, { slab, body: lying }] of near.entries()) {
        const skin = slab.stone!
        const { x, y } = i ? { x: skin.w / 2, y: skin.h * 0.6 } : onStone(slab, struck)
        skin.crack(x, y, skin.h * 2, true)
        Body.setVelocity(lying, { x: push * p * between(0.1, 0.5), y: -p * (2.1 - i * 0.35) })
        Body.setAngularVelocity(lying, push * between(0.02, 0.06))
        for (const chunk of skin.shed(i ? 1 : 2)) fly(slab, chunk, 40, 80)
      }
      burst(struck, 28, STONE, 200, true)
      burst(struck, 16, GOLD, 260, false)
      shake(9)
      return
    }
    // The breath before it goes: the light in it takes over.
    state = 'breaking'
    for (const { slab } of near) slab.el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6) sepia(0.6) saturate(2)' }, { filter: 'brightness(6)' }], { duration: BREATH[2] * 1000, easing: 'cubic-bezier(0.7, 0, 1, 1)', fill: 'forwards', id: 'glow' })
    slabsAtStart = near.length
    fuse = near.map((each, i) => ({ item: each, left: i * 0.085 }))
    shake(5)
  }

  /** One letter after another, the one that was struck first, and the last one takes the sky with it. */
  function blast(dt: number) {
    for (const each of fuse) each.left -= dt
    for (const { item, left } of fuse) {
      if (left > 0) continue
      const slab = item.slab!
      const at = toArt(item.body.position.x, item.body.position.y)
      struck = { x: at.x, up: at.up - 14 }
      for (const chunk of slab.stone!.shatter()) fly(slab, chunk, 130, 290)
      burst(at, 26, STONE, 250, true, 4)
      burst(at, 26, GOLD, 360, false)
      if (fuse.length === slabsAtStart || fuse.length === 1) rings.push({ from: at, age: 0 })
      slab.el.getAnimations().forEach(animation => animation.id === 'glow' && animation.cancel())
      slab.el.style.visibility = 'hidden'
      slab.stone!.whole()
      slab.stone = undefined
      Composite.remove(engine.world, item.body)
      loose = loose.filter(other => other !== item)
      for (const piece of pieces) {
        if (floats(piece)) blow(piece, p * between(9, 18))
        else {
          piece.rise = p * between(40, 62)
          piece.speed += (Math.sign(toArt(piece.x, 0).x - at.x) || 1) * between(0.7, 1.3)
        }
      }
      shake(12)
    }
    fuse = fuse.filter(({ left }) => left > 0)
    if (fuse.length) return
    state = 'done'
    setTimeout(() => {
      if (state === 'done') delete world.dataset.down
    }, 1900)
    if (touched) void goOn()
  }

  /** A piece leaves its letter, away from where it was struck. */
  function fly(piece: Piece, { canvas: el, x, y }: Chunk, slow: number, fast: number) {
    const from = offStone(piece, x, y)
    el.className = 'chunk'
    el.style.width = `${el.width * p}px`
    el.style.height = `${el.height * p}px`
    const body = Bodies.rectangle(toX(from.x), toY(from.up), el.width * p * 0.78, el.height * p * 0.78, {
      angle: piece.body.angle, chamfer: { radius: Math.min(el.width, el.height) * p * 0.2 }, restitution: 0.35, friction: 0.5, frictionAir: 0.004, density: 0.004,
      // Out of each other's way until they are apart.
      collisionFilter: { category: RUBBLE, mask: FRONT },
    })
    const [dx, dup] = [from.x - struck.x, from.up - struck.up + 14]
    const far = Math.hypot(dx, dup) || 1
    const speed = (between(slow, fast) * p) / 60
    Body.setVelocity(body, { x: (dx / far) * speed, y: -(dup / far) * speed * 0.8 - (between(slow, fast) * 0.5 * p) / 60 })
    Body.setAngularVelocity(body, between(-0.2, 0.2) * Math.min(1, fast / 120))
    Composite.add(engine.world, body)
    front.insertBefore(el, held)
    loose.push({ el, body, star: false, down: 0 })
    grabbable(el, body)
  }

  /** DO comes down out of the sky, a letter at a time, and everything feels it. */
  function comeDown(dt: number) {
    for (const drop of coming) {
      if (drop.landed) continue
      drop.at += dt
      if (drop.at < 0) continue
      const { piece } = drop
      const high = piece.y + piece.h
      const k = drop.at / Math.sqrt((2 * high) / (PULL * p * 2.8))
      piece.el.style.visibility = 'visible'
      piece.lift = Math.max(0, high * (1 - k * k))
      show(piece)
      if (k < 1) continue
      drop.landed = true
      slam(piece)
    }
    if (coming.some(drop => !drop.landed)) return
    coming = []
    state = 'down'
    setTimeout(() => {
      if (state !== 'set') again.hidden = false
    }, 1200)
  }

  /** Somebody blew it up, and DOING stands alone: once, the page goes on to what Syntax is. Whoever does anything first stays. */
  async function goOn() {
    if (went) return
    went = true
    const stay = new AbortController()
    for (const kind of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(kind, () => stay.abort(), { signal: stay.signal, passive: true })
    await wait(2100)
    const left = stay.signal.aborted || covered || document.hidden || scrollY > innerHeight * 0.3 || world.querySelector('.pitch .key:hover')
    stay.abort()
    if (!left) document.querySelector('.page')!.scrollIntoView({ behavior: 'smooth' })
  }

  function slam(piece: Piece) {
    Composite.add(engine.world, piece.body)
    const under = toArt(piece.x, piece.y + piece.h / 2)
    for (const side of [-1, 1])
      for (let i = 0; i < 16; i++)
        bits.push({ x: under.x + side * between(0, piece.w / p / 2), up: under.up + between(0, 3), vx: side * between(30, 150), vup: between(10, 80), size: Math.random() < 0.4 ? 3 : 2, life: between(0.35, 0.85), born: 0, colour: pick(DUST), heavy: false })
    burst({ x: under.x, up: under.up + piece.h / p / 2 }, 14, GOLD, 250, false)
    piece.el.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 320 })
    shake(10)
    for (const other of pieces) {
      if (other === piece || coming.some(drop => drop.piece === other && !drop.landed)) continue
      if (floats(other)) blow(other, p * between(8, 16))
      else {
        other.rise = p * between(34, 48)
        other.speed += Math.sign(other.x - piece.x) * between(0.8, 1.4)
      }
    }
    for (const { body } of loose) Body.setVelocity(body, { x: body.velocity.x + between(-1, 1) * p * 0.3, y: body.velocity.y - p * between(0.6, 1.3) })
  }

  /** A gust from below: what floats goes up and apart, and turns a little. */
  function blow(piece: Piece, fast: number) {
    piece.rise += fast
    piece.drift += ((piece.x - seen / 2) / seen) * fast * 2
    piece.speed += between(-0.7, 0.7)
  }

  function shake(px: number) {
    const beat = [0, px, -px * 0.7, px * 0.45, -px * 0.25, px * 0.1, 0].map((y, i) => ({ transform: `translate(${Math.round(i % 2 ? y * 0.4 : -y * 0.4)}px, ${Math.round(y)}px)` }))
    for (const el of moving) el.animate(beat, { duration: 170 + px * 14 })
  }

  function burst(from: Point, count: number, colours: readonly string[], speed: number, heavy: boolean, size = 3) {
    for (let i = 0; i < count; i++) {
      const a = between(0, Math.PI * 2)
      const fast = between(0.3, 1) * speed
      bits.push({ ...from, vx: Math.cos(a) * fast, vup: Math.sin(a) * fast + (heavy ? speed * 0.35 : 0), size: heavy ? Math.ceil(between(0.5, size)) : 2, life: between(0.3, heavy ? 1.2 : 0.6), born: 0, colour: pick(colours), heavy })
    }
  }

  /** Something small is gone, in a puff where it was. */
  function puff(item: Loose, colours: readonly string[]) {
    burst(toArt(item.body.position.x, item.body.position.y), item.star ? 12 : 9, colours, item.star ? 110 : 60, !item.star)
    Composite.remove(engine.world, item.body)
    item.el.remove()
    loose = loose.filter(other => other !== item)
  }

  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB } of pairs) {
      for (const [body, other] of [[bodyA, bodyB], [bodyB, bodyA]] as const) {
        const item = loose.find(each => each.body === body)
        if (!item) continue
        if (other.collisionFilter.category === FRONT && Math.abs(body.position.y - toY(frontUp(scene, toArt(body.position.x, 0).x))) < 26 * p) item.down ||= 0.001
        if (item.slab && item.thuds! < 2 && body.speed > p * 1.1 && !(other.collisionFilter.category! & (STAR | FENCE))) {
          // Stone comes down on the ground.
          item.thuds!++
          shake(item.thuds === 1 ? 6 : 3)
          const under = toArt(body.position.x, body.bounds.max.y)
          for (let i = 0; i < 12; i++) bits.push({ x: under.x + between(-12, 12), up: under.up + 1, vx: between(-80, 80), vup: between(8, 50), size: i % 3 ? 2 : 3, life: between(0.3, 0.6), born: 0, colour: pick(DUST), heavy: false })
        }
        if (!item.star) continue
        const lying = slabs().find(each => each.body === other)
        if (lying) {
          if (flight?.item === item) flight.touched = true
          if (state !== 'down' || item.spent) continue
          item.spent = true
          strike(lying, body)
          continue
        }
        const piece = pieces.find(each => each.body === other)
        if (!piece) continue
        if (flight?.item === item) flight.touched = true
        if (piece.part === 'read' && state === 'set' && !item.spent) {
          item.spent = true
          knock(piece, body)
        } else if (body.speed > 1) {
          const above = (piece.y - body.position.y) / piece.h
          if (floats(piece)) {
            piece.drift += body.velocity.x * 14
            piece.rise -= body.velocity.y * 14
          }
          piece.speed += (body.velocity.x / p) * 0.09 * (0.6 + above)
          burst(toArt(body.position.x, body.position.y), 6, GOLD, 90, false)
        }
      }
    }
  })

  // ---- Throwing ----

  /** READ as it is now, standing or lying, in art pixels. */
  const targets = () => (state === 'set' ? of('read').map(({ body }) => body) : slabs().map(({ body }) => body)).map(({ position, bounds }) => ({ ...toArt(position.x, position.y), w: (bounds.max.x - bounds.min.x) / p / 2, h: (bounds.max.y - bounds.min.y) / p / 2 }))

  /** Whether a throw touches READ. */
  function reaches(thrown: Throw, from: Point): boolean {
    const read = targets()
    const standing = of('learn', 'by', 'ing', ...(state === 'set' ? [] : ['do' as const]))
    for (let t = 0; t < 2.5; t += 1 / 120) {
      const s = at(from, thrown, t)
      if (read.some(r => Math.abs(s.x - r.x) < r.w + 8 && Math.abs(s.up - r.up) < r.h + (state === 'set' ? 12 : 6))) return true
      if (standing.some(({ x, y, w, h }) => Math.abs(toX(s.x) - x) < w / 2 + 12 * p && Math.abs(toY(s.up) - y) < h / 2 + 12 * p)) return false
      if (s.up < 0) return false
    }
    return false
  }

  /** Any fair throw finds READ: the nearest one that does, if it is not far from the one that was made. */
  function helped(thrown: Throw, from: Point): Throw {
    if ((state !== 'set' && state !== 'down') || reaches(thrown, from)) return thrown
    for (let off = 1; off <= 26; off++)
      for (const side of [1, -1])
        for (const more of [1, 1.12, 0.88]) {
          const near = { angle: thrown.angle + (side * off * Math.PI) / 180, speed: Math.min(FASTEST, thrown.speed * more) }
          if (reaches(near, from)) return near
        }
    return thrown
  }

  /** Straight at READ, or at what lies nearest: what a tap does, and what the star does when it is left alone. */
  function straight(): Throw {
    const from = start(scene)
    const read = targets()
    if (!read.length) return { angle: shape === 'narrow' ? 2.2 : 0.9, speed: FASTEST * 0.8 }
    const target = state === 'set' ? read[shape === 'narrow' ? 3 : 1]! : read.sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))[0]!
    return aimAt(from, { x: target.x - (shape === 'narrow' ? target.w * 0.1 : 0), up: target.up - target.h * 0.1 }, FASTEST * (0.84 + hits * 0.06))
  }

  function go(made: Throw) {
    if (hold === 'gone' || hold === 'enter') return
    const from = start(scene)
    const thrown = helped(made, from)
    const el = document.createElement('span')
    el.className = 'thrown'
    el.append(star.cloneNode(true))
    behind.append(el)
    // Five points: what meets the ground is a pentagon.
    const body = Bodies.polygon(toX(from.x), toY(from.up), 5, star.clientWidth * 0.44, { restitution: 0.45, friction: 0.4, frictionAir: 0, density: 0.004, collisionFilter: { category: STAR, mask: FRONT | TITLE | SLAB } })
    const speed = (thrown.speed * p) / 60
    Body.setVelocity(body, { x: Math.cos(thrown.angle) * speed, y: -Math.sin(thrown.angle) * speed })
    Body.setAngularVelocity(body, 0.16 * (Math.sign(Math.cos(thrown.angle)) || 1))
    Composite.add(engine.world, body)
    const item = { el, body, star: true, down: 0 }
    loose.push(item)
    flight = { item, thrown, from, time: 0, touched: false, down: false }
    miss = null
    aim = null
    hold = 'gone'
    held.style.visibility = 'hidden'
    void next(state === 'set' ? 2600 : 1400)
    wake()
  }

  const floor = (x: number) => frontUp(scene, scene.seat + x) + 11

  /** Stars fall out of the sky, one for every hit that is still to come. That is what turns the eye. */
  function refill(late = 0) {
    const wanted = state === 'set' ? 3 - hits - (hold === 'gone' ? 0 : 1) : 0
    while (queue.length < Math.min(wanted, WAITING[shape].length)) {
      const el = document.createElement('span')
      el.className = 'thrown'
      el.append(star.cloneNode(true))
      behind.append(el)
      const x = WAITING[shape].find(place => !queue.some(other => other.x === place))!
      queue.push({ el, x, up: 250, speed: 0, late: late + queue.length * 0.16 })
    }
    while (queue.length > wanted) queue.pop()!.el.remove()
  }

  function dust(x: number, many: number) {
    const under = { x: scene.seat + x, up: floor(x) - 10 }
    for (const side of [-1, 1]) for (let i = 0; i < many; i++) bits.push({ ...under, vx: side * between(20, 110), vup: between(10, 60), size: 2, life: between(0.3, 0.6), born: 0, colour: pick(DUST), heavy: false })
  }

  function bounce(dt: number) {
    for (const each of queue) {
      if (each.late > 0) {
        each.late -= dt
        continue
      }
      if (!each.up && !each.speed) continue
      each.speed -= PULL * 1.5 * dt
      each.up += each.speed * dt
      if (each.up > 0) continue
      const hard = -each.speed
      each.up = 0
      each.speed = hard > 90 ? hard * 0.34 : 0
      if (hard > 200) {
        dust(each.x, 8)
        shake(4)
      }
    }
  }

  /** The next star hops out of the grass into the slingshot. When none is waiting it drops from the sky. */
  async function next(ms: number) {
    await wait(ms)
    if (hold !== 'gone') return
    hold = 'enter'
    comes = queue.length && queue[0]!.late <= 0 ? queue.shift()! : null
    entering = comes ? 0.46 : 0
    comes?.el.remove()
    held.style.visibility = ''
    refill(0.5)
    wake()
  }

  function enter(dt: number) {
    const before = entering
    entering += dt
    const seat = start(scene)
    const beside = comes?.x ?? BESIDE[shape]
    const ground = floor(beside)
    if (entering < 0.46) {
      const k = entering / 0.46
      pulled = { x: beside, up: ground - seat.up + 230 * (1 - k * k) }
    } else if (entering < 0.88) {
      if (before < 0.46) {
        dust(beside, 9)
        shake(5)
      }
      const k = (entering - 0.46) / 0.42
      pulled = { x: beside * (1 - k), up: (ground - seat.up) * (1 - k) + 34 * 4 * k * (1 - k) }
      star.style.transform = `rotate(${Math.sign(-beside) * k * 2 * Math.PI}rad)`
    } else {
      star.style.transform = ''
      pulled = { x: 0, up: 0 }
      tug = { x: 0, up: -230 }
      hold = 'spring'
      burst(seat, 8, GOLD, 120, false)
    }
  }

  held.addEventListener('pointerdown', event => {
    if (event.button !== 0 || hold === 'gone' || hold === 'enter') return
    event.preventDefault()
    held.setPointerCapture(event.pointerId)
    touched = true
    hand.hidden = true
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
      // Back or down is a pull on the band, which gives less and less. The other way it hardly gives, so it never covers a word.
      const give = far > reach ? (reach + (far - reach) * 0.12) / far : 1
      const back = by.x < 0 || by.up < 0
      pulled = back ? { x: by.x * give, up: Math.min(8, by.up * give) } : { x: (by.x / (far || 1)) * Math.min(8, far * 0.3), up: (by.up / (far || 1)) * Math.min(8, far * 0.3) }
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
      const from = trail[0]!
      const time = Math.max(8, end.timeStamp - from.at)
      const flick = { x: (end.clientX - from.x) / time, up: (from.y - end.clientY) / time }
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
  function pullTo(thrown: Throw) {
    aim = thrown
    const far = (thrown.speed / FASTEST) * REACH[shape] * 0.8
    pulled = { x: -Math.cos(thrown.angle) * far, up: -Math.sin(thrown.angle) * far }
  }
  held.addEventListener('keydown', event => {
    const turn = { ArrowUp: 3, ArrowDown: -3 }[event.key] ?? 0
    const more = { ArrowLeft: 0.05, ArrowRight: -0.05 }[event.key] ?? 0
    if ((!turn && !more) || hold === 'gone' || hold === 'enter') return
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
    for (const [i, { el }] of of('read').entries()) el.animate([{ translate: '0 -60px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 380, delay: i * 60, fill: 'backwards', easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' })
    refill()
    if (hold === 'gone') void next(900)
    held.focus({ preventScroll: true })
    wake()
  })

  // ---- Things in the hand ----

  /** With the mouse a loose piece can be picked up and thrown. A finger stays free for scrolling. */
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
        grip = el.onpointermove = null
        wake()
      }
      wake()
    }
  }

  /** The letters that float can be taken, by mouse or finger, and let go anywhere. */
  for (const el of world.querySelectorAll<HTMLElement>('.sign .letter')) {
    el.addEventListener('pointerdown', event => {
      const piece = pieces.find(each => each.el === el)
      if (event.button !== 0 || !piece) return
      event.preventDefault()
      touched = true
      el.setPointerCapture(event.pointerId)
      const [x, y] = [event.clientX - piece.aside, event.clientY + piece.lift]
      carried = { piece, aside: piece.aside, lift: piece.lift }
      const move = (to: PointerEvent) => {
        if (carried?.piece !== piece) return
        carried.aside = to.clientX - x
        carried.lift = y - to.clientY
        wake()
      }
      el.addEventListener('pointermove', move)
      el.addEventListener('lostpointercapture', () => {
        el.removeEventListener('pointermove', move)
        if (carried?.piece === piece) carried = null
        wake()
      }, { once: true })
      wake()
    })
  }

  // ---- Drawing, in the picture's own pixels ----

  const dot = (x: number, up: number, size = 1) => ctx.fillRect(Math.round(scene.w / 2 + x), Math.round(scene.h - up), size, size)
  function line(a: Point, b: Point, dash = 1, gap = 0, size = 1) {
    const far = Math.hypot(b.x - a.x, b.up - a.up)
    for (let d = 0; d <= far; d++) if (d % (dash + gap) < dash) dot(a.x + ((b.x - a.x) * d) / (far || 1), a.up + ((b.up - a.up) * d) / (far || 1), size)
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
      for (let t = 0; t < flight.time; t += 0.02) dot(at(flight.from, flight.thrown, t).x, at(flight.from, flight.thrown, t).up, 2)
    }
    // The band: slack between the arms when nothing is in it.
    const seat = start(scene)
    const inIt = hold !== 'gone' && hold !== 'enter'
    const middle = inIt ? { x: seat.x + pulled.x, up: seat.up + pulled.up } : { x: seat.x, up: seat.up - 7 }
    for (const [colour, down] of [['#3a1420', 0], ['#7a2c34', 1]] as const) {
      ctx.fillStyle = colour
      for (const side of [-13, 14]) line({ x: seat.x + side, up: seat.up - down * 2 }, { x: middle.x, up: middle.up - down * 2 }, 1, 0, 2)
    }
    if (aim && inIt) {
      ctx.fillStyle = '#ffffff'
      for (let i = 3; i <= 4 + (aim.speed / FASTEST) * 6; i++) dot(seat.x + Math.cos(aim.angle) * i * 6, seat.up + Math.sin(aim.angle) * i * 6, i < 8 ? 3 : 2)
    }
    for (const ring of rings) {
      // The light that was in it goes out over the whole sky, in squares, as everything here is.
      const k = ring.age / 0.75
      const [r, thick] = [12 + 210 * (1 - (1 - k) ** 3), 30 * (1 - k)]
      for (let y = Math.floor(-r); y <= r; y += 2)
        for (let x = Math.floor(-r); x <= r; x += 2) {
          const d = r - Math.hypot(x, y)
          if (d < 0 || d > thick || d / thick > (((x / 2) * 3 + (y / 2) * 5) & 7) / 8) continue
          ctx.fillStyle = d < thick * 0.3 ? '#ffffff' : d < thick * 0.65 ? '#ffe27a' : '#ff9d3c'
          dot(ring.from.x + x, ring.from.up + y, 2)
        }
    }
    for (const bit of bits) {
      ctx.fillStyle = bit.colour
      dot(bit.x, bit.up, bit.born > bit.life * 0.65 ? Math.max(1, bit.size - 1) : bit.size)
    }
  }

  // ---- Moving ----

  function float(piece: Piece, dt: number) {
    const taken = carried?.piece === piece ? carried : null
    if (taken) {
      piece.drift = (taken.aside - piece.aside) * 18
      piece.rise = (taken.lift - piece.lift) * 18
      piece.speed += (clamp(piece.drift / 2600, -0.3, 0.3) - piece.lean) * 60 * dt
    } else {
      piece.drift += (-piece.aside * 9 - piece.drift * 2.2) * dt
      piece.rise += (-piece.lift * 9 - piece.rise * 2.2) * dt
    }
    piece.speed += (-piece.lean * 8 - piece.speed * (taken ? 7 : 1.8)) * dt
    piece.aside += piece.drift * dt
    piece.lift += piece.rise * dt
    piece.lean = clamp(piece.lean + piece.speed * dt, -0.6, 0.6)
    if (!taken && Math.hypot(piece.aside, piece.lift) < 0.3 && Math.hypot(piece.drift, piece.rise) < 2 && Math.abs(piece.lean) < 0.002 && Math.abs(piece.speed) < 0.01) Object.assign(piece, { aside: 0, drift: 0, lift: 0, rise: 0, lean: 0, speed: 0 })
    show(piece)
  }

  function swing(piece: Piece, dt: number) {
    if (carried?.piece !== piece && !piece.lean && !piece.speed && !piece.lift && !piece.rise && !piece.aside && !piece.drift) return
    if (floats(piece)) return float(piece, dt)
    piece.speed += (-piece.lean * 170 - piece.speed * (piece.part === 'read' ? 5 : 9)) * dt
    piece.lean = clamp(piece.lean + piece.speed * dt, -0.16, 0.16)
    piece.rise -= PULL * p * dt * 1.4
    piece.lift = Math.max(0, piece.lift + piece.rise * dt)
    if (!piece.lift) piece.rise = 0
    if (Math.abs(piece.lean) < 0.0008 && Math.abs(piece.speed) < 0.008) piece.lean = piece.speed = 0
    show(piece)
  }

  /** Letters that float in one row push each other along instead of going through one another. */
  function knockOn(row: Piece[]) {
    for (let i = 0; i + 1 < row.length; i++) {
      const [a, b] = [row[i]!, row[i + 1]!]
      const room = b.x - b.w / 2 - (a.x + a.w / 2) - p
      const over = a.aside - b.aside - room
      // One that is carried over or under the others touches nothing.
      if (over <= 0 || over > a.w / 2 || Math.abs(a.lift - b.lift) > a.h * 0.8) continue
      const share = carried?.piece === a ? 0 : carried?.piece === b ? 1 : 0.5
      a.aside -= over * share
      b.aside += over * (1 - share)
      ;[a.drift, b.drift] = [b.drift * 0.9, a.drift * 0.9]
      show(a)
      show(b)
    }
  }

  function step(dt: number) {
    for (const piece of [...pieces, ...slabs().map(({ slab }) => slab)]) piece.stone?.run(state === 'breaking' ? 5 : 3)
    if (breath > 0) {
      breath -= dt
      if (breath <= 0 && state === 'breaking') pace = 0.22
      return
    }
    if (state === 'falling' && !coming.length) topple(dt)
    if (fuse.length) blast(dt)
    // After it breaks, time comes back slowly.
    pace = Math.min(1, pace + dt * 1.5)
    if (coming.length) comeDown(dt)
    for (const piece of pieces) if ((piece.part !== 'read' || state === 'set') && (piece.part !== 'do' || !coming.some(drop => drop.piece === piece && !drop.landed))) swing(piece, dt)
    if (shape === 'wide') knockOn([...of('learn'), ...of('by')])
    else for (const part of ['learn', 'by'] as const) knockOn(of(part))

    bounce(dt)
    for (const ring of rings) ring.age += dt
    rings = rings.filter(({ age }) => age < 0.75)
    const slow = dt * pace
    if (flight && !flight.down) {
      flight.time += slow
      if (flight.item.down) {
        flight.down = true
        if (!flight.touched) miss = { thrown: flight.thrown, from: flight.from, time: flight.time, age: 0 }
      }
    }
    if (miss) {
      miss.age += dt
      if (miss.age > 6) miss = null
    }
    let stones = 0
    for (const item of [...loose]) {
      const { body } = item
      if (item.down) item.down += slow
      if (item.slab) {
        // It may have stood over the slingshot, so it is kept out of its way from when it has come past.
        const { min, max } = body.bounds
        const fence = toX(scene.seat + (shape === 'wide' ? 26 : -24))
        const over = shape === 'wide' ? fence - min.x : max.x - fence
        if (over <= 0) body.collisionFilter.mask! |= FENCE
        else if (!(body.collisionFilter.mask! & FENCE)) Body.setVelocity(body, { x: body.velocity.x + p * 0.06 * (shape === 'wide' ? 1 : -1), y: body.velocity.y })
        continue
      }
      if (item.star) {
        // A star that has been thrown rolls a little, and is gone.
        if (item.down > 0.35) puff(item, GOLD)
        continue
      }
      if (item.down > 0.02 && body.collisionFilter.mask === FRONT) {
        if (++stones && Math.random() < 0.65 && loose.length > KEPT[shape]) puff(item, STONE)
        else body.collisionFilter.mask = FRONT | RUBBLE
        continue
      }
      // Nothing lies in the way of the slingshot.
      const away = (body.position.x - toX(scene.seat)) / p
      if (item.down && away > (shape === 'wide' ? -27 : -72) && away < (shape === 'wide' ? 90 : 27) && grip?.bodyB !== body) Body.setVelocity(body, { x: body.velocity.x + p * 0.05 * (shape === 'wide' ? 1 : -1), y: body.velocity.y })
      if (item.down < 1.8 || grip?.bodyB === body) continue
      // What stays lies on the grass by itself, all of it in sight.
      const cut = Math.min(body.position.x, seen - body.position.x) < 16 * p
      const heaped = toArt(0, body.bounds.max.y).up - frontUp(scene, toArt(body.position.x, 0).x) > 4
      const hidden = body.bounds.max.x > words.left && body.bounds.min.x < words.right && body.bounds.max.y > words.top + 4 * p
      const near = loose.some(each => each !== item && !each.star && Math.abs(each.body.position.x - body.position.x) < 15 * p)
      if (item.down < 2.6 && (cut || heaped || hidden || near || loose.filter(each => !each.star).length > KEPT[shape])) puff(item, STONE)
    }
    for (const bit of bits) {
      bit.born += slow
      bit.x += bit.vx * slow
      bit.up += bit.vup * slow
      if (bit.heavy) bit.vup -= PULL * slow
      else [bit.vx, bit.vup] = [bit.vx * 0.955, bit.vup * 0.955]
    }
    bits = bits.filter(bit => bit.born < bit.life && bit.up > 0)
    Engine.update(engine, STEP * pace)
  }

  function tick(now: number) {
    frame = 0
    for (let spent = Math.min(now - last, 34); spent > 0; spent -= STEP) {
      const dt = STEP / 1000
      if (hold === 'enter') enter(dt)
      else if (hold === 'spring') {
        tug = { x: tug.x + (-pulled.x * 900 - tug.x * 13) * dt, up: tug.up + (-pulled.up * 900 - tug.up * 13) * dt }
        pulled = { x: pulled.x + tug.x * dt, up: pulled.up + tug.up * dt }
        if (Math.hypot(pulled.x, pulled.up) < 0.25 && Math.hypot(tug.x, tug.up) < 8) {
          pulled = { x: 0, up: 0 }
          tug = { x: 0, up: 0 }
          hold = 'rest'
        }
      }
      step(dt)
    }
    last = now
    const [left, top] = [west, foot - scene.h * p]
    for (const { el, body, slab } of loose) el.style.transform = slab ? `translate(${body.position.x - slab.x}px, ${body.position.y - slab.y}px) rotate(${body.angle}rad)` : `translate(${body.position.x - left}px, ${body.position.y - top}px) translate(-50%, -50%) rotate(${body.angle}rad)`
    for (const { el, x, up, late } of queue) {
      el.style.visibility = late > 0 ? 'hidden' : ''
      const flat = up < 6 ? 1 - Math.max(0, 6 - up) * 0.012 : 1.04
      el.style.transform = `translate(${(scene.w / 2 + scene.seat + x) * p}px, ${(scene.h - floor(x) - up) * p}px) translate(-50%, -50%) scale(${2 - flat}, ${flat})`
    }
    const seat = start(scene)
    held.style.transform = `translate(${(scene.w / 2 + seat.x + pulled.x) * p}px, ${(scene.h - seat.up - pulled.up) * p}px) translate(-50%, -50%)`
    draw()

    // At rest means nothing went anywhere for half a second. Contacts can tremble forever.
    const places = loose.flatMap(({ body }) => [body.position.x, body.position.y, body.angle * 40])
    const moved = places.length !== was.length || places.some((v, i) => Math.abs(v - was[i]!) > 1)
    if (moved) was = places
    const busy = moved || rings.length || fuse.length || state === 'falling' || queue.some(({ up, speed, late }) => up || speed || late > 0) || grip || carried || breath > 0 || bits.length || coming.length || loose.some(item => item.star) || !['rest', 'gone', 'keys'].includes(hold) || miss || pieces.some(({ lean, speed, lift, aside }) => lean || speed || lift || aside)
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
    if (touched || (hold !== 'rest' && hold !== 'spring')) return false
    hold = 'show'
    const from = performance.now()
    wake()
    return new Promise(resolve => {
      const pull = (now: number) => {
        if (hold !== 'show') return resolve(false)
        const k = clamp((now - from) / ms)
        const ease = k * k * (3 - 2 * k)
        // At the end of the band it strains.
        const strain = k === 1 ? Math.sin(now / 18) * 0.02 : 0
        pullTo({ angle: to.angle + strain, speed: Math.max(1, to.speed * ease) })
        if (now - from < ms + keep) requestAnimationFrame(pull)
        else resolve(true)
      }
      requestAnimationFrame(pull)
    })
  }

  /** The page lies over most of it. */
  let covered = false
  new IntersectionObserver(([page]) => {
    covered = page!.isIntersecting
    world.classList.toggle('covered', covered)
  }, { rootMargin: '-40% 0px' }).observe(document.querySelector('.page')!)

  const wriggle = () => star.animate(
    [0, -16, 15, -13, 11, -5, 0].map((turn, i) => ({ transform: `translateY(${i % 2 ? -7 : 0}px) rotate(${turn}deg) scale(${i % 2 ? 1.1 : 1}, ${i % 2 ? 0.94 : 1.05})` })),
    { duration: 640, easing: 'ease-in-out' },
  ).finished

  const idle = () => !touched && !covered && !document.hidden && (state === 'set' || state === 'down') && (hold === 'rest' || hold === 'spring')
  /** It can be shown again. It waits for as long as the page lies over it, and is false once somebody plays, or it is over. */
  async function ready() {
    while (!idle()) {
      if (touched || state === 'done') return false
      await wait(covered ? 300 : 50)
    }
    return true
  }

  /** The hand comes in, takes the star, pulls it back, and lets go. */
  async function shown(throws: boolean) {
    if (!idle()) return
    hand.hidden = false
    hand.dataset.shut = ''
    delete hand.dataset.shut
    const away = shape === 'wide' ? 'translate(34px, 60px)' : 'translate(-10px, 80px)'
    await hand.animate([{ transform: away, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).finished
    if (!idle()) return void (hand.hidden = true)
    hand.dataset.shut = ''
    await wait(160)
    const thrown = straight()
    if (!(await pullSlowly(throws ? thrown : { ...thrown, speed: FASTEST * 0.8 }, 620, 300))) return void (hand.hidden = true)
    delete hand.dataset.shut
    aim = null
    if (throws) {
      hold = 'rest'
      go(thrown)
    } else {
      hold = 'spring'
      burst(start(scene), 6, GOLD, 110, false)
      wake()
    }
    await hand.animate([{ transform: 'none', opacity: 1 }, { transform: away, opacity: 0 }], { duration: 380, delay: 160, fill: 'both', easing: 'ease-in' }).finished
    hand.hidden = true
    hand.getAnimations().forEach(animation => animation.cancel())
  }

  /** It wants to be pulled. A hand shows how, once; then the stars hop and wait for yours. If nobody comes, the hand does it. */
  async function alone() {
    await wait(1900)
    for (const throws of [true, false, true, true]) {
      if (!(await ready())) return
      await wriggle()
      await shown(throws)
      if (touched) return
      await wait(throws ? 1500 : 900)
      for (let beg = 0; beg < (throws ? 2 : 1); beg++) {
        if (!(await ready())) return
        for (const each of queue) if (!each.up && each.late <= 0) each.speed = between(70, 110)
        wake()
        await wriggle()
        await wait(1300)
      }
    }
  }

  // The mouse going past sets the floating letters adrift, the way it goes.
  world.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || carried) return
    const el = (event.target as HTMLElement).closest?.('.sign .letter')
    const piece = el && pieces.find(each => each.el === el)
    if (!piece) return
    piece.drift = clamp(piece.drift + event.movementX * 3, -90, 90)
    piece.rise = clamp(piece.rise - event.movementY * 3, -90, 90)
    piece.speed = clamp(piece.speed + event.movementX * 0.012, -0.5, 0.5)
    wake()
  })

  setUp()
  held.style.visibility = 'hidden'
  refill(0.1)
  void next(1050)
  wake()
  let builtFor = innerWidth
  addEventListener('resize', () => {
    // A phone's bars come and go; only another width is another picture.
    if (builtFor === innerWidth && matchMedia('(hover: none)').matches) return
    builtFor = innerWidth
    const over = state !== 'set'
    for (const { el } of queue) el.remove()
    queue = []
    hand.hidden = true
    setUp()
    refill()
    if (over) finish()
    if (over) refill()
    wake()
  })

  /** As it is afterwards, at once. */
  function finish() {
    for (const piece of pieces) {
      if (piece.part === 'read') {
        piece.el.style.visibility = 'hidden'
        Composite.remove(engine.world, piece.body)
      } else if (piece.part === 'do') {
        piece.el.style.visibility = 'visible'
        Composite.add(engine.world, piece.body)
      }
    }
    pieces = pieces.filter(piece => piece.part !== 'read')
    state = 'done'
    again.hidden = false
  }
  void alone()
}
