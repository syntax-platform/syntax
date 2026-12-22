import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { animatePixels } from '../pixelCards/pixelClock'
import { PixelStage } from '../pixelCards/stage'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { ART_PX, renderSignInScene } from '../welcome/signInScenes'
import './world.css'

const STILL_AT = 1.4

/** The land is drawn in steps of this many art pixels, so dragging the window's edge moves it and rarely draws it again. */
const STEP = 32
const upTo = (px: number) => Math.ceil(px / ART_PX / STEP) * STEP
/** The strip behind the bar of a page: this many rows of the land above its ridge, and in all. */
const ABOVE = 20
const STRIP = 44

function useArtSize() {
  const read = () => ({ cols: upTo(window.innerWidth), rows: upTo(window.innerHeight) })
  const [size, setSize] = useState(read)
  useLayoutEffect(() => {
    const update = () => setSize(old => {
      const now = read()
      return now.cols === old.cols && now.rows === old.rows ? old : now
    })
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return size
}

/**
 * The one landscape every page of Syntax stands in. Home looks out over it; every other page has a strip of its hills
 * behind the bar, which belongs to the page and comes and goes with it (sheet.css). `live` plays the star over the hills.
 */
export function World({ live }: { live: boolean }) {
  const dark = useShownTheme() === 'dark'
  const still = usePrefersReducedMotion()
  const { cols, rows } = useArtSize()
  const land = useRef<HTMLCanvasElement>(null)
  const strip = useRef<HTMLCanvasElement>(null)
  const ridge = Math.round(rows * 0.6)

  const paint = useCallback(
    (sec: number) => {
      const ctx = land.current?.getContext('2d')
      if (ctx) renderInto(ctx, cols, rows, dark, sec)
    },
    [cols, rows, dark],
  )

  useLayoutEffect(() => {
    paint(STILL_AT)
    if (land.current) strip.current?.getContext('2d')?.drawImage(land.current, 0, ABOVE - ridge)
  }, [paint, ridge])

  useEffect(() => {
    if (land.current && live && !still) return animatePixels(land.current, paint, true, STILL_AT)
  }, [paint, live, still])

  const size = (high: number) => ({ width: cols * ART_PX, height: high * ART_PX })
  return (
    <>
      <div className="sx-world" aria-hidden="true">
        <canvas ref={land} width={cols} height={rows} className="sx-pixels sx-world-land" style={{ ...size(rows), '--ridge-at': `${ridge * ART_PX}px` } as CSSProperties} />
      </div>
      <div className="sx-world sx-world-strip" aria-hidden="true">
        <canvas ref={strip} width={cols} height={STRIP} className="sx-pixels" style={{ ...size(STRIP), '--above': `${ABOVE * ART_PX}px` } as CSSProperties} />
      </div>
    </>
  )
}

// Keep one stage per theme so toggling light/dark reuses the cached still landscape instead of redrawing it.
const worlds = new Map<boolean, { stage: PixelStage; image: ImageData }>()

function renderInto(ctx: CanvasRenderingContext2D, cols: number, rows: number, dark: boolean, sec: number) {
  let entry = worlds.get(dark)
  if (!entry || entry.stage.w !== cols || entry.stage.h !== rows) {
    entry = { stage: new PixelStage(cols, rows), image: ctx.createImageData(cols, rows) }
    worlds.set(dark, entry)
  }
  renderSignInScene(entry.stage, 'throw', sec, dark)
  entry.stage.blit(ctx, entry.image)
}
