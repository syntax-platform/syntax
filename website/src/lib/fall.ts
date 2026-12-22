// Adapted from T3 Code's marketing home physics, lib/logoPhysics.ts (MIT, see THIRD-PARTY-NOTICES.md): things that hang
// in the top of the page drop on the first scroll, land on the letters of a headline, can be picked up and thrown, and
// then hold still. There they are logos; here they are the stars someone threw.
import Matter from 'matter-js'

const { Bodies, Body, Composite, Constraint, Engine, Events } = Matter

const STEP = 1000 / 120
const STAR = 0b0010
const EDGE = 0b1000
/** Before this much scrolling the stars are where they were thrown. */
const TOP = 24

interface Star {
  el: HTMLElement
  /** The one in the picture that this one stands in for. */
  original: HTMLElement
  body: Matter.Body
  size: number
  home: { x: number; y: number; angle: number }
  touching: boolean
}

const turned = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** One box per letter, so a star lands on the letters and drops into the gaps between them. */
function letterBoxes(heading: HTMLElement): DOMRect[] {
  const style = getComputedStyle(heading)
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const face = ctx.measureText('x')
  const content = face.fontBoundingBoxAscent + face.fontBoundingBoxDescent
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const boxes: DOMRect[] = []
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent ?? ''
    for (let i = 0; i < text.length; i++) {
      if (!text[i]!.trim()) continue
      range.setStart(walker.currentNode, i)
      range.setEnd(walker.currentNode, i + 1)
      const rect = range.getBoundingClientRect()
      if (!rect.width) continue
      const ink = ctx.measureText(text[i]!)
      const baseline = rect.top + (rect.height - content) / 2 + face.fontBoundingBoxAscent
      const height = ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent
      boxes.push(new DOMRect(rect.left, baseline - ink.actualBoundingBoxAscent + scrollY, rect.width, height))
    }
  }
  return boxes
}

/** Every `.thing` on screen in `stage` falls when the page is scrolled, and comes to rest on `heading`. */
export function falling(stage: HTMLElement, heading: HTMLElement) {
  const engine = Engine.create({ gravity: { x: 0, y: 2.1 }, positionIterations: 8 })
  const layer = document.createElement('div')
  layer.className = 'fallen'
  layer.ariaHidden = 'true'
  document.body.append(layer)

  let stars: Star[] = []
  let floor: Matter.Body
  let floorTop = 0
  let shelf = { left: 0, right: 0, bottom: 0 }
  let stageEnd = 0
  let width = 0
  let frame = 0
  let last = 0
  let calmSince = 0
  let wokenAt = 0
  let seen: { x: number; y: number; angle: number }[] = []
  let grip: Matter.Constraint | null = null

  const atTop = () => scrollY < TOP

  function build() {
    Composite.clear(engine.world, false)
    width = document.documentElement.clientWidth
    stageEnd = stage.getBoundingClientRect().bottom + scrollY
    const letters = letterBoxes(heading)
    const lastTop = Math.max(...letters.map(box => box.top))
    shelf = {
      left: Math.min(...letters.map(box => box.left)),
      right: Math.max(...letters.map(box => box.right)),
      // One that misses the letters stands next to them, on the last line's baseline.
      bottom: Math.min(...letters.filter(box => box.bottom > lastTop + 3).map(box => box.bottom)),
    }
    const wall = (x: number) =>
      Bodies.rectangle(x, shelf.bottom / 2, 400, shelf.bottom * 4, { isStatic: true, collisionFilter: { category: EDGE, mask: STAR } })
    floor = Bodies.rectangle(width / 2, floorTop + 500, width * 3, 1000, { isStatic: true, friction: 0.7, collisionFilter: { category: EDGE, mask: STAR } })
    Composite.add(engine.world, [
      ...letters.map(box =>
        Bodies.rectangle(box.x + box.width / 2, box.y + box.height / 2, box.width, box.height, { isStatic: true, friction: 0.6, collisionFilter: { category: EDGE, mask: STAR } }),
      ),
      floor, wall(-190), wall(width + 190),
      ...stars.map(star => star.body),
    ])
  }

  /** The stars leave the picture: a copy of each, over the page, does the falling. */
  function release() {
    for (const original of stage.querySelectorAll<HTMLElement>('.thing')) {
      const picture = original.querySelector<HTMLElement>('.picture')!
      const box = picture.getBoundingClientRect()
      const size = picture.offsetWidth
      const x = box.left + box.width / 2
      const y = box.top + scrollY + box.height / 2
      if (x < 0 || x > document.documentElement.clientWidth || original.style.visibility === 'hidden') continue
      const angle = Number(/rotate\((-?[\d.e-]+)rad\)/.exec(original.style.transform)?.[1] ?? 0)
      const el = picture.cloneNode(true) as HTMLElement
      el.style.width = el.style.height = `${size}px`
      // Five points: what touches the ground is a pentagon.
      const body = Bodies.polygon(x, y, 5, size * 0.44, {
        angle, restitution: 0.42, friction: 0.5, frictionStatic: 0.8, frictionAir: 0.008, density: 0.002,
        collisionFilter: { category: STAR, mask: STAR | EDGE },
      })
      Body.setVelocity(body, { x: (Math.random() - 0.5) * 6, y: -3 - Math.random() * 3 })
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.16)
      const star = { el, original, body, size, home: { x, y, angle }, touching: false }
      el.addEventListener('pointerdown', event => grab(event, star))
      original.style.visibility = 'hidden'
      layer.append(el)
      stars.push(star)
    }
    floorTop = scrollY + innerHeight
    build()
  }

  /** Back at the top each one floats home, and the picture has it again. */
  function hover({ body, home }: Star) {
    body.collisionFilter.mask = 0
    body.force.y -= body.mass * engine.gravity.y * engine.gravity.scale
    Body.setVelocity(body, { x: body.velocity.x * 0.8 + (home.x - body.position.x) * 0.03, y: body.velocity.y * 0.8 + (home.y - body.position.y) * 0.03 })
    Body.setAngularVelocity(body, body.angularVelocity * 0.8 + turned(home.angle - body.angle) * 0.03)
  }

  function takeBack() {
    for (const { el, original } of stars) {
      el.remove()
      original.style.visibility = ''
    }
    stars = []
    seen = []
    Composite.clear(engine.world, false)
  }

  Events.on(engine, 'collisionActive', ({ pairs }) => {
    for (const star of stars) if (pairs.some(pair => pair.bodyA === star.body || pair.bodyB === star.body)) star.touching = true
  })

  function step(floating: boolean) {
    for (const star of stars) {
      const { body, size, touching } = star
      star.touching = false
      if (grip?.bodyB === body) continue
      if (floating) {
        hover(star)
        continue
      }
      body.collisionFilter.mask = STAR | EDGE
      // While it falls it drifts over the headline, so none lands beside it.
      const inset = size * 0.3
      const drift = Math.max(shelf.left + inset - body.position.x, 0) + Math.min(shelf.right - inset - body.position.x, 0)
      if (drift && body.position.y > stageEnd && body.speed > 1) body.force.x += Math.sign(drift) * Math.min(Math.abs(drift) + 80, 300) * body.mass * 0.0000075
      // Almost at rest: take the last energy out, or a star on two edges rocks forever.
      if (touching && body.speed < 0.6) {
        Body.setVelocity(body, { x: body.velocity.x * 0.8, y: body.velocity.y * 0.8 })
        Body.setAngularVelocity(body, body.angularVelocity * 0.8)
      }
    }
    Engine.update(engine, STEP)
  }

  function moved() {
    const any = stars.some(({ body }, i) => {
      const was = seen[i]
      return !was || Math.hypot(body.position.x - was.x, body.position.y - was.y) > 1.5 || Math.abs(body.angle - was.angle) > 0.02
    })
    if (any) seen = stars.map(({ body }) => ({ x: body.position.x, y: body.position.y, angle: body.angle }))
    return any
  }

  function tick(time: number) {
    frame = 0
    const floating = atTop()
    if (!floating && !stars.length) release()
    if (!stars.length) return
    // The foot of the screen carries the stars down with the reader, and never lifts them back up.
    const carried = scrollY + innerHeight
    const foot = carried > stageEnd + 60 ? shelf.bottom : Math.min(carried, shelf.bottom)
    floorTop = floating ? foot : Math.max(floorTop, foot)
    Body.setPosition(floor, { x: width / 2, y: floorTop + 500 })
    const elapsed = Math.min(time - last, 34)
    last = time
    for (let t = 0; t < elapsed; t += STEP) step(floating)
    for (const { el, body, size } of stars) el.style.transform = `translate3d(${body.position.x - size / 2}px, ${body.position.y - size / 2}px, 0) rotate(${body.angle}rad)`

    if (floating && stars.every(({ body, home }) => Math.hypot(body.position.x - home.x, body.position.y - home.y) < 1.5)) return takeBack()
    if (grip || moved()) calmSince = time
    // At rest means nothing went anywhere for half a second. Contacts can tremble forever.
    if (time - calmSince > 500 || (!grip && time - wokenAt > 7000)) return
    frame = requestAnimationFrame(tick)
  }

  function wake() {
    calmSince = wokenAt = performance.now()
    if (frame) return
    last = calmSince
    frame = requestAnimationFrame(tick)
  }

  function grab(event: PointerEvent, { el, body }: Star) {
    // A finger stays free for scrolling.
    if (event.pointerType === 'touch' || event.button !== 0) return
    event.preventDefault()
    el.setPointerCapture(event.pointerId)
    const point = { x: event.pageX, y: event.pageY }
    grip = Constraint.create({ pointA: point, bodyB: body, pointB: { x: point.x - body.position.x, y: point.y - body.position.y }, length: 0, stiffness: 0.14, damping: 0.08 })
    Composite.add(engine.world, grip)
    const move = (next: PointerEvent) => {
      if (grip) grip.pointA = { x: next.pageX, y: next.pageY }
      wake()
    }
    const drop = () => {
      if (grip) Composite.remove(engine.world, grip)
      grip = null
      el.removeEventListener('pointermove', move)
      wake()
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('lostpointercapture', drop, { once: true })
    wake()
  }

  addEventListener('scroll', () => (stars.length || !atTop()) && wake(), { passive: true })
  let resize = 0
  let builtFor = document.documentElement.clientWidth
  addEventListener('resize', () => {
    clearTimeout(resize)
    resize = window.setTimeout(() => {
      if (builtFor === document.documentElement.clientWidth) return
      builtFor = document.documentElement.clientWidth
      if (!stars.length) return
      build()
      wake()
    }, 150)
  })
  if (!atTop()) wake()
}
