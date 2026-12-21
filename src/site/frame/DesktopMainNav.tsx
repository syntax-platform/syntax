import { useRef, type CSSProperties } from 'react'
import { m } from 'framer-motion'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { Plate, Tab, Tabs, usePassingTabs } from '../ui/tabs'
import type { LessonTab } from './lessonTab'
import { tabOfPath, useMainTabs } from './mainTabs'
import { routePreloadProps } from './routePreload'
import type { RouteState } from './routeState'
import { usePressedTab } from './usePressedTab'

const AREA_TRANSITION = { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] as const }
const INSTANT_TRANSITION = { duration: 0 } as const

/** The desktop tabs in one capsule, with the lesson or course you are in at its end for as long as you are in it. */
export function DesktopMainNav({
  route,
  lesson,
  pendingPath,
  onTabClick,
  reducedMotion,
}: {
  route: RouteState
  lesson: LessonTab | null
  /** Where a press is leading, before the page has changed. */
  pendingPath: string | null
  onTabClick: (path: string) => void
  reducedMotion: boolean
}) {
  const tabs = useMainTabs()
  const outline = useRef<HTMLSpanElement>(null)
  const inLesson = lesson !== null && (pendingPath === null || pendingPath === lesson.path)
  const pathOf = (key: string) => tabs.find(tab => tab.key === key)?.path ?? key
  const { held, bind } = usePressedTab(key => onTabClick(pathOf(key)))
  const active = held ?? (inLesson ? lesson.path : pendingPath ? tabOfPath(pendingPath) : route.mainTab)
  const passing = usePassingTabs(inLesson ? lesson : null, outline)

  return (
    <m.div
      className="sx-desk-main-nav-group"
      initial={reducedMotion ? false : { opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
      transition={reducedMotion ? INSTANT_TRANSITION : AREA_TRANSITION}
    >
      <nav className="sx-capsule sx-main-capsule" aria-label="Main">
        <Plate ref={outline} className="sx-main-capsule-outline" data-testid="main-tabs-outline" />
        <Tabs active={active} pillTestId="active-tab-pill" className="sx-capsule-track" {...bind}>
          {tabs.map(tab => (
            <Tab
              key={tab.key}
              value={tab.key}
              href={tab.path}
              data-nav-tab={tab.key}
              data-parent={(inLesson && lesson.parent === tab.key) || undefined}
              className="sx-capsule-item"
              draggable={false}
              onPick={() => onTabClick(tab.path)}
              {...routePreloadProps(tab.path)}
            >
              <span className="sx-capsule-label" data-label={tab.label}>
                {tab.label}
              </span>
            </Tab>
          ))}
          <span ref={passing.slotRef} className="sx-tab-slot">
            {passing.tabs.map(({ tab, leaving }) => {
              const hue = tab.hue && COURSE_HUE_LINE_COLORS[tab.hue]
              return (
                <Tab
                  key={tab.id}
                  value={tab.path}
                  href={tab.path}
                  title={tab.name}
                  data-nav-tab={leaving ? undefined : 'course'}
                  data-leaving={leaving || undefined}
                  inert={leaving || undefined}
                  className="sx-capsule-item sx-tab-item-course"
                  draggable={false}
                  onPick={() => onTabClick(tab.path)}
                  {...routePreloadProps(tab.path)}
                >
                  <span className="sx-tab-window">
                    <span className="sx-tab-course-words">
                      {hue && <span className="sx-tab-course-dot" aria-hidden="true" style={{ '--dot-l': hue.light, '--dot-d': hue.dark } as CSSProperties} />}
                      <span className="sx-capsule-label sx-tab-label-course" data-label={tab.name}>
                        {tab.name}
                      </span>
                    </span>
                  </span>
                </Tab>
              )
            })}
          </span>
        </Tabs>
      </nav>
    </m.div>
  )
}
