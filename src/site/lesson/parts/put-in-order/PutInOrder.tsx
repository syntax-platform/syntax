import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { shuffled, type PageDoc } from '@syntax-platform/course'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import { seedOf } from '../questions/seed'
import { Unavailable } from '../questions/Unavailable'
import './put-in-order.css'

export interface PutInOrderInput {
  prompt: string
  items: { id: string; label: string }[]
  why?: string
}

export function readPutInOrder(input: unknown): PutInOrderInput | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Partial<PutInOrderInput>
  if (typeof raw.prompt !== 'string' || !Array.isArray(raw.items)) return null
  if (!raw.items.every(item => !!item && typeof item.id === 'string' && typeof item.label === 'string')) return null
  return { prompt: raw.prompt, items: raw.items, ...(typeof raw.why === 'string' ? { why: raw.why } : {}) }
}

function permutation(order: string[] | undefined, ids: readonly string[]): string[] | null {
  if (!order || order.length !== ids.length) return null
  if (new Set(order).size !== ids.length) return null
  if (order.some(id => !ids.includes(id))) return null
  return order
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function PutInOrderPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = readPutInOrder(page.input)
  if (!input) return <Unavailable kind="put-in-order" />
  const { answer, setAnswer } = context
  const ids = input.items.map(item => item.id)
  const deal = useMemo(() => shuffled({ items: input.items }, seedOf(page.id)), [input, page.id])
  const saved = permutation(answer.order, ids)
  const showing = answer.evaluation === 'correct' || answer.evaluation === 'incorrect-retry' || answer.evaluation === 'revealed'
  const solved = answer.evaluation === 'revealed' || answer.evaluation === 'correct'
  const shown = solved ? ids : saved ?? deal
  const byId = useMemo(() => new Map(input.items.map(item => [item.id, item.label])), [input])
  const [lift, setLift] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const listRef = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  const pointerY = useRef(0)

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
    setAnswer({ ...answer, order, evaluation: 'unsubmitted' })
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
      <p className="sx-page-prompt">{input.prompt}</p>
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
              onPointerDown={event => {
                if (showing || (event.target as HTMLElement).closest('button')) return
                pointerY.current = event.clientY
                setLift(id)
                setOffset(0)
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={event => {
                if (lift !== id) return
                let dy = event.clientY - pointerY.current
                if (Math.abs(dy) < 36) {
                  setOffset(dy)
                  return
                }
                let indexNow = index
                let guard = 0
                while (Math.abs(dy) >= 36 && guard < shown.length) {
                  const delta = dy > 0 ? 1 : -1
                  if (indexNow + delta < 0 || indexNow + delta >= shown.length) break
                  indexNow += delta
                  dy -= delta * 36
                  guard += 1
                }
                const next = [...shown]
                const [item] = next.splice(index, 1)
                next.splice(indexNow, 0, item!)
                pointerY.current = event.clientY - dy
                setOffset(dy)
                commit(next)
              }}
              onPointerUp={() => {
                if (lift === id) {
                  setLift(null)
                  setOffset(0)
                }
              }}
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
