import {
  memo,
  useCallback,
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
} from 'react'
import {
  LESSON_ACTIVITY_EVENT,
  readLessonActivity,
  readLocalLessonActivityRecords,
  toLocalDayKey,
  type LessonActivityReadResult,
  type LessonFinishRecord,
} from '../../courses/activityStore'
import type { CourseCoverHue } from '../../library/libraryModel'
import {
  buildActivityIndex,
  buildCalendarModel,
  buildChartModel,
  buildSummaryModel,
  createActivityFormatters,
  formatCount,
  formatCountUnit,
  getLocale,
  type ActivityCalendarDay,
  type ActivityChartBucket,
  type CalendarYearChoice,
  type ChartPeriod,
  type CourseCatalogHint,
} from './activityModel'
import { FilterMenu, type FilterMenuOption } from '../menu/FilterMenu'
import { Popup, type PopupBody, type PopupInput } from '../popup'
import {
  activityRangeSentence,
  barSpanLabel,
  daySpoken,
  popupDayWhen,
  toPopupCourses,
} from './activityCopy'
import './activity.css'

export type ActivityViewState = 'ready' | 'empty' | 'loading' | 'error'

export interface ActivityCourseInput {
  id: string
  name: string
  hue?: CourseCoverHue
}

export interface ActivityTimelineProps {
  courses: readonly ActivityCourseInput[]
  todayKey?: string
  fixtureRecords?: readonly LessonFinishRecord[]
  fixtureState?: ActivityViewState | 'stale'
  loadActivity?: (signal?: AbortSignal) => Promise<LessonActivityReadResult>
  onStateChange?: (state: ActivityViewState) => void
}

interface PopupTarget {
  kind: 'day' | 'bar'
  index: number
  key: string
  input: PopupInput
  element: HTMLElement
  body: PopupBody
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readInitialQueryParams(): {
  calendar: string | null
  course: string | null
  trend: string | null
} {
  if (typeof window === 'undefined') {
    return { calendar: null, course: null, trend: null }
  }
  const params = new URLSearchParams(window.location.search)
  return {
    calendar: params.get('calendar'),
    course: params.get('course'),
    trend: params.get('trend'),
  }
}

function replaceActivityQueryParam(key: 'calendar' | 'course' | 'trend', value: string, defaultValue: string) {
  if (typeof window === 'undefined') return
  if (!['file:', 'http:', 'https:'].includes(window.location.protocol)) return
  try {
    const params = new URLSearchParams(window.location.search)
    if (value === defaultValue || !value) {
      params.delete(key)
    } else {
      params.set(key, value)
    }
    const qs = params.toString()
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
    window.history.replaceState(window.history.state, '', nextUrl)
  } catch {
    // Ignore history restrictions in sandboxed environments.
  }
}

function colorVars(color: { light: string; dark: string }): CSSProperties {
  return {
    '--course-color-light': color.light,
    '--course-color-dark': color.dark,
  } as CSSProperties
}

interface ActivityCalendarCellsProps {
  weekdayRows: readonly (readonly (ActivityCalendarDay | null)[])[]
  dayAriaLabels: readonly string[]
  focusedDayIndex: number
  hotDayKey: string | null
  dayButtonRefs: MutableRefObject<Array<HTMLButtonElement | null>>
}

const ActivityCalendarCells = memo(function ActivityCalendarCells({
  weekdayRows,
  dayAriaLabels,
  focusedDayIndex,
  hotDayKey,
  dayButtonRefs,
}: ActivityCalendarCellsProps) {
  return (
    <>
      {weekdayRows.map((rowDays, rowIdx) => (
        <div key={rowIdx} className="sx-activity-weekday-row" role="row">
          {rowDays.map((day, colIdx) => {
            if (!day) {
              return <span key={`blank-${rowIdx}-${colIdx}`} aria-hidden="true" />
            }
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

export function ActivityTimeline({
  courses,
  todayKey: todayKeyOverride,
  fixtureRecords,
  fixtureState,
  loadActivity,
  onStateChange,
}: ActivityTimelineProps) {
  const locale = useMemo(() => getLocale(), [])
  const formatters = useMemo(() => createActivityFormatters(locale), [locale])
  const reducedMotion = prefersReducedMotion()

  const [liveTodayKey, setLiveTodayKey] = useState<string>(() => todayKeyOverride ?? toLocalDayKey())
  const effectiveTodayKey = todayKeyOverride ?? liveTodayKey

  const isFixtureDriven = fixtureState !== undefined || fixtureRecords !== undefined
  const canReadSyncOffline = !isFixtureDriven && !loadActivity
  const [fixtureRetryPhase, setFixtureRetryPhase] = useState<'none' | 'loading' | 'recovered'>('none')

  const initialSyncState = useMemo(() => {
    if (!canReadSyncOffline) return null
    try {
      return { records: readLocalLessonActivityRecords(), error: false }
    } catch {
      return { records: [] as LessonFinishRecord[], error: true }
    }
  }, [canReadSyncOffline])

  const [records, setRecords] = useState<LessonFinishRecord[]>(() =>
    fixtureRecords ? [...fixtureRecords] : (initialSyncState?.records ?? []),
  )
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(() => {
    if (fixtureState === 'loading') return 'loading'
    if (fixtureState === 'error') return 'error'
    if (fixtureState === 'empty' || fixtureState === 'ready' || fixtureState === 'stale') return 'ready'
    if (fixtureRecords !== undefined) return 'ready'
    if (initialSyncState) return initialSyncState.error ? 'error' : 'ready'
    return 'loading'
  })
  const [staleFallback, setStaleFallback] = useState<boolean>(fixtureState === 'stale')
  const [reloadNonce, setReloadNonce] = useState(0)
  const hasLoadedOnceRef = useRef<boolean>(
    (isFixtureDriven && fixtureState !== 'loading' && fixtureState !== 'error') ||
      Boolean(initialSyncState && !initialSyncState.error),
  )

  const prevFixturePropsRef = useRef<{
    records: readonly LessonFinishRecord[] | undefined
    state: ActivityViewState | 'stale' | undefined
  }>({ records: fixtureRecords, state: fixtureState })

  // Sync fixture props only when they actually change after mount
  useEffect(() => {
    const prev = prevFixturePropsRef.current
    if (prev.records === fixtureRecords && prev.state === fixtureState) {
      return
    }
    prevFixturePropsRef.current = { records: fixtureRecords, state: fixtureState }

    setFixtureRetryPhase('none')
    if (fixtureRecords !== undefined) {
      setRecords([...fixtureRecords])
    }
    if (fixtureState === 'loading') {
      setLoadStatus('loading')
      setStaleFallback(false)
    } else if (fixtureState === 'error') {
      setLoadStatus('error')
      setStaleFallback(false)
    } else if (fixtureState === 'empty') {
      setRecords([])
      setLoadStatus('ready')
      setStaleFallback(false)
      hasLoadedOnceRef.current = true
    } else if (fixtureState === 'stale') {
      setLoadStatus('ready')
      setStaleFallback(true)
      hasLoadedOnceRef.current = true
    } else if (fixtureState === 'ready' || fixtureRecords !== undefined) {
      setLoadStatus('ready')
      setStaleFallback(false)
      hasLoadedOnceRef.current = true
    }
  }, [fixtureRecords, fixtureState])

  // Real data loader + live refresh (skipped for purely static fixtures unless loadActivity is supplied)
  useEffect(() => {
    if (isFixtureDriven && !loadActivity) return
    if (canReadSyncOffline && reloadNonce === 0) return

    const controller = new AbortController()
    const reader = loadActivity ?? (sig => readLessonActivity(sig, { throwOnStorageError: true }))

    if (!hasLoadedOnceRef.current) {
      setLoadStatus('loading')
    }

    reader(controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        setRecords(result.records)
        setStaleFallback(Boolean(result.staleFallback))
        setLoadStatus('ready')
        hasLoadedOnceRef.current = true
      })
      .catch(err => {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return
        }
        if (hasLoadedOnceRef.current) {
          setStaleFallback(true)
          setLoadStatus('ready')
        } else {
          setLoadStatus('error')
          setStaleFallback(false)
        }
      })

    return () => controller.abort()
  }, [isFixtureDriven, canReadSyncOffline, loadActivity, reloadNonce])

  // Refresh when local activity changes, on tab return, or at local midnight
  useEffect(() => {
    if (isFixtureDriven && !loadActivity) return

    const refresh = () => {
      if (!todayKeyOverride) {
        setLiveTodayKey(toLocalDayKey())
      }
      setReloadNonce(n => n + 1)
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    window.addEventListener(LESSON_ACTIVITY_EVENT, refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisibility)

    let midnightTimer: number | undefined
    if (!todayKeyOverride) {
      const now = new Date()
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
      const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime())
      midnightTimer = window.setTimeout(refresh, msUntilMidnight)
    }

    return () => {
      window.removeEventListener(LESSON_ACTIVITY_EVENT, refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
      if (midnightTimer !== undefined) window.clearTimeout(midnightTimer)
    }
  }, [isFixtureDriven, loadActivity, todayKeyOverride, effectiveTodayKey])

  // Use course metadata from the new course source passed in by the screen.
  const courseHints = useMemo<CourseCatalogHint[]>(() => {
    const hints: CourseCatalogHint[] = []
    const seen = new Set<string>()

    for (const c of courses) {
      if (seen.has(c.id)) continue
      seen.add(c.id)
      hints.push({ id: c.id, name: c.name, hue: c.hue })
    }

    return hints
  }, [courses])

  const effectiveStatus: 'loading' | 'ready' | 'error' =
    fixtureRetryPhase === 'loading'
      ? 'loading'
      : fixtureRetryPhase === 'recovered'
        ? 'ready'
        : loadStatus

  const index = useMemo(
    () =>
      buildActivityIndex({
        records,
        courseHints,
        todayKey: effectiveTodayKey,
      }),
    [records, courseHints, effectiveTodayKey],
  )

  const resolvedViewState: ActivityViewState =
    effectiveStatus === 'loading'
      ? 'loading'
      : effectiveStatus === 'error'
        ? 'error'
        : index.totalRecords === 0
          ? 'empty'
          : 'ready'

  useEffect(() => {
    onStateChange?.(resolvedViewState)
  }, [onStateChange, resolvedViewState])

  // Initial URL query preferences
  const initialQuery = useMemo(() => readInitialQueryParams(), [])
  const [selectedYearRaw, setSelectedYearRaw] = useState<CalendarYearChoice>(() => {
    const parsed = Number(initialQuery.calendar)
    return Number.isInteger(parsed) && parsed > 1970 ? parsed : 'rolling'
  })
  const [selectedCourseRaw, setSelectedCourseRaw] = useState<string>(
    () => initialQuery.course || 'all',
  )
  const [period, setPeriod] = useState<ChartPeriod>(() =>
    initialQuery.trend === 'week' || initialQuery.trend === 'month' || initialQuery.trend === 'year'
      ? initialQuery.trend
      : 'year',
  )

  // Validate selected year and course against available history
  const selectedYear: CalendarYearChoice =
    selectedYearRaw === 'rolling'
      ? 'rolling'
      : index.availableYears.includes(selectedYearRaw)
        ? selectedYearRaw
        : 'rolling'

  const selectedCourseId: string | null =
    selectedCourseRaw !== 'all' && index.courseById.has(selectedCourseRaw)
      ? selectedCourseRaw
      : null

  const summary = useMemo(
    () =>
      buildSummaryModel(
        index,
        courses.map(c => ({ id: c.id, name: c.name, hue: c.hue })),
      ),
    [index, courses],
  )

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
    () =>
      buildChartModel({
        index,
        period,
        locale,
      }),
    [index, period, locale],
  )

  // Animated chart headline number (200ms cubic ease-out on range change, instant under reduced motion)
  const [displayedChartTotal, setDisplayedChartTotal] = useState<number>(chart.periodTotal)
  const displayedTotalRef = useRef<number>(chart.periodTotal)
  const chartMountedRef = useRef(false)
  const periodChangedRef = useRef(false)

  useEffect(() => {
    if (!chartMountedRef.current || !periodChangedRef.current || prefersReducedMotion()) {
      chartMountedRef.current = true
      periodChangedRef.current = false
      displayedTotalRef.current = chart.periodTotal
      setDisplayedChartTotal(chart.periodTotal)
      return
    }
    periodChangedRef.current = false
    const origin = displayedTotalRef.current
    const target = chart.periodTotal
    if (origin === target) return

    const start = performance.now()
    let rafId = 0
    const step = (now: number) => {
      const elapsed = Math.min(1, (now - start) / 200)
      const eased = 1 - (1 - elapsed) ** 3
      const next = Math.round(origin + (target - origin) * eased)
      displayedTotalRef.current = next
      setDisplayedChartTotal(next)
      if (elapsed < 1) {
        rafId = requestAnimationFrame(step)
      }
    }
    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [chart.periodTotal])

  // DOM refs for layout, scrolling, focus, and popups
  const rootRef = useRef<HTMLElement>(null)
  const statsRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const monthRulerRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const dayButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const barButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const lastInputWasKeyboardRef = useRef(false)

  const [summaryScrollable, setSummaryScrollable] = useState(false)
  const [focusedDayIndex, setFocusedDayIndex] = useState<number>(calendar.defaultFocusIndex)
  const [focusedBarIndex, setFocusedBarIndex] = useState<number>(
    Math.max(0, chart.buckets.length - 1),
  )
  const [popupTarget, setPopupTarget] = useState<PopupTarget | null>(null)

  const shouldResetScrollRef = useRef(true)
  const prevYearRef = useRef<CalendarYearChoice>(selectedYear)
  const prevTodayRef = useRef<string>(effectiveTodayKey)

  useEffect(() => {
    if (prevYearRef.current !== selectedYear || prevTodayRef.current !== effectiveTodayKey) {
      prevYearRef.current = selectedYear
      prevTodayRef.current = effectiveTodayKey
      shouldResetScrollRef.current = true
      setFocusedDayIndex(calendar.defaultFocusIndex)
    } else if (focusedDayIndex >= calendar.days.length) {
      setFocusedDayIndex(calendar.defaultFocusIndex)
    }
  }, [selectedYear, effectiveTodayKey, calendar.defaultFocusIndex, calendar.days.length, focusedDayIndex])

  useEffect(() => {
    setFocusedBarIndex(Math.max(0, chart.buckets.length - 1))
  }, [chart.period, chart.buckets.length])

  const hidePopup = useCallback(() => {
    setPopupTarget(null)
  }, [])

  const updateScrollFades = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const room = scroller.scrollWidth - scroller.clientWidth
    const fraction = room > 0 ? scroller.scrollLeft / room : 0
    const fadeWidth = (f: number) => (room > 0 ? Math.max(0, Math.min(32, (32 * f) / 0.08)) : 0)
    scroller.style.setProperty('--fade-old', `${fadeWidth(fraction)}px`)
    scroller.style.setProperty('--fade-new', `${fadeWidth(1 - fraction)}px`)
  }, [])

  const alignEndMonthLabel = useCallback(() => {
    const ruler = monthRulerRef.current
    if (!ruler) return
    const lastLabel = ruler.lastElementChild as HTMLElement | null
    if (!lastLabel) return
    lastLabel.style.transform = ''
    const overflow = lastLabel.offsetLeft + lastLabel.offsetWidth - ruler.clientWidth
    if (overflow > 0) {
      lastLabel.style.transform = `translateX(-${overflow}px)`
    }
  }, [])

  const revealDayCell = useCallback(
    (dayIndex: number, alignNewestEdge = false) => {
      const scroller = scrollerRef.current
      const cell = dayButtonRefs.current[dayIndex]
      if (!scroller || !cell) return
      if (alignNewestEdge) {
        const mark = cell.getBoundingClientRect()
        const view = scroller.getBoundingClientRect()
        if (mark.width > 0 && view.width > 0) {
          scroller.scrollLeft += mark.right - view.right
        } else {
          scroller.scrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
        }
      } else {
        const mark = cell.getBoundingClientRect()
        const view = scroller.getBoundingClientRect()
        if (mark.width > 0 && view.width > 0) {
          if (mark.left < view.left + 30) {
            scroller.scrollLeft += mark.left - view.left - 30
          }
          if (mark.right > view.right - 30) {
            scroller.scrollLeft += mark.right - view.right + 30
          }
        }
      }
      updateScrollFades()
    },
    [updateScrollFades],
  )

  // Initial and year-change calendar alignment (scroll to today, keep scroll on course filter)
  useLayoutEffect(() => {
    if (effectiveStatus !== 'ready') return
    alignEndMonthLabel()
    if (shouldResetScrollRef.current) {
      shouldResetScrollRef.current = false
      revealDayCell(calendar.defaultFocusIndex, true)
    } else {
      updateScrollFades()
    }
  }, [effectiveStatus, calendar, alignEndMonthLabel, revealDayCell, updateScrollFades])

  // ResizeObserver for month label clamping, fades, and summary carousel focusability
  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const update = () => {
      hidePopup()
      alignEndMonthLabel()
      updateScrollFades()
      const stats = statsRef.current
      if (stats) {
        setSummaryScrollable(stats.scrollWidth > stats.clientWidth + 1)
      }
    }
    const observer = new ResizeObserver(update)
    observer.observe(root)
    update()
    return () => observer.disconnect()
  }, [hidePopup, alignEndMonthLabel, updateScrollFades])

  // Track keyboard vs pointer modality + global Escape and outside-click dismissal
  useEffect(() => {
    const onDocKeyDown = (event: globalThis.KeyboardEvent) => {
      lastInputWasKeyboardRef.current = true
      if (event.key === 'Escape') {
        hidePopup()
      }
    }
    const onDocPointerDown = (event: globalThis.PointerEvent) => {
      lastInputWasKeyboardRef.current = false
      const target = event.target instanceof Element ? event.target : null
      if (!target || !target.closest('.sx-activity-calendar-layout, .sx-activity-columns')) {
        hidePopup()
      }
    }
    const onDocPointerMove = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (popupTarget?.input !== 'keyboard') return
      if (!event.movementX && !event.movementY) return
      const target = event.target instanceof Element ? event.target : null
      if (!target || !target.closest('.sx-activity-grid, .sx-activity-columns')) {
        hidePopup()
      }
    }
    document.addEventListener('keydown', onDocKeyDown)
    document.addEventListener('pointerdown', onDocPointerDown)
    document.addEventListener('pointermove', onDocPointerMove)
    return () => {
      document.removeEventListener('keydown', onDocKeyDown)
      document.removeEventListener('pointerdown', onDocPointerDown)
      document.removeEventListener('pointermove', onDocPointerMove)
    }
  }, [hidePopup, popupTarget?.input])

  // Popup open helpers
  const hueByCourseId = useMemo(() => {
    const map = new Map<string, (typeof courses)[number]['hue']>()
    for (const course of courses) map.set(course.id, course.hue)
    return map
  }, [courses])

  const openDayPopup = useCallback(
    (day: ActivityCalendarDay, element: HTMLElement, input: PopupInput) => {
      if (day.total <= 0) {
        hidePopup()
        return
      }
      const body: PopupBody = {
        kind: 'day',
        when: popupDayWhen(day.utcMs, locale),
        total: day.total,
        courses: toPopupCourses(day.breakdown, hueByCourseId),
      }
      setPopupTarget(prev => {
        if (prev && prev.kind === 'day' && prev.key === day.dayKey && prev.input === input) return prev
        return { kind: 'day', index: day.index, key: day.dayKey, input, element, body }
      })
    },
    [hidePopup, hueByCourseId, locale],
  )

  const openBarPopup = useCallback(
    (bucket: ActivityChartBucket, element: HTMLElement, input: PopupInput) => {
      if (bucket.total <= 0) {
        hidePopup()
        return
      }
      const body: PopupBody = {
        kind: 'bar',
        span: barSpanLabel(bucket.utcMs, chart.monthly, index.todayUtc, locale),
        total: bucket.total,
        courses: toPopupCourses(bucket.segments, hueByCourseId),
      }
      setPopupTarget(prev => {
        if (prev && prev.kind === 'bar' && prev.key === bucket.key && prev.input === input) return prev
        return { kind: 'bar', index: bucket.index, key: bucket.key, input, element, body }
      })
    },
    [chart.monthly, hidePopup, hueByCourseId, index.todayUtc, locale],
  )

  // Calendar pointer & keyboard handlers
  const resolveDayCellFromPoint = useCallback(
    (event: PointerEvent<HTMLDivElement>, allowNearest: boolean): HTMLElement | null => {
      const direct =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('.sx-activity-square')
          : null
      if (direct) return direct
      if (!allowNearest || !gridRef.current) return null
      const { clientX, clientY } = event
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY) || (clientX === 0 && clientY === 0)) {
        return null
      }
      const cells = dayButtonRefs.current
      let best: HTMLElement | null = null
      let bestDistSq = 22 * 22
      for (let i = 0; i < cells.length; i += 1) {
        const el = cells[i]
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const dx = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0
        const dy = clientY < r.top ? r.top - clientY : clientY > r.bottom ? clientY - r.bottom : 0
        const distSq = dx * dx + dy * dy
        if (distSq < bestDistSq) {
          bestDistSq = distSq
          best = el
        }
      }
      return best
    },
    [],
  )

  const handleGridPointerHover = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType && event.pointerType !== 'mouse') return
    if (popupTarget?.input === 'keyboard' && (event.type !== 'pointermove' || (!event.movementX && !event.movementY))) {
      return
    }
    const target = resolveDayCellFromPoint(event, false)
    if (!target) {
      hidePopup()
      return
    }
    const dayIndex = Number(target.dataset.day)
    const day = calendar.days[dayIndex]
    if (day) openDayPopup(day, target, 'mouse')
    else hidePopup()
  }

  const handleGridPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    lastInputWasKeyboardRef.current = false
    const isTouch = event.pointerType === 'touch' || event.pointerType === 'pen'
    const target = resolveDayCellFromPoint(event, isTouch)
    if (!target) {
      hidePopup()
      return
    }
    const dayIndex = Number(target.dataset.day)
    const day = calendar.days[dayIndex]
    if (day) {
      // On touch, always show the tapped day's readout (even if 0 finishes) so taps feel responsive.
      openDayPopup(day, target, isTouch ? 'touch' : 'mouse')
    } else {
      hidePopup()
    }
  }

  const handleGridFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement && event.target.matches('.sx-activity-square')
      ? event.target
      : null
    if (!target) return
    let isFocusVisible = lastInputWasKeyboardRef.current
    try {
      if (target.matches(':focus-visible')) isFocusVisible = true
    } catch {
      // jsdom may not support :focus-visible
    }
    if (!isFocusVisible) return
    const dayIndex = Number(target.dataset.day)
    const day = calendar.days[dayIndex]
    if (day) {
      setFocusedDayIndex(dayIndex)
      openDayPopup(day, target, 'keyboard')
    }
  }

  const handleGridBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!gridRef.current?.contains(event.relatedTarget as Node | null) && popupTarget?.kind === 'day') {
      hidePopup()
    }
  }

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null
    if (!target || !target.matches('.sx-activity-square')) return
    const currentIndex = Number(target.dataset.day)
    const current = calendar.days[currentIndex]
    if (!current) return

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openDayPopup(current, target, 'keyboard')
      return
    }

    let nextIndex: number | undefined
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = currentIndex - 7
        break
      case 'ArrowRight':
        nextIndex = currentIndex + 7
        break
      case 'ArrowUp':
        nextIndex = current.row > 0 ? currentIndex - 1 : currentIndex
        break
      case 'ArrowDown':
        nextIndex = current.row < 6 ? currentIndex + 1 : currentIndex
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = calendar.days.length - 1
        break
      default:
        return
    }

    event.preventDefault()
    if (nextIndex < 0 || nextIndex >= calendar.days.length) return
    setFocusedDayIndex(nextIndex)
    const nextButton = dayButtonRefs.current[nextIndex]
    const nextDay = calendar.days[nextIndex]
    if (nextButton && nextDay) {
      revealDayCell(nextIndex, false)
      nextButton.focus({ preventScroll: true })
      openDayPopup(nextDay, nextButton, 'keyboard')
    }
  }

  // Bar chart pointer & keyboard handlers
  const handleBarsPointerHover = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType && event.pointerType !== 'mouse') return
    if (popupTarget?.input === 'keyboard' && (event.type !== 'pointermove' || (!event.movementX && !event.movementY))) {
      return
    }
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
    if (!target) {
      hidePopup()
      return
    }
    const bucketIndex = Number(target.dataset.bucket)
    const bucket = chart.buckets[bucketIndex]
    if (bucket) openBarPopup(bucket, target, 'mouse')
    else hidePopup()
  }

  const handleBarsPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    lastInputWasKeyboardRef.current = false
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.sx-activity-bucket') : null
    if (!target) {
      hidePopup()
      return
    }
    const bucketIndex = Number(target.dataset.bucket)
    const bucket = chart.buckets[bucketIndex]
    if (bucket) openBarPopup(bucket, target, 'mouse')
    else hidePopup()
  }

  const handleBarsFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement && event.target.matches('.sx-activity-bucket')
      ? event.target
      : null
    if (!target) return
    let isFocusVisible = lastInputWasKeyboardRef.current
    try {
      if (target.matches(':focus-visible')) isFocusVisible = true
    } catch {
      // jsdom fallback
    }
    if (!isFocusVisible) return
    const bucketIndex = Number(target.dataset.bucket)
    const bucket = chart.buckets[bucketIndex]
    if (bucket) {
      setFocusedBarIndex(bucketIndex)
      openBarPopup(bucket, target, 'keyboard')
    }
  }

  const handleBarsBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!columnsRef.current?.contains(event.relatedTarget as Node | null) && popupTarget?.kind === 'bar') {
      hidePopup()
    }
  }

  const handleBarsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null
    if (!target || !target.matches('.sx-activity-bucket')) return
    const currentIndex = Number(target.dataset.bucket)
    const current = chart.buckets[currentIndex]
    if (!current) return

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openBarPopup(current, target, 'keyboard')
      return
    }

    let nextIndex: number | undefined
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = currentIndex - 1
        break
      case 'ArrowRight':
        nextIndex = currentIndex + 1
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = chart.buckets.length - 1
        break
      default:
        return
    }

    event.preventDefault()
    if (nextIndex < 0 || nextIndex >= chart.buckets.length) return
    setFocusedBarIndex(nextIndex)
    const nextButton = barButtonRefs.current[nextIndex]
    const nextBucket = chart.buckets[nextIndex]
    if (nextButton && nextBucket) {
      nextButton.focus({ preventScroll: true })
      openBarPopup(nextBucket, nextButton, 'keyboard')
    }
  }

  // Capsule choices
  const yearChoices = useMemo<FilterMenuOption<string>[]>(
    () =>
      index.availableYears.map(choice => ({
        value: choice === 'rolling' ? 'rolling' : String(choice),
        label: choice === 'rolling' ? 'Last 12 Months' : String(choice),
      })),
    [index.availableYears],
  )

  const courseOptions = useMemo<FilterMenuOption<string>[]>(
    () => [
      { value: 'all', label: 'All Courses' },
      ...index.courses.map(course => ({ value: course.id, label: course.name })),
    ],
    [index.courses],
  )
  const selectedCourseName = selectedCourseId
    ? (index.courseById.get(selectedCourseId)?.name ?? null)
    : null

  const periodChoices = useMemo<FilterMenuOption<ChartPeriod>[]>(
    () => [
      { value: 'week', label: 'Week' },
      { value: 'month', label: 'Month' },
      { value: 'year', label: 'Year' },
    ],
    [],
  )

  const weekdayLabels = useMemo(
    () =>
      Array.from({ length: 7 }, (_, row) =>
        row === 1 || row === 3 || row === 5
          ? formatters.shortWeekday.format(Date.UTC(2024, 0, 7 + row))
          : '',
      ),
    [formatters.shortWeekday],
  )

  // Build 7 weekday rows of cells and precomputed spoken labels for the grid
  const weekdayRows = useMemo(() => {
    const rows: Array<Array<ActivityCalendarDay | null>> = Array.from({ length: 7 }, () =>
      Array.from({ length: calendar.weeks }, () => null),
    )
    for (const day of calendar.days) {
      const targetRow = rows[day.row]
      if (targetRow) {
        targetRow[day.column] = day
      }
    }
    return rows
  }, [calendar.days, calendar.weeks])

  const dayAriaLabels = useMemo(() => {
    const labels: string[] = new Array(calendar.days.length)
    for (const day of calendar.days) {
      labels[day.index] = daySpoken(
        popupDayWhen(day.utcMs, locale),
        day.total,
        toPopupCourses(day.breakdown, hueByCourseId),
      )
    }
    return labels
  }, [calendar.days, hueByCourseId, locale])

  const handleYearChange = (next: string) => {
    hidePopup()
    const parsed: CalendarYearChoice = next === 'rolling' ? 'rolling' : Number(next)
    setSelectedYearRaw(parsed)
    replaceActivityQueryParam('calendar', next, 'rolling')
  }

  const handleCourseChange = (next: string) => {
    hidePopup()
    setSelectedCourseRaw(next)
    replaceActivityQueryParam('course', next, 'all')
  }

  const handlePeriodChange = (next: ChartPeriod) => {
    hidePopup()
    periodChangedRef.current = true
    setPeriod(next)
    replaceActivityQueryParam('trend', next, 'year')
  }

  const handleRetry = () => {
    hidePopup()
    if (isFixtureDriven && !loadActivity) {
      setFixtureRetryPhase('loading')
      window.setTimeout(() => {
        setFixtureRetryPhase('recovered')
      }, 250)
      return
    }
    setLoadStatus('loading')
    setStaleFallback(false)
    setReloadNonce(n => n + 1)
  }

  const controlsDisabled = effectiveStatus === 'loading' || effectiveStatus === 'error'
  const showCalendar = effectiveStatus === 'ready'
  const showChart = effectiveStatus === 'ready' && index.totalRecords > 0
  const isBarDimming = popupTarget?.kind === 'bar'

  return (
    <section
      ref={rootRef}
      className="sx-activity"
      aria-labelledby="sx-learning-activity-heading"
      data-testid="activity-timeline"
      data-state={resolvedViewState}
      data-loading={effectiveStatus === 'loading' ? 'true' : undefined}
      data-reduced-motion={reducedMotion ? 'true' : undefined}
      data-filtered={selectedCourseId ? 'true' : undefined}
      style={
        selectedCourseId && index.courseById.get(selectedCourseId)
          ? ({
              '--sx-act-fill-light': index.courseById.get(selectedCourseId)!.color.light,
              '--sx-act-fill-dark': index.courseById.get(selectedCourseId)!.color.dark,
            } as CSSProperties)
          : undefined
      }
    >
      <h2 id="sx-learning-activity-heading" className="sx-activity-title">
        Learning Activity
      </h2>

      {/* Quiet three-column summary (86% snap carousel below 672px) */}
      <div
        ref={statsRef}
        className="sx-activity-stats"
        role="region"
        aria-label="Learning Summary"
        tabIndex={summaryScrollable ? 0 : -1}
        data-testid="activity-summary"
      >
        <section className="sx-activity-stat">
          <h3>Lesson Progress</h3>
          <dl>
            <div>
              <dt>Lessons Finished</dt>
              <dd className="sx-activity-number">{formatCount(summary.lessonsFinished, locale)}</dd>
            </div>
            <div>
              <dt>Courses Studied</dt>
              <dd className="sx-activity-number">{formatCount(summary.coursesStudied, locale)}</dd>
            </div>
          </dl>
        </section>

        <section className="sx-activity-stat">
          <h3>Study Rhythm</h3>
          <dl>
            <div>
              <dt>Days With a Finish</dt>
              <dd className="sx-activity-number">{formatCount(summary.daysWithFinish, locale)}</dd>
            </div>
            <div>
              <dt>Longest Run, Days</dt>
              <dd className="sx-activity-number">{formatCount(summary.longestRunDays, locale)}</dd>
            </div>
          </dl>
        </section>

        <section className="sx-activity-stat">
          <h3>Finishes by Course</h3>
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

      {/* Section 1: Finishes by day */}
      <section className="sx-activity-daily" aria-labelledby="sx-activity-daily-title">
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h3 id="sx-activity-daily-title" className="sx-activity-section-heading">
              Finishes by day
            </h3>
            <FilterMenu
              triggerLabel={selectedYear === 'rolling' ? 'Last 12 Months' : String(selectedYear)}
              ariaLabel="Time"
              align="end"
              disabled={controlsDisabled}
              groups={[
                {
                  label: 'Time',
                  options: yearChoices,
                  value: selectedYear === 'rolling' ? 'rolling' : String(selectedYear),
                  onSelect: handleYearChange,
                  itemTestIdPrefix: 'activity-year-option',
                },
              ]}
              testId="activity-year-menu"
              triggerTestId="activity-year-trigger"
              panelTestId="activity-year-dropdown"
            />
          </div>
          <p className="sx-activity-headline sx-activity-number" data-testid="activity-day-headline">
            {activityRangeSentence(calendar.totalCount, selectedYear, calendar.days, locale)}
          </p>
        </div>

        <FilterMenu
          className="sx-activity-course-menu"
          triggerLabel={selectedCourseName ?? 'All Courses'}
          filtered={selectedCourseId !== null}
          ariaLabel="Course"
          align="start"
          disabled={controlsDisabled}
          groups={[
            {
              label: 'Course',
              options: courseOptions,
              value: selectedCourseId ?? 'all',
              onSelect: handleCourseChange,
              itemTestIdPrefix: 'activity-course-option',
            },
          ]}
          testId="activity-course-menu"
          triggerTestId="activity-course-trigger"
          panelTestId="activity-course-dropdown"
        />

        {showCalendar && (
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
                if (popupTarget?.kind === 'day' && popupTarget.input !== 'keyboard') {
                  hidePopup()
                }
                updateScrollFades()
              }}
              onTouchMove={() => {
                if (popupTarget?.kind === 'day') hidePopup()
              }}
              onWheel={event => {
                if (event.deltaX !== 0 || event.shiftKey) {
                  hidePopup()
                }
              }}
            >
              <div className="sx-activity-calendar-content">
                <div
                  ref={monthRulerRef}
                  className="sx-activity-month-ruler sx-activity-minor"
                  aria-hidden="true"
                >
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
                  onPointerOver={handleGridPointerHover}
                  onPointerMove={handleGridPointerHover}
                  onPointerDown={handleGridPointerDown}
                  onPointerCancel={hidePopup}
                  onPointerLeave={event => {
                    if ((!event.pointerType || event.pointerType === 'mouse') && popupTarget?.input !== 'keyboard') {
                      hidePopup()
                    }
                  }}
                  onFocus={handleGridFocus}
                  onBlur={handleGridBlur}
                  onKeyDown={handleGridKeyDown}
                >
                  <ActivityCalendarCells
                    weekdayRows={weekdayRows}
                    dayAriaLabels={dayAriaLabels}
                    focusedDayIndex={focusedDayIndex}
                    hotDayKey={popupTarget?.kind === 'day' ? popupTarget.key : null}
                    dayButtonRefs={dayButtonRefs}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {effectiveStatus === 'loading' && (
          <div
            className="sx-activity-placeholder"
            aria-hidden="true"
            data-testid="activity-loading-placeholder"
          />
        )}

        {resolvedViewState === 'empty' && (
          <div className="sx-activity-notice" role="status" data-testid="activity-empty-notice">
            Finish a lesson to add your first day.
          </div>
        )}

        {effectiveStatus === 'error' && (
          <div className="sx-activity-notice" role="status" data-testid="activity-error-notice">
            <span>Learning activity could not load.</span>
            <button
              type="button"
              className="sx-activity-retry"
              onClick={handleRetry}
              data-testid="activity-retry-btn"
            >
              Retry activity
            </button>
          </div>
        )}

        {staleFallback && effectiveStatus === 'ready' && (
          <div className="sx-activity-notice" role="status" data-testid="activity-stale-notice">
            <span>Showing saved learning activity.</span>
            <button
              type="button"
              className="sx-activity-retry"
              onClick={handleRetry}
              data-testid="activity-retry-btn"
            >
              Retry activity
            </button>
          </div>
        )}
      </section>

      {/* Section 2: Lessons over time */}
      {showChart && (
        <section
          className="sx-activity-trend"
          aria-labelledby="sx-activity-trend-title"
          data-testid="activity-chart-section"
        >
          <div className="sx-activity-section-top">
            <div className="sx-activity-section-row">
              <h3 id="sx-activity-trend-title" className="sx-activity-section-heading">
                Lessons Over Time
              </h3>
              <FilterMenu
                triggerLabel={periodChoices.find(choice => choice.value === period)?.label ?? 'Year'}
                ariaLabel="Chart date range"
                align="end"
                groups={[
                  {
                    label: 'Range',
                    options: periodChoices,
                    value: period,
                    onSelect: handlePeriodChange,
                    itemTestIdPrefix: 'activity-period-option',
                  },
                ]}
                testId="activity-period-menu"
                triggerTestId="activity-period-trigger"
                panelTestId="activity-period-dropdown"
              />
            </div>
            <p
              className="sx-activity-headline sx-activity-number"
              data-testid="activity-chart-headline"
            >
              <span>{formatCountUnit(displayedChartTotal, 'lesson', locale)}</span>
              <span className="sx-sr-only"> across all courses</span>
            </p>
          </div>

          <div
            ref={columnsRef}
            className="sx-activity-columns"
            role="group"
            aria-label="Lesson totals by period"
            data-count={chart.buckets.length}
            data-dense={chart.buckets.length > 14 ? 'true' : undefined}
            data-dimming={isBarDimming ? 'true' : undefined}
            data-testid="activity-chart-bars"
            onPointerOver={handleBarsPointerHover}
            onPointerMove={handleBarsPointerHover}
            onPointerDown={handleBarsPointerDown}
            onPointerCancel={hidePopup}
            onPointerLeave={event => {
              if ((!event.pointerType || event.pointerType === 'mouse') && popupTarget?.input !== 'keyboard') {
                hidePopup()
              }
            }}
            onFocus={handleBarsFocus}
            onBlur={handleBarsBlur}
            onKeyDown={handleBarsKeyDown}
          >
            {chart.buckets.map(bucket => {
              const isHot = popupTarget?.kind === 'bar' && popupTarget.key === bucket.key
              const heightPercent = `${(bucket.total / chart.maxTotal) * 100}%`
              const ariaLabel = daySpoken(
                barSpanLabel(bucket.utcMs, chart.monthly, index.todayUtc, locale),
                bucket.total,
                toPopupCourses(bucket.segments, hueByCourseId),
              )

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
                >
                  <span className="sx-activity-bar-space">
                    {bucket.total > 0 && (
                      <span
                        className="sx-activity-stack"
                        style={
                          {
                            '--amount': heightPercent,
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
                  <span className="sx-activity-tick sx-activity-minor">{bucket.tick}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <Popup
        open={popupTarget !== null}
        anchor={
          popupTarget?.kind === 'bar'
            ? (popupTarget.element.querySelector<HTMLElement>('.sx-activity-stack') ?? popupTarget.element)
            : (popupTarget?.element ?? null)
        }
        body={popupTarget?.body ?? null}
        input={popupTarget?.input}
        testId="activity-popup"
        onClose={hidePopup}
      />

      {/* Initial loading spoken status */}
      <span className="sx-sr-only" role="status" aria-live="polite">
        {effectiveStatus === 'loading' ? 'Loading learning activity' : ''}
      </span>
    </section>
  )
}

export {
  ActivityByCoursePart,
  ActivityDailyPart,
  ActivityLessonsOverTimePart,
  ActivityProvider,
  ActivityRhythmPart,
  ActivitySessionsPart,
} from './ActivityParts'
