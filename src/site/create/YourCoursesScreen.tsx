import { useEffect, useState } from 'react'
import { CourseCover } from '../components/CourseCover'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import { logInfo } from '../core/log'
import { StartScreen } from './StartScreen'
import type { Draft, DraftStore, MessageWriter } from './contract'
import { draftStatus, draftTitle, pageCount } from './draftText'

export function YourCoursesScreen({
  drafts,
  topic,
  writer,
  store,
  onNavigate,
  onTyping,
}: {
  drafts: Draft[]
  topic: string
  writer: MessageWriter
  store: DraftStore
  onNavigate: (path: string) => void
  onTyping: (active: boolean, words: string) => void
}) {
  const [undo, setUndo] = useState<{ id: string; run: () => void } | null>(null)

  useEffect(() => {
    if (!undo) return
    const timer = window.setTimeout(() => setUndo(null), 6000)
    return () => window.clearTimeout(timer)
  }, [undo])

  if (drafts.length === 0) {
    return (
      <div className="sx-create-screen" data-testid="create-courses">
        <StartScreen
          topic={topic}
          title="Make Your First Course"
          lead="The courses you make wait here. Say what you want to learn."
          writer={writer}
          store={store}
          onNavigate={onNavigate}
          onTyping={onTyping}
        />
      </div>
    )
  }

  return (
    <div className="sx-create-screen" data-testid="create-courses">
      <h1 className="sx-create-title">Your Courses</h1>
      {undo && (
        <p className="sx-create-undo" role="status">
          Deleted.
          <button
            type="button"
            data-testid="create-undo"
            onClick={() => {
              undo.run()
              logInfo('create', 'create.draft_restored', 'Put a course back.', { id: undo.id })
              setUndo(null)
            }}
          >
            Undo
          </button>
        </p>
      )}
      <ul className="sx-create-list">
        {drafts.map(draft => {
          const title = draftTitle(draft)
          const cover = resolveSharedCourseCoverStyle(draft.course?.id ?? draft.id)
          const href = draft.course
            ? `#/create/course/${encodeURIComponent(draft.id)}`
            : `#/create/waiting/${encodeURIComponent(draft.id)}`
          const path = href.slice(1)
          return (
            <li key={draft.id}>
              <a
                href={href}
                className="sx-create-course sx-pressable"
                data-testid="create-course-card"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate(path)
                }}
              >
                <CourseCover
                  course={{
                    id: draft.course?.id ?? draft.id,
                    name: title,
                    completedLessons: 0,
                    totalLessons: Math.max(pageCount(draft), 1),
                    hasOpenedLesson: false,
                    hue: cover.hue,
                    art: cover.art,
                  }}
                  showProgressLine={false}
                />
                <span className="sx-create-course-name">{title}</span>
                <span className="sx-create-course-status" data-waiting={!draft.course || undefined}>
                  {!draft.course && <span className="sx-create-course-dot" aria-hidden="true" />}
                  {draftStatus(draft)}
                </span>
              </a>
              <button
                type="button"
                className="sx-create-delete sx-pressable"
                aria-label={`Delete ${title}`}
                onClick={() => {
                  const handle = store.remove(draft.id)
                  logInfo('create', 'create.draft_removed', `Removed ${title}.`, { id: draft.id })
                  setUndo({ id: draft.id, run: handle.undo })
                }}
              >
                Delete
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
