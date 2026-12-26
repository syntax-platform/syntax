// The program comes alive. The tests light one after the other, a band of light runs through the learner's own code and
// lifts each line like a key. Each line sends a block of its own colour into the count of the tests, which goes down and
// springs up solid green, and blocks in the colours of the code jump out of it and fall behind the bar as the bar turns green.
import type { Win, WinStage } from './win'
import './program.css'

const TICK_MS = 45
const RUN_MS = 330
const POUR_MS = 170
const BLOCKS = 11
const OUT = 'cubic-bezier(.2, .8, .2, 1)'

interface Box { left: number; top: number; width: number; height: number }
interface Line extends Box { html: string; tone: string }

const TONED = '.sx-tok-name, .sx-tok-word, .sx-tok-text, .sx-tok-number'

/** The colour the code stands on. */
function groundOf(el: Element | null): string {
  for (let at = el; at; at = at.parentElement) {
    const { backgroundColor } = getComputedStyle(at)
    if (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(backgroundColor)) return backgroundColor
  }
  return 'transparent'
}

/** Everything there is to know, read once before anything moves. */
function read({ page, layer }: WinStage) {
  const from = layer.getBoundingClientRect()
  const boxOf = (rect: DOMRect): Box => ({ left: rect.left - from.left, top: rect.top - from.top, width: rect.width, height: rect.height })
  const seen = (el: Element | null): el is HTMLElement => !!el && getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length > 0
  const code = page.querySelector('.cm-scroller')
  const room = seen(code) ? boxOf(code.getBoundingClientRect()) : null
  const lines: Line[] = []
  if (room) {
    const range = document.createRange()
    for (const el of page.querySelectorAll<HTMLElement>('.cm-line')) {
      if (!el.textContent?.trim()) continue
      // From the first letter, not from the spaces before it.
      const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let node = words.nextNode()
      while (node && !node.textContent!.trim()) node = words.nextNode()
      if (!node) continue
      range.selectNodeContents(el)
      range.setStart(node, /^\s*/.exec(node.textContent!)![0].length)
      const box = boxOf(range.getBoundingClientRect())
      if (box.top < room.top - 4 || box.top + box.height > room.top + room.height + 4) continue
      const toned = el.querySelector(TONED)
      const holder = document.createElement('div')
      holder.append(range.cloneContents())
      lines.push({ ...box, html: holder.innerHTML, tone: toned ? getComputedStyle(toned).color : lines.at(-1)?.tone ?? 'var(--sx-accent)' })
    }
  }
  const signs = [...page.querySelectorAll<HTMLElement>('.sx-work-tests .sx-code-sign')].filter(seen)
  const count = [...page.querySelectorAll<HTMLElement>('.sx-work-places [data-choice=results], .sx-work-results [data-choice=tests]')].find(seen) ?? null
  const { fontFamily = '', fontSize = '', fontWeight = '' } = lines.length ? getComputedStyle(page.querySelector('.cm-line')!) : {}
  const tones = room ? [...new Set([...page.querySelectorAll(`.cm-line :is(${TONED})`)].map(el => getComputedStyle(el).color))] : []
  return { room, lines, signs, count, at: count ? boxOf(count.getBoundingClientRect()) : null, tones, ground: groundOf(code), font: { fontFamily, fontSize, fontWeight }, whole: { width: from.width, height: from.height } }
}

const put = (layer: HTMLElement, className: string, box: Partial<Box> = {}) => {
  const el = document.createElement('div')
  el.className = className
  for (const [side, size] of Object.entries(box)) el.style.setProperty(side, `${size}px`)
  layer.append(el)
  return el
}

/** A throw that looks thrown and is the same every time. */
const spread = (n: number, seed: number) => ((Math.sin((n + 1) * seed) * 43758.5453) % 1 + 1) % 1

export const win: Win = {
  sounds: true,
  async play(stage) {
    const { page, layer, calm, reply, move, mark, cue, after } = stage
    const { room, lines, signs, count, at, tones, ground, font, whole } = read(stage)
    const work = page.querySelector('.sx-work')
    if (!work || !count || !at) return
    if (calm) {
      await Promise.all(signs.map((sign, i) => move(sign, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: i * 40 })))
      return
    }

    // The tests.
    const each = Math.min(TICK_MS, 220 / Math.max(1, signs.length))
    signs.forEach((sign, i) => void move(sign, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.25)', offset: 0.55 }, { opacity: 1, transform: 'none' }], { duration: 220, delay: 30 + i * each, easing: OUT }))
    const runs = signs.length ? 40 + signs.length * each : 40

    // The light, towards the count, and the lines it lifts.
    const down = !room || at.top > room.top
    const turning = lines.length && room ? RUN_MS : 0
    const moves: Promise<void>[] = []
    if (room && lines.length) {
      const [first, last] = [lines[0]!.top, lines.at(-1)!.top + lines.at(-1)!.height]
      const high = 84
      const view = put(layer, 'sx-win-room', room)
      const light = put(view, 'sx-win-light', { height: high })
      const [from, to] = [first - room.top - high, last - room.top]
      const path = down ? [from, to] : [to, from]
      moves.push(move(light, [{ transform: `translateY(${path[0]}px)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.85 }, { transform: `translateY(${path[1]}px)`, opacity: 0 }], { duration: turning + 60, delay: runs, fill: 'both' }))
      for (const { html, tone, ...box } of lines) {
        const socket = put(layer, 'sx-win-socket', { left: box.left - 8, top: box.top, width: box.width + 16, height: box.height })
        socket.style.background = ground
        const slab = put(socket, 'sx-win-slab')
        Object.assign(slab.style, font, { lineHeight: `${box.height}px` })
        slab.style.setProperty('--tone', tone)
        slab.innerHTML = html
        const place = (box.top - first) / Math.max(1, last - first)
        const timing = { duration: 330, delay: runs + (down ? place : 1 - place) * turning * 0.85, fill: 'both' } as const
        moves.push(
          move(socket, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], timing),
          move(slab, [
            { transform: 'none', easing: OUT },
            { transform: 'translateY(-9px)', offset: 0.36, easing: 'cubic-bezier(.5, 0, .8, .6)' },
            { transform: 'translateY(1px)', offset: 0.7 },
            { transform: 'none', offset: 0.82 },
            { transform: 'none' },
          ], timing),
        )
      }
    }

    // It pours into the count.
    const lands = runs + turning + (turning ? POUR_MS : 40)
    const middle = { x: at.left + at.width / 2, y: at.top + at.height / 2 }
    lines.forEach(({ left, top, width, height, tone }, i) => {
      const leaves = runs + (down ? i + 1 : lines.length - i) / (lines.length + 1) * turning + 40
      const start = { x: Math.min(left + width + 20, whole.width - 40), y: top + height / 2 }
      const chip = put(layer, 'sx-win-block', { left: middle.x - 8, top: middle.y - 8, width: 16, height: 16 })
      chip.style.setProperty('--tone', tone)
      const [x, y] = [start.x - middle.x, start.y - middle.y]
      const side = x < 0 ? -1 : 1
      moves.push(move(chip, [
        { opacity: 0, transform: `translate(${x}px, ${y}px) scale(.4)`, easing: OUT },
        { opacity: 1, transform: `translate(${x + side * 14}px, ${y - 12}px) rotate(${side * 20}deg)`, offset: 0.3, easing: 'cubic-bezier(.6, 0, .9, .7)' },
        { opacity: 1, transform: `translate(0, 0) rotate(${side * 170}deg) scale(.7)`, offset: 0.97 },
        { opacity: 0, transform: `translate(0, 0) rotate(${side * 180}deg) scale(.4)` },
      ], { duration: Math.max(200, lands - leaves + 10), delay: leaves, fill: 'both' }))
    })
    const wait = mark(work, 'data-winning')
    after(lands, () => {
      wait()
      cue('correct')
    })
    after(lands + 160, () => cue('progress'))
    moves.push(move(count, [
      { transform: 'none' },
      { transform: 'translateY(4px) scale(.94)', offset: 0.16, easing: OUT },
      { transform: 'translateY(-9px) scale(1.16)', offset: 0.46, easing: 'cubic-bezier(.5, 0, .7, .6)' },
      { transform: 'translateY(2px) scale(.99)', offset: 0.74 },
      { transform: 'none' },
    ], { duration: 400, delay: lands }))

    // The lesson says it, and what falls goes behind that.
    moves.push(reply(lands + 90))
    const space = { left: 24 - middle.x, right: whole.width - 24 - middle.x, up: Math.max(26, middle.y - 14) }
    const reach = Math.min(280, whole.width * 0.62)
    for (let n = 0; n < BLOCKS; n++) {
      const size = 13 + Math.round(spread(n, 12.9) * 9)
      const way = (n + 0.5) / BLOCKS
      const [least, most] = [Math.max(space.left, -reach), Math.min(space.right, reach)]
      const far = Math.max(space.left, Math.min(space.right, least + (most - least) * way + (spread(n, 78.2) - 0.5) * 36))
      const high = Math.min(space.up, 170) * (0.35 + spread(n, 7.3) * 0.65)
      const falls = whole.height - middle.y + 40
      const across = put(layer, 'sx-win-throw', { left: middle.x - size / 2, top: middle.y - size / 2 })
      const block = put(across, 'sx-win-block', { width: size, height: size })
      block.style.setProperty('--tone', tones[n % Math.max(1, tones.length)] ?? 'var(--sx-right-face)')
      const [duration, delay] = [480 + Math.sqrt(falls) * 8 + spread(n, 5.1) * 80, lands + 50 + spread(n, 91.3) * 90]
      const turn = (far < 0 ? -1 : 1) * (150 + spread(n, 3.3) * 220)
      const top = 0.36
      moves.push(
        move(across, [{ transform: 'none' }, { transform: `translateX(${far}px)` }], { duration, delay, fill: 'both' }),
        move(block, [
          { opacity: 0, transform: 'translateY(6px) scale(.3)', easing: 'cubic-bezier(.15, .7, .5, 1)' },
          { opacity: 1, transform: `translateY(${-high * 0.75}px) rotate(${turn * 0.2}deg) scale(1)`, offset: 0.16, easing: 'cubic-bezier(.2, .6, .5, 1)' },
          { opacity: 1, transform: `translateY(${-high}px) rotate(${turn * top}deg)`, offset: top, easing: 'cubic-bezier(.5, 0, .9, .55)' },
          { opacity: 1, transform: `translateY(${falls}px) rotate(${turn}deg)` },
        ], { duration, delay, fill: 'both' }),
      )
    }
    await Promise.all(moves)
  },
}
