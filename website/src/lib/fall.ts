// Tiles that fall on the letters of a heading, one box to a letter, can be picked up, and rest: adapted from T3 Code's
// marketing home physics, lib/logoPhysics.ts (MIT, see THIRD-PARTY-NOTICES.md).
import Matter from 'matter-js'

const { Bodies, Body, Composite, Constraint, Engine, Events, Query } = Matter

const STEP = 1000 / 120
const TILE = 0b01
const SOLID = 0b10

interface Tile {
  el: HTMLElement
  body: Matter.Body
  w: number
  h: number
  /** Seconds until it comes. */
  late: number
}

/** The tiles come down the letters and the words of `stairs` once those are seen, and end on top of `floor`. */
export function fall(place: HTMLElement, elements: HTMLElement[], stairs: HTMLElement, floor: HTMLElement) {
  const letters = [...stairs.querySelectorAll<HTMLElement>('.letter')]
  const engine = Engine.create({ gravity: { x: 0, y: 1.9 }, positionIterations: 8 })
  let tiles: Tile[] = []
  let steps: { el: HTMLElement; body: Matter.Body }[] = []
  let grip: Matter.Constraint | null = null
  let frame = 0
  let last = 0
  let calm = 0
  let begun = false
  let builtFor = 0
  let left = 0
  let right = 0

  place.dataset.falls = ''

  function build() {
    Composite.clear(engine.world, false)
    const from = place.getBoundingClientRect()
    const rect = (el: HTMLElement) => {
      const box = el.getBoundingClientRect()
      return { x: box.left - from.left, y: box.top - from.top, w: box.width, h: box.height }
    }
    const solid = (x: number, y: number, w: number, h: number) => Bodies.rectangle(x + w / 2, y + h / 2, w, h, { isStatic: true, friction: 0.35, collisionFilter: { category: SOLID, mask: TILE } })
    steps = letters.map(el => {
      const { x, y, w, h } = rect(el)
      return { el, body: solid(x, y, w, h) }
    })
    const [end, sides, words] = [rect(floor), rect(stairs), rect(stairs.querySelector('p')!)]
    ;[left, right] = [sides.x, sides.x + sides.w]
    Composite.add(engine.world, [
      ...steps.map(({ body }) => body),
      solid(words.x, words.y, words.w, words.h),
      solid(left - 400, end.y, sides.w + 800, 400),
      solid(left - 400, -2000, 400, end.y + 2400),
      solid(right, -2000, 400, end.y + 2400),
    ])
    const [w, h] = [elements[0]!.offsetWidth, elements[0]!.offsetHeight]
    const start = rect(letters[0]!)
    const before = new Map(tiles.map(tile => [tile.el, tile]))
    tiles = elements.map((el, i) => {
      const old = before.get(el)
      // On another width they come again: there the stairs are other stairs.
      const body = Bodies.rectangle(start.x + w * (0.5 + (i % 3) * 0.75), start.y - Math.max(h * 3.2, start.y * 0.8), w, h, {
        chamfer: { radius: Math.min(w, h) * 0.17 },
        angle: ((i * 7) % 5) * 0.14 - 0.28,
        restitution: 0.28,
        friction: 0.35,
        frictionStatic: 0.6,
        frictionAir: 0.008,
        density: 0.0018,
        collisionFilter: { category: TILE, mask: SOLID | TILE },
      })
      Body.setVelocity(body, { x: 2.5 + ((i * 5) % 4) * 1.3, y: 2 })
      Body.setAngularVelocity(body, 0.03 - ((i * 3) % 4) * 0.02)
      el.style.visibility = 'hidden'
      return { el, body, w, h, late: old && old.late < 0 ? i * 0.04 : i * 0.17 }
    })
    builtFor = place.offsetWidth
  }

  // A letter gives a little under what lands on it.
  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB } of pairs) {
      const step = steps.find(({ body }) => body === bodyA || body === bodyB)
      const speed = Math.max(bodyA.speed, bodyB.speed)
      if (!step || speed < 4 || step.el.getAnimations().length) continue
      const deep = Math.min(14, speed * 0.8)
      step.el.animate([{ translate: '0 0' }, { translate: `0 ${deep}px`, offset: 0.25, easing: 'ease-out' }, { translate: `0 ${-deep * 0.25}px`, offset: 0.6 }, { translate: '0 0' }], { duration: 380 })
    }
  })

  function step() {
    for (const tile of tiles) {
      if (tile.late >= 0) {
        tile.late -= STEP / 1000
        if (tile.late >= 0) continue
        Composite.add(engine.world, tile.body)
        tile.el.style.visibility = ''
      }
      const { body } = tile
      if (grip?.bodyB === body) continue
      // In the air they turn upright, so most of them land the right way up.
      const tilt = Math.atan2(Math.sin(body.angle), Math.cos(body.angle))
      if (body.speed > 2) Body.setAngularVelocity(body, body.angularVelocity * 0.985 - tilt * 0.004)
      // Almost at rest the last of it is taken out, or one that lies on two edges rocks forever.
      else if (body.speed < 0.4) {
        Body.setVelocity(body, { x: body.velocity.x * 0.85, y: body.velocity.y * 0.85 })
        Body.setAngularVelocity(body, body.angularVelocity * 0.85)
      }
    }
    Engine.update(engine, STEP)
  }

  function tick(now: number) {
    const passed = Math.min(now - last, 34)
    last = now
    for (let done = 0; done < passed; done += STEP) step()
    let moved = Boolean(grip) || tiles.some(({ late }) => late >= 0)
    for (const { el, body, w, h } of tiles) {
      const next = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`
      if (el.style.transform !== next) el.style.transform = next
      if (body.speed > 0.12 || Math.abs(body.angularVelocity) > 0.002) moved = true
    }
    if (moved) calm = now
    frame = now - calm > 400 ? 0 : requestAnimationFrame(tick)
  }

  /** The loop stops when everything lies still, so a page nobody touches costs nothing. */
  function wake() {
    calm = performance.now()
    if (frame || !begun) return
    last = calm
    frame = requestAnimationFrame(tick)
  }

  for (const el of elements) {
    let dragged = false
    el.addEventListener('pointerdown', event => {
      const tile = tiles.find(each => each.el === el)
      if (event.button !== 0 || !tile || grip) return
      dragged = false
      const from = place.getBoundingClientRect()
      const point = (at: PointerEvent) => ({ x: at.clientX - from.left, y: at.clientY - from.top })
      const start = point(event)
      const held = Constraint.create({ pointA: start, bodyB: tile.body, pointB: { x: start.x - tile.body.position.x, y: start.y - tile.body.position.y }, length: 0, stiffness: 0.14, damping: 0.12 })
      const move = (to: PointerEvent) => {
        const at = point(to)
        if (!dragged && Math.hypot(at.x - start.x, at.y - start.y) < 7) return
        if (!dragged) {
          dragged = true
          grip = held
          el.setPointerCapture(event.pointerId)
          Composite.add(engine.world, held)
        }
        held.pointA = at
        wake()
      }
      const end = () => {
        removeEventListener('pointermove', move)
        removeEventListener('pointerup', end)
        removeEventListener('pointercancel', end)
        if (grip !== held) return
        Composite.remove(engine.world, held)
        grip = null
        const { x, y } = tile.body.velocity
        const speed = Math.hypot(x, y)
        if (speed > 26) Body.setVelocity(tile.body, { x: (x / speed) * 26, y: (y / speed) * 26 })
        wake()
      }
      addEventListener('pointermove', move)
      addEventListener('pointerup', end)
      addEventListener('pointercancel', end)
    })
    // What was thrown was not pressed.
    el.addEventListener('click', event => {
      if (dragged && event.detail) {
        event.stopImmediatePropagation()
        event.preventDefault()
        return
      }
      const tile = tiles.find(each => each.el === el)
      if (!tile) return
      Body.setVelocity(tile.body, { x: tile.body.velocity.x, y: -7 })
      Body.setAngularVelocity(tile.body, tile.body.position.x > (left + right) / 2 ? -0.05 : 0.05)
      wake()
    }, { capture: true })
  }

  // A letter that is pressed throws up what lies on it.
  for (const el of letters) {
    el.addEventListener('pointerdown', () => {
      const under = steps.find(each => each.el === el)
      if (!under) return
      const above = tiles.filter(({ late }) => late < 0).map(({ body }) => body)
      const { min, max } = under.body.bounds
      for (const body of Query.region(above, { min: { x: min.x, y: min.y - 12 }, max: { x: max.x, y: min.y + 4 } })) {
        Body.setVelocity(body, { x: (body.position.x - (min.x + max.x) / 2) * 0.05, y: -13 })
        Body.setAngularVelocity(body, (body.position.x - (min.x + max.x) / 2) * 0.0008)
      }
      el.animate([{ translate: '0 0' }, { translate: '0 -14px', offset: 0.3, easing: 'ease-out' }, { translate: '0 0' }], { duration: 300 })
      wake()
    })
  }

  build()
  new IntersectionObserver((entries, watch) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    watch.disconnect()
    begun = true
    wake()
  }, { rootMargin: '0px 0px -30% 0px' }).observe(letters[0]!)
  new ResizeObserver(() => {
    if (place.offsetWidth === builtFor) return
    build()
    wake()
  }).observe(place)
}
