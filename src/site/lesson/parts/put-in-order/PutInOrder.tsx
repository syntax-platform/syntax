import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { shuffled, type PageDoc } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { seedOf } from '../questions/seed'
import type { PutInOrderInput } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import './put-in-order.css'

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function PutInOrderPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as PutInOrderInput
  const { answer, setAnswer } = context
  const ids = input.items.map(item => item.id)
  const deal = useMemo(() => shuffled({ items: input.items }, seedOf(page.id)), [input, page.id])
  const saved = (answer.value as string[] | undefined)?.length ? answer.value as string[] : null
  const showing = answer.evaluation === 'correct' || answer.evaluation === 'incorrect-retry' || answer.evaluation === 'revealed'
  const solved = answer.evaluation === 'revealed' || answer.evaluation === 'correct'
  const shown = solved ? ids : saved ?? deal
  const byId = useMemo(() => new Map(input.items.map(item => [item.id, item.label])), [input])
  const [lift, setLift] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const listRef = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  const held = useRef<Held | null>(null)
  const latest = useRef(answer)
  latest.current = answer
  // A drag still going when the page goes away lets go of the window.
  useEffect(() => () => held.current?.stop(), [])

  useLayoutEffect(() => {
    const root = listRef.current
    if (!root) return
    const reduced = prefersReducedMotion()
    const next = new Map<string, number>()
    for (const row of root.querySelectorAll<HTMLElement>('[data-flip]')) {
      const id = row.dataset.flip!
      const top = row.getBoundingClientRect().top
      const before = tops.current.get(id)
      if (before !== undefined && id !== lift && !reduced) {
        const dy = before - top
        if (Math.abs(dy) > 1) {
          row.style.transition = 'none'
          row.style.transform = `translateY(${dy}px)`
          requestAnimationFrame(() => {
            row.style.transition = 'transform 200ms cubic-bezier(0.2, 0.7, 0.2, 1)'
            row.style.transform = ''
          })
        }
      }
      next.set(id, top)
    }
    tops.current = next
  }, [shown, lift])

  const commit = (order: string[]) => {
    setAnswer({ ...latest.current, value: order, evaluation: 'unsubmitted' })
  }

  /**
   * Picks a row up. It follows the pointer exactly, and passes a neighbour once its middle crosses the neighbour's
   * middle, measured from the real rows, so a tall row moves as far as it looks. The window hears the pointer, because
   * moving the row in the list would lose a pointer held by the row itself, and the row would stay lifted.
   */
  const pickUp = (event: ReactPointerEvent<HTMLLIElement>, id: string) => {
    if (showing || held.current || (event.target as HTMLElement).closest('button')) return
    const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-flip]') ?? [])].map(row => ({ id: row.dataset.flip!, box: row.getBoundingClientRect() }))
    if (rows.length < 2) return
    const heights = new Map(rows.map(row => [row.id, row.box.height]))
    const gap = rows[1]!.box.top - rows[0]!.box.bottom
    const firstTop = rows[0]!.box.top
    const grab = event.clientY - event.currentTarget.getBoundingClientRect().top
    const pointer = event.pointerId
    let order = [...shown]
    const topOf = (list: string[], at: number) => list.slice(0, at).reduce((top, other) => top + heights.get(other)! + gap, firstTop)
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointer) return
      const top = move.clientY - grab
      const middle = top + heights.get(id)! / 2
      // It goes after every row whose middle, where that row is now, is above its own middle.
      const rest = order.filter(other => other !== id)
      const at = rest.filter(other => topOf(order, order.indexOf(other)) + heights.get(other)! / 2 < middle).length
      const next = [...rest.slice(0, at), id, ...rest.slice(at)]
      if (next.join() !== order.join()) {
        order = next
        commit(next)
      }
      setOffset(top - topOf(order, at))
    }
    const onEnd = (end: PointerEvent) => {
      if (end.pointerId === pointer) stop()
    }
    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      held.current = null
      setLift(null)
      setOffset(0)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    held.current = { stop }
    setLift(id)
    setOffset(0)
  }

  const move = (index: number, delta: number) => {
    if (showing) return
    const target = index + delta
    if (target < 0 || target >= shown.length) return
    const next = [...shown]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item!)
    commit(next)
  }

  return (
    <div className="sx-order" data-testid="page-put-in-order">
      <p className="sx-page-prompt"><Rich text={input.prompt} /></p>
      <ol className="sx-order-list" ref={listRef} data-order={shown.join(' ')}>
        {shown.map((id, index) => {
          const label = byId.get(id) ?? id
          const mark = !showing ? undefined : solved || ids[index] === id ? 'right' : 'wrong'
          return (
            <li
              key={id}
              data-flip={id}
              className={lift === id ? 'is-lifted' : undefined}
              style={lift === id ? { transform: `translateY(${offset}px) scale(1.02)` } : undefined}
              onPointerDown={event => pickUp(event, id)}
            >
              <div className="sx-order-row" data-mark={mark ?? 'open'} data-testid={`order-${id}`}>
                <span className="sx-order-label">{label}</span>
                {mark ? <span className="sx-order-word">{mark === 'right' ? 'Right' : 'Out of Place'}</span> : null}
                <span className="sx-order-moves">
                  <button type="button" aria-label={`Move ${label} up`} disabled={showing || index === 0} onClick={() => move(index, -1)}>
                    Up
                  </button>
                  <button type="button" aria-label={`Move ${label} down`} disabled={showing || index === shown.length - 1} onClick={() => move(index, 1)}>
                    Down
                  </button>
                </span>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

interface Held {
  stop: () => void
}
