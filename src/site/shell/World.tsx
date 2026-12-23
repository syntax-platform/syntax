import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { live, type Live } from '../pixelCards/live'
import { drawing, type Picture } from '../pixelCards/picture'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { ART_PX } from '../welcome/signInScenes'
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
export function World({ live: plays }: { live: boolean }) {
  const dark = useShownTheme() === 'dark'
  const still = usePrefersReducedMotion()
  const { cols, rows } = useArtSize()
  const land = useRef<HTMLCanvasElement>(null)
  const strip = useRef<HTMLCanvasElement>(null)
  const ridge = Math.round(rows * 0.6)

  const moving = useRef<Live | null>(null)

  useLayoutEffect(() => {
    const canvas = land.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const picture: Picture = { kind: 'land', scene: 'throw', w: cols, h: rows, dark }
    ctx.putImageData(drawing(picture).at(STILL_AT), 0, 0)
    strip.current?.getContext('2d')?.drawImage(canvas, 0, ABOVE - ridge)
    if (still) return
    const one = (moving.current = live(canvas, picture, STILL_AT))
    one?.look(true)
    return () => {
      moving.current = null
      one?.drop()
    }
  }, [cols, rows, dark, ridge, still])

  useEffect(() => moving.current?.play(plays), [plays, cols, rows, dark, still])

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
