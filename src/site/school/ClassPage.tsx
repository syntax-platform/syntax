import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearch } from 'wouter'
import { m, useReducedMotion } from 'framer-motion'
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Pin,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { Key } from '../ui/key'
import { MenuItem, MenuPanel } from '../ui/menu'
import { getDemoClass, getDemoSchool, getDemoTeacher, type ClassWorkItem } from '../v3/demoData'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { ClassBannerPattern } from '../v3/V3Icons'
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

type ClassViewTab = 'stream' | 'classwork'

const CLASS_TABS: readonly CapsuleChoice<ClassViewTab>[] = [
  { value: 'stream', label: 'Stream' },
  { value: 'classwork', label: 'Classwork' },
]

export interface ClassPageProps {
  schoolId: string
  classId: string
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

interface ResolvedWorkRow {
  id: string
  topicTitle: string
  course: SiteCourse
  lessonId?: string
  due?: string
  posted: string
  completed: boolean
  doneSteps: number
  totalSteps: number
}

/**
 * Inside a Class:
 * - Clean classroom banner with bespoke subject pattern, one-tap copyable
 *   class code pill, teacher portrait and standing badge, Update action, and menu.
 * - Centered Stream | Classwork switcher right below the banner.
 * - Opens on centered STREAM first: teacher announcements newest first with
 *   clear Done vs Active hierarchy and crisp 3D lesson attachments.
 * - Centered CLASSWORK: topic filter bar + Hide Completed toggle, clean topic
 *   sections, and Archived Work collapsed in a dropdown at the bottom.
 */
export function ClassPage({ schoolId, classId, onNavigate, onNotice }: ClassPageProps) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const reduced = Boolean(useReducedMotion())
  const student = useStudentState()
  const { allKnown } = useSiteCourses()
  const searchString = useSearch()

  const baseClass = getDemoClass(classId)
  const override = baseClass ? student.classOverrides[baseClass.id] : undefined
  const cls = baseClass
    ? {
        ...baseClass,
        teacherId: override?.teacherId ?? baseClass.teacherId,
        grade: override?.grade ?? baseClass.grade,
      }
    : null

  const initialTab: ClassViewTab =
    new URLSearchParams(searchString).get('tab') === 'classwork' ? 'classwork' : 'stream'
  const highlightLatest = new URLSearchParams(searchString).get('highlight') === 'latest'
  const [tab, setTab] = useState<ClassViewTab>(initialTab)

  useEffect(() => {
    const requested = new URLSearchParams(searchString).get('tab')
    if (requested === 'classwork') setTab('classwork')
    else if (requested === 'stream') setTab('stream')
  }, [searchString])

  const [selectedTopicId, setSelectedTopicId] = useState<string>('all')
  const [hideCompleted, setHideCompleted] = useState(false)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [standingTipOpen, setStandingTipOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)

  const coursesById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])

  const { activeTopics, archivedRows } = useMemo(() => {
    if (!cls) {
      return {
        activeTopics: [] as Array<{ id: string; title: string; rows: ResolvedWorkRow[] }>,
        archivedRows: [] as ResolvedWorkRow[],
      }
    }
    const active: Array<{ id: string; title: string; rows: ResolvedWorkRow[] }> = []
    const archived: ResolvedWorkRow[] = []

    for (const topic of cls.topics) {
      const entries: readonly ClassWorkItem[] =
        topic.items && topic.items.length > 0
          ? topic.items
          : topic.courseIds.map((courseId, i) => ({
              id: `${topic.id}-${courseId}-${i}`,
              courseId,
              posted: topic.archived ? 'Archived' : 'Assigned',
              archived: topic.archived,
            }))

      const topicActiveRows: ResolvedWorkRow[] = []
      for (const entry of entries) {
        const course = coursesById.get(entry.courseId)
        if (!course) continue
        const doneSteps = finishedLessonCount(course)
        const totalSteps = course.lessons.length
        const completed = totalSteps > 0 && doneSteps >= totalSteps
        const row: ResolvedWorkRow = {
          id: entry.id,
          topicTitle: topic.title,
          course,
          lessonId: entry.lessonId,
          due: entry.due,
          posted: entry.posted,
          completed,
          doneSteps,
          totalSteps,
        }
        if (topic.archived || entry.archived) {
          archived.push(row)
        } else {
          topicActiveRows.push(row)
        }
      }
      if (!topic.archived && topicActiveRows.length > 0) {
        active.push({ id: topic.id, title: topic.title, rows: topicActiveRows })
      }
    }

    return { activeTopics: active, archivedRows: archived }
  }, [cls, coursesById])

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

  const visibleTopics = activeTopics
    .filter(topic => selectedTopicId === 'all' || topic.id === selectedTopicId)
    .map(topic => ({
      ...topic,
      rows: hideCompleted ? topic.rows.filter(row => !row.completed) : topic.rows,
    }))
    .filter(topic => topic.rows.length > 0)

  const openLessonPath = (courseId: string, lessonId?: string) => {
    const path = lessonId
      ? `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`
      : `/course/${encodeURIComponent(courseId)}`
    onNavigate(path)
  }

  const handleCopyCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(cls.code).catch(() => {})
    }
    setCopiedCode(true)
    onNotice?.(`Copied class code ${cls.code}`)
    window.setTimeout(() => setCopiedCode(false), 1800)
  }

  return (
    <m.div
      className="sx-class-page"
      data-testid="page-class"
      data-class-id={cls.id}
      style={{
        ['--class-l' as string]: dark ? pair.dark : pair.light,
      }}
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="sx-class-header" data-testid="class-sticky-header">
        <ClassBannerPattern colour={cls.colour} className="sx-class-hero-pattern" />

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
                className="sx-class-code-pill"
                title={`Copy class code ${cls.code}`}
                aria-label={`Copy class code ${cls.code}`}
                onClick={handleCopyCode}
              >
                <span>{cls.code}</span>
                {copiedCode ? (
                  <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                ) : (
                  <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
                )}
              </button>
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
                  <BadgeCheck size={14} strokeWidth={2.5} aria-hidden="true" />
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
                <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={26} />
                <span>{teacher.name}</span>
              </span>
              <span className="sx-class-grade-dot" aria-hidden="true" />
              <span className="sx-class-grade-label">{cls.grade}</span>
              {cls.creatorName && cls.creatorName !== teacher.name && (
                <span className="sx-class-creator" data-testid="class-creator">
                  Lessons by {cls.creatorName}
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
                className="sx-class-header-more-btn"
                aria-label={`More options for ${cls.name}`}
                aria-expanded={menuOpen}
                data-testid="class-more-btn"
                onClick={() => setMenuOpen(o => !o)}
              >
                <MoreHorizontal size={18} strokeWidth={2.3} aria-hidden="true" />
              </button>

              {menuOpen && (
                <MenuPanel
                  open={menuOpen}
                  onClose={() => setMenuOpen(false)}
                  anchorRef={dotsRef}
                  ariaLabel={`Actions for ${cls.name}`}
                  align="end"
                  testId="class-more-menu"
                >
                  <MenuItem
                    icon={<Pin size={15} strokeWidth={2} />}
                    testId="class-action-pin"
                    onSelect={() => {
                      togglePinClass(cls.id)
                      onNotice?.(pinned ? 'Unpinned class' : 'Pinned class to the front')
                      setMenuOpen(false)
                    }}
                  >
                    {pinned ? 'Unpin' : 'Pin'}
                  </MenuItem>
                  <MenuItem
                    icon={<Pencil size={15} strokeWidth={2} />}
                    testId="class-action-edit"
                    onSelect={() => {
                      setEditOpen(true)
                      setMenuOpen(false)
                    }}
                  >
                    Edit This Class
                  </MenuItem>
                  <MenuItem
                    icon={<Trash2 size={15} strokeWidth={2} />}
                    testId="class-action-leave"
                    danger={true}
                    onSelect={() => {
                      leaveClass(cls.id)
                      setMenuOpen(false)
                      onNotice?.(`Left ${cls.name}`)
                      onNavigate(`/school/${encodeURIComponent(cls.schoolId)}`)
                    }}
                  >
                    Leave
                  </MenuItem>
                </MenuPanel>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="sx-class-tabs-row">
        <CapsuleControl
          choices={CLASS_TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Class Views"
          testId="class-view-tabs"
        />
      </div>

      {tab === 'stream' ? (
        <section className="sx-stream-feed" aria-label="Class Stream" data-testid="class-stream">
          {cls.stream.map((post, postIdx) => {
            const author = getDemoTeacher(post.authorId ?? cls.teacherId)
            const rawAttachments =
              post.attachments && post.attachments.length > 0
                ? post.attachments
                : [{ courseId: post.courseId, lessonId: post.lessonId }]

            const resolvedAtts = rawAttachments.map(att => {
              const course = coursesById.get(att.courseId)
              const doneSteps = course ? finishedLessonCount(course) : 0
              const totalSteps = course?.lessons.length ?? 0
              const completed = totalSteps > 0 && doneSteps >= totalSteps
              return { att, course, doneSteps, totalSteps, completed }
            })

            const allDone = resolvedAtts.length > 0 && resolvedAtts.every(item => item.completed)
            const isSingle = resolvedAtts.length === 1

            return (
              <article
                key={post.id}
                className={`sx-stream-post${allDone ? ' is-all-done' : ''}${highlightLatest && postIdx === 0 ? ' is-highlighted' : ''}`}
                data-testid={`stream-post-${post.id}`}
              >
                <div className="sx-stream-post-head">
                  <TeacherAvatar avatar={author.avatar} name={author.name} size={40} />
                  <div className="sx-stream-post-author-meta">
                    <span className="sx-stream-post-author">
                      {author.name}
                      {author.role === 'teacher' && (
                        <BadgeCheck size={14} strokeWidth={2.4} className="sx-stream-author-badge" aria-label="Teacher" />
                      )}
                    </span>
                    <span className="sx-stream-post-when">{post.when}</span>
                  </div>

                  {allDone && (
                    <span className="sx-stream-post-done-chip" aria-label="All lessons done">
                      <Check size={13} strokeWidth={3} aria-hidden="true" />
                      <span>Done</span>
                    </span>
                  )}
                </div>

                <p className="sx-stream-post-body">{post.text}</p>

                <div className={`sx-stream-attachments${isSingle ? ' is-single' : ''}`}>
                  {resolvedAtts.map(({ att, course, doneSteps, totalSteps, completed }, idx) => {
                    const label = att.label ?? course?.name ?? 'Open Lesson'
                    const hue = (course?.cover.hue ?? cls.colour) as SyntaxHue
                    const stepPct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0
                    const started = doneSteps > 0 && !completed
                    return (
                      <button
                        key={`${post.id}-${att.courseId}-${idx}`}
                        type="button"
                        className={`sx-key-choice sx-stream-attachment${completed ? ' is-completed' : ''}${isSingle ? ' is-single' : ''}`}
                        data-testid={idx === 0 ? `stream-item-${post.id}` : `stream-item-${post.id}-${idx}`}
                        onClick={() => openLessonPath(att.courseId, att.lessonId)}
                      >
                        <span className="sx-stream-att-thumb" aria-hidden="true">
                          <PixelSceneCanvas
                            scene={sceneIdForCourse(att.courseId)}
                            hue={hue}
                            dark={dark}
                            staticOnly={true}
                            className="sx-course-pixel-canvas"
                          />
                          {completed && (
                            <span className="sx-att-thumb-check">
                              <Check size={12} strokeWidth={3.2} />
                            </span>
                          )}
                        </span>

                        <span className="sx-stream-att-copy">
                          <span className="sx-stream-att-title">{label}</span>
                          {completed ? (
                            <span className="sx-stream-att-meta is-done">Done · Review</span>
                          ) : started ? (
                            <span className="sx-stream-att-progress">
                              <span className="sx-mini-bar" aria-hidden="true">
                                <span className="sx-mini-bar-fill" style={{ width: `${stepPct}%` }} />
                              </span>
                              <span className="sx-stream-att-meta">
                                {doneSteps} of {totalSteps} Steps
                              </span>
                            </span>
                          ) : (
                            <span className="sx-stream-att-meta">
                              {totalSteps > 0 ? `${totalSteps} Interactive Steps` : 'Interactive Lesson'}
                            </span>
                          )}
                        </span>

                        {!completed && (
                          <span className="sx-stream-att-action">
                            <span>{started ? 'Continue' : 'Start'}</span>
                            <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </article>
            )
          })}
        </section>
      ) : (
        <div className="sx-classwork" data-testid="class-classwork">
          {/* Topic filter bar + Hide Completed toggle */}
          <div className="sx-cw-toolbar" data-testid="classwork-toolbar">
            <div className="sx-cw-topic-filters" role="group" aria-label="Filter by Topic">
              <button
                type="button"
                className="sx-key-choice"
                data-size="compact"
                aria-pressed={selectedTopicId === 'all'}
                data-testid="classwork-topic-all"
                onClick={() => setSelectedTopicId('all')}
              >
                All Topics
              </button>
              {activeTopics.map(topic => (
                <button
                  key={topic.id}
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-pressed={selectedTopicId === topic.id}
                  data-testid={`classwork-topic-${topic.id}`}
                  onClick={() => setSelectedTopicId(topic.id)}
                >
                  {topic.title}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="sx-key-choice sx-cw-hide-done"
              data-size="compact"
              aria-pressed={hideCompleted}
              data-testid="classwork-hide-completed"
              onClick={() => setHideCompleted(h => !h)}
            >
              {hideCompleted ? <Eye size={15} strokeWidth={2.2} aria-hidden="true" /> : <EyeOff size={15} strokeWidth={2.2} aria-hidden="true" />}
              <span>{hideCompleted ? 'Show Completed' : 'Hide Completed'}</span>
            </button>
          </div>

          {visibleTopics.length === 0 ? (
            <div className="sx-cw-empty" data-testid="classwork-empty">
              <p>{hideCompleted ? 'Every lesson here is completed.' : 'No classwork posted yet.'}</p>
              {hideCompleted && (
                <Key size="small" width="words" tone="quiet" onClick={() => setHideCompleted(false)}>
                  Show Completed
                </Key>
              )}
            </div>
          ) : (
            <div className="sx-cw-topics">
              {visibleTopics.map(topic => {
                const topicDone = topic.rows.filter(r => r.completed).length
                return (
                  <section key={topic.id} className="sx-cw-topic" aria-label={topic.title} data-testid={`cw-topic-${topic.id}`}>
                    <div className="sx-cw-topic-head">
                      <h2 className="sx-cw-topic-title">{topic.title}</h2>
                      <span className="sx-cw-topic-tally">
                        {topicDone} of {topic.rows.length} Done
                      </span>
                    </div>

                    <div className="sx-cw-list">
                      {topic.rows.map(row => {
                        const started = row.doneSteps > 0 && !row.completed
                        const stepPct = row.totalSteps > 0 ? Math.round((row.doneSteps / row.totalSteps) * 100) : 0
                        return (
                          <button
                            key={row.id}
                            type="button"
                            className={`sx-key-choice sx-cw-row${row.completed ? ' is-completed' : ''}`}
                            data-testid={`class-course-${row.course.id}`}
                            data-completed={row.completed ? 'true' : undefined}
                            onClick={() => openLessonPath(row.course.id, row.lessonId)}
                          >
                            <span className="sx-cw-thumb" aria-hidden="true">
                              <PixelSceneCanvas
                                scene={sceneIdForCourse(row.course.id)}
                                hue={row.course.cover.hue as SyntaxHue}
                                dark={dark}
                                staticOnly={true}
                                className="sx-course-pixel-canvas"
                              />
                              {row.completed && (
                                <span className="sx-att-thumb-check">
                                  <Check size={12} strokeWidth={3.2} />
                                </span>
                              )}
                            </span>
                            <span className="sx-cw-row-copy">
                              <span className="sx-cw-row-name">{row.course.name}</span>
                              <span className="sx-cw-row-meta">
                                {row.due && row.due !== 'No Due Date' ? `${row.due} · ${row.posted}` : row.posted}
                              </span>
                              {started && (
                                <span className="sx-stream-att-progress">
                                  <span className="sx-mini-bar" aria-hidden="true">
                                    <span className="sx-mini-bar-fill" style={{ width: `${stepPct}%` }} />
                                  </span>
                                  <span className="sx-cw-row-meta">
                                    {row.doneSteps} of {row.totalSteps} Steps
                                  </span>
                                </span>
                              )}
                            </span>
                            {row.completed ? (
                              <span className="sx-cw-done-badge" aria-label="Completed">
                                <Check size={14} strokeWidth={3} aria-hidden="true" />
                                <span>Done</span>
                              </span>
                            ) : (
                              <span className="sx-stream-att-action">
                                <span>{started ? 'Continue' : 'Start'}</span>
                                <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          )}

          {/* Archived Work dropdown at the bottom (closed by default) */}
          {archivedRows.length > 0 && (
            <section className="sx-cw-archive" aria-label="Archived Work" data-testid="classwork-archive">
              <button
                type="button"
                className="sx-key-choice sx-cw-archive-toggle"
                aria-expanded={archivedOpen}
                data-testid="classwork-archive-toggle"
                onClick={() => setArchivedOpen(open => !open)}
              >
                <Archive size={16} strokeWidth={2.1} aria-hidden="true" />
                <span className="sx-cw-archive-label">Archived Work</span>
                <span className="sx-cw-archive-count">{archivedRows.length}</span>
                <ChevronDown
                  size={16}
                  strokeWidth={2.2}
                  className={`sx-past-chevron${archivedOpen ? ' is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {archivedOpen && (
                <div className="sx-cw-list sx-cw-archive-list" data-testid="classwork-archive-list">
                  {archivedRows.map(row => (
                    <button
                      key={row.id}
                      type="button"
                      className={`sx-key-choice sx-cw-row is-archived${row.completed ? ' is-completed' : ''}`}
                      data-testid={`archived-course-${row.course.id}`}
                      onClick={() => openLessonPath(row.course.id, row.lessonId)}
                    >
                      <span className="sx-cw-thumb" aria-hidden="true">
                        <PixelSceneCanvas
                          scene={sceneIdForCourse(row.course.id)}
                          hue={row.course.cover.hue as SyntaxHue}
                          dark={dark}
                          staticOnly={true}
                          className="sx-course-pixel-canvas"
                        />
                      </span>
                      <span className="sx-cw-row-copy">
                        <span className="sx-cw-row-name">{row.course.name}</span>
                        <span className="sx-cw-row-meta">
                          {row.topicTitle} · {row.posted}
                        </span>
                      </span>
                      {row.completed ? (
                        <span className="sx-cw-done-badge" aria-label="Completed">
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                          <span>Done</span>
                        </span>
                      ) : (
                        <span className="sx-cw-archived-tag">Archived</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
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
