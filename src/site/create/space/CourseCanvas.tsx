// A course in Create, played exactly as the chat card plays it, with its lessons beside it.
import { Component, useState, type ReactNode } from 'react'
import type { CourseDoc } from '@syntax-platform/course'
import { logError } from '../../core/log'
import { StateBlock } from '../../ui/state'
import { LessonPlayer } from '../aiWindow/LessonPlayer'

export function CourseCanvas({ courseId, version, doc, onOpen }: { courseId: string; version?: number; doc: CourseDoc; onOpen: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null)
  const at = Math.max(0, doc.lessons.findIndex(lesson => lesson.id === chosen))
  const lesson = doc.lessons[at]
  const next = doc.lessons[at + 1]
  if (!lesson) return null
  return (
    <div className="sx-space-play" data-testid="space-course-canvas">
      {doc.lessons.length > 1 ? (
        <ol className="sx-space-play-lessons" aria-label="Lessons">
          {doc.lessons.map((item, i) => (
            <li key={item.id}>
              <button type="button" aria-current={i === at ? 'true' : undefined} onClick={() => setChosen(item.id)}>
                <span>{i + 1}</span> {item.name}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <CanvasBoundary key={`${courseId}:${version}:${lesson.id}`} courseId={courseId}>
        <LessonPlayer
          lessonId={lesson.id} lessonName={lesson.name} pages={lesson.pages} lessonNumber={at + 1} lessons={doc.lessons.length}
          onNextLesson={next ? () => setChosen(next.id) : undefined}
          end={{ label: 'Open Course', press: onOpen }}
          endNote="Your answers here are not kept. Open the course to keep your progress."
        />
      </CanvasBoundary>
    </div>
  )
}

/** A page that cannot be drawn takes down only the lesson, never Create around it. */
class CanvasBoundary extends Component<{ courseId: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    logError('create', 'create.canvas_failed', 'Create could not draw this course.', { courseId: this.props.courseId, error: String(error) })
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <StateBlock
        compact
        title="This Course Could Not Be Drawn Here"
        description="One of its pages has a shape Create cannot show yet. Open it to play it, or change its words with Edit."
      />
    )
  }
}
