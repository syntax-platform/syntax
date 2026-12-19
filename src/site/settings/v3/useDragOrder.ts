import { useState, type DragEvent, type HTMLAttributes } from 'react'

/**
 * Dragging a list's rows into another order with a mouse. The list listens, so the rows stay plain:
 * a row is the list's direct child, at the same place as its id in `ids`. Touch and the keyboard use
 * Move Up and Move Down instead.
 */
export function useDragOrder(ids: readonly string[], onMove: (from: string, to: string) => void) {
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)

  const rowAt = (event: DragEvent<HTMLUListElement>) => {
    const row = Array.from(event.currentTarget.children).findIndex(child => child.contains(event.target as Node))
    return { id: ids[row] ?? null, element: event.currentTarget.children[row] ?? null }
  }

  const stop = () => {
    setDragging(null)
    setOver(null)
  }

  const listProps: Pick<HTMLAttributes<HTMLUListElement>, 'onDragStart' | 'onDragOver' | 'onDrop' | 'onDragEnd'> = {
    onDragStart: event => {
      const row = rowAt(event)
      if (!row.id || ids.length < 2) return
      setDragging(row.id)
      if (!event.dataTransfer) return
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', row.id)
      if (row.element) event.dataTransfer.setDragImage(row.element, 24, 30)
    },
    onDragOver: event => {
      if (!dragging) return
      event.preventDefault()
      setOver(rowAt(event).id)
    },
    onDrop: event => {
      const to = rowAt(event).id
      if (!dragging) return
      event.preventDefault()
      if (to && to !== dragging) onMove(dragging, to)
      stop()
    },
    onDragEnd: stop,
  }
  return { listProps, over: over === dragging ? null : over }
}
