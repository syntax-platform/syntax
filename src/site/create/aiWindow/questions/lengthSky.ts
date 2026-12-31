// The picture in the length slider: one small canvas and the knob over it. `place` runs from 0, the shortest, to 1.
const STARS = 64
/** One square of the picture, in CSS pixels. */
const DOT = 2
/** Between the knob and the bar's edge. */
const EDGE = 4
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((from, n) => Math.round(from + (b[n]! - from) * t))
const rgb = (colour: readonly number[], alpha = 1) => `rgb(${colour.join(' ')} / ${alpha})`

/** From day to deep night: at the far end of the bar, and beside the knob. */
const FAR = [[47, 107, 255], [29, 70, 214], [27, 40, 158], [24, 22, 104], [14, 11, 54]] as const
const NEAR = [[47, 107, 255], [56, 112, 255], [84, 104, 255], [116, 92, 255], [156, 92, 255]] as const
function shade(steps: readonly (readonly number[])[], place: number) {
  const along = clamp(place) * (steps.length - 1)
  const from = Math.min(steps.length - 2, Math.floor(along))
  return mix(steps[from]!, steps[from + 1]!, along - from)
}

/** Even and never in rows: each number is as far as it can be from those before it. */
const spread = (n: number, by: number) => (n * by) % 1
/** No pattern at all, for how fast each flies: even steps would bring them into columns. */
const scatter = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1
const stars = () => Array.from({ length: STARS }, (_, n) => ({
  x: spread(n + 1, 0.7548776662), y: spread(n + 1, 0.5698402910),
  near: 0.35 + 0.65 * scatter(n + 1),
  /** How long the course is when it comes out. */
  from: 0.04 + 0.88 * spread(n + 1, 0.6180339887),
}))
interface Spark { x: number; y: number; vx: number; vy: number; left: number; life: number; size: number }

export class LengthSky {
  private readonly pen: CanvasRenderingContext2D | null
  private readonly stars = stars()
  private sparks: Spark[] = []
  private width = 0
  private height = 0
  private scale = 1
  private round = 0
  private speed = 0
  /** 1 while a hand is on it, then down to 0, when it stands still. */
  private life = 0
  private held = false
  private frame = 0
  private last = 0
  private goal: number

  constructor(private readonly canvas: HTMLCanvasElement, private readonly knob: HTMLElement, private place: number, private readonly still: boolean) {
    this.goal = place
    this.pen = canvas.getContext('2d')
  }

  resize(width: number, height: number) {
    this.scale = Math.min(3, window.devicePixelRatio || 1)
    this.width = width
    this.height = height
    this.round = parseFloat(getComputedStyle(this.canvas.parentElement!).borderTopLeftRadius) || 0
    this.canvas.width = Math.round(width * this.scale)
    this.canvas.height = Math.round(height * this.scale)
    this.draw()
  }

  wake() { this.held = true; this.life = 1; this.run() }

  follow(place: number) {
    if (this.still) { this.place = this.goal = place; return this.draw() }
    this.goal = place
    this.wake()
  }

  glideTo(place: number) {
    this.held = false
    if (this.still) { this.place = this.goal = place; return this.draw() }
    if (place === this.goal && !this.frame) return
    this.goal = place
    this.life = 1
    this.run()
  }

  /** A stop was reached: more fly off the longer the course. */
  burst() {
    if (this.still) return
    const { goal } = this
    const x = this.knobAt(goal)
    for (let n = Math.round(3 + 30 * goal ** 1.6); n > 0; n--) {
      const life = 0.35 + Math.random() * (0.25 + 0.5 * goal)
      this.sparks.push({ x: x - 16, y: this.height * (0.2 + Math.random() * 0.6), vx: -(60 + Math.random() * (120 + 460 * goal)), vy: (Math.random() - 0.5) * 70, left: life, life, size: Math.random() < 0.3 ? 2 : 1 })
    }
    this.run()
  }

  stop() { cancelAnimationFrame(this.frame); this.frame = 0 }

  private run() {
    if (this.frame || this.still) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.step)
  }

  private step = (now: number) => {
    const dt = Math.min(0.032, (now - this.last) / 1000)
    this.last = now
    if (this.held) {
      const to = this.place + (this.goal - this.place) * (1 - Math.exp(-dt * 38))
      this.speed = dt ? (to - this.place) / dt : 0
      this.place = to
    } else {
      // A spring: a little past the stop and back.
      this.speed += ((this.goal - this.place) * 420 - this.speed * 30) * dt
      this.place += this.speed * dt
      this.life = Math.max(0, this.life - dt / (0.7 + 0.9 * this.goal ** 3))
    }
    const going = this.life ** 1.5
    const flow = going * (14 + 620 * clamp(this.place) ** 2.4)
    for (const star of this.stars) star.x = (star.x - (flow * star.near * dt) / Math.max(1, this.width) + 1) % 1
    this.sparks = this.sparks.filter(spark => (spark.left -= dt) > 0)
    for (const spark of this.sparks) { spark.x += spark.vx * dt; spark.y += spark.vy * dt; spark.vx *= 1 - 1.6 * dt }
    const rests = !this.held && this.life === 0 && !this.sparks.length && Math.abs(this.goal - this.place) < 0.0005 && Math.abs(this.speed) < 0.01
    if (rests) { this.place = this.goal; this.speed = 0 }
    this.draw(flow, going)
    this.frame = rests ? 0 : requestAnimationFrame(this.step)
  }

  private knobAt(place: number) {
    const wide = this.knob.offsetWidth || 44
    return EDGE + wide / 2 + clamp(place) * (this.width - wide - EDGE * 2)
  }

  private draw(flow = 0, going = 0) {
    const { pen, width, height, scale } = this
    if (!pen || !width) return
    const place = clamp(this.place)
    const x = this.knobAt(place)
    const lean = Math.max(-0.14, Math.min(0.14, this.speed * 0.05))
    const shake = place > 0.9 ? Math.sin(this.last / 17) * 0.9 * going * (place - 0.9) * 10 : 0
    this.knob.style.transform = `translate3d(${x}px, ${shake}px, 0) translateX(-50%) scale(${1 + Math.abs(lean)}, ${1 - Math.abs(lean) * 0.5})`

    pen.setTransform(scale, 0, 0, scale, 0, 0)
    pen.clearRect(0, 0, width, height)
    // It ends round, around the knob.
    const end = x + (this.knob.offsetWidth || 44) / 2 + EDGE
    pen.beginPath()
    pen.roundRect(0, 0, end, height, this.round)
    pen.save()
    pen.clip()
    const ground = pen.createLinearGradient(0, 0, x, 0)
    const [far, near] = [shade(FAR, place), shade(NEAR, place)]
    ground.addColorStop(0, rgb(far))
    ground.addColorStop(0.62, rgb(mix(far, near, 0.34)))
    ground.addColorStop(1, rgb(near))
    pen.fillStyle = ground
    pen.fillRect(0, 0, end, height)

    const square = (at: number, y: number, long: number, tall: number, alpha: number) => {
      const left = Math.round(at / DOT) * DOT
      const wide = Math.max(DOT, Math.round(long / DOT) * DOT)
      // Out from under the knob, never cut by its side.
      const seen = clamp((x - 24 - left - wide) / 8)
      if (alpha * seen <= 0) return
      pen.fillStyle = `rgb(255 255 255 / ${alpha * seen})`
      pen.fillRect(left, Math.round(y / DOT) * DOT, wide, tall)
    }
    for (const star of this.stars) {
      const out = clamp((place - star.from) / 0.1)
      if (!out) continue
      const at = star.x * (width + 80) - 40
      const y = 5 + star.y * (height - 12)
      const size = star.near > 0.82 ? DOT * 2 : DOT
      const tail = Math.min(70, flow * star.near * 0.085)
      const alpha = out * (0.28 + 0.72 * star.near)
      // Its trail, in three steps, behind it as it flies to the left.
      if (tail > DOT * 2) for (let part = 3; part > 0; part--) square(at + size, y, (tail * part) / 3, size, alpha * 0.17)
      square(at, y, size, size, alpha)
    }
    for (const spark of this.sparks) square(spark.x, spark.y, spark.size * DOT, spark.size * DOT, spark.left / spark.life)
    pen.restore()
  }
}
