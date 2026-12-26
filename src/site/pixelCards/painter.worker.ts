/// <reference lib="webworker" />
import { drawing, type Drawing, type Picture, type PixelLight } from './picture'

/**
 * Draws every moving pixel picture on a thread of its own. The page only says what there is and whether it can be seen,
 * so pictures go on while the page is busy, and the page never pays for them. Stills not seen yet are drawn here too.
 */
export type ToPainter =
  | { say: 'show'; id: number; canvas: OffscreenCanvas; picture: Picture; from: number }
  | { say: 'play'; id: number; on: boolean }
  | { say: 'look'; id: number; on: boolean }
  | { say: 'light'; id: number; light: PixelLight }
  | { say: 'drop'; id: number }
  | { say: 'hold'; on: boolean }
  | { say: 'still'; id: number; picture: Picture; from: number }

/** A moving picture is there, or a still one is drawn. */
export type FromPainter = number | { id: number; pixels: Uint8ClampedArray<ArrayBuffer> }

interface Shown {
  ctx: OffscreenCanvasRenderingContext2D
  drawing: Drawing
  sec: number
  last: number
  plays: boolean
  looked: boolean
  light: PixelLight
}

const BEAT_MS = 50
/** Pictures nobody looks at take turns, this many in a beat, so a wall of them costs the same as a few. */
const TURNS = 3
/** A picture that was not drawn for a while goes on from what it shows and does not catch up. */
const STEP_MS = 400

const shown = new Map<number, Shown>()
let turn = 0
let held = false
let beat: ReturnType<typeof setTimeout> | undefined

function draw(one: Shown, now: number): void {
  one.sec += Math.min(now - one.last, STEP_MS) / 1000
  one.last = now
  one.ctx.putImageData(one.drawing.at(one.sec, one.light), 0, 0)
}

function tick(): void {
  beat = undefined
  const playing = held ? [] : [...shown.values()].filter(one => one.plays)
  if (!playing.length) return
  const now = performance.now()
  const waiting = playing.filter(one => !one.looked)
  for (const one of playing) if (one.looked) draw(one, now)
  for (let i = 0; i < Math.min(TURNS, waiting.length); i++) draw(waiting[turn++ % waiting.length]!, now)
  beat = setTimeout(tick, Math.max(4, BEAT_MS - (performance.now() - now)))
}

const wake = () => {
  beat ??= setTimeout(tick, 0)
}

self.onmessage = ({ data }: MessageEvent<ToPainter>) => {
  if (data.say === 'show') {
    const { id, canvas, picture, from } = data
    const one: Shown = { ctx: canvas.getContext('2d')!, drawing: drawing(picture), sec: from, last: performance.now(), plays: false, looked: false, light: null }
    one.ctx.putImageData(one.drawing.at(from), 0, 0)
    shown.set(id, one)
    self.postMessage(id)
  } else if (data.say === 'still') {
    const { data: pixels } = drawing(data.picture).at(data.from)
    self.postMessage({ id: data.id, pixels } satisfies FromPainter, { transfer: [pixels.buffer] })
  } else if (data.say === 'drop') shown.delete(data.id)
  else if (data.say === 'hold') {
    held = data.on
    if (!held) wake()
  } else {
    const one = shown.get(data.id)
    if (!one) return
    if (data.say === 'light') one.light = data.light
    else if (data.say === 'look') one.looked = data.on
    else {
      if (data.on && !one.plays) one.last = performance.now()
      one.plays = data.on
      wake()
    }
  }
}
