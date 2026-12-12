import { m } from 'framer-motion'
import type { PageDoc } from '@syntax-platform/course'
import type { Draft } from '../contract'
import { aiChoice } from '../ai'
import { usePrefersReducedMotion } from '../useMedia'

// The course, as cards that land one by one. FLOW replaces this file with the real pages.
export function CourseFlow({
  draft,
  onAddToLibrary,
  onAskForChanges,
}: {
  draft: Draft
  onChange: (next: Draft) => void
  onAddToLibrary: () => void
  onAskForChanges: () => void
}) {
  const reduced = usePrefersReducedMotion()
  const course = draft.course
  if (!course) return null
  const pages = course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)
  const lessons = course.lessons.length
  const marked = Object.keys(draft.marks).length
  const choice = aiChoice(draft.ai)

  return (
    <div className="sx-create-screen" data-testid="create-course">
      <div className="sx-create-course-head">
        <div>
          <h1 className="sx-create-title">{course.name}</h1>
          <p className="sx-create-lead">
            {lessons === 1 ? '1 lesson' : `${lessons} lessons`}, {pages === 1 ? '1 page' : `${pages} pages`}
          </p>
        </div>
        <button type="button" className="sx-create-key" data-testid="create-add-library" onClick={onAddToLibrary}>
          {draft.libraryId ? 'Open in Your Library' : 'Add to My Library'}
        </button>
      </div>
      {marked > 0 && (
        <div className="sx-create-marks">
          <p>{marked === 1 ? '1 Page Marked' : `${marked} Pages Marked`}</p>
          <button type="button" className="sx-create-chip sx-pressable" onClick={onAskForChanges}>
            Ask {choice.label} to Change {marked === 1 ? 'It' : 'Them'}
          </button>
        </div>
      )}
      {course.lessons.map(lesson => (
        <section key={lesson.id} className="sx-create-lesson">
          <h2>{lesson.name}</h2>
          <div className="sx-create-cards">
            {lesson.pages.map((page, index) => (
              <m.article
                key={page.id}
                className={draft.marks[page.id] ? 'sx-create-card is-marked' : 'sx-create-card'}
                initial={reduced ? false : { opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduced ? { duration: 0 } : { delay: Math.min(index, 12) * 0.11, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <PageFace page={page} />
              </m.article>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function PageFace({ page }: { page: PageDoc }) {
  const input = page.input
  const record = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const title =
    typeof record.prompt === 'string'
      ? record.prompt
      : typeof record.title === 'string'
        ? record.title
        : 'A page'
  const choices = Array.isArray(record.choices)
    ? record.choices
        .map(choice =>
          choice && typeof choice === 'object' && typeof (choice as { label?: unknown }).label === 'string'
            ? (choice as { label: string }).label
            : '',
        )
        .filter(Boolean)
    : []
  const body = typeof record.body === 'string' ? record.body : ''
  return (
    <>
      <p>{title}</p>
      {body && title !== body && <span>{body}</span>}
      {choices.length > 0 && <span>{choices.join(' · ')}</span>}
    </>
  )
}
