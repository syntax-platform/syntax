import { Check } from 'lucide-react'
import { CourseCover } from '../../components/CourseCover'
import type { SiteCourse } from '../../courses'
import type { CourseCoverHue } from '../../library/libraryModel'
import { Key } from '../../ui/key'
import { Row } from '../../ui/page'
import { workPath, workState, type WorkState } from './classWork'

const STATE_WORDS: Record<WorkState, string> = { start: 'Start', continue: 'Continue', done: 'Done' }

function LessonThumb({ courseId, course, hue }: { courseId: string; course: SiteCourse | undefined; hue: CourseCoverHue }) {
  return (
    <span className="sx-lesson-thumb" aria-hidden="true">
      <CourseCover
        // The row says its state in words, so the cover shows no progress of its own.
        course={{
          id: courseId,
          name: course?.name ?? '',
          completedLessons: 0,
          totalLessons: 0,
          hasOpenedLesson: false,
          hue: course?.cover.hue ?? hue,
          art: course?.cover.art ?? 'letter',
        }}
        showBadgeSlot={false}
        showProgressLine={false}
      />
    </span>
  )
}

export interface LessonRowProps {
  courseId: string
  lessonId?: string
  /** Missing when this device does not have the lesson yet. Opening it still works. */
  course: SiteCourse | undefined
  name?: string
  meta?: string | null
  /** The class's colour, for a lesson without its own. */
  hue: CourseCoverHue
  /** The one lesson on the screen to do next, with the raised key. */
  next?: boolean
  testId?: string
  onNavigate: (path: string) => void
}

/** A lesson a teacher set: its cover, its name and whether to start it, go on or look back. */
export function LessonRow({ courseId, lessonId, course, name, meta, hue, next = false, testId, onNavigate }: LessonRowProps) {
  const state = workState(course)
  const path = workPath(courseId, lessonId, course)
  const label = name ?? course?.name ?? 'Lesson'
  const open = () => onNavigate(path)
  return (
    <Row
      icon={<LessonThumb courseId={courseId} course={course} hue={hue} />}
      title={label}
      meta={meta}
      href={`#${path}`}
      onPress={open}
      testId={testId}
      end={
        next && state !== 'done' ? (
          <Key size="small" width="words" aria-label={`${STATE_WORDS[state]} ${label}`} data-testid="class-next-lesson" onClick={open}>
            {STATE_WORDS[state]}
          </Key>
        ) : (
          <span className="sx-lesson-state" data-state={state}>
            {state === 'done' && <Check size={16} strokeWidth={2.5} aria-hidden="true" />}
            {STATE_WORDS[state]}
          </span>
        )
      }
    />
  )
}
