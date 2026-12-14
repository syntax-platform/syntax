import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useSearch } from 'wouter'
import { m, useReducedMotion } from 'framer-motion'
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Link2,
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
import {
  duePriorityRank,
  getDemoClass,
  getDemoSchool,
  getDemoTeacher,
  isDueSoon,
  type ClassWorkItem,
} from '../v3/demoData'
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
type ClassworkSort = 'teacher' | 'due' | 'newest'

const CLASS_TABS: readonly CapsuleChoice<ClassViewTab>[] = [
  { value: 'stream', label: 'Stream' },
  { value: 'classwork', label: 'Classwork' },
]

const SORT_OPTIONS: ReadonlyArray<{ id: ClassworkSort; label: string }> = [
  { id: 'teacher', label: 'By Topic' },
  { id: 'due', label: 'Due Date' },
  { id: 'newest', label: 'Newest' },
]

export interface ClassPageProps {
  schoolId: string
  classId: string
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

interface ResolvedWorkRow {
  id: string
  topicId: string
  topicTitle: string
  course: SiteCourse
  lessonId?: string
  due?: string
  posted: string
  completed: boolean
  doneSteps: number
  totalSteps: number
  orderIndex: number
}

/**
 * Inside a Class (AGREED.md section 3, R3, R8, R15):
 * - Collapsible sticky class banner (shrinks smoothly on scroll; 3 non-wrapping rows on phone).
 * - Copyable class code pill (R3), Official check / community badge, Update only when changed.
 * - Opens on Stream first (owner-approved layout kept and refined; finished attachments calm with no Start).
 * - Classwork grouped by topic in teacher's order by default, with Sort as a second choice;
 *   Finished and Archived sit in closed folders at the bottom (no Hide Done toggle).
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

  const [collapsed, setCollapsed] = useState(false)
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all')
  const [sortBy, setSortBy] = useState<ClassworkSort>('teacher')
  const [sortMenuOpen, setSortMenuOpen] = useState(false)
  const [topicMenuOpen, setTopicMenuOpen] = useState(false)
  const [finishedOpen, setFinishedOpen] = useState(false)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({})
  const [menuOpen, setMenuOpen] = useState(false)
  const [standingTipOpen, setStandingTipOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const dotsRef = useRef<HTMLButtonElement>(null)
  const sortRef = useRef<HTMLButtonElement>(null)
  const topicRef = useRef<HTMLButtonElement>(null)

  // Lightweight passive scroll listener to collapse the sticky banner with zero layout reads.
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 44
      setCollapsed(prev => (prev === next ? prev : next))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const coursesById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])

  const { topicDefs, activeTopics, finishedRows, archivedRows } = useMemo(() => {
    if (!cls) {
      return {
        topicDefs: [] as Array<{ id: string; title: string }>,
        activeTopics: [] as Array<{ id: string; title: string; rows: ResolvedWorkRow[] }>,
        finishedRows: [] as ResolvedWorkRow[],
        archivedRows: [] as ResolvedWorkRow[],
      }
    }
    const defs: Array<{ id: string; title: string }> = []
    const active: Array<{ id: string; title: string; rows: ResolvedWorkRow[] }> = []
    const finished: ResolvedWorkRow[] = []
    const archived: ResolvedWorkRow[] = []
    let orderIdx = 0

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

      const topicUnfinishedRows: ResolvedWorkRow[] = []
      let hasAnyNonArchived = false

      for (const entry of entries) {
        const course = coursesById.get(entry.courseId)
        if (!course) continue
        const doneSteps = finishedLessonCount(course)
        const totalSteps = course.lessons.length
        const completed = totalSteps > 0 && doneSteps >= totalSteps
        const row: ResolvedWorkRow = {
          id: entry.id,
          topicId: topic.id,
          topicTitle: topic.title,
          course,
          lessonId: entry.lessonId,
          due: entry.due,
          posted: entry.posted,
          completed,
          doneSteps,
          totalSteps,
          orderIndex: orderIdx++,
        }
        if (topic.archived || entry.archived) {
          archived.push(row)
        } else {
          hasAnyNonArchived = true
          if (completed) finished.push(row)
          else topicUnfinishedRows.push(row)
        }
      }

      if (!topic.archived && hasAnyNonArchived) {
        defs.push({ id: topic.id, title: topic.title })
      }
      if (!topic.archived && topicUnfinishedRows.length > 0) {
        active.push({ id: topic.id, title: topic.title, rows: topicUnfinishedRows })
      }
    }

    return { topicDefs: defs, activeTopics: active, finishedRows: finished, archivedRows: archived }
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
  const hasUpdate = !cls.past && classHasPendingUpdate(student, cls)
  const standingExplanation =
    cls.standing === 'official'
      ? `Official. Made by ${teacher.name}.`
      : `Unofficial. Made by ${cls.creatorName ?? 'Student A'}.`

  const filteredTopics = activeTopics.filter(
    topic => selectedTopicId === 'all' || topic.id === selectedTopicId,
  )
  const filteredFinished = finishedRows.filter(
    row => selectedTopicId === 'all' || row.topicId === selectedTopicId,
  )

  const flatSortedRows = useMemo(() => {
    const all = filteredTopics.flatMap(t => t.rows)
    if (sortBy === 'due') {
      return [...all].sort(
        (a, b) => duePriorityRank(a.due) - duePriorityRank(b.due) || a.orderIndex - b.orderIndex,
      )
    }
    if (sortBy === 'newest') {
      return [...all].sort((a, b) => a.orderIndex - b.orderIndex)
    }
    return all
  }, [filteredTopics, sortBy])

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

  const handleCopyLink = () => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}#/join/${encodeURIComponent(cls.schoolId)}/${encodeURIComponent(cls.id)}`
        : `#/join/${cls.schoolId}/${cls.id}`
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {})
    }
    onNotice?.(`Copied class link for ${cls.name}`)
  }

  const sortLabel = SORT_OPTIONS.find(o => o.id === sortBy)?.label ?? 'By Topic'
  const selectedTopicLabel =
    selectedTopicId === 'all'
      ? 'All Topics'
      : topicDefs.find(t => t.id === selectedTopicId)?.title ?? 'All Topics'
  const useTopicDropdown = topicDefs.length > 5

  const renderWorkRow = (row: ResolvedWorkRow, showTopic = false) => {
    const started = row.doneSteps > 0 && !row.completed
    const stepPct = row.totalSteps > 0 ? Math.round((row.doneSteps / row.totalSteps) * 100) : 0
    const dueUrgent = !row.completed && isDueSoon(row.due)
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
          <span className="sx-cw-row-meta-line">
            {showTopic && <span className="sx-cw-row-meta">{row.topicTitle}</span>}
            {row.due && row.due !== 'No Due Date' && !row.completed && (
              <span className={`sx-cw-due-chip${dueUrgent ? ' is-soon' : ''}`}>
                {row.due}
              </span>
            )}
            <span className="sx-cw-row-meta">{row.posted}</span>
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
          <span className="sx-cw-review-tag">Review</span>
        ) : (
          <span className="sx-stream-att-action">
            <span>{started ? 'Continue' : 'Start'}</span>
            <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
          </span>
        )}
      </button>
    )
  }

  return (
    <m.div
      className="sx-class-page"
      data-testid="page-class"
      data-class-id={cls.id}
      style={
        {
          ['--class-l' as string]: dark ? pair.dark : pair.light,
        } as CSSProperties
      }
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={`sx-class-sticky-shell${collapsed ? ' is-collapsed' : ''}`}>
        <header
          className={`sx-class-header${collapsed ? ' is-collapsed' : ''}`}
          data-testid="class-sticky-header"
        >
          <ClassBannerPattern colour={cls.colour} className="sx-class-hero-pattern" />

          {/* Row 1 on phone / Left back + Right actions on desktop */}
          <div className="sx-class-header-top">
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
                  data-testid="class-code-pill"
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
                    <BadgeCheck size={15} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Users size={14} strokeWidth={2.4} aria-hidden="true" />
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
                  <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={24} />
                  <span>{teacher.name}</span>
                </span>
                <span className="sx-class-grade-dot" aria-hidden="true" />
                <span className="sx-class-grade-label">
                  {cls.past ? cls.pastTerm ?? 'Last Year' : cls.grade}
                </span>
                {cls.creatorName && cls.creatorName !== teacher.name && (
                  <span className="sx-class-creator" data-testid="class-creator">
                    Lessons by {cls.creatorName}
                  </span>
                )}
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
                    onNotice?.(`${cls.name} is up to date. Your progress is kept.`)
                  }}
                >
                  <span className="sx-class-update-dot" aria-hidden="true" />
                  <RefreshCw size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Update</span>
                </Key>
              )}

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
                    {!cls.past && (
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
                    )}
                    <MenuItem
                      icon={<Link2 size={15} strokeWidth={2} />}
                      testId="class-action-copy-link"
                      onSelect={() => {
                        handleCopyLink()
                        setMenuOpen(false)
                      }}
                    >
                      Copy Class Link
                    </MenuItem>
                    {!cls.past && (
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
                    )}
                    <MenuItem
                      icon={<Trash2 size={15} strokeWidth={2} />}
                      testId="class-action-leave"
                      danger={true}
                      onSelect={() => {
                        leaveClass(cls.id)
                        setMenuOpen(false)
                        onNotice?.(cls.past ? `Removed ${cls.name}` : `Left ${cls.name}`)
                        onNavigate(`/school/${encodeURIComponent(cls.schoolId)}`)
                      }}
                    >
                      {cls.past ? 'Remove' : 'Leave'}
                    </MenuItem>
                  </MenuPanel>
                )}
              </div>
            </div>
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
      </div>

      {tab === 'stream' ? (
        <section className="sx-stream-feed" aria-label="Class Stream" data-testid="class-stream">
          {cls.stream.length === 0 ? (
            <div className="sx-cw-empty" data-testid="class-stream-empty">
              <p>No Posts Yet</p>
              <Key size="small" width="words" tone="quiet" onClick={() => setTab('classwork')}>
                Open Classwork
              </Key>
            </div>
          ) : (
            cls.stream.map((post, postIdx) => {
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
              const isLong = post.text.length > 220
              const isExpanded = Boolean(expandedPosts[post.id])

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
                      <span className="sx-stream-post-meta-row">
                        <span className="sx-stream-post-when">{post.when}</span>
                        {post.due && !allDone && (
                          <span className="sx-stream-due-chip">{post.due}</span>
                        )}
                      </span>
                    </div>

                    {allDone && (
                      <span className="sx-stream-post-done-chip" aria-label="All lessons done">
                        <Check size={13} strokeWidth={3} aria-hidden="true" />
                        <span>Done</span>
                      </span>
                    )}
                  </div>

                  <p className={`sx-stream-post-body${isLong && !isExpanded ? ' is-clamped' : ''}`}>
                    {post.text}
                  </p>
                  {isLong && (
                    <button
                      type="button"
                      className="sx-stream-more-link"
                      onClick={() =>
                        setExpandedPosts(prev => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                    >
                      {isExpanded ? 'Less' : 'More'}
                    </button>
                  )}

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
                              <span className="sx-stream-att-meta is-done">Done</span>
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
                                {totalSteps > 0 ? `${totalSteps} Steps` : 'Interactive Lesson'}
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
            })
          )}
        </section>
      ) : (
        <div className="sx-classwork" data-testid="class-classwork">
          {/* Toolbar: Topic filter + Sort (second choice). No Hide Done toggle (R8). */}
          <div className="sx-cw-toolbar" data-testid="classwork-toolbar">
            {useTopicDropdown ? (
              <div className="sx-cw-menu-host">
                <button
                  ref={topicRef}
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-expanded={topicMenuOpen}
                  data-testid="classwork-topic-dropdown"
                  onClick={() => setTopicMenuOpen(o => !o)}
                >
                  <span>{selectedTopicLabel}</span>
                  <ChevronDown size={14} strokeWidth={2.3} aria-hidden="true" />
                </button>
                {topicMenuOpen && (
                  <MenuPanel
                    open={topicMenuOpen}
                    onClose={() => setTopicMenuOpen(false)}
                    anchorRef={topicRef}
                    ariaLabel="Filter by Topic"
                    align="start"
                  >
                    <MenuItem
                      onSelect={() => {
                        setSelectedTopicId('all')
                        setTopicMenuOpen(false)
                      }}
                    >
                      All Topics
                    </MenuItem>
                    {topicDefs.map(topic => (
                      <MenuItem
                        key={topic.id}
                        onSelect={() => {
                          setSelectedTopicId(topic.id)
                          setTopicMenuOpen(false)
                        }}
                      >
                        {topic.title}
                      </MenuItem>
                    ))}
                  </MenuPanel>
                )}
              </div>
            ) : (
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
                {topicDefs.map(topic => (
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
            )}

            <div className="sx-cw-menu-host sx-cw-sort-host">
              <button
                ref={sortRef}
                type="button"
                className="sx-key-choice"
                data-size="compact"
                aria-expanded={sortMenuOpen}
                data-testid="classwork-sort-trigger"
                onClick={() => setSortMenuOpen(o => !o)}
              >
                <ArrowUpDown size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Sort: {sortLabel}</span>
              </button>
              {sortMenuOpen && (
                <MenuPanel
                  open={sortMenuOpen}
                  onClose={() => setSortMenuOpen(false)}
                  anchorRef={sortRef}
                  ariaLabel="Sort Classwork"
                  align="end"
                  testId="classwork-sort-menu"
                >
                  {SORT_OPTIONS.map(opt => (
                    <MenuItem
                      key={opt.id}
                      testId={`classwork-sort-${opt.id}`}
                      onSelect={() => {
                        setSortBy(opt.id)
                        setSortMenuOpen(false)
                      }}
                    >
                      {opt.label}
                    </MenuItem>
                  ))}
                </MenuPanel>
              )}
            </div>
          </div>

          {filteredTopics.length === 0 ? (
            <div className="sx-cw-empty" data-testid="classwork-empty">
              <p>
                {filteredFinished.length > 0 ? 'All active work is finished.' : 'No classwork yet.'}
              </p>
            </div>
          ) : sortBy === 'teacher' ? (
            <div className="sx-cw-topics">
              {filteredTopics.map(topic => (
                <section
                  key={topic.id}
                  className="sx-cw-topic"
                  aria-label={topic.title}
                  data-testid={`cw-topic-${topic.id}`}
                >
                  <div className="sx-cw-topic-head">
                    <h2 className="sx-cw-topic-title">{topic.title}</h2>
                  </div>
                  <div className="sx-cw-list">
                    {topic.rows.map(row => renderWorkRow(row, false))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="sx-cw-list" data-testid="classwork-sorted-list">
              {flatSortedRows.map(row => renderWorkRow(row, true))}
            </div>
          )}

          {/* Closed Finished folder at the bottom (AGREED.md section 3 & R8) */}
          {filteredFinished.length > 0 && (
            <section className="sx-cw-folder" aria-label="Finished" data-testid="classwork-finished">
              <button
                type="button"
                className="sx-key-choice sx-cw-archive-toggle"
                aria-expanded={finishedOpen}
                data-testid="classwork-finished-toggle"
                onClick={() => setFinishedOpen(open => !open)}
              >
                <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
                <span className="sx-cw-archive-label">Finished</span>
                <span className="sx-cw-archive-count">{filteredFinished.length}</span>
                <ChevronDown
                  size={16}
                  strokeWidth={2.2}
                  className={`sx-past-chevron${finishedOpen ? ' is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {finishedOpen && (
                <div className="sx-cw-list sx-cw-archive-list" data-testid="classwork-finished-list">
                  {filteredFinished.map(row => renderWorkRow(row, true))}
                </div>
              )}
            </section>
          )}

          {/* Closed Archived folder at the bottom */}
          {archivedRows.length > 0 && (
            <section className="sx-cw-archive" aria-label="Archived" data-testid="classwork-archive">
              <button
                type="button"
                className="sx-key-choice sx-cw-archive-toggle"
                aria-expanded={archivedOpen}
                data-testid="classwork-archive-toggle"
                onClick={() => setArchivedOpen(open => !open)}
              >
                <Archive size={16} strokeWidth={2.1} aria-hidden="true" />
                <span className="sx-cw-archive-label">Archived</span>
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
                        <span className="sx-cw-review-tag">Review</span>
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

      {!cls.past && (
        <EditClassSheet
          cls={cls}
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={msg => onNotice?.(msg)}
        />
      )}
    </m.div>
  )
}
