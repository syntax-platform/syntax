import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Menu as MenuIcon, MoreHorizontal, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { CourseCover, type CourseCoverCourse } from '../components/CourseCover'
import {
  areSamplesEnabled,
  getNextLessonForCourse,
  installSiteExtension,
  markCourseLessonFinished,
  markLeftLibrary,
  recordCourseProgressOpened,
  removeSiteExtension,
  setSiteExtensionEnabled,
  type SiteCourse,
} from '../courses'
import { LessonMotion } from '../lesson/LessonMotion'
import '../lesson/lessonShell.css'
import { Sema } from '../sema/Sema'
import { EMPTY_ANSWER, judgeFor, renderPage, type PageAnswer, type PageDriver } from '../course/pages'
import { groupIntoLevels, LESSONS_PER_LEVEL, LevelPath, type PathLessonState } from '../course/LevelPath'
import '../course/coursePath.css'
import { DEFAULT_COURSE_ORIGIN, type CourseOrigin } from '../frame/routeState'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo, logWarn } from '../core/log'
import { Button } from '../ui/action'
import { ConfirmDialog } from '../ui/dialog'
import { Island } from '../ui/island'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { StateBlock } from '../ui/state'
import { markHasHadCourse } from '../welcome/welcomeRule'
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

/** The lessons a level holds, in words: "Lesson 5" or "Lessons 1 to 4". */
function levelRange(numbers: number[]): string {
  const first = numbers[0]
  const last = numbers[numbers.length - 1]
  if (first === undefined || last === undefined) return ''
  return first === last ? `Lesson ${first}` : `Lessons ${first} to ${last}`
}

function isModifiedClick(event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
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
  const [pageDone, setPageDone] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [lessonMenuOpen, setLessonMenuOpen] = useState(false)
  const lessonMenuRef = useRef<HTMLButtonElement>(null)
  const lessonMenuId = useId()
  const [pageIndex, setPageIndex] = useState(0)
  const [furthestPage, setFurthestPage] = useState(0)
  const [answers, setAnswers] = useState<Record<string, PageAnswer>>({})
  const pageDriver = useRef<PageDriver | null>(null)
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [ringsOpen, setRingsOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const ringsRef = useRef<HTMLDivElement>(null)
  const moreMenuId = useId()
  const ringsId = useId()

  useEffect(() => {
    setPageDone(Boolean(lessonId && course?.progress.completedLessonIds.includes(lessonId)))
    setFinishing(false)
    setPageIndex(0)
    setFurthestPage(0)
    setAnswers({})
    // Only when the lesson changes. A later render of the same lesson must not empty a bar that just filled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, lessonId])

  useEffect(() => {
    if (!ringsOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRingsOpen(false)
    }
    const onPointer = (event: PointerEvent) => {
      if (!ringsRef.current?.contains(event.target as Node)) setRingsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [ringsOpen])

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
                Turn On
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
                Courses and Tools
              </a>
            </div>
          </div>
        </Island>
      </section>
    )
  }

  if (isLessonView && lessonId) {
    const lessonIndex = course.lessons.findIndex(item => item.id === lessonId)
    const lessonLevel = Math.floor(Math.max(0, lessonIndex) / LESSONS_PER_LEVEL) + 1
    const closeHref = `#${openedLessonFromCourse ? coursePath : origin.path}`
    const pages = matchedLesson?.pages ?? []
    const pageCount = Math.max(1, pages.length)
    const shownIndex = Math.min(pageIndex, pageCount - 1)
    const page = pages[shownIndex] ?? null
    const answer = page ? answers[page.id] ?? EMPTY_ANSWER : EMPTY_ANSWER
    const judge = page ? judgeFor(page) : null
    const isLastPage = shownIndex >= pageCount - 1
    const setAnswer = (next: PageAnswer) => {
      if (page) setAnswers(current => ({ ...current, [page.id]: next }))
    }
    const goToPage = (index: number) => {
      const target = Math.max(0, Math.min(index, pageCount - 1))
      setPageIndex(target)
      setFurthestPage(current => Math.max(current, target))
    }
    const progressPct = pageDone ? 100 : pageCount <= 1 ? 0 : (shownIndex / (pageCount - 1)) * 100
    const footerLabel =
      judge && answer.evaluation === 'incorrect-retry'
        ? 'Try again'
        : judge && answer.evaluation === 'unsubmitted'
          ? 'Check'
          : isLastPage
            ? 'Finish'
            : 'Continue'
    const footerEvaluation = pageDone ? 'correct' : answer.evaluation
    const handleFinish = () => {
      if (finishing) return
      setFinishing(true)
      setPageDone(true)
      markCourseLessonFinished(course.id, lessonId, course.lessons.length)
      logInfo('navigation', 'course.lesson_finished', `Finished lesson "${lessonName ?? lessonId}".`, {
        courseId: course.id,
        lessonId,
      })
      // The bar fills first (200ms), then the course path shows the new check.
      window.setTimeout(() => onNavigate(coursePath), 360)
    }
    return (
      <section className="sx-lesson-shell" data-testid="page-lesson-remake" aria-label={lessonName ?? courseName}>
        <header className="sx-lesson-navigation">
          <a
            href={closeHref}
            className="sx-lesson-close"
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
          <nav className="sx-lesson-progress-navigation" aria-label="Lesson pages">
            <button
              className="sx-lesson-page-arrow"
              type="button"
              aria-label="Previous page"
              disabled={shownIndex === 0}
              onClick={() => goToPage(shownIndex - 1)}
            >
              <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <div
              className="sx-lesson-progress-track"
              role="progressbar"
              aria-label="Lesson progress"
              aria-valuemin={0}
              aria-valuemax={pageCount}
              aria-valuenow={pageDone ? pageCount : pages.length > 0 ? shownIndex : 0}
              aria-valuetext={`Page ${shownIndex + 1} of ${pageCount}`}
              data-testid="lesson-page-bar"
              data-done={pageDone ? 'true' : 'false'}
            >
              <div style={{ width: `${progressPct}%` }} />
            </div>
            <button
              className="sx-lesson-page-arrow"
              type="button"
              aria-label="Next page"
              disabled={shownIndex >= furthestPage}
              onClick={() => goToPage(shownIndex + 1)}
            >
              <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </nav>
          <div className="sx-lesson-nav-actions">
            <span className="sx-lesson-sema" aria-hidden="true">
              <Sema size={26} state="idle" interactive={false} decorative={true} />
            </span>
            <div className="sx-lesson-menu-wrap">
              <button
                ref={lessonMenuRef}
                type="button"
                className="sx-lesson-menu-btn"
                aria-label="Lesson menu"
                aria-haspopup="menu"
                aria-expanded={lessonMenuOpen}
                aria-controls={lessonMenuOpen ? lessonMenuId : undefined}
                data-testid="lesson-menu"
                onClick={() => setLessonMenuOpen(open => !open)}
              >
                <MenuIcon size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              <MenuPanel
                open={lessonMenuOpen}
                onClose={restoreFocus => {
                  setLessonMenuOpen(false)
                  if (restoreFocus) requestAnimationFrame(() => lessonMenuRef.current?.focus())
                }}
                id={lessonMenuId}
                ariaLabel="Lesson menu"
                align="end"
                anchorRef={lessonMenuRef}
                testId="lesson-menu-panel"
              >
                <MenuItem
                  icon={soundOn ? <Volume2 size={16} strokeWidth={2} /> : <VolumeX size={16} strokeWidth={2} />}
                  hint={soundOn ? 'On' : 'Off'}
                  onSelect={() => onSoundChange?.(!soundOn)}
                  testId="lesson-menu-sounds"
                >
                  Sounds
                </MenuItem>
                <MenuItem
                  icon={<RotateCcw size={16} strokeWidth={2} />}
                  disabled={pages.length === 0 || (shownIndex === 0 && Object.keys(answers).length === 0)}
                  onSelect={() => {
                    setLessonMenuOpen(false)
                    setPageIndex(0)
                    setAnswers({})
                    logInfo('navigation', 'course.lesson_restarted', `Started "${lessonName ?? lessonId}" over.`, {
                      courseId: course.id,
                      lessonId,
                    })
                  }}
                  testId="lesson-menu-restart"
                >
                  Start Over
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  icon={<X size={16} strokeWidth={2} />}
                  onSelect={() => {
                    setLessonMenuOpen(false)
                    handleCloseLesson()
                  }}
                  testId="lesson-menu-close"
                >
                  Close Lesson
                </MenuItem>
              </MenuPanel>
            </div>
          </div>
        </header>

        <div
          className="sx-lesson-surface"
          data-evaluation={footerEvaluation === 'unsubmitted' ? undefined : footerEvaluation}
        >
          <div className="sx-lesson-surface-inner">
            <div className="sx-lesson-page" data-page-kind="explore">
              <div className="sx-lesson-content">
                <div className="sx-lesson-kicker-line">
                  Level {lessonLevel} · {page ? `Page ${shownIndex + 1} of ${pageCount}` : 'Interactive Lab'}
                </div>
                <div className="sx-lesson-copy">
                  <h1>{lessonName ?? courseName}</h1>
                </div>
                {page ? (
                  <div className="sx-lesson-page-body" key={page.id} data-testid="lesson-page" data-kind={page.kind}>
                    {renderPage(page, { answer, setAnswer, driver: pageDriver })}
                  </div>
                ) : (
                  <div className="sx-remake-lesson-stage">
                    <LessonMotion lessonId={lessonId} />
                  </div>
                )}
              </div>
            </div>
            <footer className="sx-lesson-footer" data-evaluation={footerEvaluation}>
              <span className="sx-lesson-sr" role="status">
                {finishing ? 'Lesson finished' : answer.evaluation === 'correct' && judge ? 'Correct' : ''}
              </span>
              <div className="sx-lesson-footer-buttons">
                <button
                  type="button"
                  className="sx-lesson-action"
                  data-testid={footerLabel === 'Finish' ? 'lesson-finish' : 'lesson-action'}
                  data-label={footerLabel}
                  disabled={finishing || (footerLabel === 'Check' && !!page && !!judge && !judge.canCheck(page, answer))}
                  onClick={() => {
                    if (footerLabel === 'Check' && page && judge && !judge.isRight) {
                      // The page's part judges itself; it reports the verdict back through setAnswer.
                      pageDriver.current?.check()
                      logInfo('navigation', 'course.page_checked', `Checked page "${page.id}".`, {
                        courseId: course.id,
                        lessonId,
                        pageId: page.id,
                      })
                    } else if (footerLabel === 'Check' && page && judge?.isRight) {
                      const right = judge.isRight(page, answer)
                      setAnswer({ ...answer, evaluation: right ? 'correct' : 'incorrect-retry' })
                      logInfo('navigation', 'course.page_checked', `Checked page "${page.id}".`, {
                        courseId: course.id,
                        lessonId,
                        pageId: page.id,
                        right,
                      })
                    } else if (footerLabel === 'Try again') {
                      if (pageDriver.current) pageDriver.current.retry()
                      else setAnswer(EMPTY_ANSWER)
                    } else if (footerLabel === 'Continue') {
                      goToPage(shownIndex + 1)
                    } else {
                      handleFinish()
                    }
                  }}
                >
                  <span>{footerLabel}</span>
                </button>
              </div>
            </footer>
          </div>
        </div>
      </section>
    )
  }

  const marks = getLessonMarks(course, { owned })
  const stateOf = (id: string): PathLessonState => marks.get(id) ?? 'not-started'
  const levels = groupIntoLevels(course.lessons)
  const chosenId =
    selectedLessonId && course.lessons.some(item => item.id === selectedLessonId)
      ? selectedLessonId
      : leadLesson?.lessonId ?? firstLesson?.id ?? null
  const chosenIndex = chosenId ? course.lessons.findIndex(item => item.id === chosenId) : -1
  const chosen = chosenIndex >= 0 ? course.lessons[chosenIndex]! : null
  const chosenLevel = chosenIndex >= 0 ? Math.floor(chosenIndex / LESSONS_PER_LEVEL) + 1 : 1
  const chosenState = chosen ? stateOf(chosen.id) : 'not-started'
  const chosenWord = !owned
    ? 'Add and start'
    : chosenState === 'finished'
      ? 'Review'
      : chosenState === 'in-progress' || (chosenState === 'next' && doneCount > 0)
        ? 'Continue'
        : 'Start'
  const chosenPath = chosen
    ? `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(chosen.id)}`
    : null

  const levelLessons = levels[chosenLevel - 1]?.lessons ?? []
  const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)
  const coursePct = percent(doneCount, totalCount)
  const levelPct = percent(levelLessons.filter(item => stateOf(item.id) === 'finished').length, levelLessons.length)
  const lessonPct = chosenState === 'finished' ? 100 : chosenState === 'in-progress' ? 50 : 0
  const rings = [
    { key: 'course', label: 'Course', pct: coursePct, r: 17, caption: courseProgressLine || lessonsWord(totalCount) },
    { key: 'mastery', label: `Level ${chosenLevel}`, pct: levelPct, r: 12.5, caption: `${levelLessons.length} lessons in this level` },
    { key: 'lesson', label: 'This lesson', pct: lessonPct, r: 8, caption: chosen ? chosen.name : '' },
  ] as const

  const openLesson = (id: string, source: 'course-path' | 'course-primary') => {
    const lesson = course.lessons.find(item => item.id === id)
    if (!lesson) return
    if (!owned && !addCourseToDevice('course-lead')) return
    const path = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(lesson.id)}`
    recordCourseProgressOpened(course.id, lesson.id)
    logInfo('course', 'course.lesson_opened', `Opened lesson "${lesson.name}".`, {
      courseId: course.id,
      lessonId: lesson.id,
      lessonName: lesson.name,
      source: owned ? source : 'course-add-and-start',
    })
    onNavigate(path)
  }

  return (
    <section className="sx-course-outline" data-testid="page-course-remake">
      <aside className="sx-course-summary">
        <div className="sx-course-summary-head">
          <div className="sx-course-cover-art" aria-hidden="true">
            <CourseCover course={coverCourse} size="lead" showBadgeSlot={false} showProgressLine={false} />
          </div>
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
        </div>
        <h1>{courseName}</h1>
        {course.quietLine.trim() ? <p>{course.quietLine.trim()}</p> : null}
        <div className="sx-course-counts">
          <span data-testid="course-progress-line">{courseProgressLine || lessonsWord(totalCount)}</span>
          <div
            className={`sx-outline-fitness-dock${ringsOpen ? ' is-open' : ''}`}
            ref={ringsRef}
          >
            <button
              type="button"
              className="sx-outline-fitness-trigger"
              aria-label={`Progress: ${coursePct}% of the course, ${levelPct}% of level ${chosenLevel}`}
              aria-expanded={ringsOpen}
              aria-controls={ringsId}
              data-testid="course-progress-rings"
              onClick={() => setRingsOpen(open => !open)}
            >
              <svg className="sx-outline-fitness-rings-svg" viewBox="0 0 40 40" aria-hidden="true">
                {rings.map(ring => {
                  const length = 2 * Math.PI * ring.r
                  return (
                    <g key={ring.key} className={`sx-of-ring-group sx-of-ring-${ring.key === 'mastery' ? 'mastery' : ring.key}`}>
                      <circle className="sx-of-ring-track" cx="20" cy="20" r={ring.r} />
                      <circle
                        className="sx-of-ring-arc"
                        cx="20"
                        cy="20"
                        r={ring.r}
                        strokeDasharray={length.toFixed(2)}
                        strokeDashoffset={(length * (1 - ring.pct / 100)).toFixed(2)}
                      />
                    </g>
                  )
                })}
              </svg>
              <span className="sx-outline-fitness-trigger-pct">{coursePct}%</span>
            </button>
            <div className="sx-outline-fitness-drawer" id={ringsId} role="region" aria-label="Progress">
              <div className="sx-outline-fitness-drawer-inner">
                <div className="sx-outline-fitness-header">
                  <span>Progress</span>
                  <span className="sx-outline-fitness-summary-pct">{coursePct}%</span>
                </div>
                <div className="sx-outline-fitness-rows">
                  {rings.map(ring => (
                    <div
                      key={ring.key}
                      className={`sx-outline-fitness-row is-${ring.key === 'mastery' ? 'mastery' : ring.key}`}
                    >
                      <div className="sx-outline-fitness-row-top">
                        <span className="sx-outline-fitness-row-name">
                          <span className="sx-outline-fitness-dot" aria-hidden="true" />
                          {ring.label}
                        </span>
                        <span className="sx-outline-fitness-row-pct">{ring.pct}%</span>
                      </div>
                      <div className="sx-outline-fitness-bar-track" aria-hidden="true">
                        <div className="sx-outline-fitness-bar-fill" style={{ width: `${ring.pct}%` }} />
                      </div>
                      <span className="sx-outline-fitness-row-caption">{ring.caption}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <p className="sx-course-made" data-testid="course-subject-author">
          {courseMadeLine(course)}
        </p>
      </aside>

      <ConfirmDialog
        open={removeOpen}
        title={`Remove ${courseName}?`}
        body="Removing keeps your progress. You can add it again later."
        confirmLabel="Remove"
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveOpen(false)}
        testId="course-remove-dialog"
      />

      <div
        className="sx-course-path"
        data-testid="course-lesson-list"
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          const target = event.target
          if (!(target instanceof HTMLElement) || !target.closest('.sx-path-node-btn')) return
          const ids = course.lessons.map(item => item.id)
          const index = chosenId ? ids.indexOf(chosenId) : -1
          const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
          const next = ids[index + step]
          if (!next) return
          event.preventDefault()
          setSelectedLessonId(next)
          const safe = next.replace(/[^a-zA-Z0-9_-]/g, '')
          const button = event.currentTarget.querySelector<HTMLButtonElement>(`[data-testid="course-lesson-${safe}"]`)
          button?.focus()
        }}
      >
        {levels.map(level => (
          <section className="sx-outline-level" key={level.number} aria-labelledby={`course-level-${level.number}-title`}>
            <div className="sx-outline-level-sticky-row">
              <h2 className="sx-outline-level-heading" id={`course-level-${level.number}-title`}>
                {`Level ${level.number}, ${levelRange(level.lessons.map(item => item.number))}`}
              </h2>
            </div>
            <LevelPath
              level={level}
              stateOf={stateOf}
              selectedId={chosenId}
              onSelect={setSelectedLessonId}
              onOpen={id => openLesson(id, 'course-path')}
            />
          </section>
        ))}

        {chosen && chosenPath ? (
          <div className="sx-outline-footer-anchor is-dock-visible">
            <div className="sx-outline-action-clip">
              <div className="sx-outline-action is-visible" data-testid="course-dock">
                <div className="sx-outline-action-head">
                  <span className="sx-outline-action-kicker">
                    Level {chosenLevel} · Lesson {chosenIndex + 1}
                  </span>
                </div>
                <h2 className="sx-outline-action-title">{chosen.name}</h2>
                <div className="sx-outline-course-actions">
                  <a
                    href={`#${chosenPath}`}
                    className="sx-course-button"
                    aria-label={`${chosenWord}, ${chosen.name}. ${courseName}, lesson ${chosenIndex + 1} of ${totalCount}`}
                    data-testid="course-primary-action"
                    data-lead-word={chosenWord}
                    onClick={event => {
                      if (isModifiedClick(event)) return
                      event.preventDefault()
                      openLesson(chosen.id, 'course-primary')
                    }}
                  >
                    {chosenWord}
                  </a>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
