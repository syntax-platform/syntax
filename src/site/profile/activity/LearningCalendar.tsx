import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { FilterMenu } from '../../ui/menu/FilterMenu'
import { CapsuleControl } from '../../ui/tabs'
import { Island } from '../../ui/island'
import { useActivity } from './Activity'
import { buildCalendarModel, DATES, lessonCount, type Calendar, type CalendarDay } from './model'
import { isMouse, useReadout } from './useReadout'

const ALL_COURSES = 'all'
const WEEK = [0, 1, 2, 3, 4, 5, 6]
const WEEKDAY_LABELS = WEEK.map(day => (day % 2 ? DATES.shortWeekday.format(Date.UTC(2024, 0, 7 + day)) : ''))
/** Columns are weeks and rows are weekdays, as on GitHub: left and right move a week, up and down a day. */
const STEP: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }

const Days = memo(function Days({ calendar, focused }: { calendar: Calendar; focused: number }) {
  return WEEK.map(row => (
    <div key={row} className="sx-activity-weekday-row" role="row">
      {Array.from({ length: calendar.weeks }, (_, week) => {
        const day = calendar.days[week * 7 + row - calendar.leadingSlots]
        if (!day) return <span key={week} aria-hidden="true" />
        return (
          <button
            key={week}
            type="button"
            className="sx-activity-square"
            role="gridcell"
            aria-colindex={week + 1}
            aria-label={day.label}
            aria-current={day.isToday ? 'date' : undefined}
            tabIndex={day.index === focused ? 0 : -1}
            data-day={day.index}
            data-date={day.dayKey}
            data-count={day.total}
            data-level={day.level}
          />
        )
      })}
    </div>
  ))
})

/** Learning Activity: a square for each day, darker the more lessons were finished on it, as on GitHub. */
export function LearningCalendar() {
  const { index, year, setYear, course, setCourseId } = useActivity()
  const courseId = course?.id ?? null
  const calendar = useMemo(() => buildCalendarModel({ index, year, courseId }), [index, year, courseId])
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(calendar.defaultFocusIndex)
  const { rootRef, boxRef, shown, show, hide, style } = useReadout<CalendarDay>()

  useEffect(() => setFocused(calendar.defaultFocusIndex), [calendar.defaultFocusIndex])

  // Fade an edge only where more weeks lie beyond it, so a cut-off month reads as "more this way", never as a hard cut.
  const updateFades = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const room = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
    const fade = (beyond: number) => `${Math.max(0, Math.min(28, beyond))}px`
    scroller.style.setProperty('--fade-old', fade(room && scroller.scrollLeft))
    scroller.style.setProperty('--fade-new', fade(room && room - scroller.scrollLeft))
  }, [])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current!
    scroller.scrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
    updateFades()
  }, [year, calendar.weeks, updateFades])

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(updateFades)
    watch.observe(scrollerRef.current!)
    return () => watch.disconnect()
  }, [updateFades])

  // A press on an empty day shows only the pressed indent (owner, 2026-12-09): its readout goes away and stays away
  // until the pointer moves to another day. A press also focuses the day, and that focus must not bring it back.
  const quietDay = useRef<CalendarDay | null>(null)
  const pressing = useRef(false)

  const dayOf = (event: { target: EventTarget }) => {
    const square = (event.target as Element).closest<HTMLElement>('.sx-activity-square')
    const day = square && calendar.days[Number(square.dataset.day)]
    return day ? { square, day } : null
  }

  const onPoint = (event: PointerEvent) => {
    if (!isMouse(event)) return
    const hit = dayOf(event)
    if (hit && quietDay.current === hit.day) return
    quietDay.current = null
    if (!hit) {
      if (!shown?.keyboard) hide()
    } else if (shown?.item !== hit.day || shown.keyboard) show(hit.day, hit.square, false)
  }

  const onPress = (event: PointerEvent) => {
    const hit = dayOf(event)
    if (!hit) return hide()
    pressing.current = true
    setFocused(hit.day.index)
    if (hit.day.total > 0) return show(hit.day, hit.square, false)
    quietDay.current = hit.day
    hide()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const day = dayOf(event)?.day
    if (!day) return
    const { key } = event
    const atEdge = (key === 'ArrowUp' && day.row === 0) || (key === 'ArrowDown' && day.row === 6)
    const next = key === 'Home' ? 0 : key === 'End' ? calendar.days.length - 1 : key in STEP ? day.index + (atEdge ? 0 : STEP[key]!) : null
    if (next === null) return
    event.preventDefault()
    const square = event.currentTarget.querySelector<HTMLElement>(`[data-day="${next}"]`)
    if (!square) return
    setFocused(next)
    square.focus()
    show(calendar.days[next]!, square, true)
  }

  const day = shown?.item
  return (
    <Island aria-labelledby="sx-activity-daily-title" data-testid="profile-activity-island">
      <div ref={rootRef} className="sx-activity sx-activity-daily" data-testid="activity-timeline" data-state={index.totalRecords === 0 ? 'empty' : 'ready'}>
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id="sx-activity-daily-title" className="sx-activity-title">
              Learning Activity
            </h2>
            <CapsuleControl
              size="small"
              choices={index.years.map(choice => ({ value: String(choice), label: choice === 'rolling' ? 'Past Year' : String(choice) }))}
              value={String(year)}
              onChange={next => {
                hide()
                setYear(next === 'rolling' ? 'rolling' : Number(next))
              }}
              ariaLabel="Calendar date range"
              testId="activity-year-capsule"
            />
            {index.courses.length > 0 && (
              <FilterMenu
                className="sx-activity-course-menu"
                triggerLabel={course?.name ?? 'All Courses'}
                filtered={course !== null}
                ariaLabel="Course"
                align="end"
                groups={[
                  {
                    label: 'Course',
                    options: [{ value: ALL_COURSES, label: 'All Courses' }, ...index.courses.map(({ id, name }) => ({ value: id, label: name }))],
                    value: courseId ?? ALL_COURSES,
                    onSelect: (next: string) => {
                      hide()
                      setCourseId(next === ALL_COURSES ? null : next)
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
            <span>{`${lessonCount(calendar.totalCount)} in ${year === 'rolling' ? 'the last year' : year}`}</span>
            {course && <span className="sx-activity-headline-note">in {course.name}</span>}
          </p>
        </div>

        <div className="sx-activity-calendar-layout" style={{ '--weeks': calendar.weeks } as CSSProperties}>
          <div className="sx-activity-week-ruler sx-activity-minor" aria-hidden="true">
            {WEEKDAY_LABELS.map((label, i) => (
              <span key={i}>{label}</span>
            ))}
          </div>
          <div
            ref={scrollerRef}
            className="sx-activity-scroll-window"
            onScroll={() => {
              if (shown && !shown.keyboard) hide()
              updateFades()
            }}
          >
            <div className="sx-activity-calendar-content">
              <div className="sx-activity-month-ruler sx-activity-minor" aria-hidden="true">
                {calendar.monthLabels.map(({ label, column }) => (
                  <span key={column} style={{ '--column': column } as CSSProperties}>
                    {label}
                  </span>
                ))}
              </div>
              <div
                className="sx-activity-grid"
                role="grid"
                aria-label="Lesson finishes by date"
                aria-rowcount={7}
                aria-colcount={calendar.weeks}
                data-testid="activity-calendar-grid"
                onPointerOver={onPoint}
                onPointerMove={onPoint}
                onPointerDown={onPress}
                onPointerCancel={hide}
                onPointerLeave={event => {
                  quietDay.current = null
                  if (isMouse(event) && !shown?.keyboard) hide()
                }}
                onFocus={event => {
                  const pressed = pressing.current
                  pressing.current = false
                  const hit = dayOf(event)
                  if (pressed || !hit) return
                  setFocused(hit.day.index)
                  show(hit.day, hit.square, true)
                }}
                onBlur={event => {
                  pressing.current = false
                  if (!event.currentTarget.contains(event.relatedTarget)) hide()
                }}
                onKeyDown={onKeyDown}
              >
                <Days calendar={calendar} focused={focused} />
              </div>
            </div>
          </div>
        </div>

        <div className="sx-activity-legend sx-activity-minor" data-testid="activity-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map(level => (
            <span key={level} className="sx-activity-legend-cell" data-level={level} />
          ))}
          <span>More</span>
        </div>

        {index.totalRecords === 0 && (
          <div className="sx-activity-notice" role="status">
            Finish a lesson to add your first day.
          </div>
        )}

        <aside ref={boxRef} className="sx-activity-day-tooltip" role="tooltip" aria-hidden="true" hidden={!day} data-testid="activity-day-tooltip" style={style}>
          {day && `${day.total > 0 ? lessonCount(day.total) : 'No lessons'} on ${DATES.monthDay.format(day.utcMs)}`}
        </aside>
      </div>
    </Island>
  )
}
