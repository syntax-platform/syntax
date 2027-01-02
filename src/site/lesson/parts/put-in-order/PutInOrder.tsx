// Put things in order. While one is in the hand its neighbours make room by transform only, and the answer changes
// once, when it is let go.
//   pointer or finger  drag a tile. On a phone, hold it for a moment first, or take it by its grip.
//   press              press a tile, then press the place it should go.
//   keyboard           on a tile, the up and down arrows move it.
import { useEscape } from '../../../core/escape'
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { dealt, firstWrong, placesRight, pushedIn, type PageDoc, type PutInOrderInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { Built } from '../code/Built'
import { Bits, useReader } from '../code/CodeView'
import { linesOf } from '../code/lines'
import { codeInOrder } from '../code/runnable'
import { useDrag } from '../core/drag'
import { useGlad } from '../core/glad'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import { Sign } from '../core/Sign'
import { useSlide } from '../core/slide'
import { spoken } from '@syntax-platform/course/parts/core/text'
import { seedOf } from '../questions/seed'
import '../choose-many/pieces.css'
import './put-in-order.css'

/** Right: the pieces turn one after another, and the last one starts this many milliseconds after the first. */
const TURNS = 210
/** How a piece slides to another place, for a hand and for a key: a soft start, so it is seen to travel. */
const SLIDE = 'cubic-bezier(.32, .72, .2, 1.06)'

const SAID: Partial<Record<TileLook, string>> = { right: ', right place', shown: ', right place', again: ', not here' }

export function PutInOrderPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as PutInOrderInput
  const { answer, setAnswer } = context
  const { evaluation } = answer
  const closed = evaluation === 'correct' || evaluation === 'revealed'
  const rightOrder = input.items.map(item => item.id)
  const deal = useMemo(() => dealt(input, seedOf(page.id)), [input, page.id])
  const saved = answer.value as string[] | undefined
  const order = evaluation === 'revealed' || (closed && !saved?.length) ? rightOrder : saved?.length ? saved : deal
  const code = useMemo(() => codeInOrder(input.items.map(item => item.label)), [input])
  const read = useReader(code?.language)
  const lines = useMemo(() => new Map(input.items.map(item => [item.id, pushedIn(item.label)])), [input])
  const about = evaluation === 'incorrect-retry' ? firstWrong(input, order)?.places ?? [] : []
  const name = (id: string) => {
    const { spaces = 0, text = id } = lines.get(id) ?? {}
    return `${spoken(text)}${spaces ? `, pushed in ${spaces} ${spaces === 1 ? 'space' : 'spaces'}` : ''}`
  }

  const [picked, setPicked] = useState<string | null>(null)
  const [lifted, setLifted] = useState<string | null>(null)
  /** The one that last changed place: Enter on it is Check. */
  const [moved, setMoved] = useState<string | null>(null)
  /** The one that last left its place lies over the others while it slides home. */
  const [top, setTop] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const glad = useGlad(evaluation === 'correct')
  const list = useRef<HTMLOListElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const refocus = useRef<string | null>(null)
  const drag = useDrag()
  const { settle } = useSlide(list, ':scope > li', SLIDE)

  // Moving a tile in the list takes the keyboard off it, so it is given back.
  useLayoutEffect(() => {
    if (!refocus.current) return
    list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(refocus.current)}"]`)?.focus({ preventScroll: true })
    refocus.current = null
  })

  const move = (id: string, to: number) => {
    const from = order.indexOf(id)
    setPicked(null)
    if (to === from || to < 0 || to >= order.length) return
    const next = order.filter(other => other !== id)
    next.splice(to, 0, id)
    setAnswer({ value: next, evaluation: 'unsubmitted' })
    setMoved(id)
    setTop(id)
    setSaid(`${name(id)} is now ${to + 1} of ${order.length}.`)
    context.cue?.('select')
  }

  const press = (id: string) => {
    if (closed) return
    if (picked && picked !== id) {
      refocus.current = picked
      return move(picked, order.indexOf(id))
    }
    setPicked(picked === id ? null : id)
    setSaid(picked === id ? 'Let go.' : `${name(id)} picked up. Press the place it should go.`)
    context.cue?.('select')
  }

  const start = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (closed) return
    const root = list.current!
    let rows: { row: HTMLElement; top: number; bottom: number }[] = []
    let startY = 0
    let scale = 1
    let at = 0
    let to = 0
    const from = order.indexOf(id)
    drag(event, {
      lift(_, y) {
        startY = y
        scale = root.getBoundingClientRect().width / root.offsetWidth || 1
        rows = [...root.querySelectorAll<HTMLElement>(':scope > li')].map(row => ({ row, top: row.offsetTop, bottom: row.offsetTop + row.offsetHeight }))
        at = to = from
        const { top, bottom } = rows[from]!
        Object.assign(slot.current!.style, { height: `${bottom - top}px`, transform: `translateY(${top}px)` })
        setPicked(null)
        setLifted(id)
        setTop(id)
        navigator.vibrate?.(8)
      },
      move(_, y, scrolled) {
        const by = (y - startY + scrolled) / scale
        const mine = rows[from]!
        const height = mine.bottom - mine.top
        const gap = rows[1]!.top - rows[0]!.bottom
        mine.row.style.transform = `translate3d(0, ${by}px, 0)`
        to = from
        rows.forEach((other, index) => {
          if (index === from) return
          const middle = (other.top + other.bottom) / 2
          const up = index > from && mine.bottom + by > middle
          const down = index < from && mine.top + by < middle
          if (up) to += 1
          if (down) to -= 1
          other.row.style.transform = up ? `translateY(${-height - gap}px)` : down ? `translateY(${height + gap}px)` : ''
        })
        if (to === at) return
        at = to
        slot.current!.style.transform = `translateY(${to > from ? rows[to]!.bottom - height : rows[to]!.top}px)`
      },
      end(dropped) {
        settle()
        setLifted(null)
        if (dropped) move(id, to)
      },
    }, (event.target as Element).closest('.sx-order-grip') ? 'now' : 'rest')
  }

  useEscape(Boolean(picked), () => setPicked(null))

  const onKeyDown = (event: KeyboardEvent, id: string) => {
    if (closed || event.altKey || event.ctrlKey || event.metaKey) return
    const at = order.indexOf(id)
    const to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: order.length - 1 }[event.key]
    if (to !== undefined) {
      refocus.current = id
      move(id, to)
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  const lineIn = (line: string) => linesOf(line.trim(), read?.(line.trim()) ?? [], [])[0]!.runs.map((run, i) => <Bits key={i} bits={run.bits} />)

  const lookOf = (id: string, index: number): TileLook | undefined => {
    if (evaluation === 'correct') return 'right'
    if (evaluation === 'revealed') return 'shown'
    if (picked === id || lifted === id) return 'picked'
    if (evaluation === 'incorrect-retry') return about.includes(index) ? 'again' : placesRight(input, order)[index] ? 'right' : undefined
    return undefined
  }

  return (
    <div className="sx-order sx-lesson-group" data-testid="page-put-in-order" data-code={code ? '' : undefined} style={code ? { '--letters': Math.max(...code.lines.map(line => line.length)) } as CSSProperties : undefined}>
      <Question text={input.prompt} />
      {closed ? null : <p className="sx-page-said">On an item, the up and down arrow keys move it.</p>}
      <div className="sx-order-bed sx-part" data-holding={lifted ? '' : undefined} data-placing={picked ? '' : undefined} data-done={evaluation === 'correct' || undefined} style={{ ...glad, '--slide': SLIDE, '--step': `${Math.round(TURNS / (order.length - 1))}ms` } as CSSProperties}>
        <div className="sx-order-slot" ref={slot} aria-hidden="true" />
        {/* The places stay put while the pieces change under them. */}
        <div className="sx-order-places" aria-hidden="true">
          {order.map((id, index) => {
            return <span key={index} data-look={lifted ? undefined : lookOf(id, index)} style={{ '--at': index } as CSSProperties}>{index + 1}</span>
          })}
        </div>
        <ol className="sx-order-list" ref={list} data-order={order.join(' ')}>
          {order.map((id, index) => {
            const look = lookOf(id, index)
            return (
              <li key={id} data-lifted={lifted === id || undefined} data-top={top === id || undefined} style={{ '--at': index } as CSSProperties}>
                <button
                  type="button"
                  className="sx-order-item sx-solid"
                  data-id={id}
                  data-look={look}
                  data-testid={`order-${id}`}
                  aria-pressed={picked === id}
                  data-leaves-enter={moved === id || undefined}
                  aria-disabled={closed || undefined}
                  aria-label={`${name(id)}, ${index + 1} of ${order.length}${(look && SAID[look]) ?? ''}`}
                  onClick={() => press(id)}
                  onPointerDown={event => start(event, id)}
                  onKeyDown={event => onKeyDown(event, id)}
                >
                  <span className="sx-order-label" style={{ '--pushed': lines.get(id)?.spaces } as CSSProperties}>{code ? <code>{lineIn(code.lines[rightOrder.indexOf(id)]!)}</code> : <Rich text={lines.get(id)?.text ?? id} />}</span>
                  <span className="sx-order-grip" aria-hidden="true">
                    {look && look !== 'picked' ? null : <svg viewBox="0 0 12 20"><circle cx="3" cy="4" r="1.7" /><circle cx="9" cy="4" r="1.7" /><circle cx="3" cy="10" r="1.7" /><circle cx="9" cy="10" r="1.7" /><circle cx="3" cy="16" r="1.7" /><circle cx="9" cy="16" r="1.7" /></svg>}
                  </span>
                  {look && look !== 'picked' ? <Sign of={look === 'again' ? 'cross' : 'tick'} /> : null}
                </button>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="sx-page-said" role="status" aria-live="polite">{evaluation === 'unsubmitted' ? said : ''}</p>
      {code ? <Built stops={false} language={code.language} right={code.lines.join('\n')} code={evaluation === 'unsubmitted' ? null : order.map(id => code.lines[rightOrder.indexOf(id)]).join('\n')} /> : null}
    </div>
  )
}
