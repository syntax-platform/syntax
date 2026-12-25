import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { ThemeColorPair } from '../../components/courseColors'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { Island } from '../../ui/island'
import { CapsuleControl, type CapsuleChoice } from '../../ui/tabs'
import { useActivity } from './Activity'
import { buildChartModel, buildWeekdayModel, formatCount, lessonCount, spoken, type Bar, type Period, type Segment } from './model'
import { isMouse, useReadout } from './useReadout'

const PERIODS: (CapsuleChoice<Period> & { ariaLabel: string })[] = [
  { value: 'week', label: 'Week', ariaLabel: 'Last 7 days' },
  { value: 'month', label: 'Month', ariaLabel: 'Last 30 days' },
  { value: 'year', label: 'Year', ariaLabel: 'Last 12 months' },
]

export const colorVars = (color: ThemeColorPair) => ({ '--course-color-light': color.light, '--course-color-dark': color.dark }) as CSSProperties

const READOUT_ROWS = 5

/** The readout lists the five busiest courses; the rest are counted in one line. */
export function topBreakdown(segments: readonly Segment[]) {
  if (segments.length <= READOUT_ROWS + 1) return { shown: segments, more: 0 }
  const sorted = [...segments].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  return { shown: sorted.slice(0, READOUT_ROWS), more: sorted.length - READOUT_ROWS }
}

function Readout({ bar }: { bar: Bar }) {
  const { shown, more } = topBreakdown(bar.segments)
  return (
    <>
      <p className="sx-activity-minor">{bar.fullLabel}</p>
      <strong>{`${lessonCount(bar.total)} finished`}</strong>
      {shown.length > 0 && (
        <dl>
          {shown.map(item => (
            <div key={item.courseId} className="sx-activity-popup-row">
              <dt>
                <span className="sx-activity-popup-dot" style={colorVars(item.color)} />
                <span>{item.name}</span>
              </dt>
              <dd className="sx-activity-number">{formatCount(item.count)}</dd>
            </div>
          ))}
          {more > 0 && (
            <div className="sx-activity-popup-row sx-activity-popup-more">
              <dt>{`${more} more ${more === 1 ? 'course' : 'courses'}`}</dt>
            </div>
          )}
        </dl>
      )}
    </>
  )
}

/** Counts up (or down) to `target` over 240 ms when it changes; instant under reduced motion. */
function useCountUp(target: number): number {
  const [shown, setShown] = useState(target)
  const now = useRef(target)
  useEffect(() => {
    const origin = now.current
    if (origin === target) return
    const start = prefersReducedMotion() ? -Infinity : performance.now()
    let frame = requestAnimationFrame(function step(time) {
      const t = Math.min(1, (time - start) / 240)
      now.current = Math.round(origin + (target - origin) * (1 - (1 - t) ** 3))
      setShown(now.current)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target])
  return shown
}

/**
 * One calm bar chart: one colour, a course's own colour only on the bar under the pointer and on the course chosen in
 * Learning Activity, values over the bars only while they have room, and the words under them thinned when crowded.
 * Bars grow in on mount and when the range changes (N45).
 */
function Bars({ bars, ariaLabel, testId }: { bars: readonly Bar[]; ariaLabel: string; testId: string }) {
  const { course } = useActivity()
  const last = bars.length - 1
  const [focused, setFocused] = useState(last)
  const { rootRef, boxRef, shown, show, hide, style } = useReadout<Bar>()
  useEffect(() => setFocused(last), [last])

  const onPoint = (event: PointerEvent) => {
    const button = (event.target as Element).closest<HTMLElement>('.sx-activity-bucket')
    const bar = button && bars[Number(button.dataset.bucket)]
    if (bar && bar.total > 0) show(bar, button, false)
    else hide()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const at = Number((event.target as HTMLElement).dataset.bucket)
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    event.currentTarget.querySelector<HTMLElement>(`[data-bucket="${next}"]`)?.focus()
  }

  // At most about seven words under the bars, always keeping the newest. A month's bars bring only the words they need.
  const dense = bars.length > 14
  const tickEvery = !dense && bars.length > 8 ? 2 : 1
  const most = Math.max(1, ...bars.map(bar => bar.total))

  return (
    <div ref={rootRef} className="sx-activity-bars-wrap">
      <div
        className="sx-activity-columns"
        role="group"
        aria-label={ariaLabel}
        data-count={bars.length}
        data-dense={dense || undefined}
        data-tick-every={tickEvery}
        data-dimming={shown ? true : undefined}
        data-selected-course={course?.id}
        data-testid={testId}
        onPointerOver={event => {
          if (isMouse(event)) onPoint(event)
        }}
        onPointerDown={onPoint}
        onPointerLeave={event => {
          if (isMouse(event) && !shown?.keyboard) hide()
        }}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) hide()
        }}
        onKeyDown={onKeyDown}
      >
        {bars.map((bar, i) => (
          <button
            key={bar.key}
            type="button"
            className="sx-activity-bucket"
            tabIndex={i === focused ? 0 : -1}
            aria-label={spoken(bar.fullLabel, bar.total, bar.segments)}
            data-bucket={i}
            data-total={bar.total}
            data-hot={shown?.item.key === bar.key || undefined}
            onFocus={event => {
              setFocused(i)
              show(bar, event.currentTarget, true)
            }}
          >
            <span className="sx-activity-bar-space">
              {bar.total > 0 && (
                <span className="sx-activity-stack" style={{ '--amount': `${(bar.total / most) * 100}%`, '--bar-index': i } as CSSProperties}>
                  <span className="sx-activity-bar-fill">
                    {bar.segments.map(segment => (
                      <span
                        key={segment.courseId}
                        className="sx-activity-segment"
                        data-selected={segment.courseId === course?.id || undefined}
                        style={{ ...colorVars(segment.color), '--segment-count': segment.count } as CSSProperties}
                      />
                    ))}
                  </span>
                  <span className="sx-activity-annotation sx-activity-minor sx-activity-number">{formatCount(bar.total)}</span>
                </span>
              )}
            </span>
            <span className="sx-activity-tick sx-activity-minor" aria-hidden="true" data-shown={bar.tick !== '' && (last - i) % tickEvery === 0}>
              {bar.tick}
            </span>
          </button>
        ))}
      </div>
      <aside ref={boxRef} className="sx-activity-popup sx-activity-number" aria-hidden="true" hidden={!shown} style={style}>
        {shown && <Readout bar={shown.item} />}
      </aside>
    </div>
  )
}

function ChartIsland({ id, testId, title, control, headline, line, empty, children }: {
  id: string
  testId: string
  title: string
  control?: ReactNode
  headline: ReactNode
  line: string | null
  /** Said in the place of the bars until a lesson is finished. */
  empty: string
  children: ReactNode
}) {
  return (
    <Island aria-labelledby={id} data-testid={testId}>
      <div className="sx-activity">
        <div className="sx-activity-section-top">
          <div className="sx-activity-section-row">
            <h2 id={id} className="sx-activity-title">
              {title}
            </h2>
            {control}
          </div>
          <p className="sx-activity-headline sx-activity-number">{headline}</p>
          {line && <p className="sx-activity-subline">{line}</p>}
        </div>
        {useActivity().index.totalRecords > 0 ? children : <div className="sx-activity-notice" role="status">{empty}</div>}
      </div>
    </Island>
  )
}

export function LessonsOverTime() {
  const { index, period, setPeriod } = useActivity()
  const bars = useMemo(() => buildChartModel({ index, period }), [index, period])
  const total = useCountUp(bars.reduce((sum, bar) => sum + bar.total, 0))
  return (
    <ChartIsland
      id="sx-activity-trend-title"
      testId="profile-lessons-over-time-island"
      title="Lessons Over Time"
      control={
        <CapsuleControl size="small" choices={PERIODS} value={period} onChange={setPeriod} ariaLabel="Chart date range" testId="activity-period-capsule" />
      }
      headline={
        <>
          <span>{lessonCount(total)}</span>
          <span className="sx-sr-only"> across all courses</span>
        </>
      }
      line={PERIODS.find(choice => choice.value === period)!.ariaLabel}
      empty="Finish a lesson to start your lessons over time chart."
    >
      <Bars bars={bars} ariaLabel="Lesson totals by period" testId="activity-chart-bars" />
    </ChartIsland>
  )
}

export function LessonsByWeekday() {
  const { index } = useActivity()
  const bars = useMemo(() => buildWeekdayModel(index), [index])
  const most = Math.max(...bars.map(bar => bar.total))
  return (
    <ChartIsland
      id="sx-activity-sessions-title"
      testId="profile-sessions-island"
      title="Lessons by Weekday"
      headline={`${index.activeDaysCount > 0 ? (index.totalRecords / index.activeDaysCount).toFixed(1) : '0'} lessons per active day`}
      line={most > 0 ? `Most active on ${bars.find(bar => bar.total === most)!.fullLabel}` : null}
      empty="Finish a lesson to see your daily study rhythm."
    >
      <Bars bars={bars} ariaLabel="Lesson finishes by day of the week" testId="activity-sessions-bars" />
    </ChartIsland>
  )
}
