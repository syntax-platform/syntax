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

/** One place on the Board. While editing, its card can be picked up; a copy is carried and the place shows where it will land. */
function Place({ card, index, editing, held, onHide, children }: {
  card: HomeCard
  index: number
  editing: boolean
  /** A line is being pulled, so the card follows it at once and does not glide after it. */
  held: boolean
  onHide: () => void
  children: ReactNode
}) {
  const still = (useReducedMotion() ?? false) || held
  const drag = useDraggable({ id: card, disabled: !editing })
  const drop = useDroppable({ id: card, disabled: !editing })

  return (
    <m.div
      ref={drop.setNodeRef}
      // The glide to a new place is a layout animation: a transform, so nothing is laid out again while it runs.
      // Only while editing: Home waits hidden behind other pages, and a card measured there would glide in from nowhere.
      layout={editing && !still ? 'position' : false}
      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
      className="sx-home-place"
      data-card={card}
      data-carried={drag.isDragging || undefined}
      style={{ '--place': card, '--order': index } as CSSProperties}
    >
      <div
        ref={drag.setNodeRef}
        className="sx-home-place-card"
        {...(editing ? { ...drag.attributes, ...drag.listeners, 'aria-roledescription': 'Card you can move', 'aria-label': `Move ${CARD_NAMES[card]}` } : {})}
      >
        <div className="sx-home-place-inside" inert={editing || undefined}>
          {children}
        </div>
        {editing && (
              <button
                type="button"
                className="sx-home-place-hide"
                aria-label={`Put Away ${CARD_NAMES[card]}`}
                data-testid={`home-hide-${card}`}
                // A press here is the button's, never the start of a drag.
                onPointerDown={event => event.stopPropagation()}
                onKeyDown={event => event.stopPropagation()}
                onClick={onHide}
              >
                <span>
                  <Minus size={16} strokeWidth={2.6} aria-hidden="true" />
                </span>
              </button>
        )}
      </div>
    </m.div>
  )
}

/**
 * The Board, with an Edit mode (owner, 2026-12-19). Pick a card up and the others make room as it passes over them;
 * pull a line between two cards and both change size, so the Board is always full. Any card can be put away, and
 * Reset puts everything back (plan/blueprints/home-board.md). dnd-kit does the moving, by mouse, touch and keyboard, and tells a screen
 * reader what moved. The layout is kept on this device (homeLayout.ts).
 */
export function HomeBoard({ cards, home, editing, onDone }: {
  cards: Record<HomeCard, ReactNode>
  home: ReturnType<typeof useHomeLayout>
  editing: boolean
  onDone: () => void
}) {
  const { layout: kept, arrange, resize, setHidden, reset } = home
  const still = useReducedMotion() ?? false
  const boardRef = useRef<HTMLDivElement>(null)
  const sensors = useSensors(
    // A few pixels of movement first, so a tap on a phone is still a tap.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpToCard }),
  )

  // What the Board would be if the card or the line were let go now. It is kept only once it is let go.
  const [carried, setCarried] = useState<{ card: HomeCard; layout: HomeLayout } | null>(null)
  const [pulled, setPulled] = useState<{ line: HomeLine; size: number } | null>(null)
  const layout = carried?.layout ?? (pulled ? { ...kept, sizes: { ...kept.sizes, [pulled.line]: pulled.size } } : kept)

  // Escape while a card is carried puts the card back; only Escape at rest ends Edit mode.
  const busy = useRef(false)
  const putDown = () => {
    setCarried(null)
    window.setTimeout(() => (busy.current = false))
  }

  useEffect(() => {
    if (!editing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy.current) onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, onDone])

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || over.id === active.id) return
    setCarried(now => now && { ...now, layout: swapHere(now.layout, now.card, over.id as HomeCard) })
  }

  const grid = gridOf(layout)
  // A phone never shows Your Progress (it is on Profile), so there it does not count as something on Home.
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
          data-editing={editing || undefined}
          style={{ gridTemplateAreas: grid.areas, gridTemplateColumns: grid.columns, gridTemplateRows: grid.rows }}
        >
          {sequenceOf(layout).map((card, index) =>
            layout.hidden.includes(card) ? null : (
              <Place key={card} card={card} index={index} editing={editing} held={pulled !== null} onHide={() => setHidden(card, true)}>
                {cards[card]}
              </Place>
            ),
          )}
          {empty && <p className="sx-home-empty" data-testid="home-empty">Nothing on Home.</p>}
          {editing && linesOf(layout).map(place => (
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

      {editing && (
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
      )}
    </>
  )
}
