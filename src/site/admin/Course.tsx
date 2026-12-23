import { lazy, Suspense, useState } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import type { InspectAnswer } from './contract'
import { Key } from '../ui/key'
import { PageWait } from '../ui/loading'
import { pressLink, Section } from '../ui/page'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useRead } from './adminData'
import { useAdmin } from './AdminHost'
import { CourseMarks, Named, Out, RowShapes, Told } from './adminParts'
import { personPath } from './adminPath'
import { counted, onDay } from './adminWords'

const LessonPlayer = lazy(() => import('../create/aiWindow/LessonPlayer').then(mod => ({ default: mod.LessonPlayer })))

/** A course to look at: the real lessons, played here, and what to do about it. */
export function Course({ courseId }: { courseId: string }) {
  const answer = useRead('inspect_course', { courseId })
  const { go } = useAdmin()
  return (
    <>
      <Out to="/admin/courses" label="Courses" />
      <Told answer={answer} shape={<><span className="sx-shape adm-shape-head" /><RowShapes rows={4} /></>} wayOut={{ label: 'Go to Courses', onClick: () => go('/admin/courses') }}>
        {found => <Found {...found} />}
      </Told>
    </>
  )
}

function Found({ course, release }: InspectAnswer) {
  const { act, ask, go } = useAdmin()
  const { courseId } = course
  const maker = personPath(course.maker.personId)
  return (
    <>
      <header className="adm-who">
        <div className="adm-who-words">
          <h2><Named name={course.name} /></h2>
          <p className="adm-quiet">
            By <a href={maker} onClick={event => pressLink(event, () => go(maker))}>{course.maker.name ?? 'a maker with no name'}</a>
            {[course.subject, counted(course.learners, 'learner'), course.publishedAt && `release ${course.release}, ${onDay(course.publishedAt)}`].filter(Boolean).map(part => ` · ${part}`)}
          </p>
          <p className="adm-marks"><CourseMarks course={course} /></p>
        </div>
      </header>
      {course.status === 'taken_down' && <p className="adm-notice" role="note"><b>Taken down.</b> {course.takenDownReason}</p>}
      <div className="adm-doings">
        {course.waiting && <Key size="small" width="words" data-testid="admin-approve" onClick={() => void act('approve_course', { courseId }, 'Approved')}>Approve</Key>}
        {course.status === 'published' && (
          <Key size="small" width="words" tone="danger" data-testid="admin-take-down" onClick={() => ask({
            title: 'Take Down This Course', does: 'Take Down', name: 'take_down_course', input: { courseId }, said: 'Taken down', reason: true,
            body: 'It leaves Community. Its maker keeps it and is told why.',
          })}>Take Down</Key>
        )}
        {course.status === 'taken_down' && <Key size="small" width="words" onClick={() => void act('put_back_course', { courseId }, 'Back in Community')}>Put Back</Key>}
        {course.status === 'published' && <Key size="small" width="words" tone="quiet" onClick={() => go(`/community/course/${encodeURIComponent(courseId)}`)}>See in Community</Key>}
      </div>
      {release ? <Lessons key={release.number} release={release} /> : <p className="adm-quiet">This is a draft. Only its maker sees what is in it until they publish it.</p>}
    </>
  )
}

function Lessons({ release }: { release: NonNullable<InspectAnswer['release']> }) {
  const { lessons } = release.document
  const [at, setAt] = useState(0)
  const lesson = lessons[at]
  if (!lesson) return <p className="adm-quiet">This release has no lessons.</p>
  const on = lessons[at + 1] ? () => setAt(at + 1) : undefined
  return (
    <Section title="Try It">
      {release.note && <p className="adm-note"><b>What changed:</b> {release.note}</p>}
      {lessons.length > 1 && <CapsuleControl className="adm-fit" size="small" choices={lessons.map(({ name }, index) => ({ value: String(index), label: name }))} value={String(at)} onChange={next => setAt(Number(next))} ariaLabel="Lessons" />}
      <div className="adm-play">
        <Suspense fallback={<PageWait label="Loading the Lesson" />}>
          <LessonPlayer lessonId={String(at)} lessonName={lesson.name} pages={lesson.pages as unknown as PageDoc[]} lessonNumber={at + 1} lessons={lessons.length} onNextLesson={on} />
        </Suspense>
      </div>
    </Section>
  )
}
