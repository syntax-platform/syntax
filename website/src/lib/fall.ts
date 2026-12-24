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
  /** Where it floats at the top of the page, and where on the stairs it wants to come down. */
  home: { x: number; y: number; angle: number }
  aim: number
  solid: boolean
}

/**
 * The tiles float round the top of the page. Once it is scrolled they fall, onto the letters and the words of `stairs`,
 * and never below the top of `floor`. Back at the top they float again.
 */
export function fall(place: HTMLElement, elements: HTMLElement[], stairs: HTMLElement, floor: HTMLElement) {
  const letters = [...stairs.querySelectorAll<HTMLElement>('.letter')]
  const engine = Engine.create({ gravity: { x: 0, y: 1.9 }, positionIterations: 8 })
  let tiles: Tile[] = []
  let steps: { el: HTMLElement; body: Matter.Body }[] = []
  let grip: Matter.Constraint | null = null
  let frame = 0
  let last = 0
  let calm = 0
  let builtFor = ''
  let homes: Tile['home'][] = []
  let ground: Matter.Body
  let groundAt = 0
  let end = 0
  let top = 0
  /** How far the page is scrolled before they fall: a phone's top is taller than its screen. */
  let from = 24
  let floats = true
  const size = () => `${place.offsetWidth}x${place.offsetHeight}`
  let left = 0
  let right = 0

  const list = elements[0]!.closest<HTMLElement>('ul')!

  function build() {
    Composite.clear(engine.world, false)
    delete list.dataset.loose
    for (const el of elements) el.style.transform = ''
    const box = place.getBoundingClientRect()
    top = box.top + scrollY
    const rect = (el: HTMLElement) => {
      const { left: x, top: y, width: w, height: h } = el.getBoundingClientRect()
      return { x: x - box.left, y: y - box.top, w, h }
    }
    const solid = (x: number, y: number, w: number, h: number) => Bodies.rectangle(x + w / 2, y + h / 2, w, h, { isStatic: true, friction: 0.35, collisionFilter: { category: SOLID, mask: TILE } })
    steps = letters.map(el => {
      const { x, y, w, h } = rect(el)
      return { el, body: solid(x, y, w, h) }
    })
    const [sides, words] = [rect(stairs), rect(stairs.querySelector('p')!)]
    end = rect(floor).y
    ;[left, right] = [sides.x, sides.x + sides.w]
    ground = solid(left - 2000, end, sides.w + 4000, 1000)
    Composite.add(engine.world, [...steps.map(({ body }) => body), solid(words.x, words.y, words.w, words.h), ground])
    const above = stairs.closest('section')!.previousElementSibling as HTMLElement
    from = Math.max(24, top + above.offsetHeight - innerHeight)

    const [w, h] = [elements[0]!.offsetWidth, elements[0]!.offsetHeight]
    homes = elements.map(el => {
      const { x, y, w, h } = rect(el)
      return { x: x + w / 2, y: y + h / 2, angle: (Number.parseFloat(getComputedStyle(el.parentElement!).rotate) * Math.PI) / 180 || 0 }
    })
    const before = new Map(tiles.map(tile => [tile.el, tile]))
    tiles = elements.map((el, i) => {
      const home = homes[i]!
      const old = before.get(el)
      const body = Bodies.rectangle(old?.body.position.x ?? home.x, old?.body.position.y ?? home.y, w, h, {
        chamfer: { radius: Math.min(w, h) * 0.17 },
        angle: old?.body.angle ?? home.angle,
        restitution: 0.28,
        friction: 0.35,
        frictionStatic: 0.6,
        frictionAir: 0.008,
        density: 0.0018,
        collisionFilter: { category: TILE, mask: 0 },
      })
      Composite.add(engine.world, body)
      return { el, body, w, h, home, aim: left + w * 0.5 + ((sides.w - w) * ((i * 3) % elements.length)) / (elements.length - 1), solid: false }
    })
    list.dataset.loose = ''
    render()
    builtFor = size()
  }

  function render() {
    for (const { el, body, w, h } of tiles) {
      const next = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`
      if (el.style.transform !== next) el.style.transform = next
    }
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

  /** It hangs in its place as if on a spring. */
  function hang({ body, home }: Tile) {
    body.force.y -= body.mass * engine.gravity.y * engine.gravity.scale
    const turn = home.angle - body.angle
    Body.setVelocity(body, { x: body.velocity.x * 0.93 + (home.x - body.position.x) * 0.006, y: body.velocity.y * 0.93 + (home.y - body.position.y) * 0.006 })
    Body.setAngularVelocity(body, body.angularVelocity * 0.93 + Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.006)
  }

  function drop(tile: Tile) {
    const { body } = tile
    // Hard only once it is clear of what it might be inside of, or it would be shot out.
    if (!tile.solid && !Query.collides(body, steps.map(({ body }) => body)).length) {
      tile.solid = true
      body.collisionFilter.mask = SOLID | TILE
    }
    const { x, y } = body.position
    const in_ = Math.max(left + tile.w / 2 - x, 0) + Math.min(right - tile.w / 2 - x, 0)
    if (body.speed > 2 && y < steps[0]!.body.bounds.min.y) body.force.x += (tile.aim - x) * body.mass * 0.0000022
    if (in_) body.force.x += Math.max(-300, Math.min(300, in_ * 4)) * body.mass * 0.000006
    // In the air they turn upright, so most of them land the right way up.
    const tilt = Math.atan2(Math.sin(body.angle), Math.cos(body.angle))
    if (body.speed > 2) Body.setAngularVelocity(body, body.angularVelocity * 0.985 - tilt * 0.004)
    // Almost at rest the last of it is taken out, or one that lies on two edges rocks forever.
    else if (body.speed < 0.4) {
      Body.setVelocity(body, { x: body.velocity.x * 0.85, y: body.velocity.y * 0.85 })
      Body.setAngularVelocity(body, body.angularVelocity * 0.85)
    }
  }

  function step() {
    for (const tile of tiles) {
      if (grip?.bodyB === tile.body) continue
      if (floats) hang(tile)
      else drop(tile)
    }
    Engine.update(engine, STEP)
  }

  function tick(now: number) {
    const passed = Math.min(now - last, 34)
    last = now
    const up = scrollY < from
    if (up !== floats) {
      floats = up
      groundAt = 0
      for (const [i, tile] of tiles.entries()) {
        tile.solid = false
        tile.body.collisionFilter.mask = 0
        if (!up) Body.setAngularVelocity(tile.body, ((i % 3) - 1) * 0.05)
      }
    }
    // The foot of the screen carries them down with the reader, and never lifts them.
    groundAt = Math.max(groundAt, from > 24 ? end : Math.min(end, scrollY + innerHeight - top))
    Body.setPosition(ground, { x: ground.position.x, y: groundAt + 500 })
    for (let done = 0; done < passed; done += STEP) step()
    render()
    if (grip || tiles.some(({ body }) => body.speed > 0.12 || Math.abs(body.angularVelocity) > 0.002)) calm = now
    frame = now - calm > 400 ? 0 : requestAnimationFrame(tick)
  }

  /** The loop stops when everything lies still, so a page nobody touches costs nothing. */
  function wake() {
    calm = performance.now()
    if (frame) return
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
      Body.setVelocity(tile.body, { x: tile.body.velocity.x, y: floats ? 0 : -7 })
      Body.setAngularVelocity(tile.body, tile.body.position.x > (left + right) / 2 ? -0.05 : 0.05)
      wake()
    }, { capture: true })
  }

  // A letter that is pressed throws up what lies on it.
  for (const el of letters) {
    el.addEventListener('pointerdown', () => {
      const under = steps.find(each => each.el === el)
      if (!under) return
      const above = tiles.map(({ body }) => body)
      const { min, max } = under.body.bounds
      for (const body of Query.region(above, { min: { x: min.x, y: min.y - 12 }, max: { x: max.x, y: min.y + 4 } })) {
        Body.setVelocity(body, { x: (body.position.x - (min.x + max.x) / 2) * 0.05, y: -13 })
        Body.setAngularVelocity(body, (body.position.x - (min.x + max.x) / 2) * 0.0008)
      }
      el.animate([{ translate: '0 0' }, { translate: '0 -14px', offset: 0.3, easing: 'ease-out' }, { translate: '0 0' }], { duration: 300 })
      wake()
    })
  }

  // A right answer at the top makes them jump.
  place.addEventListener('solved', () => {
    for (const [i, { body }] of tiles.entries()) {
      if (!floats) continue
      Body.setVelocity(body, { x: ((i % 3) - 1) * 6, y: -16 - (i % 4) * 3 })
      Body.setAngularVelocity(body, i % 2 ? 0.12 : -0.12)
    }
    wake()
  })

  build()
  addEventListener('scroll', wake, { passive: true })
  new ResizeObserver(() => {
    if (size() === builtFor) return
    build()
    wake()
  }).observe(place)
  wake()
}
