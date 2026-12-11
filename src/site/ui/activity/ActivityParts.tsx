import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MutableRefObject,
  type PointerEvent,
  type ReactNode,
} from 'react'
import {
  LESSON_ACTIVITY_EVENT,
  readLocalLessonActivityRecords,
  toLocalDayKey,
  type LessonFinishRecord,
} from '../../courses/activityStore'
import { CapsuleControl, type CapsuleChoice } from '../../components/capsule/CapsuleControl'
import { FilterMenu, type FilterMenuOption } from '../menu/FilterMenu'
import type { ActivityCourseInput } from './ActivityTimeline'
import {
  buildActivityIndex,
  buildCalendarModel,
  buildChartModel,
  buildSessionsModel,
  buildSummaryModel,
  createActivityFormatters,
  formatCount,
  formatCountUnit,
  formatFullDayLabelCached,
  formatSpokenBreakdown,
  getLocale,
  type ActivityCalendarDay,
  type ActivityCalendarModel,
  type ActivityChartModel,
  type ActivityCourseBreakdown,
  type ActivityIndex,
  type ActivitySessionsModel,
  type ActivitySummaryModel,
  type CalendarYearChoice,
  type ChartPeriod,
  type CourseCatalogHint,
} from './activityModel'
import './activity.css'

interface SharedActivityContextValue {
  locale: string | undefined
  formatters: ReturnType<typeof createActivityFormatters>
  index: ActivityIndex
  summary: ActivitySummaryModel
  calendar: ActivityCalendarModel
  chart: ActivityChartModel
  sessions: ActivitySessionsModel
  selectedYear: CalendarYearChoice
  selectedCourseId: string | null
  period: ChartPeriod
  setSelectedYear: (next: CalendarYearChoice) => void
  setSelectedCourseId: (next: string | null) => void
  setPeriod: (next: ChartPeriod) => void
  yearChoices: CapsuleChoice<string>[]
  courseOptions: FilterMenuOption<string>[]
  periodChoices: CapsuleChoice<ChartPeriod>[]
}

const ALL_COURSES = 'all'

const PERIOD_SUBLINE: Record<ChartPeriod, string> = {
  week: 'Last 7 days',
  month: 'Last 30 days',
  year: 'Last 12 months',
}

const SharedActivityContext = createContext<SharedActivityContextValue | null>(null)

function useSharedActivity(): SharedActivityContextValue {
  const ctx = useContext(SharedActivityContext)
  if (!ctx) {
    throw new Error('Activity parts must be rendered inside <ActivityProvider>.')
  }
  return ctx
}

function colorVars(color: { light: string; dark: string }): CSSProperties {
  return {
    '--course-color-light': color.light,
    '--course-color-dark': color.dark,
  } as CSSProperties
}

export interface ActivityProviderProps {
  courses: readonly ActivityCourseInput[]
  todayKey?: string
  fixtureRecords?: readonly LessonFinishRecord[]
  children: ReactNode
}

/**
 * Shared data provider for the split Profile activity Thick tabs:
 * computes the activity index, summary, calendar, trend, and sessions models once.
 */
export function ActivityProvider({
  courses,
  todayKey: todayKeyOverride,
  fixtureRecords,
  children,
}: ActivityProviderProps) {
  const locale = useMemo(() => getLocale(), [])
  const formatters = useMemo(() => createActivityFormatters(locale), [locale])
  const [liveTodayKey, setLiveTodayKey] = useState<string>(() => todayKeyOverride ?? toLocalDayKey())
  const effectiveTodayKey = todayKeyOverride ?? liveTodayKey

  const [localRev, setLocalRev] = useState(0)

  useEffect(() => {
    if (fixtureRecords !== undefined) return
    const onChanged = () => {
      if (!todayKeyOverride) setLiveTodayKey(toLocalDayKey())
      setLocalRev(r => r + 1)
    }
    window.addEventListener(LESSON_ACTIVITY_EVENT, onChanged)
    return () => window.removeEventListener(LESSON_ACTIVITY_EVENT, onChanged)
  }, [fixtureRecords, todayKeyOverride])

  const records = useMemo<LessonFinishRecord[]>(() => {
    void localRev
    if (fixtureRecords !== undefined) return [...fixtureRecords]
    try {
      return readLocalLessonActivityRecords()
    } catch {
      return []
    }
  }, [fixtureRecords, localRev])

  const courseHints = useMemo<CourseCatalogHint[]>(
    () => courses.map(c => ({ id: c.id, name: c.name, hue: c.hue })),
    [courses],
  )

  const index = useMemo(
    () => buildActivityIndex({ records, courseHints, todayKey: effectiveTodayKey }),
    [records, courseHints, effectiveTodayKey],
  )

  const [selectedYearRaw, setSelectedYearRaw] = useState<CalendarYearChoice>('rolling')
  const [selectedCourseRaw, setSelectedCourseRaw] = useState<string | null>(null)
  const [period, setPeriod] = useState<ChartPeriod>('year')

  const selectedYear = useMemo<CalendarYearChoice>(() => {
    if (selectedYearRaw === 'rolling') return 'rolling'
    return index.availableYears.includes(selectedYearRaw) ? selectedYearRaw : 'rolling'
  }, [index.availableYears, selectedYearRaw])

  const selectedCourseId = useMemo<string | null>(() => {
    if (!selectedCourseRaw) return null
    return index.courseById.has(selectedCourseRaw) ? selectedCourseRaw : null
  }, [index.courseById, selectedCourseRaw])

  const summary = useMemo(() => buildSummaryModel(index), [index])
  const calendar = useMemo(
    () =>
      buildCalendarModel({
        index,
        yearChoice: selectedYear,
        courseFilterId: selectedCourseId,
        locale,
      }),
    [index, selectedYear, selectedCourseId, locale],
  )
  const chart = useMemo(
    () => buildChartModel({ index, period, locale }),
    [index, period, locale],
  )
  const sessions = useMemo(
    () => buildSessionsModel({ index, locale }),
    [index, locale],
  )

  const yearChoices = useMemo<CapsuleChoice<string>[]>(
    () =>
      index.availableYears.map(choice => ({
        value: choice === 'rolling' ? 'rolling' : String(choice),
        label: choice === 'rolling' ? 'Rolling Year' : String(choice),
      })),
    [index.availableYears],
  )

  // The course filter lists "All Courses", then each course with a finish,
  // like the Library's subject list (one menu, never a row of every name).
  const courseOptions = useMemo<FilterMenuOption<string>[]>(
    () => [
      { value: ALL_COURSES, label: 'All Courses' },
      ...index.courses.map(course => ({ value: course.id, label: course.name })),
    ],
    [index.courses],
  )

  const periodChoices = useMemo<CapsuleChoice<ChartPeriod>[]>(
    () => [
      { value: 'week', label: 'Week', ariaLabel: 'Last 7 days' },
      { value: 'month', label: 'Month', ariaLabel: 'Last 30 days' },
      { value: 'year', label: 'Year', ariaLabel: 'Last 12 months' },
    ],
    [],
  )

  const value = useMemo<SharedActivityContextValue>(
    () => ({
      locale,
      formatters,
      index,
      summary,
      calendar,
      chart,
      sessions,
      selectedYear,
      selectedCourseId,
      period,
      setSelectedYear: setSelectedYearRaw,
      setSelectedCourseId: setSelectedCourseRaw,
      setPeriod,
      yearChoices,
      courseOptions,
      periodChoices,
    }),
    [
      locale,
      formatters,
      index,
      summary,
      calendar,
      chart,
      sessions,
      selectedYear,
      selectedCourseId,
      period,
      yearChoices,
      courseOptions,
      periodChoices,
    ],
  )

  return <SharedActivityContext.Provider value={value}>{children}</SharedActivityContext.Provider>
}

interface PopupState {
  key: string
  title: string
  total: number
  breakdown: readonly ActivityCourseBreakdown[]
  keyboard: boolean
  element: HTMLElement
}

function useAnchoredPopup(containerRef: MutableRefObject<HTMLDivElement | null>) {
  const popupRef = useRef<HTMLElement | null>(null)
  const [popup, setPopup] = useState<PopupState | null>(null)
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null)

  const hide = useCallback(() => {
    setPopup(null)
    setCoords(null)
  }, [])

  useLayoutEffect(() => {
    const root = containerRef.current
    const pop = popupRef.current
    if (!popup || !root || !pop) return

    const rootRect = root.getBoundingClientRect()
    const anchorRect = popup.element.getBoundingClientRect()
    const popW = pop.offsetWidth || 180
    const popH = pop.offsetHeight || 72
    const margin = 8

    let x = anchorRect.left - rootRect.left + anchorRect.width / 2 - popW / 2
    x = Math.max(margin, Math.min(x, Math.max(margin, rootRect.width - popW - margin)))

    // Above the mark, even past the top of the chart; below it only when the
    // window has no room above.
    let y = anchorRect.top - rootRect.top - popH - 10
    if (anchorRect.top - popH - 10 < margin) {
      y = anchorRect.bottom - rootRect.top + 10
    }

    setCoords({ x: Math.round(x), y: Math.round(y) })
  }, [popup, containerRef])

  useEffect(() => {
    if (!popup) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target as Node | null
      if (containerRef.current?.contains(target)) return
      hide()
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [popup, hide, containerRef])

  return { popupRef, popup, setPopup, coords, hide }
}

const POPUP_ROWS = 5

/** The readout lists the five busiest courses; the rest are counted in one line. */
export function topBreakdown(breakdown: readonly ActivityCourseBreakdown[]) {
  if (breakdown.length <= POPUP_ROWS + 1) return { shown: breakdown, more: 0 }
  const sorted = [...breakdown].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  return { shown: sorted.slice(0, POPUP_ROWS), more: sorted.length - POPUP_ROWS }
}

function ActivityPopup({
  popupRef,
  popup,
  coords,
  locale,
  kind,
}: {
  popupRef: MutableRefObject<HTMLElement | null>
  popup: PopupState | null
  coords: { x: number; y: number } | null
  locale: string | undefined
  kind: 'day' | 'bar'
}) {
  return (
    <aside
      ref={popupRef}
      className="sx-activity-popup sx-activity-number"
      aria-hidden="true"
      hidden={!popup}
      data-kind={kind}
      style={coords ? { transform: `translate(${coords.x}px, ${coords.y}px)` } : undefined}
    >
      {popup && (
        <>
          <p className="sx-activity-minor">{popup.title}</p>
          <strong>{`${formatCountUnit(popup.total, 'lesson', locale)} finished`}</strong>
          {popup.breakdown.length > 0 && (
            <dl>
              {topBreakdown(popup.breakdown).shown.map(item => (
                <div key={item.courseId} className="sx-activity-popup-row">
                  <dt>
                    <span className="sx-activity-popup-dot" style={colorVars(item.color)} />
                    <span>{item.name}</span>
                  </dt>
                  <dd className="sx-activity-number">{formatCount(item.count, locale)}</dd>
                </div>
              ))}
              {topBreakdown(popup.breakdown).more > 0 && (
                <div className="sx-activity-popup-row sx-activity-popup-more">
                  <dt>{`${topBreakdown(popup.breakdown).more} more ${
                    topBreakdown(popup.breakdown).more === 1 ? 'course' : 'courses'
                  }`}</dt>
                </div>
              )}
            </dl>
          )}
        </>
      )}
    </aside>
  )
}

export interface ActivityRhythmPartProps {
  /** Days in a row up to today (Profile counts it from the same records). */
  currentStreak: number
  /** Lessons finished in the last seven days, today included. */
  lessonsThisWeek: number
}

/**
 * "Study Rhythm": four numbers on how steady the learning is, in a two by two
 * grid (owner, 2026-12-09: the data reads clean and simple).
 */
export function ActivityRhythmPart({ currentStreak, lessonsThisWeek }: ActivityRhythmPartProps) {
  const { summary, locale } = useSharedActivity()
  const figures = [
    {
      key: 'streak',
      value: currentStreak,
      label: currentStreak === 1 ? 'Day in a Row' : 'Days in a Row',
      testId: 'profile-streak-value',
    },
    {
      key: 'longest',
      value: summary.longestRunDays,
      label: 'Longest Run',
      testId: 'profile-longest-run',
    },
    {
      key: 'active',
      value: summary.daysWithFinish,
      label: 'Days Active',
      testId: 'profile-days-active',
    },
    {
      key: 'week',
      value: lessonsThisWeek,
      label: lessonsThisWeek === 1 ? 'Lesson This Week' : 'Lessons This Week',
      testId: 'profile-lessons-this-week',
    },
  ]
  return (
    <div className="sx-activity sx-activity-part" data-testid="activity-rhythm">
      <h2 id="sx-activity-rhythm-title" className="sx-activity-title">
        Study Rhythm
      </h2>
      <dl className="sx-activity-figures" data-testid="profile-hero-rhythm">
        {figures.map(item => (
          <div key={item.key} className="sx-activity-figure">
            <dd className="sx-activity-figure-value sx-activity-number" data-testid={item.testId}>
              {formatCount(item.value, locale)}
            </dd>
            <dt className="sx-activity-figure-label">{item.label}</dt>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * "Finishes by Course": the busiest courses, each with its share of the
 * busiest one as a thin bar in the course's colour.
 */
export function ActivityByCoursePart() {
  const { summary, locale } = useSharedActivity()
  const rows = summary.byCourse.filter(item => item.count > 0)
  const top = rows[0]?.count ?? 0
  return (
    <div className="sx-activity sx-activity-part" data-testid="activity-summary">
      <h2 id="sx-activity-by-course-title" className="sx-activity-title">
        Finishes by Course
      </h2>
      {rows.length > 0 ? (
        <ol className="sx-activity-course-rows">
          {rows.map(item => (
            <li key={item.courseId} className="sx-activity-course-row" style={colorVars(item.color)}>
              <span className="sx-activity-course-name" title={item.name}>
                {item.name}
              </span>
              <span className="sx-activity-course-count sx-activity-number">
                {formatCount(item.count, locale)}
              </span>
              <span className="sx-activity-course-bar" aria-hidden="true">
                <span style={{ transform: `scaleX(${top > 0 ? item.count / top : 0})` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="sx-activity-course-empty">Finish a lesson to see it here.</p>
      )}
    </div>
  )
}

const SplitCalendarCells = memo(function SplitCalendarCells({
  weekdayRows,
  dayAriaLabels,
  focusedDayIndex,
  dayButtonRefs,
}: {
  weekdayRows: readonly (readonly (ActivityCalendarDay | null)[])[]
  dayAriaLabels: readonly string[]
  focusedDayIndex: number
  dayButtonRefs: MutableRefObject<Array<HTMLButtonElement | null>>
}) {
  return (
    <>
      {weekdayRows.map((rowDays, rowIdx) => (
        <div key={rowIdx} className="sx-activity-weekday-row" role="row">
          {rowDays.map((day, colIdx) => {
            if (!day) return <span key={`blank-${rowIdx}-${colIdx}`} aria-hidden="true" />
            return (
              <button
                key={day.dayKey}
                ref={el => {
                  dayButtonRefs.current[day.index] = el
                }}
                type="button"
                className="sx-activity-square"
                role="gridcell"
                aria-colindex={colIdx + 1}
                aria-label={dayAriaLabels[day.index]}
                aria-current={day.isToday ? 'date' : undefined}
                tabIndex={day.index === focusedDayIndex ? 0 : -1}
                data-day={day.index}
                data-date={day.dayKey}
                data-count={day.total}
                data-level={day.level}
              />
            )
          })}
        </div>
      ))}
    </>
  )
})

/**
 * Part 2: "Learning Activity" Thick tab containing the "Finishes by day" heatmap grid.
 */
export function ActivityDailyPart() {
  const {
    locale,
    formatters,
    index,
    calendar,
    selectedYear,
    selectedCourseId,
    setSelectedYear,
    setSelectedCourseId,
    yearChoices,
    courseOptions,
  } = useSharedActivity()

  const selectedCourseName = selectedCourseId
    ? (index.courseById.get(selectedCourseId)?.name ?? null)
    : null
  const rootRef = useRef<HTMLDivElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const showingLatestWeek = useRef(true)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const dayButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [focusedDayIndex, setFocusedDayIndex] = useState(calendar.defaultFocusIndex)
  const { popupRef, popup, setPopup, coords, hide } = useAnchoredPopup(rootRef)

  useEffect(() => {
    setFocusedDayIndex(calendar.defaultFocusIndex)
  }, [calendar.defaultFocusIndex])

  // Fade an edge only where more weeks lie beyond it, so a cut-off month
  // reads as "more this way", never as a hard cut.
  const updateFades = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const room = scroller.scrollWidth - scroller.clientWidth
    const left = room > 0 ? Math.min(28, scroller.scrollLeft) : 0
    const right = room > 0 ? Math.min(28, room - scroller.scrollLeft) : 0
    scroller.style.setProperty('--fade-old', `${Math.max(0, left)}px`)
    scroller.style.setProperty('--fade-new', `${Math.max(0, right)}px`)
  }, [])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    showingLatestWeek.current = true
    scroller.scrollLeft = scroller.scrollWidth
    updateFades()
  }, [calendar.yearChoice, calendar.weeks, updateFades])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (showingLatestWeek.current) scroller.scrollLeft = scroller.scrollWidth
      updateFades()
    })
    ro.observe(scroller)
    return () => ro.disconnect()
  }, [updateFades])

  const weekdayLabels = useMemo(
    () =>
      Array.from({ length: 7 }, (_, row) =>
        row === 1 || row === 3 || row === 5
          ? formatters.shortWeekday.format(Date.UTC(2024, 0, 7 + row))
          : '',
      ),
    [formatters.shortWeekday],
  )

  const weekdayRows = useMemo(() => {
    const rows: Array<Array<ActivityCalendarDay | null>> = Array.from({ length: 7 }, () =>
      Array.from({ length: calendar.weeks }, () => null),
    )
    for (const day of calendar.days) {
      const targetRow = rows[day.row]
      if (targetRow) targetRow[day.column] = day
    }
    return rows
  }, [calendar.days, calendar.weeks])

  const dayAriaLabels = useMemo(() => {
    const labels: string[] = new Array(calendar.days.length)
    for (const day of calendar.days) {
      labels[day.index] = formatSpokenBreakdown(
        formatFullDayLabelCached(day.dayKey, day.utcMs, formatters.fullDayLabel, locale),
        day.total,
        day.breakdown,
        locale,
      )
    }
    return labels
  }, [calendar.days, formatters.fullDayLabel, locale])

  // GitHub's one-line readout: "3 lessons on December 7" or "No lessons on
  // December 5", for every day, filled or empty.
  const tooltipText = useCallback(
    (day: ActivityCalendarDay) => {
      const date = formatters.monthDay.format(day.utcMs)
      return day.total > 0
        ? `${formatCountUnit(day.total, 'lesson', locale)} on ${date}`
        : `No lessons on ${date}`
    },
    [formatters.monthDay, locale],
  )

  const showTooltip = useCallback(
    (day: ActivityCalendarDay, element: HTMLElement, keyboard: boolean) => {
      setPopup({
        key: day.dayKey,
        title: tooltipText(day),
        total: day.total,
        breakdown: [],
        keyboard,
        element,
      })
    },
    [tooltipText, setPopup],
  )

  // A press on an empty day shows only the pressed indent (owner,
  // 2026-12-09): its readout goes away and stays away until the pointer
  // moves to another day. A press also focuses the day, which must not bring
  // the readout back, so focus that follows a press is skipped.
  const quietDayRef = useRef<string | null>(null)
  const pressFocusRef = useRef(false)

  const dayFromEvent = (event: { target: EventTarget | null }) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-square') : null
    const day = target ? calendar.days[Number(target.dataset.day)] : undefined
    return target && day ? { target, day } : null
  }

  const handlePointerHover = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType && event.pointerType !== 'mouse') return
    const hit = dayFromEvent(event)
    if (!hit) {
      quietDayRef.current = null
      if (!popup?.keyboard) hide()
      return
    }
    if (quietDayRef.current === hit.day.dayKey) return
    quietDayRef.current = null
    if (popup?.key !== hit.day.dayKey || popup.keyboard) showTooltip(hit.day, hit.target, false)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const hit = dayFromEvent(event)
    if (!hit) {
      hide()
      return
    }
    pressFocusRef.current = true
    setFocusedDayIndex(hit.day.index)
    if (hit.day.total <= 0) {
      quietDayRef.current = hit.day.dayKey
      hide()
      return
    }
    showTooltip(hit.day, hit.target, false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null
    if (!target || !target.matches('.sx-activity-square')) return
    const currentIndex = Number(target.dataset.day)
    const current = calendar.days[currentIndex]
    if (!current) return
    let nextIndex: number | undefined
    // Columns are weeks and rows are weekdays, as on GitHub: left and right
    // move a week, up and down a day.
    if (event.key === 'ArrowLeft') nextIndex = currentIndex - 7
    else if (event.key === 'ArrowRight') nextIndex = currentIndex + 7
    else if (event.key === 'ArrowUp') nextIndex = current.row > 0 ? currentIndex - 1 : currentIndex
    else if (event.key === 'ArrowDown') nextIndex = current.row < 6 ? currentIndex + 1 : currentIndex
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = calendar.days.length - 1
    else return
    event.preventDefault()
    if (nextIndex < 0 || nextIndex >= calendar.days.length) return
    setFocusedDayIndex(nextIndex)
    const nextButton = dayButtonRefs.current[nextIndex]
    const nextDay = calendar.days[nextIndex]
    if (nextButton && nextDay) {
      nextButton.focus({ preventScroll: false })
      showTooltip(nextDay, nextButton, true)
    }
  }

  const rangeLabel = calendar.yearChoice === 'rolling' ? 'in the last year' : `in ${calendar.yearChoice}`

  return (
    <div
      ref={rootRef}
      className="sx-activity sx-activity-part"
      data-testid="activity-timeline"
      data-state={index.totalRecords === 0 ? 'empty' : 'ready'}
    >
      <section className="sx-activity-daily" aria-labelledby="sx-activity-daily-title">
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id="sx-activity-daily-title" className="sx-activity-title">
              Learning Activity
            </h2>
            <CapsuleControl
              size="small"
              choices={yearChoices}
              value={selectedYear === 'rolling' ? 'rolling' : String(selectedYear)}
              onChange={next => {
                hide()
                setSelectedYear(next === 'rolling' ? 'rolling' : Number(next))
              }}
              ariaLabel="Calendar date range"
              testId="activity-year-capsule"
            />
            {courseOptions.length > 1 && (
              <FilterMenu
                className="sx-activity-course-menu"
                triggerLabel={selectedCourseName ?? 'All Courses'}
                filtered={selectedCourseId !== null}
                ariaLabel="Course"
                align="end"
                groups={[
                  {
                    label: 'Course',
                    options: courseOptions,
                    value: selectedCourseId ?? ALL_COURSES,
                    onSelect: (next: string) => {
                      hide()
                      setSelectedCourseId(next === ALL_COURSES ? null : next)
                    },
                    itemTestIdPrefix: 'activity-course-option',
                  },
                ]}
                testId="activity-course-menu"
                triggerTestId="activity-course-trigger"
                panelTestId="activity-course-dropdown"
              />
            )}
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-day-headline">
            <span>{`${formatCountUnit(calendar.totalCount, 'lesson', locale)} ${rangeLabel}`}</span>
            {selectedCourseName && (
              <span className="sx-activity-headline-note">in {selectedCourseName}</span>
            )}
          </p>
        </div>

        <div
          className="sx-activity-calendar-layout"
          style={{ '--weeks': calendar.weeks } as CSSProperties}
          data-testid="activity-calendar-layout"
        >
          <div className="sx-activity-week-ruler sx-activity-minor" aria-hidden="true">
            {weekdayLabels.map((label, idx) => (
              <span key={idx}>{label}</span>
            ))}
          </div>

          <div
            ref={scrollerRef}
            className="sx-activity-scroll-window"
            data-testid="activity-scroll-window"
            onScroll={event => {
              const { scrollWidth, clientWidth, scrollLeft } = event.currentTarget
              showingLatestWeek.current = scrollWidth - clientWidth - scrollLeft <= 2
              if (popup && !popup.keyboard) hide()
              updateFades()
            }}
          >
            <div className="sx-activity-calendar-content">
              <div className="sx-activity-month-ruler sx-activity-minor" aria-hidden="true">
                {calendar.monthLabels.map(m => (
                  <span key={m.key} style={{ '--column': m.column } as CSSProperties}>
                    {m.label}
                  </span>
                ))}
              </div>

              <div
                ref={gridRef}
                className="sx-activity-grid"
                role="grid"
                aria-label="Lesson finishes by date"
                aria-rowcount={7}
                aria-colcount={calendar.weeks}
                data-testid="activity-calendar-grid"
                onPointerOver={handlePointerHover}
                onPointerMove={handlePointerHover}
                onPointerDown={handlePointerDown}
                onPointerCancel={hide}
                onPointerLeave={event => {
                  quietDayRef.current = null
                  if ((!event.pointerType || event.pointerType === 'mouse') && !popup?.keyboard) hide()
                }}
                onFocus={(event: FocusEvent<HTMLDivElement>) => {
                  if (pressFocusRef.current) {
                    pressFocusRef.current = false
                    return
                  }
                  const hit = dayFromEvent(event)
                  if (hit) {
                    setFocusedDayIndex(hit.day.index)
                    showTooltip(hit.day, hit.target, true)
                  }
                }}
                onBlur={(event: FocusEvent<HTMLDivElement>) => {
                  pressFocusRef.current = false
                  if (!gridRef.current?.contains(event.relatedTarget as Node | null)) hide()
                }}
                onKeyDown={handleKeyDown}
              >
                <SplitCalendarCells
                  weekdayRows={weekdayRows}
                  dayAriaLabels={dayAriaLabels}
                  focusedDayIndex={focusedDayIndex}
                  dayButtonRefs={dayButtonRefs}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="sx-activity-legend sx-activity-minor" data-testid="activity-legend" aria-hidden="true">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map(level => (
            <span key={level} className="sx-activity-legend-cell" data-level={level} />
          ))}
          <span>More</span>
        </div>

        {index.totalRecords === 0 && (
          <div className="sx-activity-notice" role="status" data-testid="activity-empty-notice">
            Finish a lesson to add your first day.
          </div>
        )}
      </section>

      <aside
        ref={popupRef}
        className="sx-activity-day-tooltip"
        role="tooltip"
        aria-hidden="true"
        hidden={!popup}
        data-testid="activity-day-tooltip"
        style={coords ? { transform: `translate(${coords.x}px, ${coords.y}px)` } : undefined}
      >
        {popup?.title}
      </aside>
    </div>
  )
}

interface BarBucket {
  key: string
  index: number
  tick: string
  fullLabel: string
  total: number
  segments: readonly ActivityCourseBreakdown[]
}

/** Counts up (or down) to `target` over 240 ms when it changes; instant under reduced motion. */
function useCountUp(target: number): number {
  const [shown, setShown] = useState(target)
  const shownRef = useRef(target)
  useEffect(() => {
    const origin = shownRef.current
    if (origin === target) return
    const reduce =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || typeof requestAnimationFrame !== 'function') {
      shownRef.current = target
      setShown(target)
      return
    }
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 240)
      const eased = 1 - (1 - t) ** 3
      const next = Math.round(origin + (target - origin) * eased)
      shownRef.current = next
      setShown(next)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return shown
}

/**
 * One calm bar chart, shared by "Lessons Over Time" and "Sessions a Day":
 * one colour per chart, a course's own colour only on the bar under the
 * pointer and on the course chosen in Learning activity, gaps between bars,
 * values over the bars only while they have room, and the axis labels thinned
 * when crowded. Bars grow in on mount and when the range changes (N45).
 */
function ActivityBars({
  buckets,
  maxTotal,
  ariaLabel,
  testId,
  popupTitle,
}: {
  buckets: readonly BarBucket[]
  maxTotal: number
  ariaLabel: string
  testId: string
  popupTitle: (bucket: BarBucket) => string
}) {
  const { locale, selectedCourseId } = useSharedActivity()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  const [focusedBarIndex, setFocusedBarIndex] = useState(Math.max(0, buckets.length - 1))
  const { popupRef, popup, setPopup, coords, hide } = useAnchoredPopup(rootRef)

  useEffect(() => {
    setFocusedBarIndex(Math.max(0, buckets.length - 1))
  }, [buckets.length])

  const openPopup = useCallback(
    (bucket: BarBucket, element: HTMLElement, keyboard: boolean) => {
      if (bucket.total <= 0 && !keyboard) {
        hide()
        return
      }
      setPopup({
        key: bucket.key,
        title: popupTitle(bucket),
        total: bucket.total,
        breakdown: bucket.segments,
        keyboard,
        element,
      })
    },
    [hide, setPopup, popupTitle],
  )

  const bucketFromEvent = (event: PointerEvent<HTMLDivElement>) => {
    const target =
      event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
    if (!target) return null
    const bucket = buckets[Number(target.dataset.bucket)]
    return bucket ? { bucket, target } : null
  }

  // Thin the axis: at most about seven labels, always keeping the newest.
  const tickEvery = buckets.length > 14 ? 1 : buckets.length > 8 ? 2 : 1
  const safeMax = Math.max(1, maxTotal)

  return (
    <div ref={rootRef} className="sx-activity-bars-wrap">
      <div
        ref={columnsRef}
        className="sx-activity-columns"
        role="group"
        aria-label={ariaLabel}
        data-count={buckets.length}
        data-dense={buckets.length > 14 ? 'true' : undefined}
        data-tick-every={tickEvery}
        data-dimming={popup ? 'true' : undefined}
        data-selected-course={selectedCourseId ?? undefined}
        data-testid={testId}
        onPointerOver={event => {
          if (event.pointerType && event.pointerType !== 'mouse') return
          const hit = bucketFromEvent(event)
          if (hit) openPopup(hit.bucket, hit.target, false)
          else hide()
        }}
        onPointerDown={event => {
          const hit = bucketFromEvent(event)
          if (hit) openPopup(hit.bucket, hit.target, false)
          else hide()
        }}
        onPointerLeave={event => {
          if ((!event.pointerType || event.pointerType === 'mouse') && !popup?.keyboard) hide()
        }}
        onBlur={event => {
          if (!columnsRef.current?.contains(event.relatedTarget as Node | null)) hide()
        }}
        onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
          const target = event.target instanceof HTMLElement ? event.target : null
          if (!target || !target.matches('.sx-activity-bucket')) return
          const current = Number(target.dataset.bucket)
          let next: number | undefined
          if (event.key === 'ArrowLeft') next = current - 1
          else if (event.key === 'ArrowRight') next = current + 1
          else if (event.key === 'Home') next = 0
          else if (event.key === 'End') next = buckets.length - 1
          else return
          event.preventDefault()
          if (next < 0 || next >= buckets.length) return
          const button = columnsRef.current?.querySelector<HTMLButtonElement>(`[data-bucket="${next}"]`)
          button?.focus()
        }}
      >
        {buckets.map(bucket => {
          const isHot = popup?.key === bucket.key
          const showTick =
            bucket.tick !== '' &&
            (tickEvery === 1 || (buckets.length - 1 - bucket.index) % tickEvery === 0)
          return (
            <button
              key={bucket.key}
              type="button"
              className="sx-activity-bucket"
              tabIndex={bucket.index === focusedBarIndex ? 0 : -1}
              aria-label={formatSpokenBreakdown(bucket.fullLabel, bucket.total, bucket.segments, locale)}
              data-bucket={bucket.index}
              data-total={bucket.total}
              data-hot={isHot ? 'true' : undefined}
              onFocus={event => {
                setFocusedBarIndex(bucket.index)
                openPopup(bucket, event.currentTarget, true)
              }}
            >
              <span className="sx-activity-bar-space">
                {bucket.total > 0 && (
                  <span
                    className="sx-activity-stack"
                    style={
                      {
                        '--amount': `${(bucket.total / safeMax) * 100}%`,
                        '--bar-index': bucket.index,
                      } as CSSProperties
                    }
                  >
                    <span className="sx-activity-bar-fill">
                      {bucket.segments.map(seg => (
                        <span
                          key={seg.courseId}
                          className="sx-activity-segment"
                          data-course-id={seg.courseId}
                          data-segment-count={seg.count}
                          data-selected={seg.courseId === selectedCourseId ? 'true' : undefined}
                          style={
                            {
                              ...colorVars(seg.color),
                              '--segment-count': seg.count,
                            } as CSSProperties
                          }
                        />
                      ))}
                    </span>
                    <span className="sx-activity-annotation sx-activity-minor sx-activity-number">
                      {formatCount(bucket.total, locale)}
                    </span>
                  </span>
                )}
              </span>
              <span
                className="sx-activity-tick sx-activity-minor"
                aria-hidden="true"
                data-shown={showTick ? 'true' : 'false'}
              >
                {bucket.tick}
              </span>
            </button>
          )
        })}
      </div>
      <ActivityPopup popupRef={popupRef} popup={popup} coords={coords} locale={locale} kind="bar" />
    </div>
  )
}

/**
 * Part 3: "Lessons Over Time" Thick tab with the Week / Month / Year bar chart.
 */
export function ActivityLessonsOverTimePart() {
  const { locale, index, chart, period, setPeriod, periodChoices } = useSharedActivity()
  const shownTotal = useCountUp(chart.periodTotal)
  const popupTitle = useCallback((bucket: BarBucket) => bucket.fullLabel, [])

  return (
    <div className="sx-activity sx-activity-part">
      <section
        className="sx-activity-trend sx-activity-standalone"
        aria-labelledby="sx-activity-trend-title"
        data-testid="activity-chart-section"
      >
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id="sx-activity-trend-title" className="sx-activity-title">
              Lessons Over Time
            </h2>
            <CapsuleControl
              size="small"
              choices={periodChoices}
              value={period}
              onChange={next => setPeriod(next)}
              ariaLabel="Chart date range"
              testId="activity-period-capsule"
            />
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-chart-headline">
            <span>{formatCountUnit(shownTotal, 'lesson', locale)}</span>
            <span className="sx-sr-only"> across all courses</span>
          </p>
          <p className="sx-activity-subline">{PERIOD_SUBLINE[period]}</p>
        </div>

        {index.totalRecords > 0 ? (
          <ActivityBars
            buckets={chart.buckets}
            maxTotal={chart.maxTotal}
            ariaLabel="Lesson totals by period"
            testId="activity-chart-bars"
            popupTitle={popupTitle}
          />
        ) : (
          <div className="sx-activity-notice" role="status">
            Finish a lesson to start your lessons over time chart.
          </div>
        )}
      </section>
    </div>
  )
}

/**
 * Part 4: "Sessions a Day" Thick tab: finishes by weekday and the average
 * finishes per active day.
 */
export function ActivitySessionsPart() {
  const { sessions } = useSharedActivity()
  const popupTitle = useCallback((bucket: BarBucket) => bucket.fullLabel, [])
  const buckets = useMemo(
    () => sessions.buckets.map(bucket => ({ ...bucket, fullLabel: `${bucket.fullLabel}s` })),
    [sessions.buckets],
  )
  const avg = sessions.activeDays > 0 ? sessions.avgPerActiveDay.toFixed(1) : '0'

  return (
    <div className="sx-activity sx-activity-part">
      <section
        className="sx-activity-trend sx-activity-standalone"
        aria-labelledby="sx-activity-sessions-title"
        data-testid="activity-sessions-section"
      >
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id="sx-activity-sessions-title" className="sx-activity-title">
              Sessions a Day
            </h2>
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-sessions-headline">
            {`${avg} lessons per active day`}
          </p>
          {sessions.busiestDayLabel && (
            <p className="sx-activity-subline">Most active on {sessions.busiestDayLabel}s</p>
          )}
        </div>

        {sessions.totalFinishes > 0 ? (
          <ActivityBars
            buckets={buckets}
            maxTotal={sessions.maxTotal}
            ariaLabel="Lesson finishes by day of the week"
            testId="activity-sessions-bars"
            popupTitle={popupTitle}
          />
        ) : (
          <div className="sx-activity-notice" role="status">
            Finish a lesson to see your daily study rhythm.
          </div>
        )}
      </section>
    </div>
  )
}
