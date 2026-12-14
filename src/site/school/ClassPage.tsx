import { useMemo, useRef, useState } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, MoreHorizontal, Pencil, Pin, RefreshCw, Trash2, Users } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, getNextLessonForCourse, useSiteCourses } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { Key } from '../ui/key'
import { MenuPanel } from '../ui/menu'
import { getDemoClass, getDemoSchool, getDemoTeacher } from '../v3/demoData'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import {
  acknowledgeClassUpdate,
  classHasPendingUpdate,
  leaveClass,
  togglePinClass,
  useStudentState,
} from '../v3/studentStore'
import { EditClassSheet } from './EditClassSheet'
import './school.css'

type ClassViewTab = 'classwork' | 'stream'

const CLASS_TABS: readonly CapsuleChoice<ClassViewTab>[] = [
  { value: 'classwork', label: 'Classwork' },
  { value: 'stream', label: 'Stream' },
]

export interface ClassPageProps {
  schoolId: string
  classId: string
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/**
 * Inside a Class (EXPERIENCE.md section 5.2, commit 21bd1886):
 * - Sticky class header expanding from the pocket front: class name + official check or
 *   community symbol (with hover/press explanation), teacher with drawn picture, course creator
 *   when different, conditional Update 3D button with dot, and 3D three-dots menu (Pin, Edit This Class, Leave).
 * - Small centred switch: Classwork (default) and Stream.
 * - Classwork: large Next Up 3D button at top + topics with shelves of 3D course buttons (small pixel art, never collector cards).
 * - Stream: newest first, one line each, opening the exact thing.
 */
export function ClassPage({ schoolId, classId, onNavigate, onNotice }: ClassPageProps) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const reduced = Boolean(useReducedMotion())
  const student = useStudentState()
  const { allKnown } = useSiteCourses()

  const baseClass = getDemoClass(classId)
  const override = baseClass ? student.classOverrides[baseClass.id] : undefined
  const cls = baseClass
    ? {
        ...baseClass,
        teacherId: override?.teacherId ?? baseClass.teacherId,
        grade: override?.grade ?? baseClass.grade,
      }
    : null

  const [tab, setTab] = useState<ClassViewTab>('classwork')
  const [menuOpen, setMenuOpen] = useState(false)
  const [standingTipOpen, setStandingTipOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)

  const coursesById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])

  if (!cls) {
    return (
      <div className="sx-class-missing" data-testid="class-not-found">
        <h1>Class Not Found</h1>
        <Key size="small" width="words" onClick={() => onNavigate(`/school/${encodeURIComponent(schoolId)}`)}>
          Back to Classes
        </Key>
      </div>
    )
  }

  const school = getDemoSchool(cls.schoolId)
  const teacher = getDemoTeacher(cls.teacherId)
  const pair = COURSE_HUE_LINE_COLORS[cls.colour]
  const pinned = student.pinnedClassIds.includes(cls.id)
  const hasUpdate = classHasPendingUpdate(student, cls)
  const standingExplanation =
    cls.standing === 'official'
      ? `Official. Made by ${teacher.name}.`
      : `Unofficial. Made by ${cls.creatorName ?? 'Student A'}.`

  // First unfinished course/lesson across the class's topics becomes the large Next Up button.
  const nextUp = (() => {
    for (const topic of cls.topics) {
      for (const courseId of topic.courseIds) {
        const course = coursesById.get(courseId)
        if (!course) continue
        const done = finishedLessonCount(course)
        if (done < course.lessons.length) {
          const next = getNextLessonForCourse(course)
          return { course, next }
        }
      }
    }
    return null
  })()

  return (
    <m.div
      className="sx-class-page"
      data-testid="page-class"
      data-class-id={cls.id}
      style={{
        ['--class-l' as string]: dark ? pair.dark : pair.light,
      }}
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Sticky class header grown from the pocket front */}
      <header className="sx-class-header" data-testid="class-sticky-header">
        <div className="sx-class-header-left">
          <button
            type="button"
            className="sx-class-back-btn"
            aria-label={`Back to ${school?.name ?? 'Classes'}`}
            data-testid="class-back"
            onClick={() => onNavigate(`/school/${encodeURIComponent(cls.schoolId)}`)}
          >
            <ArrowLeft size={18} strokeWidth={2.3} aria-hidden="true" />
          </button>

          <div className="sx-class-header-meta">
            <div className="sx-class-title-row">
              <h1 className="sx-class-title">{cls.name}</h1>
              <button
                type="button"
                className="sx-class-standing-btn"
                title={standingExplanation}
                aria-label={standingExplanation}
                aria-expanded={standingTipOpen}
                data-testid="class-standing-badge"
                onClick={() => setStandingTipOpen(o => !o)}
              >
                {cls.standing === 'official' ? (
                  <Check size={13} strokeWidth={3} aria-hidden="true" />
                ) : (
                  <Users size={13} strokeWidth={2.4} aria-hidden="true" />
                )}
              </button>
              {standingTipOpen && (
                <span className="sx-class-standing-pop" role="status" data-testid="class-standing-text">
                  {standingExplanation}
                </span>
              )}
            </div>

            <div className="sx-class-people">
              <span className="sx-class-teacher-pill">
                <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} />
                <span>{teacher.name}</span>
              </span>
              {cls.creatorName && cls.creatorName !== teacher.name && (
                <span className="sx-class-creator" data-testid="class-creator">
                  Course by {cls.creatorName}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="sx-class-header-actions">
          {hasUpdate && (
            <Key
              size="small"
              width="words"
              tone="quiet"
              className="sx-class-update-btn"
              data-testid="class-update-btn"
              onClick={() => {
                acknowledgeClassUpdate(cls.id)
                onNotice?.(`${cls.name} is up to date`)
              }}
            >
              <span className="sx-class-update-dot" aria-hidden="true" />
              <RefreshCw size={15} strokeWidth={2.2} aria-hidden="true" />
              Update
            </Key>
          )}

          {!cls.past && (
            <div className="sx-class-more-wrap">
              <button
                ref={dotsRef}
                type="button"
                className="sx-key-tool sx-class-more-btn"
                aria-label={`More options for ${cls.name}`}
                aria-expanded={menuOpen}
                data-testid="class-more-btn"
                onClick={() => setMenuOpen(o => !o)}
              >
                <span>
                  <MoreHorizontal size={18} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </button>

              {menuOpen && (
                <MenuPanel
                  open={menuOpen}
                  onClose={() => setMenuOpen(false)}
                  anchorRef={dotsRef}
                  ariaLabel={`Actions for ${cls.name}`}
                  testId="class-more-menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="sx-menu-row"
                    data-testid="class-action-pin"
                    onClick={() => {
                      togglePinClass(cls.id)
                      onNotice?.(pinned ? 'Unpinned class' : 'Pinned class to the front')
                      setMenuOpen(false)
                    }}
                  >
                    <Pin size={15} strokeWidth={2} aria-hidden="true" />
                    <span>{pinned ? 'Unpin' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sx-menu-row"
                    data-testid="class-action-edit"
                    onClick={() => {
                      setEditOpen(true)
                      setMenuOpen(false)
                    }}
                  >
                    <Pencil size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Edit This Class</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sx-menu-row sx-menu-row-danger"
                    data-testid="class-action-leave"
                    onClick={() => {
                      leaveClass(cls.id)
                      setMenuOpen(false)
                      onNotice?.(`Left ${cls.name}`)
                      onNavigate(`/school/${encodeURIComponent(cls.schoolId)}`)
                    }}
                  >
                    <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Leave</span>
                  </button>
                </MenuPanel>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Small centred switch: Classwork and Stream */}
      <div className="sx-class-tabs-row">
        <CapsuleControl
          choices={CLASS_TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Class Views"
          testId="class-view-tabs"
        />
      </div>

      {tab === 'classwork' ? (
        <div className="sx-classwork" data-testid="class-classwork">
          {/* Large Next Up 3D button at the top */}
          {nextUp && (
            <button
              type="button"
              className="sx-key-choice sx-class-next-up"
              data-testid="class-next-up"
              onClick={() => {
                const path = nextUp.next
                  ? `/course/${encodeURIComponent(nextUp.course.id)}/lesson/${encodeURIComponent(nextUp.next.lessonId)}`
                  : `/course/${encodeURIComponent(nextUp.course.id)}`
                onNavigate(path)
              }}
            >
              <span className="sx-class-next-thumb" aria-hidden="true">
                <PixelSceneCanvas
                  scene={sceneIdForCourse(nextUp.course.id)}
                  hue={nextUp.course.cover.hue as SyntaxHue}
                  dark={dark}
                  staticOnly={true}
                  className="sx-course-pixel-canvas"
                />
              </span>
              <span className="sx-class-next-copy">
                <span className="sx-class-next-kicker">Next Up</span>
                <span className="sx-class-next-title">{nextUp.next?.lessonTitle ?? nextUp.course.name}</span>
                <span className="sx-class-next-meta">{nextUp.course.name}</span>
              </span>
              <span className="sx-class-next-go" aria-hidden="true">
                <ArrowRight size={20} strokeWidth={2.3} />
              </span>
            </button>
          )}

          {/* Topics in the teacher's order, each a shelf of 3D course buttons */}
          {cls.topics.map(topic => (
            <section key={topic.id} className="sx-class-topic">
              <h2 className="sx-class-topic-title">{topic.title}</h2>
              <div className="sx-class-shelf">
                {topic.courseIds.map(courseId => {
                  const course = coursesById.get(courseId)
                  if (!course) return null
                  const done = finishedLessonCount(course)
                  const total = course.lessons.length
                  const finished = total > 0 && done >= total
                  return (
                    <button
                      key={course.id}
                      type="button"
                      className={`sx-key-choice sx-course-3d-btn${finished ? ' is-finished' : ''}`}
                      data-testid={`class-course-${course.id}`}
                      onClick={() => onNavigate(`/course/${encodeURIComponent(course.id)}`)}
                    >
                      <span className="sx-course-3d-thumb" aria-hidden="true">
                        <PixelSceneCanvas
                          scene={sceneIdForCourse(course.id)}
                          hue={course.cover.hue as SyntaxHue}
                          dark={dark}
                          staticOnly={true}
                          className="sx-course-pixel-canvas"
                        />
                      </span>
                      <span className="sx-course-3d-copy">
                        <span className="sx-course-3d-name">{course.name}</span>
                        <span className="sx-course-3d-meta">
                          {finished ? 'Finished' : done > 0 ? `${done} of ${total} Lessons` : `${total} Lessons`}
                        </span>
                      </span>
                      {finished && (
                        <span className="sx-course-3d-done" aria-label="Finished">
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <ul className="sx-class-stream" data-testid="class-stream">
          {cls.stream.map(item => (
            <li key={item.id}>
              <button
                type="button"
                className="sx-key-choice sx-stream-row"
                data-testid={`stream-item-${item.id}`}
                onClick={() => {
                  const path = item.lessonId
                    ? `/course/${encodeURIComponent(item.courseId)}/lesson/${encodeURIComponent(item.lessonId)}`
                    : `/course/${encodeURIComponent(item.courseId)}`
                  onNavigate(path)
                }}
              >
                <span className="sx-stream-text">{item.text}</span>
                <span className="sx-stream-when">{item.when}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <EditClassSheet
        cls={cls}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={msg => onNotice?.(msg)}
      />
    </m.div>
  )
}
