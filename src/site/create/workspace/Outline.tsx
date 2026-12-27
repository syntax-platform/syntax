// SPDX-License-Identifier: AGPL-3.0-or-later
// The course as a list: each lesson, and under it its pages. A page row chooses that page; dragging it
// moves the page, within its lesson or into another; Alt with an arrow moves it by keyboard. A lesson's
// name is renamed in place with a double press or F2.
import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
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
import { notify } from '../../notice/notify'
import { ConfirmDialog } from '../../ui/dialog'
import { lessonTypeName, previewLine } from '../pagePreview'

/** Where a page row stands: its lesson and its place in it. */
interface Spot {
  lessonId: string
  index: number
}

function nextId(prefix: string, existing: ReadonlySet<string>): string {
  let n = existing.size + 1
  while (existing.has(`${prefix}-${n}`)) n += 1
  return `${prefix}-${n}`
}

export function Outline({
  doc,
  selected,
  onSelect,
  onChange,
  onPageAdded,
  onPageRemoved,
}: {
  doc: CourseDoc
  selected: string | null
  onSelect: (pageId: string) => void
  onChange: (call: OpCall) => boolean | void
  onPageAdded?: (pageId: string) => void
  onPageRemoved?: (pageId: string) => void
}) {
  const [removingLesson, setRemovingLesson] = useState<{ id: string; name: string; pageIds: string[] } | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
  )
  const spots = new Map<string, Spot>()
  for (const lesson of doc.lessons) lesson.pages.forEach((page, index) => spots.set(page.id, { lessonId: lesson.id, index }))

  const move = (pageId: string, to: Spot) => {
    const from = spots.get(pageId)
    if (!from || (from.lessonId === to.lessonId && from.index === to.index)) return
    if (from.lessonId !== to.lessonId) {
      const source = doc.lessons.find(item => item.id === from.lessonId)
      if (source && source.pages.length <= 1) {
        notify(`"${source.name}" needs at least one page. Add another page before moving this one out.`, {
          tone: 'error',
          source: 'workspace',
        })
        return
      }
    }
    onChange({
      op: 'page.move',
      args: { lessonId: from.lessonId, pageId, ...(to.lessonId !== from.lessonId ? { toLessonId: to.lessonId } : {}), to: to.index },
    })
  }

  const allPageIds = () => new Set(doc.lessons.flatMap(lesson => lesson.pages.map(page => page.id)))

  const addPage = (lessonId: string) => {
    const lesson = doc.lessons.find(item => item.id === lessonId)
    if (!lesson) return
    const pageId = nextId('page', allPageIds())
    const ok = onChange({
      op: 'page.add',
      args: {
        lessonId,
        page: { id: pageId, kind: 'text', input: { title: 'New page', body: 'Write your idea here.' } },
      },
    })
    if (ok !== false) onPageAdded?.(pageId)
  }

  const addLesson = () => {
    const lessonIds = new Set(doc.lessons.map(lesson => lesson.id))
    const lessonId = nextId('lesson', lessonIds)
    const pageId = nextId('page', allPageIds())
    const ok = onChange({
      op: 'lesson.add',
      args: {
        id: lessonId,
        name: `Lesson ${doc.lessons.length + 1}`,
        firstPage: { id: pageId, kind: 'text', input: { title: 'New page', body: 'Write your idea here.' } },
      },
    })
    if (ok !== false) onPageAdded?.(pageId)
  }

  const removePage = (lessonId: string, pageId: string) => {
    const lesson = doc.lessons.find(item => item.id === lessonId)
    if (!lesson) return
    if (lesson.pages.length <= 1) {
      notify(`"${lesson.name}" needs at least one page.`, { tone: 'error', source: 'workspace' })
      return
    }
    const ok = onChange({ op: 'page.remove', args: { lessonId, pageId } })
    if (ok !== false) onPageRemoved?.(pageId)
  }

  const confirmRemoveLesson = () => {
    const target = removingLesson
    setRemovingLesson(null)
    if (!target) return
    if (doc.lessons.length <= 1) {
      notify('A course needs at least one lesson.', { tone: 'error', source: 'workspace' })
      return
    }
    const ok = onChange({ op: 'lesson.remove', args: { lessonId: target.id } })
    if (ok !== false && selected && target.pageIds.includes(selected)) {
      onPageRemoved?.(selected)
    }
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
    <>
      <DndContext sensors={sensors} onDragEnd={onDragEnd} accessibility={{ announcements: ANNOUNCE }}>
        <nav className="sx-ws-outline" aria-label="Lessons and pages" data-testid="ws-outline">
          <ol className="sx-ws-lessons">
            {doc.lessons.map((lesson, lessonIndex) => {
              const onlyLesson = doc.lessons.length <= 1
              const onlyPage = lesson.pages.length <= 1
              return (
                <li key={lesson.id} className="sx-ws-lesson">
                  <LessonName
                    lessonId={lesson.id}
                    number={lessonIndex + 1}
                    name={lesson.name}
                    canRemove={!onlyLesson}
                    onRename={name => onChange({ op: 'lesson.rename', args: { lessonId: lesson.id, name } })}
                    onAddPage={() => addPage(lesson.id)}
                    onRemove={() =>
                      setRemovingLesson({
                        id: lesson.id,
                        name: lesson.name,
                        pageIds: lesson.pages.map(page => page.id),
                      })
                    }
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
                          canRemove={!onlyPage}
                          onSelect={() => onSelect(page.id)}
                          onRemove={() => removePage(lesson.id, page.id)}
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
              )
            })}
          </ol>
          <button
            type="button"
            className="sx-ws-add-lesson"
            onClick={addLesson}
            data-testid="ws-add-lesson"
          >
            <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
            Add Lesson
          </button>
        </nav>
      </DndContext>
      <ConfirmDialog
        open={removingLesson !== null}
        title={removingLesson ? `Delete ${removingLesson.name}?` : ''}
        body={
          removingLesson
            ? `This removes ${removingLesson.name} and its ${removingLesson.pageIds.length} ${removingLesson.pageIds.length === 1 ? 'page' : 'pages'}. You can undo this right away.`
            : ''
        }
        confirmLabel="Delete Lesson"
        confirmTone="danger"
        onConfirm={confirmRemoveLesson}
        onCancel={() => setRemovingLesson(null)}
        testId="ws-delete-lesson-confirm"
      />
    </>
  )
}

const ANNOUNCE = {
  onDragStart: () => 'Picked up a page. Move it over another page and let go.',
  onDragOver: () => undefined,
  onDragEnd: ({ over }: { over: unknown }) => (over ? 'Put the page down.' : 'The page went back.'),
  onDragCancel: () => 'The page went back.',
}

function LessonName({
  lessonId,
  number,
  name,
  canRemove,
  onRename,
  onAddPage,
  onRemove,
}: {
  lessonId: string
  number: number
  name: string
  canRemove: boolean
  onRename: (name: string) => void
  onAddPage: () => void
  onRemove: () => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const finishing = useRef(false)
  const drop = useDroppable({ id: `lesson:${lessonId}` })
  useEffect(() => {
    if (draft === null) finishing.current = false
  }, [draft])
  const done = (keep: boolean) => {
    if (finishing.current || draft === null) return
    finishing.current = true
    const next = draft.trim()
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
            if (event.key === 'Enter') {
              event.preventDefault()
              done(true)
            }
            if (event.key === 'Escape') {
              event.stopPropagation()
              done(false)
            }
          }}
          data-testid={`ws-rename-${lessonId}`}
        />
      )}
      {draft === null && (
        <span className="sx-ws-row-actions">
          <button
            type="button"
            className="sx-ws-row-btn"
            aria-label={`Add page to ${name}`}
            title="Add page"
            onClick={onAddPage}
            data-testid={`ws-add-page-${lessonId}`}
          >
            <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sx-ws-row-btn is-danger"
            aria-label={`Delete ${name}`}
            title={canRemove ? 'Delete lesson' : 'A course needs at least one lesson.'}
            disabled={!canRemove}
            onClick={onRemove}
            data-testid={`ws-delete-lesson-${lessonId}`}
          >
            <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
          </button>
        </span>
      )}
    </div>
  )
}

function PageRow({
  page,
  number,
  selected,
  canRemove,
  onSelect,
  onRemove,
  onNudge,
}: {
  page: PageDoc
  number: number
  selected: boolean
  canRemove: boolean
  onSelect: () => void
  onRemove: () => void
  onNudge: (by: -1 | 1) => void
}) {
  const drag = useDraggable({ id: page.id })
  const drop = useDroppable({ id: page.id })
  const words = previewLine((page.input ?? {}) as Record<string, unknown>, page.task ?? lessonTypeName(page.kind))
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
        <span className="sx-ws-page-kind">{lessonTypeName(page.kind)}</span>
      </button>
      <button
        type="button"
        className="sx-ws-row-btn sx-ws-page-del is-danger"
        aria-label={`Delete page ${number}`}
        title={canRemove ? 'Delete page' : 'A lesson needs at least one page.'}
        disabled={!canRemove}
        onClick={onRemove}
        data-testid={`ws-delete-page-${page.id}`}
      >
        <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
      </button>
    </li>
  )
}
