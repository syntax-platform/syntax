// Holds a three dimensional picture on a page: it gets a canvas of its own, a new one when the phone took it back, the size
// of its place, and an end. Until it comes, and when it cannot come, the page shows something flat instead.
import { useEffect, useRef, useState } from 'react'

export interface Room { width: number; height: number; ratio: number }
interface Shown { size(width: number, height: number): void; end(): void }
/** The flat picture does instead as long as this one is not there by then, and for good when it was lost this often. */
const [LATE, LOST] = [12000, 3]

/** `make` stays the same as long as it would make the same picture. Put `holds` on the element the canvas goes into. */
export function useStage<T extends Shown>(place: { width: number; height: number } | undefined, make: (on: HTMLCanvasElement, room: Room) => Promise<T>) {
  const holds = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState<T | null>(null)
  const [flat, setFlat] = useState(false)
  const [lost, setLost] = useState(0)
  const now = useRef(place)
  now.current = place
  const placed = !!place
  useEffect(() => {
    const box = holds.current
    if (!box || !placed) return
    if (lost >= LOST) return setFlat(true)
    const on = box.appendChild(document.createElement('canvas'))
    on.dataset.picture = ''
    let made: T | null = null
    let gone = false
    const late = window.setTimeout(() => setFlat(true), LATE)
    // A phone takes the picture back when it needs its memory. A new one is made once somebody looks.
    const again = () => { if (!gone && document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', again); setLost(times => times + 1) } }
    on.addEventListener('webglcontextlost', () => { if (!gone) { document.addEventListener('visibilitychange', again); again() } })
    const { width, height } = now.current!
    make(on, { width, height, ratio: Math.min(2, window.devicePixelRatio || 1) }).then(one => {
      window.clearTimeout(late)
      if (gone) return one.end()
      made = one
      if (now.current && (now.current.width !== width || now.current.height !== height)) one.size(now.current.width, now.current.height)
      setShown(() => one)
      setFlat(false)
    }).catch(() => { window.clearTimeout(late); if (!gone) { gone = true; setFlat(true) } })
    return () => { gone = true; window.clearTimeout(late); document.removeEventListener('visibilitychange', again); made?.end(); on.remove(); setShown(null) }
  }, [placed, make, lost])
  const [width, height] = [place?.width, place?.height]
  useEffect(() => { if (width && height) shown?.size(width, height) }, [width, height]) // eslint-disable-line react-hooks/exhaustive-deps
  return { holds, shown, flat }
}
