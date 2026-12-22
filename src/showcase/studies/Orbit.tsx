import { useEffect, useRef, useState } from 'react'
import { Key } from '../../site/ui/key'
import { CapsuleControl } from '../../site/ui/tabs'
import { drift, flight, GRAVITY, launched, LAUNCH, RING, RING_SIZE, STAR, STAR_SIZE, type Gravity, type Probe } from './rules'
import { clamp, Foot, Handle, Stage, TALL, useFrames, WIDE, type Point } from './Scene'

const SAYS = {
  aim: 'Aim the arrow, then send the probe through the ring. The star will bend its path.',
  flying: 'On its way.',
  hit: 'Through the ring. The star did half the steering.',
  star: 'Too close. The star pulled it in.',
  lost: 'It got away. Aim nearer the star, or slow down.',
}
const scatter = (seed: number) => {
  const wave = Math.sin(seed * 12.9898) * 43758.5453
  return wave - Math.floor(wave)
}
const STARS = Array.from({ length: 80 }, (_, i) => ({ x: scatter(i + 1) * WIDE, y: scatter(i + 101) * TALL, size: 0.6 + scatter(i + 201) * 0.9, light: 0.2 + scatter(i + 301) * 0.45 }))

export function Orbit() {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [tip, setTip] = useState<Point>({ x: 164, y: 300 })
  const [pull, setPull] = useState<Gravity>('standard')
  const [state, setState] = useState<keyof typeof SAYS>('aim')
  const probe = useRef<Probe | null>(null)
  const trail = useRef<Point[]>([])
  const age = useRef(0)

  const paint = () => {
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return
    ctx.setTransform(element.width / WIDE, 0, 0, element.height / TALL, 0, 0)
    ctx.clearRect(0, 0, WIDE, TALL)
    const dot = (x: number, y: number, size: number, colour: string) => {
      ctx.fillStyle = colour
      ctx.beginPath()
      ctx.arc(x, y, size, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const star of STARS) dot(star.x, star.y, star.size, `rgb(255 246 230 / ${star.light})`)
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, STAR_SIZE * 0.5, STAR.x, STAR.y, STAR_SIZE * 3.2)
    glow.addColorStop(0, 'rgb(255 190 110 / .5)')
    glow.addColorStop(1, 'rgb(224 114 56 / 0)')
    dot(STAR.x, STAR.y, STAR_SIZE * 3.2, glow as unknown as string)
    const ring = state === 'hit' ? '#7de09b' : '#f0b52e'
    ctx.strokeStyle = ring
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(RING.x, RING.y, RING_SIZE, 0, Math.PI * 2)
    ctx.stroke()
    let ghost = launched(tip)
    for (let i = 0; i < 20 && state === 'aim'; i += 1) {
      for (let k = 0; k < 4; k += 1) ghost = drift(ghost, GRAVITY[pull], 0.007)
      if (flight(ghost) !== 'flying') break
      dot(ghost.x, ghost.y, 2.6, `rgb(255 236 206 / ${0.75 - i * 0.034})`)
    }
    trail.current.forEach((point, i, all) => dot(point.x, point.y, 1.4 + (i / all.length) * 2, `rgb(${state === 'hit' ? '125 224 155' : '150 196 255'} / ${(i / all.length) * 0.8})`))
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(LAUNCH.x, LAUNCH.y)
    ctx.lineTo(tip.x, tip.y)
    ctx.stroke()
    dot(LAUNCH.x, LAUNCH.y, 6, '#fff')
    if (probe.current) dot(probe.current.x, probe.current.y, 6.5, '#fff')
  }

  useFrames(stage, seconds => {
    if (!probe.current) return
    age.current += seconds
    let next = probe.current
    let now = flight(next)
    for (let k = 0; k < 4 && now === 'flying'; k += 1) {
      next = drift(next, GRAVITY[pull], seconds / 4)
      now = flight(next)
    }
    if (now === 'flying' && age.current > 8) now = 'lost'
    trail.current.push({ x: next.x, y: next.y })
    if (trail.current.length > 160) trail.current.shift()
    probe.current = now === 'star' || now === 'lost' ? null : next
    if (now !== 'flying') setState(now)
    else paint()
  }, state === 'flying')

  const latest = useRef(paint)
  latest.current = paint
  useEffect(() => latest.current())
  useEffect(() => {
    const element = canvas.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const watcher = new ResizeObserver(([entry]) => {
      const sharp = Math.min(2, window.devicePixelRatio || 1)
      element.width = Math.round((entry?.contentRect.width ?? WIDE) * sharp)
      element.height = Math.round((entry?.contentRect.height ?? TALL) * sharp)
      latest.current()
    })
    watcher.observe(element)
    return () => watcher.disconnect()
  }, [])

  const clear = () => {
    probe.current = null
    trail.current = []
    setState('aim')
  }
  const aim = (to: Point) => {
    const far = Math.hypot(to.x - LAUNCH.x, to.y - LAUNCH.y) || 1
    const long = clamp(far, 40, 140)
    clear()
    setTip({ x: LAUNCH.x + ((to.x - LAUNCH.x) / far) * long, y: LAUNCH.y + ((to.y - LAUNCH.y) / far) * long })
  }
  const speed = Math.round(Math.hypot(tip.x - LAUNCH.x, tip.y - LAUNCH.y) / 10)
  const angle = Math.round((Math.atan2(LAUNCH.y - tip.y, tip.x - LAUNCH.x) * 180) / Math.PI)

  return (
    <>
      <Stage night label="A star, a probe and a ring" stageRef={stage}>
        <canvas ref={canvas} className="sx-study-drawing" aria-hidden="true" />
        <i className="sx-study-sun" style={{ left: `${(STAR.x / WIDE) * 100}%`, top: `${(STAR.y / TALL) * 100}%` }} />
        <Handle at={tip} label="Launch arrow" says={`Speed ${speed}, angle ${angle} degrees`} step={5} onMove={aim} />
      </Stage>
      <Foot say={SAYS[state]} done={state === 'hit'}>
        <CapsuleControl<Gravity> ariaLabel="Star's pull" size="small" value={pull} onChange={next => { clear(); setPull(next) }}
          choices={[{ value: 'light', label: 'Light' }, { value: 'standard', label: 'Medium' }, { value: 'heavy', label: 'Heavy' }]} />
        <span className="sx-study-fact">Speed <b>{speed}</b> Angle <b>{angle}°</b></span>
        <Key size="small" width="words" onClick={() => {
          probe.current = launched(tip)
          trail.current = []
          age.current = 0
          setState('flying')
        }}>{state === 'aim' ? 'Launch' : 'Launch Again'}</Key>
      </Foot>
    </>
  )
}
