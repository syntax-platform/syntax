import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { firstFrame, holdAt, partWords, pulled, type Hold, type Size } from './frame'
import type { Part } from './model'

/** Closer than this to a side is on it. A finger hides what it presses. */
const REACH = { touch: 24, mouse: 12 }
const CURSORS: Record<string, string> = { new: 'crosshair', move: 'move', left: 'ew-resize', right: 'ew-resize', top: 'ns-resize', bottom: 'ns-resize', lefttop: 'nwse-resize', rightbottom: 'nwse-resize', righttop: 'nesw-resize', leftbottom: 'nesw-resize' }
const cursorOf = (hold: Hold) => CURSORS[typeof hold === 'string' ? hold : (['left', 'right', 'top', 'bottom'] as const).filter(side => hold[side]).join('')]

/** What other questions have of the same picture. */
export interface Taken { number: string; part: Part }

const placeOf = ({ x, y, w, h, wide, high }: Part): CSSProperties => ({ left: `${(x / wide) * 100}%`, top: `${(y / high) * 100}%`, width: `${(w / wide) * 100}%`, height: `${(h / high) * 100}%` })

/** The whole picture, with a frame to pull round the one question that is wanted. */
export function FramePicture({ address, part, taken = [], onChange, onUse }: { address: string; part: Part | null; taken?: readonly Taken[]; onChange: (part: Part | null) => void; onUse: () => void }) {
  const [size, setSize] = useState<Size | null>(null)
  const [going, setGoing] = useState<Part | null>(null)
  const [cursor, setCursor] = useState('crosshair')
  const [said, setSaid] = useState('')
  const held = useRef<{ id: number; hold: Hold; from: [number, number]; box: DOMRect } | null>(null)
  const seen = going ?? part

  const placeIn = (box: DOMRect, event: PointerEvent): [number, number] => [((event.clientX - box.left) / box.width) * size!.wide, ((event.clientY - box.top) / box.height) * size!.high]
  const reachIn = (box: DOMRect, event: PointerEvent) => ((event.pointerType === 'mouse' ? REACH.mouse : REACH.touch) / box.width) * size!.wide

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (!size || event.button || held.current) return
    const box = event.currentTarget.getBoundingClientRect()
    const from = placeIn(box, event)
    held.current = { id: event.pointerId, hold: holdAt(part, ...from, reachIn(box, event)), from, box }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!size) return
    const now = held.current
    if (!now) {
      if (event.pointerType !== 'mouse') return
      const box = event.currentTarget.getBoundingClientRect()
      return setCursor(cursorOf(holdAt(part, ...placeIn(box, event), reachIn(box, event)))!)
    }
    if (now.id === event.pointerId) setGoing(pulled(part, now.hold, now.from, placeIn(now.box, event), size))
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const now = held.current
    if (now?.id !== event.pointerId) return
    held.current = null
    setGoing(null)
    // A press that went nowhere leaves the frame there was.
    const next = size && pulled(part, now.hold, now.from, placeIn(now.box, event), size)
    if (next) onChange(next)
  }
  const cancel = () => {
    held.current = null
    setGoing(null)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (!size || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Enter') {
      event.preventDefault()
      return onUse()
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      setSaid('No frame. The whole picture is used.')
      return onChange(null)
    }
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key]
    if (!way) return
    event.preventDefault()
    const by = size.wide * 0.02
    const hold: Hold = event.shiftKey ? { left: false, top: false, right: way[0] !== 0, bottom: way[1] !== 0 } : 'move'
    const next = part ? pulled(part, hold, [0, 0], [way[0] * by, way[1] * by], size)! : firstFrame(size)
    setSaid(partWords(next))
    onChange(next)
  }

  return (
    <div className="sx-asg-frame-room">
      <div className="sx-asg-frame" data-own-drag="" data-autofocus="" data-testid="frame-picture" role="application" tabIndex={0} style={{ cursor }}
        aria-label="The picture. The arrow keys put a frame on it and move it, Shift and the arrow keys change its size, Delete takes it off, and Enter uses it."
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onKeyDown={onKeyDown}>
        <img src={address} alt="" draggable={false} onLoad={event => setSize({ wide: event.currentTarget.naturalWidth, high: event.currentTarget.naturalHeight })} />
        {taken.map(({ number, part }, i) => <div key={i} className="sx-asg-taken" data-testid="frame-taken" style={placeOf(part)}><b>{number}</b></div>)}
        {seen && (
          <div className="sx-asg-frame-on" data-testid="frame" style={placeOf(seen)}>
            <i /><i /><i /><i />
          </div>
        )}
      </div>
      <span className="sx-sr-only" role="status">{said}</span>
    </div>
  )
}
