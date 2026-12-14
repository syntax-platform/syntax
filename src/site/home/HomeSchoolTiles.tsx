import { useId, useMemo, useState, type MouseEvent } from 'react'
import { Check, ChevronRight, Star } from 'lucide-react'
import { Island } from '../ui/island'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { TeacherAvatar, SchoolCrest } from '../v3/TeacherAvatar'
import { getDemoTeacher, type DemoSchool } from '../v3/demoData'
import { CourseObject, hasCourseObject } from '../course/pictures'
import { CourseCover } from '../components/CourseCover'
import { ClassBannerPattern, InteractiveLessonMotif } from '../v3/V3Icons'
import type { SiteCourse } from '../courses'
import { CourseGround, courseColorVars } from './HomeDecor'
import { HomeSema } from './HomeSema'
import { siteCourseToHomeItem } from './homeData'
import { daysLeftWords, type ClassProgress, type HomeAssignment } from './homeSchool'

/*
 * Home's tiles for school work (AGREED.md section 2 and R11): Due Soon, Your Classes on day one,
 * Your Progress per class after the first finished lesson, the new account tile and its lesson picker.
 */

function plainClick(event: MouseEvent): boolean {
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
}

function classPath(cls: HomeAssignment['cls']): string {
  return `/school/${encodeURIComponent(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`
}

/** A small ring that closes cleanly; a full one gets a star. */
export function ClassRing({ percent }: { percent: number }) {
  const r = 13
  const length = 2 * Math.PI * r
  const shown = Math.max(0, Math.min(100, percent))
  return (
    <span className="sx-hc-ring" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="32" height="32">
        <circle cx="16" cy="16" r={r} className="sx-hc-ring-rest" />
        {shown > 0 && (
          <circle
            cx="16"
            cy="16"
            r={r}
            className="sx-hc-ring-done"
            strokeDasharray={`${(shown / 100) * length} ${length}`}
            transform="rotate(-90 16 16)"
          />
        )}
      </svg>
      {shown >= 100 && <Star className="sx-hc-ring-star" size={12} strokeWidth={2.5} />}
    </span>
  )
}

export function DueSoonTile({
  rows,
  total,
  schoolPath,
  onOpen,
  onNavigate,
}: {
  rows: readonly HomeAssignment[]
  total: number
  schoolPath: string
  onOpen: (assignment: HomeAssignment) => void
  onNavigate: (path: string) => void
}) {
  const headingId = useId()
  return (
    <Island className="sx-hc sx-hc-due" aria-labelledby={headingId} data-testid="home-due-soon">
      <div className="sx-hc-head">
        <h2 id={headingId} className="sx-hc-heading">Due Soon</h2>
        {total > rows.length && (
          <a
            href={`#${schoolPath}`}
            className="sx-home-see-all sx-pressable"
            data-testid="home-due-soon-see-all"
            onClick={event => {
              if (!plainClick(event)) return
              event.preventDefault()
              onNavigate(schoolPath)
            }}
          >
            See All
          </a>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="sx-hc-nothing" data-testid="home-due-nothing">
          <Check size={16} strokeWidth={2.5} aria-hidden="true" />
          Nothing Due
        </p>
      ) : (
        <ul className="sx-hc-list" role="list">
          {rows.map(row => {
            const days = row.dueDays ?? 0
            const lessonPath = `/course/${encodeURIComponent(row.course.id)}/lesson/${encodeURIComponent(row.course.nextLessonId)}`
            return (
              <li key={row.key}>
                <a
                  href={`#${lessonPath}`}
                  className="sx-key-choice sx-hc-row"
                  style={courseColorVars(row.cls.colour)}
                  data-testid={`home-due-row-${row.course.id}`}
                  aria-label={`${row.course.name}, ${row.cls.name}. ${row.dueLabel ?? ''}.`}
                  onClick={event => {
                    if (!plainClick(event)) return
                    event.preventDefault()
                    onOpen(row)
                  }}
                >
                  <span className="sx-hc-bar" aria-hidden="true" />
                  <span className="sx-hc-words">
                    <span className="sx-hc-name">{row.course.name}</span>
                    <span className="sx-hc-sub">{row.cls.name}</span>
                  </span>
                  <span className="sx-hc-days" data-soon={days <= 1 || undefined}>
                    {daysLeftWords(days)}
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </Island>
  )
}

/**
 * Day one (R11): the classes you joined, each opening its class, with no rings.
 * After the first finished lesson: one ring per class, and "All" opens every class in a sheet.
 */
export function ClassesTile({
  progress,
  showRings,
  onNavigate,
  onOpenCourse,
}: {
  progress: readonly ClassProgress[]
  showRings: boolean
  onNavigate: (path: string) => void
  onOpenCourse: (courseId: string) => void
}) {
  const headingId = useId()
  const [allOpen, setAllOpen] = useState(false)
  const shown = progress.slice(0, 4)
  const heading = showRings ? 'Your Progress' : 'Your Classes'
  return (
    <Island className="sx-hc sx-hc-classes" aria-labelledby={headingId} data-testid={showRings ? 'home-class-progress' : 'home-your-classes'}>
      <div className="sx-hc-head">
        <h2 id={headingId} className="sx-hc-heading">{heading}</h2>
        {showRings && (
          <button type="button" className="sx-home-see-all sx-pressable" data-testid="home-progress-all" onClick={() => setAllOpen(true)}>
            All
          </button>
        )}
      </div>
      <ul className="sx-hc-list" role="list">
        {shown.map(item => {
          const teacher = getDemoTeacher(item.cls.teacherId)
          const path = classPath(item.cls)
          return (
            <li key={item.cls.id}>
              <a
                href={`#${path}`}
                className="sx-key-choice sx-hc-row"
                style={courseColorVars(item.cls.colour)}
                data-testid={`home-class-row-${item.cls.id}`}
                aria-label={showRings ? `${item.cls.name}, ${item.percent} percent finished` : `Open ${item.cls.name}`}
                onClick={event => {
                  if (!plainClick(event)) return
                  event.preventDefault()
                  onNavigate(path)
                }}
              >
                <span className="sx-hc-bar" aria-hidden="true" />
                {!showRings && (
                  <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={28} className="sx-hc-face" />
                )}
                <span className="sx-hc-words">
                  <span className="sx-hc-name">{item.cls.name}</span>
                  {!showRings && <span className="sx-hc-sub">{teacher.name}</span>}
                </span>
                {showRings ? (
                  <span className="sx-hc-percent">
                    {item.percent}%
                    <ClassRing percent={item.percent} />
                  </span>
                ) : (
                  <ChevronRight size={18} strokeWidth={2.25} className="sx-hc-arrow" aria-hidden="true" />
                )}
              </a>
            </li>
          )
        })}
      </ul>

      <Sheet open={allOpen} onClose={() => setAllOpen(false)} title="Your Progress" testId="home-progress-sheet">
        <div className="sx-hc-all">
          {progress.map(item => (
            <section key={item.cls.id} className="sx-hc-all-class" style={courseColorVars(item.cls.colour)}>
              <div className="sx-hc-all-head">
                <span className="sx-hc-bar" aria-hidden="true" />
                <h3 className="sx-hc-name">{item.cls.name}</h3>
                <span className="sx-hc-percent">
                  {item.percent}%
                  <ClassRing percent={item.percent} />
                </span>
              </div>
              <ul className="sx-hc-all-lessons" role="list">
                {item.courses.map(course => {
                  const finished = course.totalLessons > 0 && course.completedLessons >= course.totalLessons
                  return (
                    <li key={course.id}>
                      <button
                        type="button"
                        className="sx-hc-all-lesson"
                        onClick={() => {
                          setAllOpen(false)
                          onOpenCourse(course.id)
                        }}
                      >
                        <span className="sx-hc-all-name">{course.name}</span>
                        <span className="sx-hc-dots" aria-label={`${Math.min(course.completedLessons, course.totalLessons)} of ${course.totalLessons} done`}>
                          {Array.from({ length: course.totalLessons }, (_, i) => (
                            <i key={i} data-done={i < course.completedLessons || undefined} />
                          ))}
                        </span>
                        {finished && <Check size={16} strokeWidth={2.5} className="sx-hc-all-check" aria-hidden="true" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </Sheet>
    </Island>
  )
}

/** The greeting's school line on day one: crest and name, no sentence. */
export function SchoolLine({ school }: { school: DemoSchool }) {
  return (
    <span className="sx-home-school-line" data-testid="home-school-line">
      <SchoolCrest school={school} size={20} />
      {school.name}
    </span>
  )
}

/** Three classes, each with its teacher, fanned under the school's crest: what joining a school gives you. */
const SCENE_CLASSES = [
  { colour: 'rose', teacher: 'teacher-b', done: 1 },
  { colour: 'blue', teacher: 'teacher-a', done: 2 },
  { colour: 'emerald', teacher: 'teacher-c', done: 0 },
] as const

function SchoolScene({ school }: { school: DemoSchool }) {
  return (
    <span className="sx-home-new-scene" aria-hidden="true">
      <span className="sx-home-new-crest"><SchoolCrest school={school} size={64} /></span>
      {SCENE_CLASSES.map((item, index) => {
        const teacher = getDemoTeacher(item.teacher)
        return (
          <span key={item.colour} className="sx-home-new-class" data-slot={index} style={courseColorVars(item.colour)}>
            <ClassBannerPattern colour={item.colour} className="sx-home-new-class-pattern" />
            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={44} className="sx-home-new-class-face" />
            <span className="sx-home-new-class-dots">
              {[0, 1, 2].map(dot => <span key={dot} data-done={dot < item.done || undefined} />)}
            </span>
          </span>
        )
      })}
    </span>
  )
}

/** Three lessons fanned like cards in a hand: what picking lessons gives you. */
function LessonStack({ lessons }: { lessons: readonly SiteCourse[] }) {
  const shown = lessons.slice(0, 3)
  if (shown.length === 0) {
    return (
      <span className="sx-home-new-stack" aria-hidden="true">
        <span className="sx-home-new-ico"><InteractiveLessonMotif size={72} /></span>
      </span>
    )
  }
  return (
    <span className="sx-home-new-stack" data-count={shown.length} aria-hidden="true">
      {shown.map((course, index) => (
        <span key={course.id} className="sx-home-new-card sx-home-up-art" data-slot={index} style={courseColorVars(course.cover.hue)}>
          {hasCourseObject(course.id) ? (
            <>
              <CourseGround courseId={course.id} />
              <CourseObject courseId={course.id} className="sx-home-up-object" />
            </>
          ) : (
            <CourseCover course={siteCourseToHomeItem(course, false)} size="card" showBadgeSlot={false} showProgressLine={false} />
          )}
        </span>
      ))}
    </span>
  )
}

/**
 * A new account with nothing (designer-o.md 3.2): Sema says hello, then the two ways in as big
 * tiles. Joining a school is the bigger one and is marked Recommended.
 */
export function NewAccountStart({
  greeting,
  showSema,
  joinLabel,
  school,
  lessons,
  onJoin,
  onPick,
}: {
  greeting: string
  showSema: boolean
  joinLabel: string
  school: DemoSchool
  lessons: readonly SiteCourse[]
  onJoin: () => void
  onPick: () => void
}) {
  return (
    <section className="sx-home-new" data-testid="home-first-step" aria-labelledby="sx-home-new-title">
      <div className="sx-home-new-head">
        {showSema && (
          <div className="sx-home-new-sema">
            <HomeSema lookingAtStateButton={true} />
          </div>
        )}
        <h1 id="sx-home-new-title" className="sx-home-new-title" data-testid="home-greeting">{greeting}</h1>
      </div>
      <div className="sx-home-new-keys">
        <button type="button" className="sx-key-choice sx-home-new-key is-recommended" data-skip-target="true" data-testid="home-first-step-join" onClick={onJoin}>
          <span className="sx-home-new-art"><SchoolScene school={school} /></span>
          <span className="sx-home-new-label">
            <span className="sx-home-new-key-title">{joinLabel}</span>
            <span className="sx-home-new-pill">Recommended</span>
          </span>
        </button>
        <button type="button" className="sx-key-choice sx-home-new-key" data-testid="home-first-step-add" onClick={onPick}>
          <span className="sx-home-new-art"><LessonStack lessons={lessons} /></span>
          <span className="sx-home-new-label">
            <span className="sx-home-new-key-title">Pick Some Lessons</span>
          </span>
        </button>
      </div>
    </section>
  )
}

/** Pick Some Lessons: official lessons as tiles you tick, then Add. Browse All Lessons opens the full list. */
export function LessonPickerSheet({
  open,
  lessons,
  onClose,
  onAdd,
  onBrowseAll,
}: {
  open: boolean
  lessons: readonly SiteCourse[]
  onClose: () => void
  onAdd: (courseIds: string[]) => void
  onBrowseAll: () => void
}) {
  const [chosen, setChosen] = useState<string[]>([])
  const shown = useMemo(() => lessons.slice(0, 6), [lessons])
  const close = () => {
    setChosen([])
    onClose()
  }
  return (
    <Sheet open={open} onClose={close} title="Pick Some Lessons" testId="home-lesson-picker" width="wide">
      <ul className="sx-home-pick-grid" role="list">
        {shown.map(course => {
          const on = chosen.includes(course.id)
          return (
            <li key={course.id}>
              <button
                type="button"
                className="sx-home-pick"
                aria-pressed={on}
                data-testid={`home-pick-${course.id}`}
                style={courseColorVars(course.cover.hue)}
                onClick={() => setChosen(list => (on ? list.filter(id => id !== course.id) : [...list, course.id]))}
              >
                <span className="sx-home-pick-art">
                  {hasCourseObject(course.id) ? (
                    <>
                      <CourseGround courseId={course.id} />
                      <CourseObject courseId={course.id} className="sx-home-up-object" />
                    </>
                  ) : (
                    <CourseCover course={siteCourseToHomeItem(course, false)} size="card" showBadgeSlot={false} showProgressLine={false} />
                  )}
                </span>
                <span className="sx-home-pick-name">{course.name}</span>
                <span className="sx-home-pick-tick" aria-hidden="true">{on && <Check size={16} strokeWidth={3} />}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="sx-home-pick-foot">
        <a
          href="#/add"
          className="sx-home-see-all sx-pressable"
          data-testid="home-pick-browse-all"
          onClick={event => {
            if (!plainClick(event)) return
            event.preventDefault()
            setChosen([])
            onBrowseAll()
          }}
        >
          Browse All Lessons
        </a>
        <Key
          width="words"
          waiting={chosen.length === 0}
          data-testid="home-pick-add"
          onClick={() => {
            if (chosen.length === 0) return
            onAdd(chosen)
            setChosen([])
          }}
        >
          {chosen.length === 0 ? 'Pick a Lesson' : chosen.length === 1 ? 'Add 1 Lesson' : `Add ${chosen.length} Lessons`}
        </Key>
      </div>
    </Sheet>
  )
}
