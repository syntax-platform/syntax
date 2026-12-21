import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import {
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragOverEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { Minus, Plus } from 'lucide-react'
import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { usePhone } from '../ui/useMedia'
import { HomeLineHandle } from './HomeLineHandle'
import { CARD_NAMES, gridOf, linesOf, sequenceOf, swapHere, type HomeCard, type HomeLayout, type HomeLine, type useHomeLayout } from './homeLayout'

const nameOf = (id: string | number) => CARD_NAMES[id as HomeCard] ?? String(id)

/** What a screen reader hears while a card is moved with the keyboard or a finger. */
const ANNOUNCE: Announcements = {
  onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}. Use the arrow keys to move it, Space to put it down, Escape to cancel.`,
  onDragOver: ({ active, over }) => (over && over.id !== active.id ? `${nameOf(active.id)} changed places with ${nameOf(over.id)}.` : undefined),
  onDragEnd: ({ active }) => `Put down ${nameOf(active.id)}.`,
  onDragCancel: ({ active }) => `${nameOf(active.id)} is back where it was.`,
}

/** Under the pointer when there is one; for the keyboard, the card the carried one is centred on. */
const landing: CollisionDetection = args => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args))

const ARROWS: string[] = [KeyboardCode.Up, KeyboardCode.Down, KeyboardCode.Left, KeyboardCode.Right]

/** With the keyboard an arrow jumps to the middle of the nearest card that way, never a few pixels at a time. */
const jumpToCard: KeyboardCoordinateGetter = (event, { context: { active, droppableRects, collisionRect } }) => {
  if (!ARROWS.includes(event.code) || !active || !collisionRect) return undefined
  event.preventDefault()
  const from = { x: collisionRect.left + collisionRect.width / 2, y: collisionRect.top + collisionRect.height / 2 }
  let best: { x: number; y: number; d: number } | null = null
  for (const rect of droppableRects.values()) {
    const to = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    const dx = to.x - from.x
    const dy = to.y - from.y
    const ahead =
      event.code === KeyboardCode.Up ? dy < -1 : event.code === KeyboardCode.Down ? dy > 1 : event.code === KeyboardCode.Left ? dx < -1 : dx > 1
    const d = Math.hypot(dx, dy)
    if (ahead && (!best || d < best.d)) best = { ...to, d }
  }
  if (!best) return undefined
  return { x: best.x - collisionRect.width / 2, y: best.y - collisionRect.height / 2 }
}

/** One movable place on the Board while editing. */
function EditablePlace({ card, index, held, onHide, children }: {
  card: HomeCard
  index: number
  held: boolean
  onHide: () => void
  children: ReactNode
}) {
  const still = (useReducedMotion() ?? false) || held
  const drag = useDraggable({ id: card })
  const drop = useDroppable({ id: card })

  return (
    <m.div
      ref={drop.setNodeRef}
      layout={!still ? 'position' : false}
      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
      className="sx-home-place"
      data-card={card}
      data-carried={drag.isDragging || undefined}
      style={{ '--place': card, '--order': index } as CSSProperties}
    >
      <div
        ref={drag.setNodeRef}
        className="sx-home-place-card"
        {...drag.attributes}
        {...drag.listeners}
        aria-roledescription="Card you can move"
        aria-label={`Move ${CARD_NAMES[card]}`}
      >
        <div className="sx-home-place-inside" inert>
          {children}
        </div>
        <button
          type="button"
          className="sx-home-place-hide"
          aria-label={`Put Away ${CARD_NAMES[card]}`}
          data-testid={`home-hide-${card}`}
          onPointerDown={event => event.stopPropagation()}
          onKeyDown={event => event.stopPropagation()}
          onClick={onHide}
        >
          <span>
            <Minus size={16} strokeWidth={2.6} aria-hidden="true" />
          </span>
        </button>
      </div>
    </m.div>
  )
}

export function HomeBoardEditor({ cards, home, onDone }: {
  cards: Record<HomeCard, ReactNode>
  home: ReturnType<typeof useHomeLayout>
  onDone: () => void
}) {
  const { layout: kept, arrange, resize, setHidden, reset } = home
  const still = useReducedMotion() ?? false
  const boardRef = useRef<HTMLDivElement>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpToCard }),
  )

  const [carried, setCarried] = useState<{ card: HomeCard; layout: HomeLayout } | null>(null)
  const [pulled, setPulled] = useState<{ line: HomeLine; size: number } | null>(null)
  const layout = carried?.layout ?? (pulled ? { ...kept, sizes: { ...kept.sizes, [pulled.line]: pulled.size } } : kept)

  const busy = useRef(false)
  const putDown = () => {
    setCarried(null)
    window.setTimeout(() => (busy.current = false))
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy.current) onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || over.id === active.id) return
    setCarried(now => now && { ...now, layout: swapHere(now.layout, now.card, over.id as HomeCard) })
  }

  const grid = gridOf(layout)
  const phone = usePhone()
  const empty = layout.order.every(card => layout.hidden.includes(card) || (phone && card === 'progress'))

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={landing}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        accessibility={{ announcements: ANNOUNCE }}
        onDragStart={({ active }) => {
          busy.current = true
          setCarried({ card: active.id as HomeCard, layout: kept })
        }}
        onDragOver={onDragOver}
        onDragCancel={putDown}
        onDragEnd={() => {
          if (carried && carried.layout !== kept) arrange(carried.layout, carried.card)
          putDown()
        }}
      >
        <div
          ref={boardRef}
          className="sx-home-board"
          data-editing=""
          style={{ gridTemplateAreas: grid.areas, gridTemplateColumns: grid.columns, gridTemplateRows: grid.rows }}
        >
          {sequenceOf(layout).map((card, index) =>
            layout.hidden.includes(card) ? null : (
              <EditablePlace key={card} card={card} index={index} held={pulled !== null} onHide={() => setHidden(card, true)}>
                {cards[card]}
              </EditablePlace>
            ),
          )}
          {empty && <p className="sx-home-empty" data-testid="home-empty">Nothing on Home.</p>}
          {linesOf(layout).map(place => (
            <HomeLineHandle
              key={place.line}
              place={place}
              layout={layout}
              board={boardRef}
              onPull={size => setPulled({ line: place.line, size })}
              onDone={size => {
                setPulled(null)
                resize(place.line, size)
              }}
              onCancel={() => setPulled(null)}
            />
          ))}
          <DragOverlay dropAnimation={still ? null : { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }} zIndex={50}>
            {carried && (
              <div className="sx-home-place sx-home-carried" data-card={carried.card} inert>
                <div className="sx-home-place-card">
                  <div className="sx-home-place-inside">{cards[carried.card]}</div>
                </div>
              </div>
            )}
          </DragOverlay>
        </div>
      </DndContext>

      <div className="sx-home-edit-bar" role="toolbar" aria-label="Edit Home" data-testid="home-edit-bar">
        <div className="sx-home-edit-hidden">
          {layout.hidden.map(card => (
            <Button key={card} variant="outline" size="compact" className="sx-home-edit-show" data-card={card} data-testid={`home-show-${card}`} aria-label={`Show ${CARD_NAMES[card]}`} onClick={() => setHidden(card, false)}>
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              {CARD_NAMES[card]}
            </Button>
          ))}
        </div>
        <Button variant="quiet" data-testid="home-edit-reset" onClick={reset}>
          Reset
        </Button>
        <Key size="small" width="words" data-testid="home-edit-done" onClick={onDone}>
          Done
        </Key>
      </div>
    </>
  )
}
