// Our robot, flat: one soft blue body with a screen for a face, two hands beside it, two feet, a
// round ear on each side, a lamp on a stalk, and its battery on its back. It is about
// 100 units tall and its soles are on 0, in the middle. How it moves is in moves.ts.
import { DUST_S, FINGER, FLAT, type Pose } from './moves'

const [WIDE, HIGH, LEG] = [38, 35, 10]
/** The middle of its body over the ground. */
export const MIDDLE = LEG + HIGH
const [SCREEN, TOP, MID, LOW, LIMB, LIMB_LOW, RIM, LAMP] = ['#131a3c', '#86adff', '#4f7dfb', '#2e57ee', '#3f69f0', '#2447cf', '#2244cc', [255, 184, 51]] as const
type Ink = CanvasRenderingContext2D
type Rgb = readonly [number, number, number]
/** The light its eyes are made of: what it feels is in that too. */
const [CALM, GLAD, SORRY] = [[226, 243, 255], [150, 255, 200], [255, 205, 120]] as const satisfies readonly Rgb[]
const mixed = (from: Rgb, to: Rgb, by: number) => from.map((of, i) => of + (to[i]! - of) * by) as unknown as Rgb
const rgb = ([r, g, b]: Rgb) => `rgb(${r | 0} ${g | 0} ${b | 0})`
const lit = (p: Pose) => rgb(mixed(mixed(CALM, GLAD, p.glad), SORRY, p.sorry))
const between = (least: number, most: number, of: number) => Math.min(most, Math.max(least, of))
const ROUND = Math.PI * 2

/** A box as soft as a pebble. The same form is drawn for its body and its screen. */
function soft(c: Ink, x: number, y: number, wide: number, high: number, edge: number, bends: (x: number, y: number) => readonly [number, number]) {
  c.beginPath()
  for (let i = 0; i < 80; i++) {
    const a = i / 40 * Math.PI, [cos, sin] = [Math.cos(a), Math.sin(a)]
    const far = (Math.abs(cos) ** edge + Math.abs(sin) ** edge) ** (-1 / edge)
    c.lineTo(...bends(x + cos * far * wide, y + sin * far * high))
  }
  c.closePath()
}

/** An eye is a pill. Shut it is a line, which bows up when it smiles. Sorry, it leans and gets small. All it feels is in this. */
function eye(c: Ink, side: number, size: number, p: Pose) {
  const shut = between(0, 1, p.smile * 2), wide = (5 + 0.5 * p.sorry) * size, high = 9.4 * size * p.open * (1 - shut) * (1 - 0.3 * p.sorry)
  c.strokeStyle = c.fillStyle = lit(p)
  c.rotate(-side * 0.3 * p.sorry)
  if (high < 2.3) {
    const bow = Math.max(0, p.smile * 2 - 1), half = (5.4 + 0.5 * bow) * size, [end, top] = [3 * bow - 0.8 * (1 - bow), -6.8 * bow + 1.2 * (1 - bow)]
    c.lineWidth = 4.6
    c.beginPath()
    c.moveTo(-half, end)
    c.bezierCurveTo(-half * 0.84, top, half * 0.84, top, half, end)
    return c.stroke()
  }
  c.beginPath()
  c.roundRect(-wide, -high, wide * 2, high * 2, Math.min(wide, high))
  c.fill()
}

/** Small, between its eyes. It opens into one round shape. */
function mouth(c: Ink, p: Pose) {
  const open = between(0, 1, Math.max(p.say, p.grin * 0.5)), happy = p.grin * (1 - Math.min(1, p.say))
  const wide = 3.9 + open * (2.2 * p.broad - 0.3) + 0.9 * happy, bow = p.curve * 3.4 * (1 - 0.6 * open), low = bow + 11.5 * open
  c.fillStyle = c.strokeStyle = lit(p)
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(-wide, 0)
  c.quadraticCurveTo(0, bow, wide, 0)
  if (open < 0.05) return c.stroke()
  c.bezierCurveTo(wide * 1.05, low, -wide * 1.05, low, -wide, 0)
  c.closePath()
  c.fill()
  c.stroke()
}

/** A mitten that hangs in the air beside it, with a thumb. To point, the mitten closes and a finger comes out of it, to FINGER from its middle. */
function hand(c: Ink, side: number, p: Pose) {
  const { angle, far, turned, points, fast, way } = side < 0 ? p.left : p.right
  c.save()
  // It leans with the body. What it points at does not, so then it is held still.
  const still = Math.max(points, between(0, 1, (far - 66) / 8)), leans = p.roll * (1 - still)
  const [x, y] = [side * Math.cos(angle) * far, Math.sin(angle) * far * FLAT - HIGH * (1 + (p.tall - 1) * (1 - still))]
  c.translate(x * Math.cos(leans) - y * Math.sin(leans) - p.x * still, x * Math.sin(leans) + y * Math.cos(leans) - LEG - p.trail)
  c.rotate(leans)
  c.scale(side, 1)
  c.rotate(way); c.scale(1 + fast, 1 - fast * 0.6); c.rotate(turned - way)
  const paint = c.createLinearGradient(0, -9, 0, 9)
  paint.addColorStop(0, '#6a92ff')
  paint.addColorStop(1, LIMB)
  c.strokeStyle = c.fillStyle = paint
  const out = points > 0.05
  // The finger lies on the line to the thing, and the fist hangs under it.
  const low = points * 3
  if (out) {
    c.lineWidth = 6.8
    c.beginPath()
    c.moveTo(1, 0)
    c.lineTo((FINGER - 3.4) * points, 0)
    c.stroke()
  }
  c.beginPath()
  c.ellipse(0, low, 9 - points * 0.4, 8.4 - points * 0.6, 0, 0, ROUND)
  c.fill()
  // The thumb stands up, and lies over the closed fingers when it points.
  c.lineWidth = 6.2 - points * 0.6
  c.beginPath()
  c.moveTo(-0.5 - points * 2, low - 3)
  c.lineTo(1.6 - points * 2.4, low - 9.2 + points * 0.2)
  c.stroke()
  if (out) {
    c.globalAlpha *= points
    c.strokeStyle = LIMB_LOW
    c.lineWidth = 1.5
    for (const fold of [3.9, 7]) { c.beginPath(); c.moveTo(3, fold); c.quadraticCurveTo(6, fold - 0.5, 8.2 - fold * 0.25, fold + 0.3); c.stroke() }
  }
  c.restore()
}

/** Its face is a screen: what a press would do comes on over its eyes, and they can be seen through it. */
function sign(c: Ink, p: Pose) {
  c.globalAlpha *= p.sign
  const size = 0.7 + 0.3 * p.sign
  c.scale(size, size)
  c.fillStyle = 'rgb(255 255 255 / 0.2)'
  c.beginPath()
  c.arc(0, 0, 18, 0, ROUND)
  c.fill()
  c.fillStyle = c.strokeStyle = 'rgb(255 255 255 / 0.95)'
  c.beginPath()
  if (!p.goesOn) for (const x of [-7.6, 2]) c.roundRect(x, -8.5, 5.6, 17, 2)
  else {
    c.lineWidth = 3
    c.moveTo(-4.2, -7); c.lineTo(7.6, 0); c.lineTo(-4.2, 7); c.closePath()
    c.stroke()
  }
  c.fill()
}

/** What flies up where it came down: a few round puffs, out along the ground and gone. */
function dust(c: Ink, since: number) {
  const part = since / DUST_S, goes = 1 - (1 - part) ** 3
  c.fillStyle = `rgb(140 158 214 / ${(0.62 * (1 - part) ** 1.4).toFixed(3)})`
  for (const side of [-1, 1]) for (const [far, high, size] of [[44, 3, 7], [34, 11, 5], [56, 7, 4]] as const) {
    c.beginPath()
    c.arc(side * (22 + far * goes), -2 - high * goes * (1.6 - part), size * (1 - part * 0.55), 0, ROUND)
    c.fill()
  }
}

/** Draws it with its soles on 0, 0. */
export function drawRobot(c: Ink, p: Pose) {
  c.save()
  c.lineCap = c.lineJoin = 'round'
  const up = Math.max(0, p.y)
  if (p.hole > 0.02) {
    // The ground is open. What is still in it is only seen over its front edge.
    const wide = 47 * p.hole, deep = 5.5 * p.hole
    c.fillStyle = '#1b2250'
    c.beginPath()
    c.ellipse(0, 0, wide, deep, 0, 0, ROUND)
    c.fill()
    if (p.sunk > 1) {
      c.beginPath()
      c.ellipse(0, 0, wide, deep, 0, 0, Math.PI)
      c.lineTo(-90, -0.5); c.lineTo(-90, -240); c.lineTo(90, -240); c.lineTo(90, -0.5)
      c.closePath()
      c.clip()
    }
  } else if (p.sunk > 60) return c.restore()
  // Its shadow is a flat spot, which gets smaller as it leaves the ground.
  c.fillStyle = `rgb(20 28 70 / ${0.16 * (1 - p.air) * (1 - Math.min(1, p.hole * 2)) / (1 + up * 0.035)})`
  c.beginPath()
  c.ellipse(p.x, 1, 30 / (1 + up * 0.014), 3.6 / (1 + up * 0.014), 0, 0, ROUND)
  c.fill()

  if (p.dust < DUST_S) dust(c, p.dust)

  c.translate(p.x, p.sunk - p.y)
  if (p.flip) { c.translate(0, -MIDDLE); c.rotate(p.flip); c.translate(0, MIDDLE) }

  const near = 1 + 0.085 * p.near
  c.scale(near, near)
  // The face is on the round of its body, so it can go out of sight and come back on the other side.
  const about = p.yaw * 0.26 + p.spin, [front, aside] = [Math.cos(about), Math.sin(about)]
  const wide = 1 / Math.sqrt(p.tall)
  for (const side of [-1, 1]) {
    const lifts = p.feet[side < 0 ? 0 : 1], x = side * 15 * (0.35 + 0.65 * Math.abs(front)) + p.roll * 8
    const toe = x + aside * 6 + side * 1.2 * front
    const paint = c.createLinearGradient(0, -13 - lifts, 0, -lifts)
    paint.addColorStop(0, LIMB_LOW)
    paint.addColorStop(1, LIMB)
    c.fillStyle = paint
    c.beginPath()
    c.roundRect(x - 6, -LEG - 9, 12, LEG + 5, 3)
    c.fill()
    c.beginPath()
    c.roundRect(toe - 10, -11 - lifts, 20, 11, [8, 8, 4.5, 4.5])
    c.fill()
  }

  // All that is over its feet leans and is squeezed together, and its top bends and its weight hangs down.
  c.save()
  c.translate(0, -LEG)
  c.rotate(p.roll)
  c.scale(wide, p.tall)
  c.translate(0, -HIGH)
  const bends = (x: number, y: number) => { const h = (HIGH - y) / HIGH / 2; return [x * (1 + (p.sag + 0.07) * (0.5 - h)) + p.bend * h * h * HIGH * 2, y] as const }

  // An ear on each side goes round with it: behind it, past its edge, and over it.
  const ear = (side: number) => {
    const at = about + side * Math.PI / 2, near = Math.cos(at), [x, y] = bends(Math.sin(at) * (WIDE + 0.5), 1)
    return { near, draws: () => {
      const broad = 4.6 + 6.4 * Math.max(0, near)
      c.fillStyle = LIMB_LOW
      c.beginPath(); c.ellipse(x, y, broad, 11, 0, 0, ROUND); c.fill()
      if (near < 0.15) return
      c.fillStyle = '#6a92ff'
      c.beginPath(); c.ellipse(x + Math.sin(at) * 1.5, y, broad * 0.6 * near, 6.6, 0, 0, ROUND); c.fill()
    } }
  }
  const ears = [ear(-1), ear(1)]
  for (const one of ears) if (one.near < 0.15) one.draws()

  const [sx, sy] = bends(-aside * 9, -HIGH + 3)
  const [tx, ty] = [sx + Math.sin(p.wag + p.bend) * 17, sy - Math.cos(p.wag + p.bend) * 15]
  c.fillStyle = `rgb(${LAMP.join(' ')} / ${0.3 * p.lamp})`
  c.beginPath()
  c.arc(tx, ty, 6 + 5 * p.lamp, 0, ROUND)
  c.fill()
  c.strokeStyle = LIMB_LOW
  c.lineWidth = 4.6
  c.beginPath()
  c.moveTo(sx, sy)
  c.quadraticCurveTo(sx + p.bend * 6, sy - 9, tx, ty)
  c.stroke()
  c.fillStyle = rgb(mixed(LAMP, [255, 216, 120], p.lamp))
  c.beginPath()
  c.arc(tx, ty, 6, 0, ROUND)
  c.fill()
  c.fillStyle = 'rgb(255 255 255 / 0.75)'
  c.beginPath()
  c.arc(tx - 1.9, ty - 2, 1.7, 0, ROUND)
  c.fill()

  const paint = c.createLinearGradient(-8, -HIGH, 8, HIGH)
  paint.addColorStop(0, TOP)
  paint.addColorStop(0.5, MID)
  paint.addColorStop(1, LOW)
  soft(c, 0, 0, WIDE, HIGH, 3.1, bends)
  c.fillStyle = paint
  c.fill()

  c.save()
  c.clip()
  if (front > 0.02) {
    const [fx, fy] = [aside * 33, p.pitch * 4.6 - 0.5]
    const broad = 30 * front, high = 25 * (1 - Math.abs(p.pitch) * 0.05)
    c.fillStyle = RIM
    soft(c, fx - aside * 4, fy - 1.9, broad + 0.3, high + 0.2, 3.3, bends)
    c.fill()
    c.fillStyle = SCREEN
    soft(c, fx, fy, broad, high, 3.3, bends)
    c.fill()
    c.clip()
    // What is on the screen goes with the bend as one.
    const on = (x: number, y: number, draws: () => void) => {
      const [bx, by] = bends(fx + x * front, fy + y), slope = p.bend * (HIGH - y) / HIGH
      c.save(); c.translate(bx, by); c.transform(front, 0, -slope, 1, 0, 0); draws(); c.restore()
    }
    const [ex, ey] = [aside * 6 + p.eyeX * 5, 1 + p.pitch * 4 + p.eyeY * 4.4]
    c.save()
    c.globalAlpha *= 1 - 0.68 * p.sign
    for (const side of [-1, 1]) on(ex + side * 13.4, ey, () => eye(c, side, 1 + side * between(-0.1, 0.1, aside * 0.36), p))
    on(ex * 0.9, ey + 6.8 + 2.4 * between(0, 1, p.smile), () => mouth(c, p))
    c.restore()
    if (p.sign > 0.01) on(ex * 0.4, 0, () => sign(c, p))
    // One light on the glass.
    c.strokeStyle = 'rgb(255 255 255 / 0.13)'
    c.lineWidth = 3.4
    c.beginPath()
    c.moveTo(...bends(fx - broad * 0.76, fy - high * 0.38))
    c.quadraticCurveTo(...bends(fx - broad * 0.74, fy - high * 0.74), ...bends(fx - broad * 0.36, fy - high * 0.78))
    c.stroke()
  } else {
    // On its back is its battery, with a light for each thing it has to give.
    const bx = -aside * 33, squeezed = -front
    c.fillStyle = RIM
    soft(c, bx, 1, 19 * squeezed, 17, 4, bends)
    c.fill()
    c.fillStyle = '#1a2a70'
    soft(c, bx, 1.8, 16 * squeezed, 14, 4, bends)
    c.fill()
    for (const [i, x] of [-8.4, 0, 8.4].entries()) {
      const [lx, ly] = bends(bx + x * squeezed, 1.8)
      c.fillStyle = p.lamp * 3 - i > 0.35 ? rgb(LAMP) : '#33469a'
      c.beginPath(); c.roundRect(lx - 2.6 * squeezed, ly - 8, 5.2 * squeezed, 16, 2.6 * squeezed); c.fill()
    }
  }
  c.restore()
  for (const one of ears) if (one.near >= 0.15) one.draws()

  c.restore()
  hand(c, -1, p)
  hand(c, 1, p)
  c.restore()
}
