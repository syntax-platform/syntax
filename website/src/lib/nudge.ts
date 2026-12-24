interface Moved {
  el: HTMLElement
  x: number
  y: number
  turn: number
  vx: number
  vy: number
  spin: number
}

/** Letters that float drift away from the pointer and come back slowly. Letters that stand hop and rock on their foot. */
export function nudge(block: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const floats = block.dataset.way === 'float'
  const [stiff, slow, stiffTurn, slowTurn] = floats ? [9, 1.7, 7, 1.5] : [190, 9, 190, 8]
  const letters = [...block.querySelectorAll<HTMLElement>('.letter')].map((el): Moved => ({ el, x: 0, y: 0, turn: 0, vx: 0, vy: 0, spin: 0 }))
  if (!floats) for (const { el } of letters) el.style.transformOrigin = '50% 100%'
  let frame = 0
  let last = 0

  function step(now: number) {
    const dt = Math.min(0.034, (now - last) / 1000)
    last = now
    let busy = false
    for (const each of letters) {
      if (!each.x && !each.y && !each.turn && !each.vx && !each.vy && !each.spin) continue
      each.vx += (-each.x * stiff - each.vx * slow) * dt
      each.vy += floats ? (-each.y * stiff - each.vy * slow) * dt : 2600 * dt
      each.spin += (-each.turn * stiffTurn - each.spin * slowTurn) * dt
      each.x += each.vx * dt
      each.y += each.vy * dt
      each.turn += each.spin * dt
      if (!floats && each.y >= 0) [each.y, each.vy] = [0, each.vy > 160 ? each.vy * -0.3 : 0]
      if (Math.abs(each.x) + Math.abs(each.y) + Math.abs(each.turn) * 40 < 0.4 && Math.abs(each.vx) + Math.abs(each.vy) + Math.abs(each.spin) * 40 < 4) Object.assign(each, { x: 0, y: 0, turn: 0, vx: 0, vy: 0, spin: 0 })
      else busy = true
      each.el.style.transform = `translate(${each.x}px, ${each.y}px) rotate(${each.turn}rad)`
    }
    frame = busy ? requestAnimationFrame(step) : 0
  }

  function push(event: PointerEvent, dx: number, dy: number) {
    const each = letters.find(({ el }) => el.contains(event.target as Node))
    if (!each) return
    const box = each.el.getBoundingClientRect()
    const side = (event.clientX - box.left) / box.width - 0.5
    if (floats) {
      each.vx = Math.max(-260, Math.min(260, each.vx + dx * 9))
      each.vy = Math.max(-260, Math.min(260, each.vy + dy * 9))
      each.spin = Math.max(-2, Math.min(2, each.spin + (dx * 0.02 + side * dy * 0.06)))
    } else {
      if (!each.y) each.vy = -Math.min(420, 140 + Math.hypot(dx, dy) * 16)
      each.spin = Math.max(-3, Math.min(3, each.spin + dx * 0.08))
    }
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(step)
  }
  block.addEventListener('pointerover', event => {
    if (event.pointerType === 'mouse') push(event, event.movementX, event.movementY)
  })
  // A finger or a press gives one push, away from where it touched.
  block.addEventListener('pointerdown', event => {
    const box = (event.target as Element).getBoundingClientRect()
    push(event, (box.left + box.width / 2 - event.clientX) * 0.4, (box.top + box.height / 2 - event.clientY) * 0.4 - 10)
  })
}
