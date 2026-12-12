import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { shuffled, type PageDoc } from '@syntax-platform/course'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import { seedOf } from '../questions/seed'
import { Unavailable } from '../questions/Unavailable'
import './match-pairs.css'

export interface MatchPairsInput {
  prompt: string
  pairs: { id: string; left: string; right: string }[]
  why?: string
}

export function readMatchPairs(input: unknown): MatchPairsInput | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Partial<MatchPairsInput>
  if (typeof raw.prompt !== 'string' || !Array.isArray(raw.pairs)) return null
  if (!raw.pairs.every(pair => !!pair && typeof pair.id === 'string' && typeof pair.left === 'string' && typeof pair.right === 'string')) return null
  return { prompt: raw.prompt, pairs: raw.pairs, ...(typeof raw.why === 'string' ? { why: raw.why } : {}) }
}

type Side = 'left' | 'right'

export function MatchPairsPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = readMatchPairs(page.input)
  if (!input) return <Unavailable kind="match-pairs" />
  const { answer, setAnswer } = context
  const showing = answer.evaluation === 'correct' || answer.evaluation === 'incorrect-retry' || answer.evaluation === 'revealed'
  const links = showing && answer.evaluation === 'revealed'
    ? Object.fromEntries(input.pairs.map(pair => [pair.id, pair.id]))
    : answer.links ?? {}
  const [armed, setArmed] = useState<{ side: Side; id: string } | null>(null)
  const [line, setLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const moved = useRef(false)
  const suppressClick = useRef(false)
  const byId = useMemo(() => new Map(input.pairs.map(pair => [pair.id, pair])), [input])
  const rightOrder = useMemo(
    () => shuffled({ items: input.pairs.map(pair => ({ id: pair.id })) }, seedOf(`${page.id}:rights`)),
    [input, page.id],
  )
  const takenRights = new Set(Object.values(links))
  const openLefts = input.pairs.filter(pair => !links[pair.id])
  const openRights = rightOrder.filter(id => !takenRights.has(id))

  const write = (next: Record<string, string>) => {
    setArmed(null)
    setAnswer({ ...answer, links: next, evaluation: 'unsubmitted' })
  }

  const link = (leftId: string, rightId: string) => {
    if (showing) return
    write({ ...links, [leftId]: rightId })
  }

  const press = (side: Side, id: string) => {
    if (showing) return
    if (!armed || armed.side === side) {
      setArmed(armed?.side === side && armed.id === id ? null : { side, id })
      return
    }
    const leftId = side === 'left' ? id : armed.id
    const rightId = side === 'right' ? id : armed.id
    link(leftId, rightId)
  }

  const onDown = (event: PointerEvent<HTMLButtonElement>, side: Side, id: string) => {
    if (showing) return
    moved.current = false
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.setPointerCapture(event.pointerId)
    setLine({
      x1: rect.left + rect.width / 2,
      y1: rect.top + rect.height / 2,
      x2: event.clientX,
      y2: event.clientY,
    })
    event.currentTarget.dataset.dragSide = side
    event.currentTarget.dataset.dragId = id
  }

  const onMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!line) return
    if (Math.hypot(event.clientX - line.x1, event.clientY - line.y1) > 8) moved.current = true
    setLine(current => current ? { ...current, x2: event.clientX, y2: event.clientY } : current)
  }

  const onUp = (event: PointerEvent<HTMLButtonElement>, side: Side, id: string) => {
    setLine(null)
    if (!moved.current) return
    suppressClick.current = true
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-side]')
    const other = hit?.dataset.side
    const otherId = hit?.dataset.id
    if (other && otherId && other !== side) {
      const leftId = side === 'left' ? id : otherId
      const rightId = side === 'right' ? id : otherId
      link(leftId, rightId)
    }
  }

  return (
    <div className="sx-match" data-testid="page-match-pairs">
      <p className="sx-page-prompt">{input.prompt}</p>
      <ul className="sx-match-locked">
        {Object.entries(links).map(([leftId, rightId]) => {
          const left = byId.get(leftId)
          const right = byId.get(rightId)
          if (!left || !right) return null
          const correct = leftId === rightId
          const mark = !showing ? 'locked' : correct ? 'right' : 'wrong'
          return (
            <li key={leftId}>
              <button
                type="button"
                className="sx-match-pair"
                data-mark={mark}
                data-testid={`match-pair-${leftId}`}
                disabled={showing}
                onClick={() => {
                  if (showing) return
                  const next = { ...links }
                  delete next[leftId]
                  write(next)
                }}
              >
                <span>{left.left}</span>
                <span className="sx-match-join" aria-hidden="true" />
                <span>{right.right}</span>
                {showing ? <span className="sx-match-word">{correct ? 'Right' : 'Not This'}</span> : null}
              </button>
            </li>
          )
        })}
      </ul>
      {openLefts.length > 0 || openRights.length > 0 ? (
        <div className="sx-match-columns">
          <div className="sx-match-col" role="group" aria-label="Left sides">
            {openLefts.map(pair => (
              <button
                key={pair.id}
                type="button"
                className="sx-match-side"
                data-side="left"
                data-id={pair.id}
                data-armed={armed?.side === 'left' && armed.id === pair.id ? 'true' : 'false'}
                data-testid={`match-left-${pair.id}`}
                aria-pressed={armed?.side === 'left' && armed.id === pair.id}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false
                    return
                  }
                  press('left', pair.id)
                }}
                onPointerDown={event => onDown(event, 'left', pair.id)}
                onPointerMove={onMove}
                onPointerUp={event => onUp(event, 'left', pair.id)}
              >
                {pair.left}
              </button>
            ))}
          </div>
          <div className="sx-match-col" role="group" aria-label="Right sides">
            {openRights.map(id => {
              const pair = byId.get(id)
              if (!pair) return null
              return (
                <button
                  key={id}
                  type="button"
                  className="sx-match-side"
                  data-side="right"
                  data-id={id}
                  data-armed={armed?.side === 'right' && armed.id === id ? 'true' : 'false'}
                  data-testid={`match-right-${id}`}
                  aria-pressed={armed?.side === 'right' && armed.id === id}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false
                    return
                  }
                  press('right', id)
                }}
                onPointerDown={event => onDown(event, 'right', id)}
                onPointerMove={onMove}
                onPointerUp={event => onUp(event, 'right', id)}
                >
                  {pair.right}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
      {line ? (
        <svg className="sx-match-line" aria-hidden="true">
          <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
        </svg>
      ) : null}
    </div>
  )
}
