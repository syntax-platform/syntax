// SPDX-License-Identifier: AGPL-3.0-or-later
// The course as a list: each lesson, and under it its pages. A page row chooses that page; dragging it
// moves the page, within its lesson or into another; Alt with an arrow moves it by keyboard. A lesson's
// name is renamed in place with a double press or F2.
import { useState } from 'react'
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import type { CourseDoc, OpCall, PageDoc } from '@syntax-platform/course'
import { kindName, previewLine } from '../pagePreview'

/** Where a page row stands: its lesson and its place in it. */
interface Spot {
  lessonId: string
  index: number
}

export function Outline({
  doc,
  selected,
  onSelect,
  onChange,
}: {
  doc: CourseDoc
  selected: string | null
  onSelect: (pageId: string) => void
  onChange: (call: OpCall) => void
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
  )
  const spots = new Map<string, Spot>()
  for (const lesson of doc.lessons) lesson.pages.forEach((page, index) => spots.set(page.id, { lessonId: lesson.id, index }))

  const move = (pageId: string, to: Spot) => {
    const from = spots.get(pageId)
    if (!from || (from.lessonId === to.lessonId && from.index === to.index)) return
    onChange({
      op: 'page.move',
      args: { lessonId: from.lessonId, pageId, ...(to.lessonId !== from.lessonId ? { toLessonId: to.lessonId } : {}), to: to.index },
    })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    const target = String(over.id)
    // Dropped on a lesson's name: the page goes last in that lesson.
    if (target.startsWith('lesson:')) {
      const lessonId = target.slice('lesson:'.length)
      const lesson = doc.lessons.find(item => item.id === lessonId)
      const from = spots.get(String(active.id))
      if (!lesson || !from) return
      move(String(active.id), { lessonId, index: from.lessonId === lessonId ? lesson.pages.length - 1 : lesson.pages.length })
      return
    }
    const to = spots.get(target)
    if (to) move(String(active.id), to)
  }

  let number = 0
  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd} accessibility={{ announcements: ANNOUNCE }}>
      <nav className="sx-ws-outline" aria-label="Lessons and pages" data-testid="ws-outline">
        <ol className="sx-ws-lessons">
          {doc.lessons.map((lesson, lessonIndex) => (
            <li key={lesson.id} className="sx-ws-lesson">
              <LessonName
                lessonId={lesson.id}
                number={lessonIndex + 1}
                name={lesson.name}
                onRename={name => onChange({ op: 'lesson.rename', args: { lessonId: lesson.id, name } })}
              />
              <ol className="sx-ws-pages">
                {lesson.pages.map((page, index) => {
                  number += 1
                  return (
                    <PageRow
                      key={page.id}
                      page={page}
                      number={number}
                      selected={page.id === selected}
                      onSelect={() => onSelect(page.id)}
                      onNudge={by => {
                        const next = index + by
                        if (next >= 0 && next < lesson.pages.length) return move(page.id, { lessonId: lesson.id, index: next })
                        // Past either end: into the lesson before or after.
                        const other = doc.lessons[lessonIndex + by]
                        if (other) move(page.id, { lessonId: other.id, index: by < 0 ? other.pages.length : 0 })
                      }}
                    />
                  )
                })}
              </ol>
            </li>
          ))}
        </ol>
      </nav>
    </DndContext>
  )
}

const ANNOUNCE = {
  onDragStart: () => 'Picked up a page. Move it over another page and let go.',
  onDragOver: () => undefined,
  onDragEnd: ({ over }: { over: unknown }) => (over ? 'Put the page down.' : 'The page went back.'),
  onDragCancel: () => 'The page went back.',
}

function LessonName({ lessonId, number, name, onRename }: { lessonId: string; number: number; name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const drop = useDroppable({ id: `lesson:${lessonId}` })
  const done = (keep: boolean) => {
    const next = draft?.trim()
    setDraft(null)
    if (keep && next && next !== name) onRename(next)
  }
  return (
    <div ref={drop.setNodeRef} className="sx-ws-lesson-name" data-over={drop.isOver || undefined}>
      <span className="sx-ws-num" aria-hidden="true">{number}</span>
      {draft === null ? (
        <span
          className="sx-ws-lesson-words"
          tabIndex={0}
          title="Double press to rename"
          onDoubleClick={() => setDraft(name)}
          onKeyDown={event => {
            if (event.key === 'F2' || event.key === 'Enter') {
              event.preventDefault()
              setDraft(name)
            }
          }}
          data-testid={`ws-lesson-${lessonId}`}
        >
          {name}
        </span>
      ) : (
        <input
          className="sx-ws-rename"
          aria-label={`Rename ${name}`}
          value={draft}
          maxLength={80}
          autoFocus
          onFocus={event => event.currentTarget.select()}
          onChange={event => setDraft(event.target.value)}
          onBlur={() => done(true)}
          onKeyDown={event => {
            if (event.key === 'Enter') done(true)
            if (event.key === 'Escape') {
              event.stopPropagation()
              done(false)
            }
          }}
          data-testid={`ws-rename-${lessonId}`}
        />
      )}
    </div>
  )
}

function PageRow({
  page,
  number,
  selected,
  onSelect,
  onNudge,
}: {
  page: PageDoc
  number: number
  selected: boolean
  onSelect: () => void
  onNudge: (by: -1 | 1) => void
}) {
  const drag = useDraggable({ id: page.id })
  const drop = useDroppable({ id: page.id })
  const words = previewLine((page.input ?? {}) as Record<string, unknown>, page.task ?? kindName(page.kind))
  return (
    <li
      ref={drop.setNodeRef}
      className="sx-ws-page-row"
      data-over={(drop.isOver && !drag.isDragging) || undefined}
    >
      <button
        ref={drag.setNodeRef}
        type="button"
        className="sx-ws-page-pick"
        aria-current={selected ? 'true' : undefined}
        aria-description="Alt and an arrow moves it"
        data-dragging={drag.isDragging || undefined}
        style={drag.transform ? { transform: `translate(${drag.transform.x}px, ${drag.transform.y}px)` } : undefined}
        {...drag.listeners}
        onClick={onSelect}
        onKeyDown={event => {
          if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault()
            onNudge(event.key === 'ArrowUp' ? -1 : 1)
          }
        }}
        data-testid={`ws-row-${page.id}`}
      >
        <span className="sx-ws-num">{String(number).padStart(2, '0')}</span>
        <span className="sx-ws-page-words">{words}</span>
        <span className="sx-ws-page-kind">{kindName(page.kind)}</span>
      </button>
    </li>
  )
}
