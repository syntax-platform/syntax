import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal, X } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import {
  areSamplesEnabled,
  getNextLessonForCourse,
  getSiteCourses,
  installSiteExtension,
  markCourseLessonFinished,
  markLeftLibrary,
  recordCourseProgressOpened,
  removeSiteExtension,
  setSiteExtensionEnabled,
  type SiteCourse,
} from '../courses'
import { DEFAULT_COURSE_ORIGIN, type CourseOrigin } from '../frame/routeState'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo, logWarn } from '../log'
import { Button } from '../ui/action'
import { ConfirmDialog } from '../ui/dialog'
import { CourseCard } from '../ui/card/CourseCard'
import { Island } from '../ui/island'
import { MenuItem, MenuPanel } from '../ui/menu'
import { StateBlock } from '../ui/state'
import { markHasHadCourse } from '../welcome/welcomeRule'
import { LessonAsk } from '../lesson/LessonAsk'
import { LessonMotion } from '../lesson/LessonMotion'
import { NotHerePage } from './Placeholders'
import './courseRemake.css'

export interface CourseNoticeAction {
  label: string
  onPress: () => void
}

export interface CourseRemakePageProps {
  courseId: string
  lessonId: string | null
  course: SiteCourse | null
  origin?: CourseOrigin
  openedLessonFromCourse?: boolean
  /** True for a course on the list that this device does not have yet (map journey 3). */
  isAvailableToAdd?: boolean
  onGoBack?: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string, action?: CourseNoticeAction) => void
  /** Read only by the route's loading screen; Sema no longer stands on the Course or Lesson page (UI-FINAL SM1, 2026-12-08). */
  showSema?: boolean
  /** The lesson's top row can turn sounds off. Settings cannot be reached from inside a lesson. */
  soundOn?: boolean
  onSoundChange?: (next: boolean) => void
}

/** The four marks of a lesson in a list (map 8 "On a lesson in a list"). */
export type LessonMarkState = 'finished' | 'in-progress' | 'next' | 'not-started'

const SOUND_CHOICES: readonly CapsuleChoice<'on' | 'off'>[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
]

const LESSON_MARK_SPOKEN: Record<LessonMarkState, string> = {
  finished: 'Finished',
  'in-progress': 'In progress',
  next: 'Next',
  'not-started': 'Not started',
}

/** A lesson is one page until the player has more. The list says so on the one in progress. */
const LESSON_PAGE_WORDS = 'Page 1 of 1'

/** The course's subject and who made it. They stay off the card and off the lead. */
export function courseMadeLine(course: Pick<SiteCourse, 'subject' | 'author'>): string {
  const author = course.author.trim() || 'Syntax'
  const by = `by ${author}`
  const subject = course.subject?.trim() ?? ''
  return subject ? `${subject}, ${by}` : by
}

/**
 * Works out each lesson's mark. Finished lessons get a tick; the lesson the person
 * stopped in (opened, not finished) is in progress; the first unfinished lesson is next
 * unless it is the one in progress; everything else is not started. A course the person
 * does not have yet has no next lesson.
 */
export function getLessonMarks(
  course: SiteCourse,
  options: { owned: boolean },
): Map<string, LessonMarkState> {
  const marks = new Map<string, LessonMarkState>()
  const completed = new Set(course.progress.completedLessonIds)
  const lastOpened = course.progress.lastOpenedLessonId
  const inProgressId = lastOpened && !completed.has(lastOpened) ? lastOpened : null
  const firstUnfinished = course.lessons.find(item => !completed.has(item.id))?.id ?? null
  const nextId = options.owned && firstUnfinished !== inProgressId ? firstUnfinished : null
  for (const lesson of course.lessons) {
    if (completed.has(lesson.id)) marks.set(lesson.id, 'finished')
    else if (lesson.id === inProgressId) marks.set(lesson.id, 'in-progress')
    else if (lesson.id === nextId) marks.set(lesson.id, 'next')
    else marks.set(lesson.id, 'not-started')
  }
  return marks
}

function LessonMark({ state }: { state: LessonMarkState }) {
  return (
    <span className={`sx-lesson-mark is-${state}`} aria-hidden="true" data-mark={state}>
      <svg width="22" height="22" viewBox="0 0 22 22">
        {state === 'finished' && (
          <>
            <circle cx="11" cy="11" r="10" className="sx-lesson-mark-fill" />
            <path
              d="m6.5 11.4 3 3 6-6.4"
              fill="none"
              className="sx-lesson-mark-tick"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {state === 'in-progress' && (
          <>
            <circle cx="11" cy="11" r="9.25" fill="none" className="sx-lesson-mark-line" strokeWidth="1.5" />
            <path d="M11 3.5a7.5 7.5 0 0 1 0 15z" className="sx-lesson-mark-fill" />
          </>
        )}
        {state === 'next' && (
          <circle cx="11" cy="11" r="8.75" fill="none" className="sx-lesson-mark-ring" strokeWidth="2.5" />
        )}
        {state === 'not-started' && (
          <circle cx="11" cy="11" r="9.25" fill="none" className="sx-lesson-mark-line" strokeWidth="1.5" />
        )}
      </svg>
    </span>
  )
}

function isModifiedClick(event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
}

function LessonFinished({
  course,
  courseName,
  finishedLine,
  cover,
  onReview,
  onOpenCourse,
}: {
  course: SiteCourse
  courseName: string
  finishedLine: string
  cover: ReactNode
  onReview: () => void
  onOpenCourse: (path: string) => void
}) {
  const offer = oneCourseToTry(course.id)
  const offerPath = offer ? `/course/${encodeURIComponent(offer.course.id)}` : null
  return (
    <>
      {cover}
      <div className="sx-remake-copy">
        <p className="sx-remake-kicker">{courseName}</p>
        <h1 className="sx-remake-title">{courseName}</h1>
        <p className="sx-remake-notice" data-testid="lesson-course-finished">
          {finishedLine}
        </p>
        <div className="sx-remake-actions">
          <Button variant="primary" data-testid="lesson-review" onClick={onReview}>
            Review
          </Button>
        </div>
      </div>
      {offer && offerPath ? (
        <div className="sx-remake-try" data-testid="lesson-try-next">
          <h2 className="sx-remake-lessons-heading">Try next</h2>
          <CourseCard
            course={siteCourseToLibraryCourse(offer.course)}
            href={`#${offerPath}`}
            showProgressLine={false}
            showBadgeSlot={false}
            ariaLabel={
              offer.inLibrary ? offer.course.name : `${offer.course.name}. Not in your Library yet.`
            }
            testId="lesson-try-next-course"
            onClick={event => {
              if (isModifiedClick(event)) return
              event.preventDefault()
              onOpenCourse(offerPath)
            }}
          />
        </div>
      ) : null}
    </>
  )
}

/** One other course to offer at the end of a course. A course already on this device comes first. */
function oneCourseToTry(currentId: string): { course: SiteCourse; inLibrary: boolean } | null {
  const { courses, available } = getSiteCourses()
  const owned = courses.find(item => item.id !== currentId)
  if (owned) return { course: owned, inLibrary: true }
  const other = available.find(item => item.id !== currentId)
  if (other) return { course: other, inLibrary: false }
  return null
}

export function CourseRemakePage({
  courseId,
  lessonId,
  course,
  origin = DEFAULT_COURSE_ORIGIN,
  openedLessonFromCourse = false,
  isAvailableToAdd = false,
  onGoBack,
  onNavigate,
  onNotice,
  soundOn = true,
  onSoundChange,
}: CourseRemakePageProps) {
  const matchedLesson = lessonId
    ? course?.lessons.find(item => item.id === lessonId) ?? null
    : null
  const isLessonView = Boolean(lessonId)
  const isUnknownLesson = Boolean(course && lessonId && !matchedLesson)
  const coursePath = `/course/${encodeURIComponent(courseId)}`
  const [moreOpen, setMoreOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [finishedHere, setFinishedHere] = useState(false)
  const [pageDone, setPageDone] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const moreMenuId = useId()

  useEffect(() => {
    setFinishedHere(false)
    setPageDone(Boolean(lessonId && course?.progress.completedLessonIds.includes(lessonId)))
    // Only when the lesson changes. A later render of the same lesson must not empty a bar that just filled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, lessonId])

  useEffect(() => {
    if (!isUnknownLesson || !course || !lessonId) return
    logWarn(
      'navigation',
      'navigation.lesson_not_found',
      `Lesson "${lessonId}" was not found in course "${course.name}".`,
      { courseId: course.id, lessonId },
    )
  }, [isUnknownLesson, course, lessonId])

  // C51: unknown course URL renders the shared not-found state rather than a fabricated course title.
  if (!course) {
    return (
      <NotHerePage
        path={lessonId ? `${coursePath}/lesson/${encodeURIComponent(lessonId)}` : coursePath}
        onNavigate={onNavigate}
      />
    )
  }

  // C51: unknown lesson inside a known course offers a single Back to course recovery.
  if (isUnknownLesson) {
    return (
      <section className="sx-remake-page" data-testid="page-lesson-not-found">
        <StateBlock
          art="not-found"
          title="That lesson isn't in this course."
          description="It may have moved, or the link may be wrong."
          primaryAction={{
            label: 'Back to course',
            onClick: () => onNavigate(coursePath),
            variant: 'primary',
            testId: 'lesson-not-found-back',
          }}
          role="status"
        />
      </section>
    )
  }

  const courseName = course.name
  const lessonName = matchedLesson?.name ?? null
  const coverCourse: CourseCoverCourse = siteCourseToLibraryCourse(course)
  const owned = !isAvailableToAdd

  const doneCount = course.lessons.filter(item =>
    course.progress.completedLessonIds.includes(item.id),
  ).length
  const totalCount = course.lessons.length
  const nextLesson = totalCount > 0 ? getNextLessonForCourse(course) : null
  const firstLesson = course.lessons[0] ?? null
  const leadLesson = owned
    ? nextLesson
    : firstLesson
      ? { lessonId: firstLesson.id, lessonTitle: firstLesson.name, lessonNumber: 1 }
      : null
  const leadLessonPath = leadLesson
    ? `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(leadLesson.lessonId)}`
    : null
  const leadWord = !owned
    ? 'Add and start'
    : doneCount >= totalCount && totalCount > 0
      ? 'Review'
      : doneCount > 0 || course.progress.lastOpenedLessonId !== null
        ? 'Continue'
        : 'Start'

  // Map 7: counts carry their words, and a single short line has no full stop.
  const lessonsWord = (n: number) => `${n} ${n === 1 ? 'lesson' : 'lessons'}`
  const courseProgressLine =
    totalCount === 0
      ? ''
      : !owned || doneCount === 0
        ? lessonsWord(totalCount)
        : doneCount >= totalCount
          ? `All ${lessonsWord(totalCount)} finished`
          : `${doneCount} of ${lessonsWord(totalCount)} finished`

  const handleLessonPassed = () => {
    if (!lessonId) return
    markCourseLessonFinished(course.id, lessonId, course.lessons.length)
    const completed = new Set(course.progress.completedLessonIds)
    completed.add(lessonId)
    const next = course.lessons.find(item => !completed.has(item.id))
    const target = next
      ? `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(next.id)}`
      : coursePath
    logInfo('navigation', 'navigation.lesson_continued', `Finished lesson "${lessonName ?? lessonId}".`, {
      courseId,
      lessonId,
      targetPath: target,
    })
    if (!next) {
      setPageDone(true)
      setFinishedHere(true)
      return
    }
    onNavigate(target)
  }

  const handleCloseLesson = () => {
    const target = openedLessonFromCourse ? coursePath : origin.path
    logInfo('navigation', 'navigation.lesson_closed', `Closed lesson "${lessonName ?? lessonId}".`, {
      courseId,
      ...(lessonId ? { lessonId } : {}),
      targetPath: target,
      usedHistory: !openedLessonFromCourse && origin.fromHistory,
    })
    if (openedLessonFromCourse) {
      onNavigate(coursePath)
      return
    }
    if (onGoBack) {
      onGoBack()
      return
    }
    onNavigate(origin.path)
  }

  const addCourseToDevice = (source: 'course-lead' | 'course-menu'): boolean => {
    const result = installSiteExtension({
      id: course.id,
      kind: 'course',
      name: course.name,
      subject: course.subject,
      author: course.author,
      quietLine: course.quietLine,
      cover: course.cover,
      lessons: course.lessons,
      source: course.isSample ? 'sample' : 'device',
      isSample: course.isSample,
    })
    if (!result.ok) {
      logWarn('add', 'add.install_failed', `Could not add ${course.name}.`, {
        id: course.id,
        error: result.error,
        source,
      })
      onNotice?.(`${course.name} didn't add. Try again`)
      return false
    }
    markHasHadCourse()
    logInfo('add', 'add.item_added', `Added ${course.name}.`, {
      id: course.id,
      kind: 'course',
      source,
    })
    return true
  }

  const handleOpenLead = () => {
    if (!leadLesson || !leadLessonPath) return
    if (!owned) {
      // No notice here: the lesson takes the whole screen, so nothing would show it.
      if (!addCourseToDevice('course-lead')) return
    }
    recordCourseProgressOpened(course.id, leadLesson.lessonId)
    logInfo('course', 'course.lesson_opened', `Opened lesson "${leadLesson.lessonTitle}".`, {
      courseId: course.id,
      lessonId: leadLesson.lessonId,
      lessonName: leadLesson.lessonTitle,
      source: owned ? 'course-primary' : 'course-add-and-start',
    })
    onNavigate(leadLessonPath)
  }

  const handleConfirmRemove = () => {
    setRemoveOpen(false)
    markLeftLibrary(course.id)
    removeSiteExtension(course.id)
    logInfo('library', 'library.course_removed', `Removed ${course.name} from the Library.`, {
      courseId: course.id,
    })
    onNotice?.(`${course.name} removed`)
    // A sample stays on its page, ready to add again. A course from a file does not.
    if (!(course.isSample && areSamplesEnabled())) onNavigate('/library')
  }

  const handleAddToLibrary = () => {
    setMoreOpen(false)
    if (!addCourseToDevice('course-menu')) return
    const startPath = leadLessonPath
    onNotice?.(
      `${course.name} added`,
      startPath
        ? {
            label: 'Start',
            onPress: () => {
              if (leadLesson) recordCourseProgressOpened(course.id, leadLesson.lessonId)
              onNavigate(startPath)
            },
          }
        : undefined,
    )
  }

  const isTurnedOff = owned && !course.enabled

  const handleTurnOn = () => {
    setSiteExtensionEnabled(course.id, true)
    logInfo(
      'extensions',
      'extensions.turned_on',
      `${course.name} turned on.`,
      { kind: 'course', source: 'course-page' },
      { id: course.id },
    )
    onNotice?.(`${course.name} is on`)
  }

  const cover = (
    <div className="sx-remake-cover" aria-hidden="true">
      <CourseCover course={coverCourse} size="lead" showBadgeSlot={false} showProgressLine={false} />
    </div>
  )

  if (isTurnedOff && !isLessonView) {
    return (
      <section className="sx-remake-page" data-testid="course-turned-off">
        <Island as="div" className="sx-remake-stage">
          {cover}
          <div className="sx-remake-copy">
            <p className="sx-remake-kicker">Turned off</p>
            <h1 className="sx-remake-title">{courseName}</h1>
            <p className="sx-remake-course-facts" data-testid="course-subject-author">
              {courseMadeLine(course)}
            </p>
            <p className="sx-remake-notice">
              This course is turned off. Turn it back on to open its lessons. Your progress is still saved.
            </p>
            <div className="sx-remake-actions">
              <Button variant="primary" data-testid="course-turn-on" onClick={handleTurnOn}>
                Turn on
              </Button>
              <a
                href="#/settings/extensions"
                className="sx-action-btn is-outline sx-pressable"
                onClick={event => {
                  if (isModifiedClick(event)) return
                  event.preventDefault()
                  onNavigate('/settings/extensions')
                }}
              >
                Extensions
              </a>
            </div>
          </div>
        </Island>
      </section>
    )
  }

  if (isLessonView) {
    return (
      <section className="sx-remake-page sx-remake-fullscreen" data-testid="page-lesson-remake">
        {/* Map 5: a lesson's way out is a Close at the left of its top row. */}
        <div className="sx-remake-back-row">
          <a
            href={`#${openedLessonFromCourse ? coursePath : origin.path}`}
            className="sx-remake-close sx-pressable"
            aria-label="Close"
            title="Close"
            data-testid="remake-back-course"
            onClick={event => {
              if (isModifiedClick(event)) return
              event.preventDefault()
              handleCloseLesson()
            }}
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </a>
          <div
            className="sx-remake-page-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={1}
            aria-valuenow={pageDone ? 1 : 0}
            aria-valuetext="Page 1 of 1"
            data-testid="lesson-page-bar"
            data-done={pageDone ? 'true' : 'false'}
          >
            <span className="sx-remake-page-bar-fill" />
          </div>
          <CapsuleControl
            choices={SOUND_CHOICES}
            value={soundOn ? 'on' : 'off'}
            onChange={next => onSoundChange?.(next === 'on')}
            ariaLabel="Sounds"
            size="small"
            testId="lesson-sounds"
          />
        </div>

        <Island as="div" className="sx-remake-stage">
          {finishedHere ? (
            <LessonFinished
              course={course}
              courseName={courseName}
              finishedLine={`All ${lessonsWord(totalCount)} finished`}
              cover={cover}
              onReview={() => onNavigate(coursePath)}
              onOpenCourse={path => onNavigate(path)}
            />
          ) : (
            <>
              {cover}
              <div className="sx-remake-copy">
                <p className="sx-remake-kicker">{courseName}</p>
                <h1 className="sx-remake-title">{lessonName ?? courseName}</h1>
                {course.id === 'sample-curves-and-motion' ? <LessonMotion lessonId={lessonId} /> : null}
                <LessonAsk
                  key={lessonId ?? 'lesson'}
                  lessonId={lessonId}
                  lessonName={lessonName ?? courseName}
                  onPassed={() => setPageDone(true)}
                  onContinue={handleLessonPassed}
                />
              </div>
            </>
          )}
        </Island>
      </section>
    )
  }

  const marks = getLessonMarks(course, { owned })
  // Map 8, the lead: the lesson's name, then the course and its place, then one word.
  const placeLine =
    leadLesson && totalCount > 0
      ? `${courseName}, lesson ${leadLesson.lessonNumber} of ${totalCount}`
      : ''
  const leadLabel = leadLesson ? `${leadWord}, ${leadLesson.lessonTitle}. ${placeLine}` : undefined

  return (
    <section className="sx-remake-page" data-testid="page-course-remake">
      <Island
        as="div"
        className="sx-remake-lead-tab"
        interactive={Boolean(leadLessonPath)}
        flush={Boolean(leadLessonPath)}
      >
        {/* Rule 3, map 8 "Lead": the whole lead is one control; the filled word is its label. */}
        {leadLessonPath ? (
          <a
            href={`#${leadLessonPath}`}
            className="sx-remake-stage sx-remake-lead"
            aria-label={leadLabel}
            data-testid="course-primary-action"
            data-lead-word={leadWord}
            onClick={event => {
              if (isModifiedClick(event)) return
              event.preventDefault()
              handleOpenLead()
            }}
          >
            {cover}
            <div className="sx-remake-copy">
              <h1 className="sx-remake-title">{leadLesson ? leadLesson.lessonTitle : courseName}</h1>
              {placeLine ? (
                <p className="sx-remake-notice" data-testid="course-progress-line">
                  {placeLine}
                </p>
              ) : null}
              <span className="sx-action-btn is-primary sx-remake-lead-word" aria-hidden="true">
                {leadWord}
              </span>
            </div>
          </a>
        ) : (
          <div className="sx-remake-stage">
            {cover}
            <div className="sx-remake-copy">
              <h1 className="sx-remake-title">{courseName}</h1>
              {courseProgressLine && (
                <p className="sx-remake-notice" data-testid="course-progress-line">
                  {courseProgressLine}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="sx-remake-more">
          <button
            ref={moreRef}
            type="button"
            className="sx-remake-more-btn sx-pressable"
            aria-label="More"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-controls={moreOpen ? moreMenuId : undefined}
            data-testid="course-more"
            onClick={() => setMoreOpen(open => !open)}
          >
            <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <MenuPanel
            open={moreOpen}
            onClose={restoreFocus => {
              setMoreOpen(false)
              if (restoreFocus) requestAnimationFrame(() => moreRef.current?.focus())
            }}
            id={moreMenuId}
            ariaLabel={`${courseName} menu`}
            align="end"
            anchorRef={moreRef}
            testId="course-more-menu"
          >
            {owned ? (
              <MenuItem
                onSelect={() => {
                  setMoreOpen(false)
                  setRemoveOpen(true)
                }}
                testId="course-remove-from-library"
              >
                Remove from Library
              </MenuItem>
            ) : (
              <MenuItem onSelect={handleAddToLibrary} testId="course-add-to-library">
                Add to Library
              </MenuItem>
            )}
          </MenuPanel>
        </div>
      </Island>

      <ConfirmDialog
        open={removeOpen}
        title={`Remove ${courseName}?`}
        body="Removing keeps your progress. You can add it again later."
        confirmLabel="Remove"
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveOpen(false)}
        testId="course-remove-dialog"
      />

      <div className="sx-remake-lessons">
        <p className="sx-remake-course-facts" data-testid="course-subject-author">
          {courseMadeLine(course)}
        </p>
        {course.lessons.length > 0 && (
          <>
            <h2 className="sx-remake-lessons-heading">Lessons in this course</h2>
            <ol className="sx-remake-lessons-list" data-testid="course-lesson-list">
              {course.lessons.map(lesson => {
                const lessonPath = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(lesson.id)}`
                const mark = marks.get(lesson.id) ?? 'not-started'
                return (
                  <li key={lesson.id} data-mark={mark}>
                    <a
                      href={`#${lessonPath}`}
                      className="sx-remake-lesson-link"
                      data-testid={`course-lesson-${lesson.id}`}
                      onClick={event => {
                        if (isModifiedClick(event)) return
                        event.preventDefault()
                        recordCourseProgressOpened(course.id, lesson.id)
                        logInfo('course', 'course.lesson_opened', `Opened lesson "${lesson.name}".`, {
                          courseId: course.id,
                          lessonId: lesson.id,
                          lessonName: lesson.name,
                          source: 'course-page',
                        })
                        onNavigate(lessonPath)
                      }}
                    >
                      <LessonMark state={mark} />
                      <span className="sx-remake-lesson-name">{lesson.name}</span>
                      {mark === 'in-progress' ? (
                        <span className="sx-remake-lesson-page">{LESSON_PAGE_WORDS}</span>
                      ) : null}
                      <span className="sx-remake-sr">, {LESSON_MARK_SPOKEN[mark]}</span>
                    </a>
                  </li>
                )
              })}
            </ol>
          </>
        )}
      </div>
    </section>
  )
}
