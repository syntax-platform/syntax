// Trial, structure A. One lesson in the middle of the screen; the others wait either side.
import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react'
import { Check, Lock } from 'lucide-react'
import { Key } from '../../ui/key'
import { Art } from './Art'
import type { Trial } from './model'

export function OneAtATime({ trial, phone }: { trial: Trial; phone: boolean }) {
  const { stops, picked, pick, action } = trial
  const ring = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const pos = useRef(picked)
  const speed = useRef(0)
  const frame = useRef(0)
  const drag = useRef<{ x: number; from: number; moved: number; lastX: number; lastT: number; v: number } | null>(null)
  const step = phone ? 250 : 360

  const draw = () => {
    const items = ring.current?.children
    if (!items) return
    for (let i = 0; i < items.length; i++) {
      const d = i - pos.current
      const far = Math.abs(d)
      const near = Math.min(far, 1)
      const scale = 1 - 0.46 * near - 0.1 * Math.min(Math.max(far - 1, 0), 1)
      const x = Math.sign(d) * (near * step + Math.max(far - 1, 0) * step * 0.62)
      const item = items[i] as HTMLElement
      item.style.transform = `translate3d(${x}px, ${-near * (phone ? 26 : 34)}px, 0) scale(${scale})`
      item.style.opacity = String(far > 2.6 ? 0 : 1 - 0.28 * near - 0.4 * Math.min(Math.max(far - 1, 0), 1))
      item.style.zIndex = String(20 - Math.round(far * 4))
    }
  }

  const springTo = (target: number) => {
    cancelAnimationFrame(frame.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pos.current = target; draw(); return }
    let last = performance.now()
    const tick = (now: number) => {
      // Small even steps, so a slow screen shows fewer frames and not a slower move.
      for (let left = Math.min((now - last) / 1000, 0.25); left > 0; left -= 0.008) {
        const dt = Math.min(left, 0.008)
        speed.current += (-260 * (pos.current - target) - 29 * speed.current) * dt
        pos.current += speed.current * dt
      }
      last = now
      if (Math.abs(pos.current - target) < 0.001 && Math.abs(speed.current) < 0.01) { pos.current = target; speed.current = 0; draw(); return }
      draw()
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  useEffect(() => { draw() })
  // The stand and its picture take all the room the name and button leave, and never more.
  useLayoutEffect(() => {
    const fit = () => {
      const box = view.current
      if (!box || !ring.current) return
      const [high, words] = phone ? [350, 78] : [500, 238]
      const room = box.clientHeight - words - 20
      const scale = Math.min(phone ? 1.12 : 1.16, room / high)
      ring.current.style.top = `${16 + room / 2 + 20 * scale}px`
      ring.current.style.scale = String(scale)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [phone])
  useEffect(() => { springTo(picked); return () => cancelAnimationFrame(frame.current) }, [picked])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as Element).closest?.('input, [data-nav-tab], [role="menu"]')) return
      if (event.key === 'ArrowRight') pick(picked + 1)
      else if (event.key === 'ArrowLeft') pick(picked - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picked, pick])

  // The browser must not read the swipe as a fling, or it drops the next quick press.
  useEffect(() => {
    const own = (event: TouchEvent) => { if (event.cancelable) event.preventDefault() }
    const box = view.current
    box?.addEventListener('touchmove', own, { passive: false })
    return () => box?.removeEventListener('touchmove', own)
  }, [])

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    cancelAnimationFrame(frame.current)
    drag.current = { x: event.clientX, from: pos.current, moved: 0, lastX: event.clientX, lastT: event.timeStamp, v: 0 }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = event.clientX - d.x
    d.moved = Math.max(d.moved, Math.abs(dx))
    if (d.moved < 6) return
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId)
    const raw = d.from - dx / step
    const end = stops.length - 1
    pos.current = raw < 0 ? raw * 0.3 : raw > end ? end + (raw - end) * 0.3 : raw
    d.v = (event.clientX - d.lastX) / Math.max(1, event.timeStamp - d.lastT)
    d.lastX = event.clientX
    d.lastT = event.timeStamp
    draw()
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d || d.moved < 6) { springTo(picked); return }
    speed.current = (-d.v * 1000) / step
    const aim = Math.min(stops.length - 1, Math.max(0, Math.round(pos.current - d.v * 0.45)))
    if (aim === picked) springTo(picked)
    else pick(aim)
    swallow.current = performance.now()
  }
  const swallow = useRef(-1000)

  const stop = stops[picked]
  return (
    <div className="cj-one">
      <div className="cj-wall" data-open="wall" />
      <div ref={view} className="cj-ring-view" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="cj-ring" ref={ring}>
          {stops.map((item, index) => (
            <button
              key={item.id} type="button" className="cj-turn" data-standing={item.standing} data-kind={item.kind} data-picked={index === picked || undefined}
              aria-label={`${item.kind === 'lesson' ? `Lesson ${index + 1}, ` : ''}${item.name}, ${item.standing === 'current' ? 'next' : item.standing}`}
              aria-current={index === picked ? 'step' : undefined} tabIndex={Math.abs(index - picked) > 2 ? -1 : 0}
              onClick={() => { if (performance.now() - swallow.current < 60) return; if (index === picked) action.press(); else pick(index) }}
            >
              <span className="cj-turn-in" data-open={index === picked ? undefined : 'rest'}>
                <span className="cj-stand" data-open={index === picked ? 'rest' : undefined}><Plinth done={item.pages ? item.done / item.pages : item.standing === 'finished' ? 1 : 0} />
                <span className="cj-shade" /></span><Art stop={item} open={index === picked} />
                {item.standing === 'finished' && <span className="cj-badge"><Check strokeWidth={3.4} /></span>}
                {item.standing === 'locked' && <span className="cj-badge is-lock"><Lock strokeWidth={2.6} /></span>}
              </span>
            </button>
          ))}
        </div>
      </div>
      {!phone && (
        <div className="cj-one-foot" data-open="rest">
          <h1 key={stop.id}>{stop.name}</h1>
          <Key tone={action.quiet ? 'quiet' : 'course'} onClick={action.press}>{action.word}</Key>
        </div>
      )}
      <div className="cj-pips" data-open="rest">
        {stops.map((item, index) => (
          <button key={item.id} type="button" data-standing={item.standing} data-kind={item.kind} data-picked={index === picked || undefined} aria-label={item.name} onClick={() => pick(index)}><span /></button>
        ))}
      </div>
    </div>
  )
}

/** A round stand seen from a little above. Its rim fills as the lesson's pages are done. */
function Plinth({ done }: { done: number }) {
  return (
    <svg className="cj-plinth" viewBox="0 0 400 150" aria-hidden="true">
      <ellipse cx="200" cy="84" rx="196" ry="62" className="cj-plinth-side" />
      <rect x="4" y="66" width="392" height="18" className="cj-plinth-side" />
      <ellipse cx="200" cy="66" rx="196" ry="62" className="cj-plinth-top" />
      <ellipse cx="200" cy="66" rx="168" ry="51" className="cj-plinth-track" />
      <ellipse cx="200" cy="66" rx="168" ry="51" className="cj-plinth-done" pathLength="100" strokeDasharray={`${done * 100} 100`} transform="rotate(180 200 66)" />
    </svg>
  )
}
