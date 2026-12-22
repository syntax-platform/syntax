import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
 * The one landscape every page of Syntax stands in. Home looks out over it; every other page is the ground below it, so
 * the land moves up until only its ridge shows behind the bar (world.css). `live` plays the star over the hills.
 */
export function World({ live }: { live: boolean }) {
  const dark = useShownTheme() === 'dark'
  const still = usePrefersReducedMotion()
  const { cols, rows } = useArtSize()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const paint = useCallback(
    (sec: number) => {
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) renderInto(ctx, cols, rows, dark, sec)
    },
    [cols, rows, dark],
  )

  useLayoutEffect(() => paint(STILL_AT), [paint])

  useEffect(() => {
    if (canvasRef.current && live && !still) return animatePixels(canvasRef.current, paint, true, STILL_AT)
  }, [paint, live, still])

  const ridge = Math.round(rows * 0.6) * ART_PX
  return (
    <div className="sx-world" aria-hidden="true">
      <canvas
        ref={canvasRef}
        width={cols}
        height={rows}
        className="sx-pixels sx-world-land"
        style={{ width: cols * ART_PX, height: rows * ART_PX, '--ridge-at': `${ridge}px` } as React.CSSProperties}
      />
    </div>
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
