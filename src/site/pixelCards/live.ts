import type { FromPainter, ToPainter } from './painter.worker'
import type { Picture, PixelLight } from './picture'

/** A still picture that moves. All of it is asked for here and drawn by the painter (painter.worker.ts). */
export interface Live {
  play: (on: boolean) => void
  /** Looked at, it is drawn at every beat; the others take turns. */
  look: (on: boolean) => void
  light: (light: PixelLight) => void
  drop: () => void
}

let painter: Worker | null = null
let failed = false
let ids = 0
const ready = new Map<number, () => void>()
const stills = new Map<number, (pixels: Uint8ClampedArray<ArrayBuffer> | null) => void>()
const tell = (what: ToPainter, moved: Transferable[] = []) => painter?.postMessage(what, moved)

const CAN = typeof Worker !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype

function start(): void {
  painter = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module', name: 'painter' })
  painter.onmessage = ({ data }: MessageEvent<FromPainter>) => {
    if (typeof data === 'number') return ready.get(data)?.()
    stills.get(data.id)?.(data.pixels)
    stills.delete(data.id)
  }
  painter.onerror = () => {
    failed = true
    for (const answer of stills.values()) answer(null)
    stills.clear()
  }
  // Behind an open pop-up (html[data-covered]) a moving picture would blur the whole window again at every beat.
  const root = document.documentElement
  const hold = () => tell({ say: 'hold', on: root.hasAttribute('data-covered') || document.hidden })
  new MutationObserver(hold).observe(root, { attributes: true, attributeFilter: ['data-covered'] })
  document.addEventListener('visibilitychange', hold)
  hold()
}

/** One still moment, drawn by the painter. Null when it cannot, and the page has to. */
export async function paintedStill(picture: Picture, from: number): Promise<ImageData | null> {
  if (!CAN || failed) return null
  if (!painter) start()
  const id = ++ids
  const pixels = await new Promise<Uint8ClampedArray<ArrayBuffer> | null>(answer => {
    stills.set(id, answer)
    tell({ say: 'still', id, picture, from })
  })
  return pixels && new ImageData(pixels, picture.w, picture.h)
}

/**
 * Lays a moving picture over a still one, which must show the same moment, `from`. It is seen once it is drawn, so
 * nothing changes on screen when it takes over; a browser that cannot do this keeps the still one. The still one stays
 * under it, for the moment one moving picture is taken away and the next is not there yet: nothing see-through moves.
 */
export function live(still: HTMLCanvasElement, picture: Picture, from: number): Live | null {
  if (!CAN) return null
  let made: { id: number; canvas: HTMLCanvasElement } | null = null
  let wanted = false
  let inSight = false
  let plays = false
  let looked = false
  let lit: PixelLight = null

  const make = () => {
    if (!painter) start()
    const id = ++ids
    const canvas = document.createElement('canvas')
    canvas.width = picture.w
    canvas.height = picture.h
    canvas.className = still.className
    canvas.style.cssText = still.style.cssText
    canvas.dataset.live = ''
    canvas.setAttribute('aria-hidden', 'true')
    ready.set(id, () => {
      ready.delete(id)
      still.after(canvas)
    })
    const offscreen = canvas.transferControlToOffscreen()
    tell({ say: 'show', id, canvas: offscreen, picture, from }, [offscreen])
    if (looked) tell({ say: 'look', id, on: true })
    if (lit) tell({ say: 'light', id, light: lit })
    return { id, canvas }
  }
  // Made the first time it is seen, which is after the page's first picture: nothing pressed waits for it.
  const update = () => {
    if (plays === (wanted && inSight)) return
    plays = !plays
    made ??= make()
    tell({ say: 'play', id: made.id, on: plays })
  }
  // The still one keeps its place in the page, so it is what is watched.
  const sight = new IntersectionObserver(entries => {
    inSight = entries.at(-1)!.isIntersecting
    update()
  })
  sight.observe(still)
  return {
    play: on => {
      wanted = on
      update()
    },
    look: on => {
      looked = on
      if (made) tell({ say: 'look', id: made.id, on })
    },
    light: light => {
      lit = light
      if (made) tell({ say: 'light', id: made.id, light })
    },
    drop: () => {
      sight.disconnect()
      if (!made) return
      ready.delete(made.id)
      made.canvas.remove()
      tell({ say: 'drop', id: made.id })
    },
  }
}
