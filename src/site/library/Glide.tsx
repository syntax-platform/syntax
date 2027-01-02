import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

/** Further than this it would rush past everything in between, so the next row is simply lit. */
const FAR = 420

/**
 * The colour of the open course on its way from one row to the next, so the eye goes with it. Each row wears its own
 * colour, and lays it down only while this is moving (library.css). It stands right inside the list.
 */
export function Glide({ openId }: { openId: string }) {
  const mark = useRef<HTMLElement>(null)
  const was = useRef<{ id: string; color: string } | null>(null)
  const moving = useRef<Animation | null>(null)
  useLayoutEffect(() => {
    const el = mark.current!
    // The list's own ref is not there yet on the first draw: a parent gets its ref after its children.
    const box = el.parentElement!
    const row = (id: string) => box.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)
    const [from, to] = [was.current, row(openId)]
    const left = from && from.id !== openId ? row(from.id) : null
    delete box.dataset.gliding
    const color = to ? getComputedStyle(to).backgroundColor : ''
    was.current = { id: openId, color }
    if (!from || !left || !to || typeof el.animate !== 'function' || prefersReducedMotion()) return
    const top = box.getBoundingClientRect().top
    const there = to.getBoundingClientRect()
    // Pressed again on its way, it goes on from where it is.
    const here = (moving.current ? el : left).getBoundingClientRect()
    moving.current?.cancel()
    if (there.height === 0 || Math.abs(here.top - there.top) > FAR) return
    el.style.height = `${there.height}px`
    el.style.background = color
    const old = el.firstElementChild as HTMLElement
    old.style.background = from.color
    box.dataset.gliding = ''
    const timing = { duration: 280, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)' }
    old.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: 'forwards' })
    const move = el.animate([
      { transform: `translateY(${here.top - top}px) scaleY(${here.height / there.height})` },
      { transform: `translateY(${there.top - top}px)` },
    ], timing)
    moving.current = move
    move.onfinish = move.oncancel = () => {
      if (moving.current !== move) return
      moving.current = null
      delete box.dataset.gliding
    }
  }, [openId])
  return <i ref={mark} className="sx-library-glide" aria-hidden="true"><b /></i>
}
