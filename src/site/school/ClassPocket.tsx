import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react'
import { Check, MoreHorizontal, Pencil, Pin, Trash2, Users } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, type SiteCourse } from '../courses'
import { MenuPanel } from '../ui/menu'
import { allCourseIdsOfClass, getDemoTeacher, type DemoClass } from '../v3/demoData'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { HoloCard } from '../v3/pixelCards/HoloCard'
import { sceneMetaForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SceneMeta } from '../v3/pixelCards/scenes'

function wrapIndex(i: number, len: number): number {
  return ((i % len) + len) % len
}

function circularOffset(idx: number, active: number, len: number): number {
  let d = idx - active
  while (d > len / 2) d -= len
  while (d < -len / 2) d += len
  return d
}

export interface ClassPocketProps {
  cls: DemoClass
  pinned: boolean
  dark: boolean
  coursesById: ReadonlyMap<string, SiteCourse>
  onOpen: (cls: DemoClass) => void
  onPinToggle: (classId: string) => void
  onEdit: (cls: DemoClass) => void
  onLeave: (cls: DemoClass) => void
  onSelectCard?: (meta: SceneMeta) => void
}

/**
 * A class pocket (EXPERIENCE.md section 5.1):
 * PR #475's sculpted pocket look + Builder N's circular-arc pixel card carousel
 * (swipe across on phone, point/fan/lift on desk, trackpad pan, zero arrows),
 * teacher's drawn picture and name, pin badge, and 3D three-dots menu.
 */
export function ClassPocket({
  cls,
  pinned,
  dark,
  coursesById,
  onOpen,
  onPinToggle,
  onEdit,
  onLeave,
  onSelectCard,
}: ClassPocketProps) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null)
  const [dragDx, setDragDx] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [lockedPulseKey, setLockedPulseKey] = useState(0)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const touchStartRef = useRef<{ x: number; y: number; lockedAxis: 'x' | 'y' | null } | null>(null)
  const wheelCoolRef = useRef(0)

  const teacher = getDemoTeacher(cls.teacherId)
  const pair = COURSE_HUE_LINE_COLORS[cls.colour]
  const courseIds = useMemo(() => allCourseIdsOfClass(cls), [cls])

  const cardMetas = useMemo<SceneMeta[]>(() => {
    return courseIds.map((id, i) => {
      const course = coursesById.get(id)
      const finished = Boolean(
        course && course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length,
      )
      return sceneMetaForCourse(id, {
        title: course?.name,
        subject: course?.subject,
        hue: course?.cover.hue,
        // Show the first card earned when demo has no finished courses yet so the carousel pops cleanly
        unlocked: finished || i === 0,
      })
    })
  }, [courseIds, coursesById])

  const count = cardMetas.length

  useEffect(() => {
    if (activeIdx >= count && count > 0) setActiveIdx(0)
  }, [activeIdx, count])

  const stepCarousel = (delta: number) => {
    if (count < 2) return
    setActiveIdx(i => wrapIndex(i + delta, count))
  }

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0]
    if (!t) return
    touchStartRef.current = { x: t.clientX, y: t.clientY, lockedAxis: null }
  }

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    const t = e.touches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (!start.lockedAxis && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
      start.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (start.lockedAxis === 'x') {
      setDragDx(Math.max(-100, Math.min(100, dx)))
    }
  }

  const onTouchEnd = () => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start?.lockedAxis === 'x') {
      if (dragDx <= -26) stepCarousel(1)
      else if (dragDx >= 26) stepCarousel(-1)
    }
    setDragDx(0)
  }

  const onFanWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 10) return
    const now = performance.now()
    if (now - wheelCoolRef.current < 240) return
    wheelCoolRef.current = now
    stepCarousel(e.deltaX > 0 ? 1 : -1)
  }

  const onFanKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      stepCarousel(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      stepCarousel(-1)
    }
  }

  const styleVars = {
    ['--class-l' as string]: dark ? pair.dark : pair.light,
  } as CSSProperties

  return (
    <article
      className="sx-v3-pocket"
      style={styleVars}
      data-testid={`class-pocket-${cls.id}`}
      data-pinned={pinned ? 'true' : undefined}
    >
      <div className="sx-v3-pocket-back" aria-hidden="true">
        <span className="sx-v3-pocket-inner-rim" />
      </div>

      {/* Circular-arc pixel collector card carousel */}
      <div
        className="sx-v3-pocket-clip"
        tabIndex={0}
        role="region"
        aria-label={`${cls.name} cards`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onFanWheel}
        onKeyDown={onFanKeyDown}
        onPointerLeave={() => setHoveredCardIdx(null)}
      >
        <div className="sx-v3-pocket-fan">
          {cardMetas.map((meta, idx) => {
            const offset = count > 1 ? circularOffset(idx, activeIdx, count) : 0
            const absOff = Math.abs(offset)
            const isFront = offset === 0
            const isHovered = hoveredCardIdx === idx
            const fanSpread = hoveredCardIdx !== null ? 44 : 36
            const tx = offset * fanSpread + dragDx * (isFront ? 0.52 : 0.28)
            const ty = absOff * 11 - (isFront ? 10 : 0) - (isHovered ? 24 : 0)
            const rot = offset * (hoveredCardIdx !== null ? 10.5 : 8) + dragDx * 0.06
            const scale = isHovered ? 1.04 : isFront ? 1 : Math.max(0.86, 1 - absOff * 0.08)
            const zIndex = isHovered ? 8 : 6 - absOff

            return (
              <div
                key={meta.id}
                className={`sx-v3-fan-card${isFront ? ' is-front' : ''}`}
                style={{
                  zIndex,
                  opacity: absOff > 2 ? 0 : 1,
                  transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg) scale(${scale})`,
                }}
                onPointerEnter={e => {
                  if (e.pointerType === 'mouse') setHoveredCardIdx(idx)
                }}
                onClick={e => {
                  e.stopPropagation()
                  if (!isFront) {
                    setActiveIdx(idx)
                  } else if (meta.unlocked) {
                    onSelectCard?.(meta)
                  } else {
                    setLockedPulseKey(k => k + 1)
                  }
                }}
              >
                <HoloCard
                  meta={meta}
                  dark={dark}
                  compact={true}
                  staticOnly={!isFront}
                  maxTilt={isFront ? 8 : 0}
                  lockedPulseKey={isFront ? lockedPulseKey : 0}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Sculpted class pocket front */}
      <div className="sx-v3-pocket-front" style={{ zIndex: menuOpen ? 40 : 10 }}>
        <button
          type="button"
          className="sx-v3-pocket-face"
          data-testid={`open-class-${cls.id}`}
          onClick={() => onOpen(cls)}
        >
          <span className="sx-v3-pocket-top-row">
            {pinned && (
              <span className="sx-v3-pocket-pin" title="Pinned">
                <Pin size={12} strokeWidth={2.5} aria-hidden="true" />
              </span>
            )}
            <span className="sx-v3-pocket-standing" aria-hidden="true">
              {cls.standing === 'official' ? (
                <Check size={12} strokeWidth={3} />
              ) : (
                <Users size={12} strokeWidth={2.4} />
              )}
            </span>
          </span>
          <span className="sx-v3-pocket-name">{cls.name}</span>
          <span className="sx-v3-pocket-teacher">
            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} />
            <span>{teacher.name}</span>
          </span>
        </button>

        {!cls.past && (
          <div className="sx-v3-pocket-more-wrap">
            <button
              ref={dotsRef}
              type="button"
              className="sx-v3-pocket-dots"
              aria-label={`More options for ${cls.name}`}
              aria-expanded={menuOpen}
              data-testid={`pocket-more-${cls.id}`}
              onClick={e => {
                e.stopPropagation()
                setMenuOpen(o => !o)
              }}
            >
              <MoreHorizontal size={17} strokeWidth={2.3} aria-hidden="true" />
            </button>
            {menuOpen && (
              <MenuPanel
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                anchorRef={dotsRef}
                ariaLabel={`Actions for ${cls.name}`}
                testId={`pocket-menu-${cls.id}`}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="sx-menu-row"
                  data-testid={`pocket-pin-${cls.id}`}
                  onClick={() => {
                    onPinToggle(cls.id)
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
                  data-testid={`pocket-edit-${cls.id}`}
                  onClick={() => {
                    onEdit(cls)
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
                  data-testid={`pocket-leave-${cls.id}`}
                  onClick={() => {
                    onLeave(cls)
                    setMenuOpen(false)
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
    </article>
  )
}

/**
 * The Others pocket, always last on the school page (EXPERIENCE.md section 5.1).
 */
export function OthersPocket({
  courses,
  dark,
  onOpenOthers,
}: {
  courses: readonly SiteCourse[]
  dark: boolean
  onOpenOthers: () => void
}) {
  const previewMetas = useMemo(
    () =>
      courses.slice(0, 3).map((c, idx) =>
        sceneMetaForCourse(c.id, {
          title: c.name,
          subject: c.subject,
          hue: c.cover.hue,
          unlocked: finishedLessonCount(c) >= c.lessons.length || idx === 0,
        }),
      ),
    [courses],
  )

  return (
    <article className="sx-v3-pocket is-others" data-testid="others-pocket">
      <div className="sx-v3-pocket-back is-others" aria-hidden="true">
        <span className="sx-v3-pocket-inner-rim" />
      </div>

      <div className="sx-v3-pocket-clip" aria-hidden="true">
        <div className="sx-v3-pocket-fan">
          {previewMetas.map((meta, idx) => {
            const offset = idx - Math.floor(previewMetas.length / 2)
            return (
              <div
                key={meta.id}
                className={`sx-v3-fan-card${offset === 0 ? ' is-front' : ''}`}
                style={{
                  zIndex: 5 - Math.abs(offset),
                  transform: `translate3d(${offset * 34}px, ${Math.abs(offset) * 10 - 6}px, 0) rotate(${offset * 7.5}deg)`,
                }}
              >
                <HoloCard meta={meta} dark={dark} compact={true} staticOnly={true} maxTilt={0} />
              </div>
            )
          })}
        </div>
      </div>

      <div className="sx-v3-pocket-front is-others">
        <button
          type="button"
          className="sx-v3-pocket-face is-others"
          data-testid="open-others-pocket"
          onClick={onOpenOthers}
        >
          <span className="sx-v3-pocket-name">Others</span>
          <span className="sx-v3-pocket-teacher">Courses You Added Yourself</span>
        </button>
      </div>
    </article>
  )
}
