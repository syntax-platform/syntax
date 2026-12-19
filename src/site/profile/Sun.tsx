import { useEffect, useRef } from 'react'

const CELLS = 22
/** From the lit side to the far side, in flat steps like the planets. */
const SHADES = ['#ffe9a8', '#ffd35c', '#fbb83a', '#ee9526']

/** What the planets go round: a small pixel sun, drawn once and lit from the upper left. */
export function Sun({ size }: { size: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ink = ref.current?.getContext('2d')
    if (!ink) return
    const middle = CELLS / 2
    for (let y = 0; y < CELLS; y += 1) {
      for (let x = 0; x < CELLS; x += 1) {
        const dx = x + 0.5 - middle
        const dy = y + 0.5 - middle
        if (dx * dx + dy * dy > middle * middle) continue
        const shade = (dx + dy) / CELLS + 0.5 + ((x + y) % 2) * 0.05
        ink.fillStyle = SHADES[Math.min(SHADES.length - 1, Math.max(0, Math.floor(shade * SHADES.length)))]!
        ink.fillRect(x, y, 1, 1)
      }
    }
  }, [])
  return <canvas ref={ref} className="sx-profile-sun" width={CELLS} height={CELLS} style={{ width: size, height: size }} aria-hidden="true" />
}
