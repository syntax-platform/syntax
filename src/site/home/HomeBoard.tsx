import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  DndContext,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Eye, Minus, GripHorizontal } from 'lucide-react'
import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { CARD_NAMES, HIDEABLE, gridOf, sequenceOf, type HomeCard, type useHomeLayout } from './homeLayout'

const nameOf = (id: string | number) => CARD_NAMES[id as HomeCard] ?? String(id)

/** What a screen reader hears while a card is moved with the keyboard or a finger. */
const ANNOUNCE: Announcements = {
  onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}. Use the arrow keys to choose a card to swap with, Space to swap, Escape to cancel.`,
  onDragOver: ({ active, over }) => (over && over.id !== active.id ? `Swap with ${nameOf(over.id)}?` : `${nameOf(active.id)} is back in its place.`),
  onDragEnd: ({ active, over }) => (over && over.id !== active.id ? `${nameOf(active.id)} and ${nameOf(over.id)} swapped places.` : `${nameOf(active.id)} stayed where it was.`),
  onDragCancel: ({ active }) => `${nameOf(active.id)} stayed where it was.`,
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

/**
 * One place on the Board. While editing, the card is picked up and carried; the card it is dropped on swaps
 * places with it, and both glide to their new places.
 */
function Place({ card, index, editing, onHide, children }: {
  card: HomeCard
  index: number
  editing: boolean
  onHide: () => void
  children: ReactNode
}) {
  const still = useReducedMotion() ?? false
  const drag = useDraggable({ id: card, disabled: !editing })
  const drop = useDroppable({ id: card, disabled: !editing })
  const carried = drag.isDragging
  const target = drop.isOver && !carried

  return (
    <motion.div
      ref={drop.setNodeRef}
      // The glide to a new place is a layout animation: a transform, so nothing is laid out again while it runs.
      layout={still ? false : 'position'}
      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
      className="sx-home-place"
      data-card={card}
      data-target={target || undefined}
      style={{ '--place': card, '--order': index } as CSSProperties}
    >
      <div
        ref={drag.setNodeRef}
        className="sx-home-place-card"
        data-carried={carried || undefined}
        style={{ transform: CSS.Translate.toString(drag.transform) }}
        {...(editing ? { ...drag.attributes, ...drag.listeners, 'aria-roledescription': 'Card you can move', 'aria-label': `Move ${CARD_NAMES[card]}` } : {})}
      >
        <div className="sx-home-place-inside" inert={editing || undefined}>
          {children}
        </div>
        {editing && (
          <>
            <span className="sx-home-place-grip" aria-hidden="true">
              <GripHorizontal size={16} strokeWidth={2.4} />
            </span>
            {HIDEABLE.has(card) && (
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
          </>
        )}
      </div>
    </motion.div>
  )
}

/**
 * The Board, with an Edit mode (owner, 2026-12-19): pick a card up, drop it on another and the two swap places.
 * Welcome and Your Progress can be put away, and Reset puts everything back. dnd-kit does the dragging, by mouse,
 * touch and keyboard, and tells a screen reader what moved. The layout is kept on this device (homeLayout.ts).
 */
export function HomeBoard({ cards, home, editing, onDone }: {
  cards: Record<HomeCard, ReactNode>
  home: ReturnType<typeof useHomeLayout>
  editing: boolean
  onDone: () => void
}) {
  const { layout, swapCards, setHidden, reset } = home
  const sensors = useSensors(
    // A few pixels of movement first, so a tap on a phone is still a tap.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpToCard }),
  )

  // Escape while a card is carried puts the card back; only Escape at rest ends Edit mode.
  const carrying = useRef(false)
  const putDown = () => window.setTimeout(() => (carrying.current = false))

  useEffect(() => {
    if (!editing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !carrying.current) onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, onDone])

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    putDown()
    if (over && active.id !== over.id) swapCards(active.id as HomeCard, over.id as HomeCard)
  }

  const grid = gridOf(layout)

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={landing} onDragStart={() => (carrying.current = true)} onDragCancel={putDown} onDragEnd={onDragEnd} accessibility={{ announcements: ANNOUNCE }}>
        <div className="sx-home-board" data-editing={editing || undefined} style={{ gridTemplateAreas: grid.areas, gridTemplateColumns: grid.columns, gridTemplateRows: grid.rows }}>
          {sequenceOf(layout).map((card, index) =>
            layout.hidden.includes(card) ? null : (
              <Place key={card} card={card} index={index} editing={editing} onHide={() => setHidden(card, true)}>
                {cards[card]}
              </Place>
            ),
          )}
        </div>
      </DndContext>

      {editing && (
        <div className="sx-home-edit-bar" role="toolbar" aria-label="Edit Home" data-testid="home-edit-bar">
          <p className="sx-home-edit-hint">Drag a card onto another to swap them.</p>
          {layout.hidden.map(card => (
            <Button key={card} variant="outline" data-testid={`home-show-${card}`} onClick={() => setHidden(card, false)}>
              <Eye size={16} strokeWidth={2.2} aria-hidden="true" />
              Show {CARD_NAMES[card]}
            </Button>
          ))}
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
