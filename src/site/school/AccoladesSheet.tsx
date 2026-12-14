import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Lock, RotateCw } from 'lucide-react'
import { useLocation } from 'wouter'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { logDebug } from '../core/log'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import type { CourseCoverHue } from '../library/libraryModel'
import { HoloCard, type HoloCardOfficial } from '../v3/pixelCards/HoloCard'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import {
  allCourseIdsOfClass,
  getDemoSchool,
  getDemoTeacher,
  pastClassesForSchool,
  type DemoClass,
  type DemoSchool,
  type DemoTeacher,
} from '../v3/demoData'
import { getAllJoinedActiveClasses, useStudentState } from '../v3/studentStore'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { AccoladeGlyph, EverythingGlyph, SubjectGlyph } from '../v3/V3Icons'
import { markAccoladesSeen } from './AccoladesButton'
import './accolades.css'

interface AccoladePocket {
  id: string
  title: string
  subtitle?: string
  hue: CourseCoverHue
  kind: 'class' | 'installed' | 'subject' | 'past'
  officialClass?: boolean
  school?: DemoSchool | null
  teacher?: DemoTeacher
  subjectIcon?: string
  courses: SiteCourse[]
  newestEarnedAt: number
}

const SUBJECT_HUES: Readonly<Record<string, CourseCoverHue>> = {
  Math: 'blue',
  Science: 'orange',
  Computing: 'emerald',
  Data: 'violet',
  English: 'rose',
}

const NO_SUBJECT = 'More Lessons'

function isEarned(course: SiteCourse): boolean {
  return course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length
}

function formatEarnedDate(finishedAt: number | null): string {
  if (!finishedAt) return 'Earned'
  try {
    const d = new Date(finishedAt)
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    return `Earned ${label}`
  } catch {
    return 'Earned'
  }
}

function newestEarnedTimestamp(courses: readonly SiteCourse[]): number {
  let latest = 0
  for (const c of courses) {
    if (!isEarned(c)) continue
    const ts = c.progress.finishedAt ?? c.progress.lastOpenedAt ?? 1
    if (ts > latest) latest = ts
  }
  return latest
}

/**
 * Accolades (AGREED.md section 5, R6, R9, R12):
 * - Wide sheet with "X of Y Earned" and a sleek progress bar.
 * - Class pockets (school mode: active classes, Installed, then Past Classes)
 *   or Subject pockets (On My Own mode).
 * - Hovering a pocket fans the peeking card tops.
 * - Pressing a pocket opens a centred carousel (arrows only past 3 cards).
 * - Middle card flips with true two-sided HoloCard.
 * - Locked card offers Open Lesson; earned card does not.
 * - Keyboard: ArrowLeft/ArrowRight move, Enter flips, Esc steps back from carousel to pockets.
 */
export function AccoladesSheet({
  open,
  onClose,
  onNavigate,
  initialCourseId,
  samplesOverride,
}: {
  open: boolean
  onClose: () => void
  onNavigate?: (path: string) => void
  initialCourseId?: string | null
  samplesOverride?: boolean
}) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const [, setLocation] = useLocation()
  const { allKnown } = useSiteCourses({ samples: samplesOverride })
  const student = useStudentState()

  const navigate = useCallback(
    (path: string) => {
      if (onNavigate) onNavigate(path)
      else setLocation(path)
    },
    [onNavigate, setLocation],
  )

  const { pockets, earnedCount, totalCount } = useMemo(() => {
    const byId = new Map(allKnown.map(course => [course.id, course]))
    const list: AccoladePocket[] = []

    if (student.mode === 'school') {
      const assignedIds = new Set<string>()
      const activeClassPockets: AccoladePocket[] = []

      for (const cls of getAllJoinedActiveClasses(student)) {
        const courses = allCourseIdsOfClass(cls)
          .map(id => byId.get(id))
          .filter((c): c is SiteCourse => c !== undefined)
        if (courses.length === 0) continue
        courses.forEach(c => assignedIds.add(c.id))
        const teacher = getDemoTeacher(cls.teacherId)
        const school = getDemoSchool(cls.schoolId)
        activeClassPockets.push({
          id: `class-${cls.id}`,
          title: cls.name,
          subtitle: cls.standing === 'community' ? `Made by ${cls.creatorName ?? 'Student A'}` : teacher.name,
          hue: cls.colour,
          kind: 'class',
          officialClass: cls.standing === 'official',
          school,
          teacher,
          courses,
          newestEarnedAt: newestEarnedTimestamp(courses),
        })
      }

      // Pocket order: newest earned card first, preserving original class order on ties.
      activeClassPockets.sort((a, b) => b.newestEarnedAt - a.newestEarnedAt)
      list.push(...activeClassPockets)

      // One Installed pocket for personal lessons outside active classes.
      const installedCourses = allKnown.filter(c => !assignedIds.has(c.id))
      if (installedCourses.length > 0) {
        list.push({
          id: 'installed',
          title: 'Installed',
          subtitle: 'Personal Lessons',
          hue: 'indigo',
          kind: 'installed',
          courses: installedCourses,
          newestEarnedAt: newestEarnedTimestamp(installedCourses),
        })
      }

      // Past Classes pockets always last.
      const pastSeen = new Set<string>()
      const pastList: DemoClass[] = []
      for (const schoolId of student.joinedSchoolIds) {
        for (const cls of pastClassesForSchool(schoolId)) {
          if (!pastSeen.has(cls.id)) {
            pastSeen.add(cls.id)
            pastList.push(cls)
          }
        }
      }
      for (const cls of pastList) {
        const courses = allCourseIdsOfClass(cls)
          .map(id => byId.get(id))
          .filter((c): c is SiteCourse => c !== undefined)
        if (courses.length === 0) continue
        const teacher = getDemoTeacher(cls.teacherId)
        const school = getDemoSchool(cls.schoolId)
        list.push({
          id: `past-${cls.id}`,
          title: cls.name,
          subtitle: cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year',
          hue: cls.colour,
          kind: 'past',
          officialClass: cls.standing === 'official',
          school,
          teacher,
          courses,
          newestEarnedAt: newestEarnedTimestamp(courses),
        })
      }
    } else {
      // On My Own: one pocket per subject.
      const bySubject = new Map<string, SiteCourse[]>()
      for (const course of allKnown) {
        const subject = course.subject?.trim() || NO_SUBJECT
        bySubject.set(subject, [...(bySubject.get(subject) ?? []), course])
      }
      const subjectPockets: AccoladePocket[] = []
      for (const [subject, courses] of bySubject) {
        subjectPockets.push({
          id: `topic-${subject.toLowerCase().replace(/\s+/g, '-')}`,
          title: subject,
          hue: SUBJECT_HUES[subject] ?? 'blue',
          kind: 'subject',
          subjectIcon: subject,
          courses,
          newestEarnedAt: newestEarnedTimestamp(courses),
        })
      }
      subjectPockets.sort((a, b) => b.newestEarnedAt - a.newestEarnedAt)
      list.push(...subjectPockets)
    }

    let earned = 0
    for (const c of allKnown) {
      if (isEarned(c)) earned += 1
    }

    return { pockets: list, earnedCount: earned, totalCount: allKnown.length }
  }, [allKnown, student])

  const [openPocketId, setOpenPocketId] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [lockedPulseKey, setLockedPulseKey] = useState(0)
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null)

  const activePocket = useMemo(
    () => (openPocketId ? pockets.find(p => p.id === openPocketId) ?? null : null),
    [openPocketId, pockets],
  )

  // Clear new-card dot whenever Accolades opens, and optionally jump straight to a requested card.
  useEffect(() => {
    if (!open) {
      setOpenPocketId(null)
      setActiveIndex(0)
      setFlipped(false)
      return
    }
    markAccoladesSeen(earnedCount)
    if (initialCourseId) {
      const matchPocket = pockets.find(p => p.courses.some(c => c.id === initialCourseId))
      if (matchPocket) {
        const idx = matchPocket.courses.findIndex(c => c.id === initialCourseId)
        setOpenPocketId(matchPocket.id)
        setActiveIndex(Math.max(0, idx))
        setFlipped(false)
      }
    }
  }, [open, earnedCount, initialCourseId, pockets])

  const openPocket = useCallback((pocket: AccoladePocket) => {
    setOpenPocketId(pocket.id)
    // Start on the first earned card if any, else card 0.
    const firstEarned = pocket.courses.findIndex(isEarned)
    setActiveIndex(firstEarned >= 0 ? firstEarned : 0)
    setFlipped(false)
  }, [])

  const closePocket = useCallback(() => {
    setOpenPocketId(null)
    setActiveIndex(0)
    setFlipped(false)
  }, [])

  const stepCard = useCallback(
    (delta: 1 | -1) => {
      if (!activePocket || activePocket.courses.length <= 1) return
      setActiveIndex(prev => {
        const next = prev + delta
        if (next < 0) return activePocket.courses.length - 1
        if (next >= activePocket.courses.length) return 0
        return next
      })
      setFlipped(false)
    },
    [activePocket],
  )

  const activeCourse = activePocket ? activePocket.courses[activeIndex] ?? activePocket.courses[0] ?? null : null
  const activeEarned = activeCourse ? isEarned(activeCourse) : false

  const handleToggleFlip = useCallback(() => {
    if (!activeCourse) return
    if (!activeEarned) {
      setLockedPulseKey(k => k + 1)
      return
    }
    setFlipped(was => {
      const next = !was
      logDebug('accolades', 'accolades.card_flipped', `${next ? 'Flipped' : 'Returned'} the card for "${activeCourse.name}".`, {
        courseId: activeCourse.id,
        earned: true,
      })
      return next
    })
  }, [activeCourse, activeEarned])

  const handleOpenLockedLesson = useCallback(() => {
    if (!activeCourse || activeEarned) return
    onClose()
    navigate(`/course/${encodeURIComponent(activeCourse.id)}`)
  }, [activeCourse, activeEarned, navigate, onClose])

  // Keyboard navigation inside the carousel (AGREED.md section 5):
  // ArrowLeft / ArrowRight move, Enter flips (or opens locked), Esc steps back to pockets first!
  useEffect(() => {
    if (!open || !activePocket) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closePocket()
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        stepCard(-1)
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        stepCard(1)
        return
      }
      if (event.key === 'Enter') {
        const target = event.target as HTMLElement | null
        // Let explicit action buttons handle their own Enter press without double-firing.
        if (target && target.closest('button[data-acc-action]')) return
        event.preventDefault()
        if (activeEarned) handleToggleFlip()
        else handleOpenLockedLesson()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, activePocket, activeEarned, closePocket, stepCard, handleToggleFlip, handleOpenLockedLesson])

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY }
  }

  const handleStagePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current
    swipeStartRef.current = null
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      stepCard(dx < 0 ? 1 : -1)
    }
  }

  const progressPct = totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0
  const showArrows = Boolean(activePocket && activePocket.courses.length > 3)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Accolades"
      width="gallery"
      testId="accolades-sheet"
    >
      {pockets.length === 0 ? (
        <div className="sx-acc-empty-box" data-testid="accolades-empty">
          <span className="sx-acc-empty-icon" aria-hidden="true">
            <AccoladeGlyph size={28} />
          </span>
          <h3 className="sx-acc-empty-title">Your First Card Waits Here</h3>
          <Key
            size="small"
            width="words"
            onClick={() => {
              onClose()
              navigate(student.mode === 'school' ? '/installed' : '/library')
            }}
          >
            Open Lessons
          </Key>
        </div>
      ) : activePocket && activeCourse ? (
        <div className="sx-acc-carousel-view" data-testid="accolades-carousel" data-pocket-id={activePocket.id}>
          <div className="sx-acc-carousel-bar">
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-acc-action="back"
              data-testid="accolades-back"
              onClick={closePocket}
            >
              <ArrowLeft size={15} strokeWidth={2.3} aria-hidden="true" />
              <span>Pockets</span>
            </Key>

            <div className="sx-acc-carousel-heading">
              {activePocket.teacher ? (
                <TeacherAvatar avatar={activePocket.teacher.avatar} name={activePocket.teacher.name} size={26} />
              ) : null}
              <span className="sx-acc-carousel-title">{activePocket.title}</span>
              <span className="sx-acc-carousel-pos" data-testid="accolades-carousel-pos">
                {activeIndex + 1} of {activePocket.courses.length}
              </span>
            </div>
          </div>

          <div
            className="sx-acc-stage"
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
          >
            {showArrows && (
              <button
                type="button"
                className="sx-acc-carousel-arrow is-left"
                aria-label="Previous Card"
                data-acc-action="prev"
                data-testid="accolades-prev"
                onClick={() => stepCard(-1)}
              >
                <ChevronLeft size={20} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}

            <div className="sx-acc-stage-track">
              {activePocket.courses.map((course, idx) => {
                const offset = idx - activeIndex
                const total = activePocket.courses.length
                let rel = offset
                if (total > 2) {
                  if (rel > total / 2) rel -= total
                  if (rel < -total / 2) rel += total
                }
                const visible = Math.abs(rel) <= 1
                if (!visible) return null

                const isCenter = rel === 0
                const earned = isEarned(course)
                const officialProp: boolean | HoloCardOfficial =
                  (activePocket.kind === 'class' || activePocket.kind === 'past') &&
                  activePocket.officialClass &&
                  activePocket.school
                    ? {
                        kind: 'school',
                        schoolName: activePocket.school.name,
                        schoolMark: activePocket.school.mark,
                      }
                    : course.isSample

                return (
                  <div
                    key={course.id}
                    className={`sx-acc-slot${isCenter ? ' is-center' : rel < 0 ? ' is-left' : ' is-right'}`}
                    data-testid={isCenter ? `accolades-active-card-${course.id}` : `accolades-side-card-${course.id}`}
                    data-earned={earned ? 'true' : undefined}
                    data-flipped={isCenter && flipped ? 'true' : undefined}
                    onClick={() => {
                      if (isCenter) {
                        handleToggleFlip()
                      } else {
                        setActiveIndex(idx)
                        setFlipped(false)
                      }
                    }}
                  >
                    {earned ? (
                      <HoloCard
                        scene={sceneIdForCourse(course.id)}
                        title={course.name}
                        subject={course.subject ?? 'General'}
                        facts={course.doc.facts ?? []}
                        earnedDate={formatEarnedDate(course.progress.finishedAt)}
                        classLabel={
                          activePocket.kind === 'class' || activePocket.kind === 'past'
                            ? activePocket.title
                            : null
                        }
                        teacher={
                          activePocket.teacher
                            ? { name: activePocket.teacher.name, avatar: activePocket.teacher.avatar }
                            : null
                        }
                        official={officialProp}
                        foil={false}
                        unlocked={true}
                        hue={course.cover.hue as SyntaxHue}
                        dark={dark}
                        hero={isCenter}
                        compact={!isCenter}
                        flipped={isCenter ? flipped : false}
                        staticOnly={!isCenter}
                        paused={!isCenter}
                        maxTilt={isCenter ? 10 : 0}
                      />
                    ) : (
                      <LockedCarouselCard
                        course={course}
                        classLabel={
                          activePocket.kind === 'class' || activePocket.kind === 'past'
                            ? activePocket.title
                            : course.subject ?? 'General'
                        }
                        dark={dark}
                        rattling={isCenter && lockedPulseKey > 0}
                        pulseKey={isCenter ? lockedPulseKey : 0}
                      />
                    )}
                  </div>
                )
              })}
            </div>

            {showArrows && (
              <button
                type="button"
                className="sx-acc-carousel-arrow is-right"
                aria-label="Next Card"
                data-acc-action="next"
                data-testid="accolades-next"
                onClick={() => stepCard(1)}
              >
                <ChevronRight size={20} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="sx-acc-stage-actions">
            {activeEarned ? (
              <Key
                size="small"
                width="words"
                tone="quiet"
                data-acc-action="flip"
                data-testid="accolades-flip-btn"
                onClick={handleToggleFlip}
              >
                <RotateCw size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{flipped ? 'Show Front' : 'Flip Card'}</span>
              </Key>
            ) : (
              <Key
                size="small"
                width="words"
                data-acc-action="open-lesson"
                data-testid="accolades-open-lesson"
                onClick={handleOpenLockedLesson}
              >
                <span>Open Lesson</span>
                <ArrowUpRight size={15} strokeWidth={2.3} aria-hidden="true" />
              </Key>
            )}
          </div>

          {activePocket.courses.length > 1 && (
            <div className="sx-acc-dots" role="tablist" aria-label="Cards in Pocket">
              {activePocket.courses.map((course, idx) => (
                <button
                  key={course.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  aria-label={course.name}
                  className={`sx-acc-dot${idx === activeIndex ? ' is-active' : ''}`}
                  data-acc-action="dot"
                  onClick={() => {
                    setActiveIndex(idx)
                    setFlipped(false)
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="sx-acc-body">
          <div className="sx-acc-summary" data-testid="accolades-summary">
            <div className="sx-acc-summary-copy">
              <span className="sx-acc-summary-count">
                <AccoladeGlyph size={17} />
                <span>
                  {earnedCount} of {totalCount} Earned
                </span>
              </span>
              {earnedCount === 0 && (
                <span className="sx-acc-summary-hint">Finish a lesson to earn its card</span>
              )}
            </div>
            <div className="sx-acc-summary-bar" aria-hidden="true">
              <span className="sx-acc-summary-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="sx-acc-pockets-grid" data-testid="accolades-pockets-grid">
            {pockets.map(pocket => (
              <PocketCard
                key={pocket.id}
                pocket={pocket}
                dark={dark}
                onOpen={() => openPocket(pocket)}
              />
            ))}
          </div>
        </div>
      )}
    </Sheet>
  )
}

/**
 * Locked card inside the Accolades carousel:
 * Shows the lesson's own pixel art dimmed behind a crisp padlock (never a blank grey box).
 */
function LockedCarouselCard({
  course,
  classLabel,
  dark,
  rattling,
  pulseKey,
}: {
  course: SiteCourse
  classLabel: string
  dark: boolean
  rattling: boolean
  pulseKey: number
}) {
  const pair = COURSE_HUE_LINE_COLORS[course.cover.hue]
  return (
    <div
      key={pulseKey}
      className={`sx-acc-locked-card${rattling ? ' is-rattling' : ''}`}
      data-testid={`accolades-locked-card-${course.id}`}
      style={
        {
          ['--lck-l' as string]: pair.light,
          ['--lck-d' as string]: pair.dark,
        } as CSSProperties
      }
      aria-label={`${course.name}, Locked until finished`}
    >
      <div className="sx-acc-locked-inner">
        <div className="sx-acc-locked-head">
          <span className="sx-acc-locked-title">{course.name}</span>
        </div>
        <div className="sx-acc-locked-window">
          <PixelSceneCanvas
            scene={sceneIdForCourse(course.id)}
            hue={course.cover.hue as SyntaxHue}
            dark={dark}
            portrait={false}
            staticOnly={true}
            className="sx-acc-locked-canvas"
          />
          <span className="sx-acc-locked-scrim" aria-hidden="true" />
          <span className="sx-acc-locked-badge" aria-hidden="true">
            <Lock size={24} strokeWidth={2.2} />
          </span>
        </div>
        <div className="sx-acc-locked-meta">
          <span>{classLabel}</span>
          {course.subject && course.subject !== classLabel && <span>{course.subject}</span>}
        </div>
        <div className="sx-acc-locked-foot">
          <span>Finish to Earn</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Physical class/subject pocket (R12):
 * Coloured pouch with teacher portrait (or subject/installed mark) on the front lip
 * and up to 3 peeking card tops behind it that fan open smoothly on hover.
 */
function PocketCard({
  pocket,
  dark,
  onOpen,
}: {
  pocket: AccoladePocket
  dark: boolean
  onOpen: () => void
}) {
  const pair = COURSE_HUE_LINE_COLORS[pocket.hue]
  const earnedInPocket = pocket.courses.filter(isEarned).length
  const peeking = pocket.courses.slice(0, 3)

  return (
    <button
      type="button"
      className={`sx-acc-pocket${pocket.kind === 'past' ? ' is-past' : ''}`}
      data-testid={`accolades-pocket-${pocket.id}`}
      style={
        {
          ['--pkt-l' as string]: pair.light,
          ['--pkt-d' as string]: pair.dark,
        } as CSSProperties
      }
      onClick={onOpen}
    >
      <span className="sx-acc-pocket-back" aria-hidden="true" />

      <span className="sx-acc-pocket-fan" data-count={peeking.length} aria-hidden="true">
        {peeking.map((course, idx) => {
          const earned = isEarned(course)
          const posClass =
            peeking.length === 1
              ? 'is-solo'
              : peeking.length === 2
                ? idx === 0
                  ? 'is-two-left'
                  : 'is-two-right'
                : idx === 0
                  ? 'is-left'
                  : idx === 1
                    ? 'is-mid'
                    : 'is-right'
          return (
            <span
              key={course.id}
              className={`sx-acc-peek-card ${posClass}${earned ? ' is-earned' : ' is-locked'}`}
            >
              <span className="sx-acc-peek-art">
                <PixelSceneCanvas
                  scene={sceneIdForCourse(course.id)}
                  hue={course.cover.hue as SyntaxHue}
                  dark={dark}
                  portrait={true}
                  staticOnly={true}
                />
                {!earned && (
                  <span className="sx-acc-peek-lock">
                    <Lock size={14} strokeWidth={2.5} />
                  </span>
                )}
              </span>
            </span>
          )
        })}
      </span>

      <span className="sx-acc-pocket-front">
        <span className="sx-acc-pocket-identity">
          {pocket.teacher ? (
            <span className="sx-acc-pocket-avatar">
              <TeacherAvatar avatar={pocket.teacher.avatar} name={pocket.teacher.name} size={42} />
            </span>
          ) : (
            <span className="sx-acc-pocket-glyph-well" aria-hidden="true">
              {pocket.subjectIcon ? (
                <SubjectGlyph subject={pocket.subjectIcon} size={22} />
              ) : (
                <EverythingGlyph size={22} />
              )}
            </span>
          )}
          <span className="sx-acc-pocket-copy">
            <span className="sx-acc-pocket-title">{pocket.title}</span>
            {pocket.subtitle && <span className="sx-acc-pocket-sub">{pocket.subtitle}</span>}
          </span>
        </span>
        <span className="sx-acc-pocket-tally">
          {earnedInPocket}/{pocket.courses.length}
        </span>
      </span>
    </button>
  )
}
