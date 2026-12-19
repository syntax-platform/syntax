import { useCallback, useRef, type CSSProperties, type MouseEvent } from 'react'
import { m } from 'framer-motion'
import { X } from 'lucide-react'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { tabOfPath, useMainTabs, type MainTabKey } from './mainTabs'
import { closeOpenLesson, useOpenLesson } from './openLesson'
import type { RouteState } from './routeState'
import { handleTabArrowKeys } from './tabKeys'
import { useCourseTab } from './useCourseTab'

const AREA_TRANSITION = {
  duration: 0.24,
  ease: [0.2, 0.8, 0.2, 1] as const,
}

const INSTANT_TRANSITION = {
  duration: 0,
} as const

export function isHiddenDesktopBar(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 639px)').matches
}

/** A plain press is ours; one with a modifier key is the browser's, such as open in a new tab. */
function ownPress(event: MouseEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  event.preventDefault()
  return true
}

type PillKey = MainTabKey | 'course'

/** The desktop tabs in one capsule, and the lesson you have open at its end until you close or finish it. */
export function DesktopMainNav({
  route,
  pendingPath,
  onTabClick,
  reducedMotion,
}: {
  route: RouteState
  pendingPath: string | null
  onTabClick: (path: string) => void
  reducedMotion: boolean
}) {
  const navRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const tabs = useMainTabs(route)
  const openLesson = useOpenLesson()
  const lessonPath = openLesson ? `/course/${encodeURIComponent(openLesson.courseId)}` : null
  const onLesson = Boolean(openLesson && route.area === 'course' && route.courseId === openLesson.courseId)

  const pendingKey: PillKey | null = lessonPath && pendingPath?.startsWith(lessonPath) ? 'course' : tabOfPath(pendingPath)
  const activeKey: PillKey | null = pendingKey ?? (onLesson ? 'course' : route.mainTab)

  const lesson = useCourseTab(
    openLesson && lessonPath ? { id: openLesson.courseId, name: openLesson.name, path: lessonPath, hue: openLesson.hue } : null,
    reducedMotion,
  )
  const pill = useSlidingPill<PillKey>(isHiddenDesktopBar() ? null : activeKey, [navRef, trackRef])
  const registerLesson = pill.register('course')
  const lessonTabRef = useCallback(
    (el: HTMLElement | null) => {
      lesson.tabRef.current = el
      registerLesson(el)
    },
    [lesson.tabRef, registerLesson],
  )

  const closeLesson = () => {
    if (!openLesson) return
    closeOpenLesson('closed', onLesson)
    if (onLesson) onTabClick(openLesson.closePath)
  }

  const hue = lesson.tab?.hue ? COURSE_HUE_LINE_COLORS[lesson.tab.hue] : null

  return (
    <m.div
      className="sx-desk-main-nav-group"
      initial={reducedMotion ? false : { opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
      transition={reducedMotion ? INSTANT_TRANSITION : AREA_TRANSITION}
    >
      <nav
        ref={navRef}
        className="sx-capsule sx-main-capsule"
        aria-label="Main"
        data-ready={pill.ready ? 'true' : undefined}
        onKeyDown={handleTabArrowKeys}
      >
        <span className="sx-main-capsule-outline" aria-hidden="true">
          <span ref={lesson.outlineRef} className="sx-main-capsule-edge" />
          <span className="sx-main-capsule-cap" />
        </span>
        <div ref={trackRef} className="sx-capsule-track">
          {activeKey !== null && (
            <span
              className="sx-capsule-pill sx-main-pill-fade"
              data-place="measured"
              data-testid="active-tab-pill"
              aria-hidden="true"
              ref={pill.pillRef}
              style={pill.pillStyle}
            />
          )}
          {tabs.map(tab => {
            const active = activeKey === tab.key
            return (
              <a
                key={tab.key}
                ref={pill.register(tab.key)}
                href={`#${tab.path}`}
                data-nav-tab={tab.key}
                data-active={active || undefined}
                data-parent={openLesson?.parent === tab.key || undefined}
                aria-current={active ? 'page' : undefined}
                className="sx-capsule-item"
                onClick={event => {
                  if (ownPress(event)) onTabClick(tab.path)
                }}
              >
                <span className="sx-capsule-label" data-label={tab.label}>
                  {tab.label}
                </span>
              </a>
            )
          })}

          {lesson.tab && (
            <div
              ref={lessonTabRef}
              data-leaving={lesson.open ? undefined : 'true'}
              data-active={activeKey === 'course' || undefined}
              className="sx-capsule-item sx-tab-item-course"
            >
              <a
                href={`#${lesson.tab.path}`}
                data-nav-tab={lesson.open ? 'course' : undefined}
                aria-hidden={lesson.open ? undefined : true}
                tabIndex={lesson.open ? undefined : -1}
                aria-current={activeKey === 'course' ? 'page' : undefined}
                title={lesson.tab.name}
                className="sx-tab-course-link"
                onClick={event => {
                  if (ownPress(event) && lesson.tab) onTabClick(lesson.tab.path)
                }}
              >
                {hue && (
                  <span
                    className="sx-tab-course-dot"
                    aria-hidden="true"
                    style={{ '--dot-l': hue.light, '--dot-d': hue.dark } as CSSProperties}
                  />
                )}
                <span className="sx-capsule-label sx-tab-label-course">{lesson.tab.name}</span>
              </a>
              {lesson.open && (
                <button
                  type="button"
                  className="sx-tab-course-close"
                  aria-label={`Close ${lesson.tab.name}`}
                  data-testid="course-tab-close"
                  onClick={closeLesson}
                >
                  <X size={13} strokeWidth={2.5} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </nav>
    </m.div>
  )
}
