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
  type ActivityChartBucket,
  type ActivityChartModel,
  type ActivityCourseBreakdown,
  type ActivityIndex,
  type ActivitySessionsBucket,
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
  courseChoices: CapsuleChoice<string>[]
  periodChoices: CapsuleChoice<ChartPeriod>[]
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
        label: choice === 'rolling' ? 'Rolling year' : String(choice),
      })),
    [index.availableYears],
  )

  const courseChoices = useMemo<CapsuleChoice<string>[]>(
    () => [
      { value: 'all', label: 'Every course' },
      ...index.courses.map(course => ({
        value: course.id,
        label: course.name,
        ariaLabel: course.name,
      })),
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
      courseChoices,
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
      courseChoices,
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

    let y = anchorRect.top - rootRect.top - popH - 10
    if (y < margin) {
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
              {popup.breakdown.map(item => (
                <div key={item.courseId} className="sx-activity-popup-row">
                  <dt>
                    <span className="sx-activity-popup-dot" style={colorVars(item.color)} />
                    <span>{item.name}</span>
                  </dt>
                  <dd className="sx-activity-number">{formatCount(item.count, locale)}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </aside>
  )
}

/**
 * Part 1: Short summary items ("Lesson progress", "Study rhythm", "Finishes by course")
 * placed inside the second top split notched Thick tab on Profile.
 */
export function ActivitySummaryPart() {
  const { summary, locale } = useSharedActivity()

  return (
    <div className="sx-activity-summary-stack" data-testid="activity-summary">
      <section className="sx-activity-stat">
        <h3>Lesson progress</h3>
        <dl>
          <div>
            <dt>Lessons finished</dt>
            <dd className="sx-activity-number">{formatCount(summary.lessonsFinished, locale)}</dd>
          </div>
          <div>
            <dt>Courses studied</dt>
            <dd className="sx-activity-number">{formatCount(summary.coursesStudied, locale)}</dd>
          </div>
        </dl>
      </section>

      <section className="sx-activity-stat">
        <h3>Study rhythm</h3>
        <dl>
          <div>
            <dt>Days with a finish</dt>
            <dd className="sx-activity-number">{formatCount(summary.daysWithFinish, locale)}</dd>
          </div>
          <div>
            <dt>Longest run, days</dt>
            <dd className="sx-activity-number">{formatCount(summary.longestRunDays, locale)}</dd>
          </div>
        </dl>
      </section>

      <section className="sx-activity-stat">
        <h3>Finishes by course</h3>
        <dl>
          {summary.byCourse.length > 0 ? (
            summary.byCourse.map(item => (
              <div key={item.courseId}>
                <dt title={item.name}>{item.name}</dt>
                <dd className="sx-activity-number">{formatCount(item.count, locale)}</dd>
              </div>
            ))
          ) : (
            <div>
              <dt>No finishes yet</dt>
              <dd className="sx-activity-number">{formatCount(0, locale)}</dd>
            </div>
          )}
        </dl>
      </section>
    </div>
  )
}

const SplitCalendarCells = memo(function SplitCalendarCells({
  weekdayRows,
  dayAriaLabels,
  focusedDayIndex,
  hotDayKey,
  dayButtonRefs,
}: {
  weekdayRows: readonly (readonly (ActivityCalendarDay | null)[])[]
  dayAriaLabels: readonly string[]
  focusedDayIndex: number
  hotDayKey: string | null
  dayButtonRefs: MutableRefObject<Array<HTMLButtonElement | null>>
}) {
  return (
    <>
      {weekdayRows.map((rowDays, rowIdx) => (
        <div key={rowIdx} className="sx-activity-weekday-row" role="row">
          {rowDays.map((day, colIdx) => {
            if (!day) return <span key={`blank-${rowIdx}-${colIdx}`} aria-hidden="true" />
            const isHot = hotDayKey === day.dayKey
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
                data-hot={isHot ? 'true' : undefined}
              />
            )
          })}
        </div>
      ))}
    </>
  )
})

/**
 * Part 2: "Learning activity" Thick tab containing the "Finishes by day" heatmap grid.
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
    courseChoices,
  } = useSharedActivity()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const dayButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [focusedDayIndex, setFocusedDayIndex] = useState(calendar.defaultFocusIndex)
  const { popupRef, popup, setPopup, coords, hide } = useAnchoredPopup(rootRef)

  useEffect(() => {
    setFocusedDayIndex(calendar.defaultFocusIndex)
  }, [calendar.defaultFocusIndex])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.scrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
  }, [calendar.yearChoice, calendar.weeks])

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

  const openDayPopup = useCallback(
    (day: ActivityCalendarDay, element: HTMLElement, keyboard: boolean) => {
      if (day.total <= 0 && !keyboard) {
        hide()
        return
      }
      setPopup({
        key: day.dayKey,
        title: formatFullDayLabelCached(day.dayKey, day.utcMs, formatters.fullDayLabel, locale),
        total: day.total,
        breakdown: day.breakdown,
        keyboard,
        element,
      })
    },
    [formatters.fullDayLabel, locale, hide, setPopup],
  )

  const handlePointerHover = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType && event.pointerType !== 'mouse') return
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-square') : null
    if (!target) {
      hide()
      return
    }
    const day = calendar.days[Number(target.dataset.day)]
    if (day) openDayPopup(day, target, false)
    else hide()
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-square') : null
    if (!target) {
      hide()
      return
    }
    const day = calendar.days[Number(target.dataset.day)]
    if (day) openDayPopup(day, target, event.pointerType === 'touch' || event.pointerType === 'pen')
    else hide()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null
    if (!target || !target.matches('.sx-activity-square')) return
    const currentIndex = Number(target.dataset.day)
    const current = calendar.days[currentIndex]
    if (!current) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openDayPopup(current, target, true)
      return
    }
    let nextIndex: number | undefined
    if (event.key === 'ArrowLeft') nextIndex = currentIndex - 7
    else if (event.key === 'ArrowRight') nextIndex = currentIndex + 7
    else if (event.key === 'ArrowUp') nextIndex = current.row > 0 ? currentIndex - 1 : currentIndex
    else if (event.key === 'ArrowDown') nextIndex = current.row < 6 ? currentIndex + 1 : currentIndex
    else return
    event.preventDefault()
    if (nextIndex < 0 || nextIndex >= calendar.days.length) return
    setFocusedDayIndex(nextIndex)
    const nextButton = dayButtonRefs.current[nextIndex]
    const nextDay = calendar.days[nextIndex]
    if (nextButton && nextDay) {
      nextButton.focus({ preventScroll: true })
      openDayPopup(nextDay, nextButton, true)
    }
  }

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
              Learning activity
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
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-day-headline">
            <span>{formatCountUnit(calendar.activeDayCount, 'day', locale)}</span>
            <span className="sx-sr-only"> with a lesson finish</span>
          </p>
        </div>

        <CapsuleControl
          size="small"
          choices={courseChoices}
          value={selectedCourseId ?? 'all'}
          onChange={next => {
            hide()
            setSelectedCourseId(next === 'all' ? null : next)
          }}
          ariaLabel="Calendar courses"
          className="sx-activity-course-filter"
          testId="activity-course-capsule"
        />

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
            onScroll={() => {
              if (popup && !popup.keyboard) hide()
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
                  if ((!event.pointerType || event.pointerType === 'mouse') && !popup?.keyboard) hide()
                }}
                onFocus={(event: FocusEvent<HTMLDivElement>) => {
                  const target =
                    event.target instanceof HTMLElement && event.target.matches('.sx-activity-square')
                      ? event.target
                      : null
                  if (!target) return
                  const day = calendar.days[Number(target.dataset.day)]
                  if (day) openDayPopup(day, target, true)
                }}
                onBlur={(event: FocusEvent<HTMLDivElement>) => {
                  if (!gridRef.current?.contains(event.relatedTarget as Node | null)) hide()
                }}
                onKeyDown={handleKeyDown}
              >
                <SplitCalendarCells
                  weekdayRows={weekdayRows}
                  dayAriaLabels={dayAriaLabels}
                  focusedDayIndex={focusedDayIndex}
                  hotDayKey={popup?.key ?? null}
                  dayButtonRefs={dayButtonRefs}
                />
              </div>
            </div>
          </div>
        </div>

        {index.totalRecords === 0 && (
          <div className="sx-activity-notice" role="status" data-testid="activity-empty-notice">
            Finish a lesson to add your first day.
          </div>
        )}
      </section>

      <ActivityPopup popupRef={popupRef} popup={popup} coords={coords} locale={locale} kind="day" />
    </div>
  )
}

/**
 * Part 3: "Lessons over time" Thick tab with Week / Month / Year stacked bar chart.
 */
export function ActivityLessonsOverTimePart() {
  const { locale, index, chart, period, setPeriod, periodChoices } = useSharedActivity()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  const barButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [focusedBarIndex, setFocusedBarIndex] = useState(0)
  const { popupRef, popup, setPopup, coords, hide } = useAnchoredPopup(rootRef)

  const openBarPopup = useCallback(
    (bucket: ActivityChartBucket, element: HTMLElement, keyboard: boolean) => {
      if (bucket.total <= 0 && !keyboard) {
        hide()
        return
      }
      setPopup({
        key: bucket.key,
        title: bucket.fullLabel,
        total: bucket.total,
        breakdown: bucket.segments,
        keyboard,
        element,
      })
    },
    [hide, setPopup],
  )

  return (
    <div ref={rootRef} className="sx-activity sx-activity-part">
      <section
        className="sx-activity-trend sx-activity-standalone"
        aria-labelledby="sx-activity-trend-title"
        data-testid="activity-chart-section"
      >
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id="sx-activity-trend-title" className="sx-activity-title">
              Lessons over time
            </h2>
            <CapsuleControl
              size="small"
              choices={periodChoices}
              value={period}
              onChange={next => {
                hide()
                setPeriod(next)
              }}
              ariaLabel="Chart date range"
              testId="activity-period-capsule"
            />
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-chart-headline">
            <span>{formatCountUnit(chart.periodTotal, 'lesson', locale)}</span>
            <span className="sx-sr-only"> across all courses</span>
          </p>
        </div>

        {index.totalRecords > 0 ? (
          <div
            ref={columnsRef}
            className="sx-activity-columns"
            role="group"
            aria-label="Lesson totals by period"
            data-dense={chart.dense ? 'true' : undefined}
            data-monthly={chart.monthly ? 'true' : undefined}
            data-staggered={chart.staggered ? 'true' : undefined}
            data-dimming={popup ? 'true' : undefined}
            data-testid="activity-chart-bars"
            onPointerOver={event => {
              if (event.pointerType && event.pointerType !== 'mouse') return
              const target =
                event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
              if (!target) {
                hide()
                return
              }
              const bucket = chart.buckets[Number(target.dataset.bucket)]
              if (bucket) openBarPopup(bucket, target, false)
            }}
            onPointerDown={event => {
              const target =
                event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
              if (!target) {
                hide()
                return
              }
              const bucket = chart.buckets[Number(target.dataset.bucket)]
              if (bucket) openBarPopup(bucket, target, false)
            }}
            onPointerLeave={event => {
              if ((!event.pointerType || event.pointerType === 'mouse') && !popup?.keyboard) hide()
            }}
            onBlur={event => {
              if (!columnsRef.current?.contains(event.relatedTarget as Node | null)) hide()
            }}
          >
            {chart.buckets.map(bucket => {
              const isHot = popup?.key === bucket.key
              const heightPercent = `${(bucket.total / chart.maxTotal) * 100}%`
              const segmentCount = bucket.segments.length
              const minStackPx =
                segmentCount > 0
                  ? segmentCount * (chart.dense ? 3 : 10) + (segmentCount - 1) * (chart.dense ? 1 : 2)
                  : 0
              const ariaLabel = formatSpokenBreakdown(bucket.fullLabel, bucket.total, bucket.segments, locale)

              return (
                <button
                  key={bucket.key}
                  ref={el => {
                    barButtonRefs.current[bucket.index] = el
                  }}
                  type="button"
                  className="sx-activity-bucket"
                  tabIndex={bucket.index === focusedBarIndex ? 0 : -1}
                  aria-label={ariaLabel}
                  data-bucket={bucket.index}
                  data-total={bucket.total}
                  data-hot={isHot ? 'true' : undefined}
                  onFocus={event => {
                    setFocusedBarIndex(bucket.index)
                    openBarPopup(bucket, event.currentTarget, true)
                  }}
                >
                  <span className="sx-activity-bar-space">
                    {bucket.total > 0 && (
                      <span
                        className="sx-activity-stack"
                        style={
                          {
                            '--amount': heightPercent,
                            '--bar-index': bucket.index,
                            minBlockSize: `${minStackPx}px`,
                          } as CSSProperties
                        }
                      >
                        {bucket.segments.map(seg => (
                          <span
                            key={seg.courseId}
                            className="sx-activity-segment"
                            data-course-id={seg.courseId}
                            data-segment-count={seg.count}
                            style={
                              {
                                ...colorVars(seg.color),
                                '--segment-count': seg.count,
                              } as CSSProperties
                            }
                          />
                        ))}
                        <span className="sx-activity-annotation sx-activity-minor sx-activity-number">
                          {formatCount(bucket.total, locale)}
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="sx-activity-tick sx-activity-minor">{bucket.tick}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="sx-activity-notice" role="status">
            Finish a lesson to start your lessons over time chart.
          </div>
        )}
      </section>

      <ActivityPopup popupRef={popupRef} popup={popup} coords={coords} locale={locale} kind="bar" />
    </div>
  )
}

/**
 * Part 4: "Sessions a day" Thick tab showing finishes grouped by weekday
 * and average lessons per active day.
 */
export function ActivitySessionsPart() {
  const { locale, sessions } = useSharedActivity()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  const [focusedBarIndex, setFocusedBarIndex] = useState(0)
  const { popupRef, popup, setPopup, coords, hide } = useAnchoredPopup(rootRef)

  const openBucketPopup = useCallback(
    (bucket: ActivitySessionsBucket, element: HTMLElement, keyboard: boolean) => {
      if (bucket.total <= 0 && !keyboard) {
        hide()
        return
      }
      setPopup({
        key: bucket.key,
        title: `${bucket.fullLabel}s`,
        total: bucket.total,
        breakdown: bucket.segments,
        keyboard,
        element,
      })
    },
    [hide, setPopup],
  )

  const avgText =
    sessions.activeDays > 0
      ? `${sessions.avgPerActiveDay.toFixed(1)} lessons per active day`
      : '0 lessons per active day'

  return (
    <div ref={rootRef} className="sx-activity sx-activity-part">
      <section
        className="sx-activity-trend sx-activity-standalone"
        aria-labelledby="sx-activity-sessions-title"
        data-testid="activity-sessions-section"
      >
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id="sx-activity-sessions-title" className="sx-activity-title">
              Sessions a day
            </h2>
            {sessions.busiestDayLabel && (
              <span className="sx-activity-minor">Most active on {sessions.busiestDayLabel}s</span>
            )}
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-sessions-headline">
            {avgText}
          </p>
        </div>

        {sessions.totalFinishes > 0 ? (
          <div
            ref={columnsRef}
            className="sx-activity-columns"
            role="group"
            aria-label="Lesson finishes by day of the week"
            data-dimming={popup ? 'true' : undefined}
            data-testid="activity-sessions-bars"
            onPointerOver={event => {
              if (event.pointerType && event.pointerType !== 'mouse') return
              const target =
                event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
              if (!target) {
                hide()
                return
              }
              const bucket = sessions.buckets[Number(target.dataset.bucket)]
              if (bucket) openBucketPopup(bucket, target, false)
            }}
            onPointerDown={event => {
              const target =
                event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
              if (!target) {
                hide()
                return
              }
              const bucket = sessions.buckets[Number(target.dataset.bucket)]
              if (bucket) openBucketPopup(bucket, target, false)
            }}
            onPointerLeave={event => {
              if ((!event.pointerType || event.pointerType === 'mouse') && !popup?.keyboard) hide()
            }}
            onBlur={event => {
              if (!columnsRef.current?.contains(event.relatedTarget as Node | null)) hide()
            }}
          >
            {sessions.buckets.map(bucket => {
              const isHot = popup?.key === bucket.key
              const heightPercent = `${(bucket.total / sessions.maxTotal) * 100}%`
              const segmentCount = bucket.segments.length
              const minStackPx = segmentCount > 0 ? segmentCount * 10 + (segmentCount - 1) * 2 : 0
              const ariaLabel = formatSpokenBreakdown(
                `${bucket.fullLabel}s`,
                bucket.total,
                bucket.segments,
                locale,
              )

              return (
                <button
                  key={bucket.key}
                  type="button"
                  className="sx-activity-bucket"
                  tabIndex={bucket.index === focusedBarIndex ? 0 : -1}
                  aria-label={ariaLabel}
                  data-bucket={bucket.index}
                  data-total={bucket.total}
                  data-hot={isHot ? 'true' : undefined}
                  onFocus={event => {
                    setFocusedBarIndex(bucket.index)
                    openBucketPopup(bucket, event.currentTarget, true)
                  }}
                >
                  <span className="sx-activity-bar-space">
                    {bucket.total > 0 && (
                      <span
                        className="sx-activity-stack"
                        style={
                          {
                            '--amount': heightPercent,
                            '--bar-index': bucket.index,
                            minBlockSize: `${minStackPx}px`,
                          } as CSSProperties
                        }
                      >
                        {bucket.segments.map(seg => (
                          <span
                            key={seg.courseId}
                            className="sx-activity-segment"
                            data-course-id={seg.courseId}
                            data-segment-count={seg.count}
                            style={
                              {
                                ...colorVars(seg.color),
                                '--segment-count': seg.count,
                              } as CSSProperties
                            }
                          />
                        ))}
                        <span className="sx-activity-annotation sx-activity-minor sx-activity-number">
                          {formatCount(bucket.total, locale)}
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="sx-activity-tick sx-activity-minor">{bucket.tick}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="sx-activity-notice" role="status">
            Finish a lesson to see your daily study rhythm.
          </div>
        )}
      </section>

      <ActivityPopup popupRef={popupRef} popup={popup} coords={coords} locale={locale} kind="bar" />
    </div>
  )
}
