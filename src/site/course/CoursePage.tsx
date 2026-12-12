import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { coursePageHue } from '../components/courseColors'
import {
  installSiteExtension,
  markLeftLibrary,
  recordCourseProgressOpened,
  removeSiteExtension,
  setSiteExtensionEnabled,
  areSamplesEnabled,
  type SiteCourse,
} from '../courses'
import { logInfo, logWarn } from '../core/log'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { ConfirmDialog } from '../ui/dialog'
import { markHasHadCourse } from '../welcome/welcomeRule'
import { CourseAbout } from './CourseAbout'
import { Journey } from './Journey'
import { readCourse } from './courseReading'
import './coursePage.css'

export interface CoursePageProps {
  course: SiteCourse
  /** False for a course on the list that this device does not have yet. */
  owned: boolean
  /** True when the learner came back here from one of this course's lessons. */
  cameFromLesson: boolean
  /** Called once the page has read `cameFromLesson`. */
  onSeen?: () => void
  showSema: boolean
  onNavigate: (path: string) => void
  onNotice?: (message: string, action?: { label: string; onPress: () => void }) => void
}

const lessonPath = (courseId: string, lessonId: string) =>
  `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`

/** The course page: the panel with one button, and beside it the journey of lessons. */
export function CoursePage({ course, owned, cameFromLesson: cameFromLessonProp, onSeen, showSema, onNavigate, onNotice }: CoursePageProps) {
  const [removeOpen, setRemoveOpen] = useState(false)
  const [cameFromLesson] = useState(cameFromLessonProp)
  useEffect(() => {
    onSeen?.()
  }, [onSeen])
  const reading = useMemo(() => readCourse(course, { owned }), [course, owned])
  const cover = useMemo(() => siteCourseToLibraryCourse(course), [course])
  const hue = coursePageHue(course.cover.hue)

  useEffect(() => {
    if (reading.standing !== 'no-lessons') return
    logWarn('course', 'course.no_lessons', `${course.name} has no lessons yet.`, { courseId: course.id })
  }, [reading.standing, course.id, course.name])

  // The page starts at the top, whatever the page before it scrolled to.
  useEffect(() => {
    if (!cameFromLesson) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [course.id, cameFromLesson])

  const addToDevice = (source: 'course-lead' | 'course-menu'): boolean => {
    const result = installSiteExtension({
      id: course.id,
      kind: 'course',
      name: course.name,
      subject: course.subject,
      author: course.author,
      quietLine: course.quietLine,
      cover: course.cover,
      lessons: course.lessons,
      doc: course.doc,
      source: course.isSample ? 'sample' : 'device',
      isSample: course.isSample,
    })
    if (!result.ok) {
      logWarn('add', 'add.install_failed', `Could not add ${course.name}.`, { id: course.id, error: result.error, source })
      onNotice?.(`${course.name} didn't add. Try again`)
      return false
    }
    markHasHadCourse()
    logInfo('add', 'add.item_added', `Added ${course.name}.`, { id: course.id, kind: 'course', source })
    return true
  }

  const openLesson = (lessonId: string, source: 'course-journey' | 'course-primary' | 'course-again') => {
    const lesson = course.lessons.find(item => item.id === lessonId)
    if (!lesson) {
      logWarn('course', 'course.lesson_missing', `A lesson on ${course.name} could not be found.`, { courseId: course.id, lessonId })
      onNotice?.("That lesson couldn't open. Try another")
      return
    }
    if (!owned && !addToDevice('course-lead')) return
    recordCourseProgressOpened(course.id, lesson.id)
    logInfo('course', 'course.lesson_opened', `Opened lesson "${lesson.name}".`, {
      courseId: course.id,
      lessonId: lesson.id,
      lessonName: lesson.name,
      source: owned ? source : 'course-add-and-start',
    })
    onNavigate(lessonPath(course.id, lesson.id))
  }

  const handlePrimary = () => {
    switch (reading.standing) {
      case 'not-added':
      case 'not-started':
      case 'part-way':
        if (reading.next) openLesson(reading.next.lessonId, 'course-primary')
        return
      case 'finished':
        logInfo('course', 'course.card_opened', `Opened the card for ${course.name}.`, { courseId: course.id })
        onNavigate('/library')
        return
      case 'turned-off':
        setSiteExtensionEnabled(course.id, true)
        logInfo('extensions', 'extensions.turned_on', `${course.name} turned on.`, { kind: 'course', source: 'course-page' }, { id: course.id })
        onNotice?.(`${course.name} is on`)
        return
      case 'no-lessons':
        return
    }
  }

  const handleAddToLibrary = () => {
    if (!addToDevice('course-menu')) return
    const first = reading.next ?? (reading.lessons[0] ? { lessonId: reading.lessons[0].id } : null)
    onNotice?.(
      `${course.name} added`,
      first ? { label: 'Start', onPress: () => openLesson(first.lessonId, 'course-primary') } : undefined,
    )
  }

  const handleConfirmRemove = () => {
    setRemoveOpen(false)
    markLeftLibrary(course.id)
    removeSiteExtension(course.id)
    logInfo('library', 'library.course_removed', `Removed ${course.name} from the Library.`, { courseId: course.id })
    onNotice?.(`${course.name} removed`)
    // A sample stays on its page, ready to add again. A course from a file does not.
    if (!(course.isSample && areSamplesEnabled())) onNavigate('/library')
  }

  const style = {
    '--course-l': hue.light,
    '--course-d': hue.dark,
  } as CSSProperties

  return (
    <div
      className={`sx-cp sx-lib-hue-${course.cover.hue}`}
      style={style}
      data-testid="page-course"
      data-standing={reading.standing}
    >
      <CourseAbout
        courseId={course.id}
        name={course.name}
        description={course.quietLine.trim()}
        cover={cover}
        reading={reading}
        owned={owned}
        onPrimary={handlePrimary}
        onAgain={() => {
          const first = reading.lessons[0]
          if (first) openLesson(first.id, 'course-again')
        }}
        onBackToLibrary={() => onNavigate('/library')}
        onAddToLibrary={handleAddToLibrary}
        onRemove={() => setRemoveOpen(true)}
      />
      {reading.lessons.length > 0 && (
        <Journey
          courseId={course.id}
          lessons={reading.lessons}
          standing={reading.standing}
          hrefOf={id => `#${lessonPath(course.id, id)}`}
          onOpen={id => openLesson(id, 'course-journey')}
          onCard={() => {
            logInfo('course', 'course.card_opened', `Opened the card for ${course.name}.`, { courseId: course.id, source: 'journey' })
            onNavigate('/library')
          }}
          centreCurrent={cameFromLesson && reading.standing === 'part-way'}
          showSema={showSema}
        />
      )}
      <ConfirmDialog
        open={removeOpen}
        title={`Remove ${course.name}?`}
        body="Removing keeps your progress. You can add it again later."
        confirmLabel="Remove"
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveOpen(false)}
        testId="course-remove-dialog"
      />
    </div>
  )
}
