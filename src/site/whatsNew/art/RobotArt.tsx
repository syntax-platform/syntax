// The robot says hello, points at the number a line climbs by, and draws round it.
import { useEffect, useRef, useState } from 'react'
import 'katex/dist/katex.min.css'
import { standRobot } from '../../lesson/robot/stage'
import { Stage, type Scene } from './Stage'

const [POINTS_AT, DRAWS_AT] = [2000, 2650]

function Robot({ wide, high, seen, still }: Scene) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const number = useRef<HTMLSpanElement>(null)
  const greeted = useRef(false)
  const [drawn, setDrawn] = useState(still)
  const tall = high * 0.98, size = Math.min(high * 0.3, wide * 0.098)
  useEffect(() => {
    if (!seen) return
    const on = canvas.current!
    const robot = standRobot(on, false, () => false)
    robot.size(on.clientWidth, on.clientHeight)
    robot.moves.calmly(still)
    const points = () => {
      const [box, to] = [on.getBoundingClientRect(), number.current!.getBoundingClientRect()]
      const [x, y] = [to.left + to.width / 2, to.bottom + size * 0.25]
      robot.moves.looksAt(robot.aimAt(x, y, box), robot.reachTo(x, y, true, box))
      robot.wake()
    }
    const timers: number[] = []
    if (still || greeted.current) points()
    else {
      greeted.current = true
      robot.moves.plays('hello')
      timers.push(window.setTimeout(points, POINTS_AT), window.setTimeout(() => setDrawn(true), DRAWS_AT))
    }
    robot.wake()
    return () => { timers.forEach(clearTimeout); robot.end(); if (greeted.current) setDrawn(true) }
  }, [seen, still, size, tall])
  const ring = { width: size * 0.86, height: size * 1.25 }
  return (
    <>
      <span className="sx-art-floor" style={{ height: high * 0.17 }} />
      <span className="sx-art-sheet" style={{ left: wide * 0.055, top: high * 0.15, width: wide * 0.56, bottom: 0 }} />
      <span className="sx-art-maths" style={{ left: wide * 0.055 + wide * 0.05, top: high * 0.27, fontSize: size }}>
        <i>y</i> = <span ref={number} style={{ position: 'relative', marginInline: '0.1em 0.2em' }}>
          2
          <svg {...ring} viewBox="-50 -50 100 100" preserveAspectRatio="none" style={{ position: 'absolute', left: '50%', top: '50%', translate: '-50% -50%', overflow: 'visible' }}>
            <path className="sx-art-ring" pathLength={1} data-drawn={drawn || undefined} vectorEffect="non-scaling-stroke" d="M-24 -38C14 -54 46 -30 45 3C44 38 10 50 -14 43C-46 34 -52 -2 -36 -25C-28 -36 -14 -43 2 -44" />
          </svg>
        </span><i>x</i> + 1
      </span>
      <canvas ref={canvas} style={{ left: wide * 0.19, bottom: high * 0.03, height: tall * 0.94, width: wide * 1.16 }} />
    </>
  )
}

export default function RobotArt() {
  return <Stage ground={['#ffca4b', '#c48a1c']}>{scene => <Robot {...scene} />}</Stage>
}
