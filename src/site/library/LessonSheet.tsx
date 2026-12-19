import { useState } from 'react'
import { Check } from 'lucide-react'
import { getNextLessonForCourse, type SiteCourse } from '../courses'
import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { Row } from '../ui/page'
import { readAiFeedback, saveAiFeedback, type AiFeedback } from './aiLessons'
import { DetailSheet } from './DetailSheet'
import { siteCourseToLibraryCourse } from './libraryData'
import { getCourseState } from './libraryModel'

const OPEN_WORDS = { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' } as const

export interface LessonSheetProps {
  course: SiteCourse
  open: boolean
  inLibrary: boolean
  madeWithAi?: boolean
  onClose: () => void
  onAdd?: (course: SiteCourse) => void
  /** Opens the step the learner is at. */
  onStart: (course: SiteCourse, lessonId: string) => void
  /** With these, a lesson made with AI can be sent back: changed in Create, or removed. */
  onChange?: (course: SiteCourse) => void
  onRemove?: (course: SiteCourse) => void
}

export function LessonSheet({ course, open, inLibrary, madeWithAi = false, onClose, onAdd, onStart, onChange, onRemove }: LessonSheetProps) {
  const reading = siteCourseToLibraryCourse(course)
  const standing = getCourseState(reading)
  const finished = new Set(course.progress.completedLessonIds)

  return (
    <DetailSheet
      open={open}
      onClose={onClose}
      name={course.name}
      cover={reading}
      maker={madeWithAi ? 'Made With AI' : `By ${course.author}`}
      official={course.author === 'Syntax'}
      about={course.quietLine}
      testId="library-lesson-sheet"
      inside={course.lessons.map((step, index) => (
        <Row
          key={step.id}
          icon={<span className="sx-detail-number">{index + 1}</span>}
          title={step.name}
          end={finished.has(step.id) ? <Check size={16} strokeWidth={2.4} role="img" aria-label="Finished" /> : undefined}
        />
      ))}
      actions={
        <>
          {madeWithAi && standing === 'not-started' && onChange && onRemove && (
            <NotWanted onChange={() => onChange(course)} onRemove={() => onRemove(course)} />
          )}
          {inLibrary ? (
            <Key size="small" width="full" data-testid="library-sheet-start" onClick={() => onStart(course, getNextLessonForCourse(course).lessonId)}>
              {OPEN_WORDS[standing]}
            </Key>
          ) : (
            <Key size="small" width="full" data-testid="library-sheet-add" onClick={() => onAdd?.(course)}>
              Add to Library
            </Key>
          )}
        </>
      }
    >
      {madeWithAi && standing === 'finished' && <WasItRight key={course.id} courseId={course.id} />}
    </DetailSheet>
  )
}

/** "Not What I Wanted" asks what to do about it before anything is lost. */
function NotWanted({ onChange, onRemove }: { onChange: () => void; onRemove: () => void }) {
  const [asked, setAsked] = useState(false)
  if (!asked) {
    return (
      <Button variant="quiet" data-testid="library-sheet-not-wanted" onClick={() => setAsked(true)}>
        Not What I Wanted
      </Button>
    )
  }
  return (
    <>
      <Button variant="quiet" data-testid="library-sheet-remove" onClick={onRemove}>
        Remove
      </Button>
      <Button variant="outline" data-testid="library-sheet-change" onClick={onChange}>
        Change in Create
      </Button>
    </>
  )
}

function WasItRight({ courseId }: { courseId: string }) {
  const [answer, setAnswer] = useState<AiFeedback | null>(() => readAiFeedback(courseId))
  const give = (next: AiFeedback) => {
    saveAiFeedback(courseId, next)
    setAnswer(next)
  }
  return (
    <div className="sx-detail-ask" role="status" data-testid="library-sheet-feedback">
      {answer ? (
        <span>Thanks for Telling Us</span>
      ) : (
        <>
          <span>Was This Lesson Right?</span>
          <Button size="compact" data-testid="library-feedback-yes" onClick={() => give('yes')}>Yes</Button>
          <Button size="compact" data-testid="library-feedback-no" onClick={() => give('no')}>No</Button>
        </>
      )}
    </div>
  )
}
