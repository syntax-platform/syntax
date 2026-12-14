import { useEffect, useMemo, useState, type ComponentType, type CSSProperties } from 'react'
import { coursePageHue } from '../components/courseColors'
import {
  installSiteExtension,
  markLeftLibrary,
  readInstalledExtensions,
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
import { CourseAbout, primaryWord, type AboutLook } from './CourseAbout'
import { LessonBoard } from './LessonBoard'
import { LessonMap } from './LessonMap'
import { LessonShelf } from './LessonShelf'
import { NextLesson } from './NextLesson'
import type { CourseLayout } from './courseLayout'
import type { LessonsProps, PrimaryAction } from './lessonParts'
import { lessonToFinishFirst, readCourse } from './courseReading'
import './coursePage.css'

export interface CoursePageProps {
  course: SiteCourse
  /** The learner's choice in Settings, "Course Page Layout". */
  layout: CourseLayout
  /** False for a course on the list that this device does not have yet. */
  owned: boolean
  /** True when the learner came back here from one of this course's lessons. */
  cameFromLesson: boolean
  finishedLesson?: boolean
  /** Called once the page has read `cameFromLesson`. */
  onSeen?: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string, action?: { label: string; onPress: () => void }) => void
}

const lessonPath = (courseId: string, lessonId: string) =>
  `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`

/** The course page: the panel with one button, and beside it the journey of lessons. */
/** Each layout, how its panel stands, and whether the one button stays in the panel (3.1, 3.2). */
const LAYOUTS: Record<CourseLayout, { Lessons: ComponentType<LessonsProps>; look: AboutLook; buttonInPanel: boolean }> = {
  map: { Lessons: LessonMap, look: 'panel', buttonInPanel: false },
  board: { Lessons: LessonBoard, look: 'panel', buttonInPanel: true },
  shelf: { Lessons: LessonShelf, look: 'head', buttonInPanel: false },
  next: { Lessons: NextLesson, look: 'short-head', buttonInPanel: false },
}

export function CoursePage({ course, layout, owned, cameFromLesson: cameFromLessonProp, finishedLesson, onSeen, onNavigate, onNotice }: CoursePageProps) {
  const [removeOpen, setRemoveOpen] = useState(false)
  // Read once: the wrapper forgets it after the first look.
  const [cameFromLesson] = useState(cameFromLessonProp)
  const [arriving] = useState(finishedLesson)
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

  // The page starts at the top, whatever the page before it scrolled to. Back from a lesson in a
  // course longer than the screen, the current lesson is centred instead (3.2, Scroll).
  useEffect(() => {
    const current = cameFromLesson ? document.querySelector<HTMLElement>('[data-testid="page-course"] :is([aria-current="step"], .is-earned)') : null
    if (current && document.documentElement.scrollHeight > window.innerHeight) {
      current.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior })
      return
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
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
    const first = lessonToFinishFirst(course, lesson.id)
    if (first) {
      logInfo('course', 'course.lesson_locked', `Lesson "${lesson.name}" opens after lesson ${first.number}.`, { courseId: course.id, lessonId })
      onNotice?.(`Finish Lesson ${first.number} and this one opens`)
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

  const handleToggleEnabled = (nextEnabled: boolean) => {
    setSiteExtensionEnabled(course.id, nextEnabled)
    logInfo(
      'extensions',
      nextEnabled ? 'extensions.turned_on' : 'extensions.turned_off',
      `${course.name} turned ${nextEnabled ? 'on' : 'off'}.`,
      { kind: 'course', source: 'course-page' },
      { id: course.id },
    )
    onNotice?.(nextEnabled ? `${course.name} is on` : `${course.name} is off`)
  }

  const handleJumpToCurrent = () => {
    const current = document.querySelector<HTMLElement>(
      '[data-testid="page-course"] :is([aria-current="step"], .is-earned)',
    )
    if (!current) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    current.scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: reduced ? ('instant' as ScrollBehavior) : 'smooth',
    })
    current.focus({ preventScroll: true })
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

  const handleCard = () => {
    if (reading.standing === 'finished') {
      logInfo('course', 'course.card_opened', `Opened the card for ${course.name}.`, { courseId: course.id, source: 'course-card' })
      onNavigate('/library')
      return
    }
    logInfo('course', 'course.card_locked', `The card for ${course.name} is not earned yet.`, { courseId: course.id })
    onNotice?.(reading.facts.lessons === 1 ? 'Finish the lesson to earn this card' : `Finish all ${reading.facts.lessons} lessons to earn this card`)
  }

  const word = primaryWord(reading)
  const nextName = reading.next ? reading.lessons.find(item => item.id === reading.next?.lessonId)?.name : undefined
  const primary: PrimaryAction | null = word
    ? {
        word,
        href: reading.next ? `#${lessonPath(course.id, reading.next.lessonId)}` : null,
        label: nextName ? `${word}, ${nextName}` : word,
        onPress: handlePrimary,
      }
    : null
  // A turned-off course keeps its lessons closed until it is turned on, so its button is in the panel.
  const showLessons = reading.lessons.length > 0 && reading.standing !== 'turned-off'
  const canToggleEnabled = owned && readInstalledExtensions().some(record => record.id === course.id)
  const { Lessons, look, buttonInPanel } = LAYOUTS[layout]

  const style = {
    '--course-l': hue.light,
    '--course-d': hue.dark,
  } as CSSProperties

  return (
    <div
      className={`sx-cp is-${layout} sx-lib-hue-${course.cover.hue}`}
      style={style}
      data-testid="page-course"
      data-layout={layout}
      data-arriving={arriving || undefined}
      data-standing={reading.standing}
    >
      <CourseAbout
        courseId={course.id}
        name={course.name}
        description={course.quietLine.trim()}
        cover={cover}
        reading={reading}
        owned={owned}
        enabled={course.enabled}
        canToggleEnabled={canToggleEnabled}
        look={showLessons ? look : 'panel'}
        primary={buttonInPanel || !showLessons ? primary : null}
        onJumpToCurrent={handleJumpToCurrent}
        onAgain={() => {
          const first = reading.lessons[0]
          if (first) openLesson(first.id, 'course-again')
        }}
        onBackToLibrary={() => onNavigate('/library')}
        onAddToLibrary={handleAddToLibrary}
        onToggleEnabled={handleToggleEnabled}
        onRemove={() => setRemoveOpen(true)}
      />
      {showLessons && (
        <Lessons
          courseId={course.id}
          courseName={course.name}
          reading={reading}
          primary={buttonInPanel ? null : primary}
          hrefOf={id => `#${lessonPath(course.id, id)}`}
          onOpen={id => openLesson(id, 'course-journey')}
          onCard={handleCard}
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
