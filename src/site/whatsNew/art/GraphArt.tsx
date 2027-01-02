// A line is pulled steeper by its handle, and its equation says so: the real graph, handle and steps of a lesson.
import { useEffect, useRef, useState } from 'react'
import 'katex/dist/katex.min.css'
import { Handle } from '../../lesson/parts/core/Handle'
import { Plane } from '../../lesson/parts/plot/Plane'
import { filledAcross, viewOf } from '../../lesson/parts/plot/view'
import { filmOf } from '../../lesson/parts/stage3d/rest'
import '../../lesson/parts/plot/plot.css'
import { Stage, type Scene } from './Stage'

/** When the handle is taken, goes to each next step, and is let go, in seconds. */
const TAKEN = 0.9, STEPS = [[0, 1], [1.25, 2], [2.15, 3]] as const, LET_GO = 3.1

function Graph({ wide, high, seen, still }: Scene) {
  const [slope, setSlope] = useState(still ? 3 : 1)
  const [held, setHeld] = useState(false)
  const done = useRef(still)
  useEffect(() => {
    if (!seen || done.current) return
    let [time, at, speed] = [0, 1, 0]
    const film = filmOf((_, dt) => {
      time += dt
      const to = STEPS.filter(([from]) => time >= from).at(-1)![1]
      speed += ((to - at) * 260 - speed * 24) * dt
      at += speed * dt
      setSlope(at)
      setHeld(time > TAKEN && time < LET_GO)
      done.current = time > LET_GO + 0.3
      return !done.current
    }, () => {})
    film.wake()
    return () => film.end()
  }, [seen])
  const sheet = { width: wide * 0.9, height: high * 1.06, text: 16 }
  const rise = { min: -1, max: 4 }
  const view = filledAcross(viewOf({ min: -2, max: 4 }, rise, sheet), x => viewOf(x, rise, sheet))
  const { left, right, top, bottom, sx, sy } = view
  const reach = Math.min(view.x.max + 1, (rise.max + 0.4) / slope), from = Math.max(view.x.min - 0.3, (rise.min - 0.3) / slope)
  return (
    <span className="sx-art-sheet sx-plot" data-quiet="" style={{ left: wide * 0.05, top: high * 0.11, width: sheet.width, height: sheet.height, display: 'block' }}>
      <svg width={sheet.width} height={sheet.height} style={{ display: 'block' }}>
        <Plane view={view} grid />
        <clipPath id="sx-art-graph"><rect x={left} y={top - 10} width={right - left} height={bottom - top + 10} /></clipPath>
        <path className="sx-plot-line" data-color="one" clipPath="url(#sx-art-graph)" d={`M${sx(from)} ${sy(from * slope)}L${sx(reach)} ${sy(reach * slope)}`} />
      </svg>
      <span className="sx-art-maths" style={{ position: 'absolute', left: right - high * 0.72, top: sy(1) - high * 0.1, fontSize: high * 0.19 }}><i>y</i> = {Math.round(slope) === 1 ? '' : Math.round(slope)}<i>x</i></span>
      <Handle at={{ x: sx(1), y: sy(slope) }} way="y" held={held} data-color="one" style={{ pointerEvents: 'none' }} />
    </span>
  )
}

export default function GraphArt() {
  return <Stage ground={['#36c2a4', '#0d6b5a']}>{scene => <Graph {...scene} />}</Stage>
}
