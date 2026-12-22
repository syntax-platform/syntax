import {
  aimed, at, groundUp, HOLD, judge, landing, LANDS, REST, SEAT_UP, start, straight,
  type Land, type Landing, type Shape, type Throw, type Verdict, type WorldId,
} from './world'

/** How far the star is pulled back for the hardest throw, in art pixels. */
const REACH = { wide: 34, narrow: 20 } satisfies Record<Shape, number>
/** The most missed stars that stay lying about. The oldest goes first. */
const LYING = 7
/** The drawn lesson: when each part of it starts and how long it takes, in seconds after the landing. */
const LINE = { from: 0.15, takes: 0.45 }
const DROPS = { from: 0.5, every: 0.09, takes: 0.32 }
const DROP_COUNT = 7

interface Done {
  world: WorldId
  thrown: Throw
  end: Landing
  hit: boolean
}

export interface ThrowEvent extends Verdict {
  thrown: Throw
  /** How many have been thrown and how many of those missed, this one included. */
  count: number
  misses: number
}

interface Options {
  world?: WorldId
  onThrow?: () => void
  onLanded?: (event: ThrowEvent) => void
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/**
 * A stage to throw in: `.land` holds the picture, a canvas of the same art pixels over it, and the thing in the
 * slingshot. Pull it back and let go, or toss it; a tap throws it straight at the flag; with the keyboard the arrows aim
 * and Enter throws. The loop runs only while something moves.
 */
export function throwing(stage: HTMLElement, options: Options = {}) {
  const picture = stage.querySelector<HTMLElement>('.land')!
  const canvas = stage.querySelector('canvas')!
  const thing = stage.querySelector<HTMLButtonElement>('.held')!
  const ctx = canvas.getContext('2d')!
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  let world: WorldId = options.world ?? 'earth'
  let shape: Shape = 'narrow'
  let land: Land = LANDS.narrow
  /** CSS pixels to one art pixel. */
  let px = 4
  let edge = 48

  /** Where the held star is, from its place in the slingshot. */
  let pulled = { x: 0, up: 0 }
  let hold: 'rest' | 'hand' | 'keys' | 'show' | 'spring' | 'gone' = 'rest'
  let aim: Throw | null = null
  let flight: { thrown: Throw; end: Landing; el: HTMLElement; from: number; spin: number; turn: number; landed: boolean } | null = null
  let done: Done | null = null
  let before: Done | null = null
  let doneAt = 0
  let count = 0
  let misses = 0
  let frame = 0
  let touched = false

  function measure() {
    const style = getComputedStyle(picture)
    const next = style.getPropertyValue('--shape').trim() as Shape
    px = Number(style.getPropertyValue('--p'))
    edge = document.documentElement.clientWidth / px / 2
    if (next === shape && canvas.width === LANDS[next].w) return
    shape = next
    land = LANDS[shape]
    canvas.width = land.w
    canvas.height = land.h
    // A throw belongs to the picture it was made in.
    done = before = null
    for (const el of stage.querySelectorAll('.lying')) el.remove()
    place(thing, start(land))
    wake()
  }

  /** Puts the middle of a thing at a point of the picture. */
  function place(el: HTMLElement, p: { x: number; up: number }, turn = 0) {
    el.style.transform = `translate(${(land.w / 2 + p.x) * px}px, ${(land.h - p.up) * px}px) translate(-50%, -50%) rotate(${turn}rad)`
  }

  // ---- Drawing, in the picture's own pixels ----

  const dot = (x: number, up: number, size = 1) => ctx.fillRect(Math.round(land.w / 2 + x), Math.round(land.h - up), size, size)

  function line(from: { x: number; up: number }, to: { x: number; up: number }, dash: number, gap: number) {
    const length = Math.hypot(to.x - from.x, to.up - from.up)
    for (let d = 0; d <= length; d++) {
      if (d % (dash + gap) >= dash) continue
      const k = length ? d / length : 0
      dot(from.x + (to.x - from.x) * k, from.up + (to.up - from.up) * k)
    }
  }

  function path(thrown: Throw, until: number, every: number, where = world) {
    let last = start(land)
    let gone = 0
    for (let t = 0; t <= until; t += 1 / 240) {
      const p = at(land, where, thrown, t)
      gone += Math.hypot(p.x - last.x, p.up - last.up)
      last = p
      if (gone < every) continue
      gone = 0
      dot(p.x, p.up)
    }
  }

  function band() {
    if (hold === 'gone') return
    const seat = start(land)
    const middle = { x: seat.x + pulled.x, up: seat.up + pulled.up }
    ctx.fillStyle = '#3a1420'
    for (const side of [-8, 9]) for (const thick of [0, 1]) line({ x: seat.x + side, up: SEAT_UP + HOLD - thick }, { x: middle.x, up: middle.up - thick }, 1, 0)
  }

  /** What the last throw teaches: where it was aimed, and how far it had fallen below that at every moment. */
  function lesson(since: number) {
    if (!done) return
    const { thrown, end, hit } = done
    const grown = clamp((since - LINE.from) / LINE.takes)
    const ease = 1 - (1 - grown) ** 3
    const from = start(land)
    const tip = aimed(land, thrown, end.t * ease)
    ctx.fillStyle = 'rgb(255 255 255 / 0.95)'
    line(from, tip, 3, 3)
    ctx.fillStyle = hit ? '#ffe27a' : '#ff5470'
    for (let i = 1; i <= DROP_COUNT; i++) {
      const t = (end.t * i) / DROP_COUNT
      const k = clamp((since - DROPS.from - i * DROPS.every) / DROPS.takes)
      if (!k) continue
      const [top, foot] = [aimed(land, thrown, t), at(land, world, thrown, t)]
      const tipUp = top.up - (top.up - foot.up) * k * k
      line({ x: Math.round(top.x), up: top.up - 1 }, { x: Math.round(top.x), up: tipUp }, 1, 1)
      if (k === 1) for (const dx of [-1, 0, 1]) dot(Math.round(foot.x) + dx, foot.up)
      dot(Math.round(top.x) - 0.5, top.up + 0.5, 2)
    }
  }

  function sparkles(since: number) {
    if (!done?.hit || since > 1.1 || still.matches) return
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      const far = 5 + (1 - (1 - since / 1.1) ** 3) * (i % 2 ? 26 : 17)
      const p = { x: land.flag + Math.cos(a) * far, up: groundUp(land, land.flag) + 9 + Math.sin(a) * far - since * since * 9 }
      ctx.fillStyle = i % 3 ? '#ffe27a' : '#ffffff'
      dot(p.x, p.up, since < 0.55 ? 2 : 1)
      if (since < 0.35) for (const [dx, dy] of [[-1, 0], [2, 0], [0, 1], [0, -2]] as const) dot(p.x + dx, p.up + dy)
    }
  }

  function draw(now: number) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const since = (now - doneAt) / 1000
    if (before) {
      ctx.fillStyle = 'rgb(255 255 255 / 0.4)'
      path(before.thrown, before.end.t, 5, before.world)
    }
    if (done) {
      ctx.fillStyle = '#ffd34d'
      path(done.thrown, done.end.t, 3, done.world)
      lesson(still.matches ? 9 : since)
      sparkles(since)
    }
    band()
    if (aim && hold !== 'gone') {
      // Only the way it will leave, never where it will land: finding that out is the lesson.
      ctx.fillStyle = '#ffffff'
      for (let i = 2; i <= 2 + Math.round(aim.power * 6); i++) {
        const from = start(land)
        dot(from.x + Math.cos(aim.angle) * i * 5, from.up + Math.sin(aim.angle) * i * 5, i < 4 ? 2 : 1)
      }
    }
    if (flight && !flight.landed) {
      ctx.fillStyle = '#ffd34d'
      path(flight.thrown, (now - flight.from) / 1000, 3)
    }
  }

  // ---- Moving ----

  function tick(now: number) {
    frame = 0
    let moving = false

    if (hold === 'spring') {
      pulled = { x: pulled.x * 0.72, up: pulled.up * 0.72 }
      if (Math.hypot(pulled.x, pulled.up) < 0.3) {
        pulled = { x: 0, up: 0 }
        hold = 'rest'
      }
      moving = true
    }
    if (hold !== 'gone') place(thing, { x: land.seat + pulled.x, up: SEAT_UP + HOLD + pulled.up })

    if (flight) {
      const t = (now - flight.from) / 1000
      const { thrown, end, el, spin, turn } = flight
      if (t < end.t) place(el, at(land, world, thrown, t), t * spin)
      else {
        if (!flight.landed) land_(flight, now)
        // It comes down, hops twice and lies still.
        const rest = settle(end, thrown, t - end.t, spin, turn)
        place(el, rest, rest.turn)
        if (rest.still) {
          if (end.gone) el.remove()
          flight = null
        }
      }
      moving = true
    }
    if (done && now - doneAt < 1900) moving = true
    draw(now)
    if (moving || hold === 'hand' || hold === 'show') frame = requestAnimationFrame(tick)
  }

  function settle(end: Landing, thrown: Throw, t: number, spin: number, turn: number) {
    const flat = end.t * spin
    const side = Math.sign(Math.cos(thrown.angle)) || 1
    if (still.matches) return { x: end.x, up: end.up, turn: flat, still: true }
    const hops = [{ takes: 0.34, up: 9, on: 4 }, { takes: 0.2, up: 3, on: 2 }]
    let x = end.x
    let from = 0
    for (const hop of hops) {
      const k = (t - from) / hop.takes
      if (k < 1) {
        const on = x + side * hop.on * Math.max(0, k)
        return { x: on, up: groundUp(land, on) + REST + hop.up * 4 * k * (1 - k), turn: flat + turn * side * k, still: false }
      }
      x += side * hop.on
      from += hop.takes
    }
    return { x, up: groundUp(land, x) + REST, turn: flat, still: true }
  }

  function wake() {
    frame ||= requestAnimationFrame(tick)
  }

  function land_(flown: NonNullable<typeof flight>, now: number) {
    flown.landed = true
    count++
    const verdict = judge(land, world, flown.thrown, flown.end, count === 1)
    if (!verdict.hit) misses++
    done = { world, thrown: flown.thrown, end: flown.end, hit: verdict.hit }
    doneAt = now
    stage.dataset.is = verdict.hit ? 'right' : 'wrong'
    options.onLanded?.({ ...verdict, thrown: flown.thrown, count, misses })
    const lying = [...stage.querySelectorAll('.lying')]
    for (const el of lying.slice(0, Math.max(0, lying.length - LYING))) el.remove()
    void next()
  }

  /** The next one drops into the slingshot. */
  async function next() {
    if (!still.matches) await wait(420)
    pulled = { x: 0, up: 0 }
    hold = 'rest'
    thing.style.visibility = ''
    if (!still.matches) thing.firstElementChild!.animate([{ transform: 'translateY(-70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' })
    wake()
  }

  function go(thrown: Throw) {
    if (flight) return
    const el = document.createElement('span')
    el.className = 'thing lying'
    el.append(thing.firstElementChild!.cloneNode(true))
    thing.before(el)
    before = done
    done = null
    delete stage.dataset.is
    hold = 'gone'
    aim = null
    thing.style.visibility = 'hidden'
    const end = landing(land, world, thrown, edge)
    // It comes down the right way up: a star on two of its five points, an anvil on its foot.
    const turn = (Math.PI * 2) / Number(thing.dataset.points)
    const side = Math.cos(thrown.angle) >= 0 ? 1 : -1
    const spin = (side * Math.max(1, Math.round((7 * Math.min(end.t, 2)) / turn)) * turn) / end.t
    flight = { thrown, end, el, spin, turn: turn > 6 ? 0 : turn, landed: false, from: performance.now() - (still.matches ? end.t * 1000 : 0) }
    options.onThrow?.()
    wake()
  }

  // ---- A hand on it ----

  thing.addEventListener('pointerdown', event => {
    if (event.button !== 0 || hold === 'gone') return
    event.preventDefault()
    thing.setPointerCapture(event.pointerId)
    touched = true
    hold = 'hand'
    aim = null
    const reach = REACH[shape]
    const from = { x: event.clientX, y: event.clientY }
    let moved = false
    let trail = [{ ...from, at: event.timeStamp }]
    const move = (next: PointerEvent) => {
      const by = { x: (next.clientX - from.x) / px, up: (from.y - next.clientY) / px }
      const far = Math.hypot(by.x, by.up)
      moved ||= far > 1.5
      trail = [...trail.filter(p => next.timeStamp - p.at < 90), { x: next.clientX, y: next.clientY, at: next.timeStamp }]
      // Back is a pull on the band, which gives less and less. Forward it is only in the hand.
      const give = far > reach ? (reach + (far - reach) * 0.12) / far : 1
      pulled = by.x > 0 ? by : { x: by.x * give, up: by.up * give }
      aim = by.x < -1.5 ? { angle: Math.atan2(-by.up, -by.x), power: clamp(far / reach) } : null
    }
    const letGo = (last: PointerEvent) => {
      thing.removeEventListener('pointermove', move)
      thing.removeEventListener('pointerup', letGo)
      thing.removeEventListener('pointercancel', letGo)
      if (hold !== 'hand') return
      const pull = aim
      aim = null
      if (last.type === 'pointercancel') hold = 'spring'
      else if (!moved) go(straight(land))
      else if (pull && pull.power > 0.12) go(pull)
      else {
        // Tossed forward by hand: the way it was moving, as hard as it was moving.
        const first = trail[0]!
        const time = Math.max(8, last.timeStamp - first.at)
        const speed = { x: (last.clientX - first.x) / time, up: (first.y - last.clientY) / time }
        const fast = Math.hypot(speed.x, speed.up)
        if (fast > 0.35 && speed.x > 0) go({ angle: Math.atan2(speed.up, speed.x), power: clamp(0.35 + fast / 3.2) })
        else hold = 'spring'
      }
      wake()
    }
    thing.addEventListener('pointermove', move)
    thing.addEventListener('pointerup', letGo)
    thing.addEventListener('pointercancel', letGo)
    wake()
  })

  let keyed: Throw | null = null
  function showKeyed() {
    const reach = REACH[shape]
    aim = keyed
    hold = keyed ? 'keys' : 'rest'
    pulled = keyed ? { x: -Math.cos(keyed.angle) * keyed.power * reach, up: -Math.sin(keyed.angle) * keyed.power * reach } : { x: 0, up: 0 }
    wake()
  }
  thing.addEventListener('keydown', event => {
    const turn = { ArrowUp: 3, ArrowDown: -3 }[event.key] ?? 0
    const more = { ArrowRight: -0.04, ArrowLeft: 0.04 }[event.key] ?? 0
    if ((!turn && !more) || hold === 'gone') return
    event.preventDefault()
    touched = true
    keyed ??= done?.thrown ?? straight(land)
    keyed = { angle: Math.min(1.5, Math.max(-0.3, keyed.angle + (turn * Math.PI) / 180)), power: Math.min(1, Math.max(0.1, keyed.power + more)) }
    showKeyed()
  })
  thing.addEventListener('blur', () => {
    if (hold !== 'keys') return
    keyed = null
    showKeyed()
  })
  // A pointer throws when it lets go, so a click that reaches here came from the keyboard or a screen reader.
  thing.addEventListener('click', event => {
    if (event.detail !== 0 || hold === 'gone') return
    touched = true
    const thrown = keyed ?? straight(land)
    go(thrown)
  })

  /** It pulls itself back a little and lets go, to show what it does. Never once someone has touched it. */
  async function show() {
    if (still.matches) return
    for (const pause of [900, 2600, 5200]) {
      await wait(pause)
      if (touched || hold !== 'rest' || scrollY > innerHeight / 3) continue
      const from = performance.now()
      const to = { x: -REACH[shape] * 0.62, up: -REACH[shape] * 0.36 }
      hold = 'show'
      wake()
      await new Promise<void>(resolve => {
        const pullBack = (now: number) => {
          const k = clamp((now - from) / 620)
          if (hold !== 'show') return resolve()
          const ease = 1 - (1 - k) ** 3
          pulled = { x: to.x * ease, up: to.up * ease }
          aim = { angle: Math.atan2(-to.up, -to.x), power: ease * 0.7 }
          if (now - from < 900) requestAnimationFrame(pullBack)
          else resolve()
        }
        requestAnimationFrame(pullBack)
      })
      if (hold !== 'show') return
      aim = null
      hold = 'spring'
      wake()
    }
  }

  measure()
  addEventListener('resize', measure)
  thing.disabled = false
  stage.dataset.ready = ''

  return {
    show,
    go,
    last: () => done?.thrown ?? null,
    busy: () => Boolean(flight),
    /** Another world, or another thing in the slingshot. What was thrown stays to compare with. */
    change(next: { world?: WorldId; clear?: boolean }) {
      if (next.world) world = next.world
      if (next.clear) {
        done = before = null
        for (const el of stage.querySelectorAll('.lying')) el.remove()
      }
      wake()
    },
  }
}
