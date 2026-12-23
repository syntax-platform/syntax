import { useLayoutEffect, useRef } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { drawing } from '../pixelCards/picture'
import { useMedia } from '../ui/useMedia'
import { useWidth } from '../ui/useWidth'
import { ART_PX } from '../welcome/signInScenes'

/** The star has landed and gone, so nothing flies behind the name. */
const STILL_AT = 3.8
/** How many art pixels high the land is, so that its ridge looks over the sheet, and the steps its width goes in. */
const HIGH = { wide: 166, narrow: 112 }
const STEP = 32

/** The landscape at the top of What's New, held still. */
export function NewsLand() {
  const dark = useShownTheme() === 'dark'
  const h = useMedia('(max-width: 899px)') ? HIGH.narrow : HIGH.wide
  const [box, width] = useWidth<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const w = Math.ceil(width / ART_PX / STEP) * STEP
  useLayoutEffect(() => {
    const ctx = w > 0 && canvas.current?.getContext('2d')
    if (ctx) ctx.putImageData(drawing({ kind: 'land', scene: 'throw', w, h, dark }).at(STILL_AT), 0, 0)
  }, [w, h, dark])
  return (
    <div ref={box} className="sx-news-sky" aria-hidden="true">
      <canvas ref={canvas} width={w} height={h} className="sx-pixels sx-news-land" style={{ width: w * ART_PX, height: h * ART_PX }} />
    </div>
  )
}
