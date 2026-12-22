import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { LessonFinishRecord } from '../courses/courseStateStore'
import { ActivityDailyPart, ActivityProvider } from '../ui/activity/ActivityTimeline'
import { calendarMonthLabels, createActivityFormatters, DAY_MS } from '../ui/activity/activityModel'

afterEach(() => cleanup())

const TODAY = '2026-12-09'
const COURSES = [
  { id: 'curves', name: 'Curves in Motion', hue: 'blue' as const },
  { id: 'sound', name: 'Patterns in Sound', hue: 'green' as const },
]
const RECORDS: LessonFinishRecord[] = [
  { courseId: 'curves', lessonId: 'a', localDay: '2026-12-07' },
  { courseId: 'curves', lessonId: 'b', localDay: '2026-12-07' },
  { courseId: 'sound', lessonId: 'c', localDay: '2026-12-07' },
  { courseId: 'sound', lessonId: 'd', localDay: '2026-11-20' },
]

function renderGrid() {
  render(
    <ActivityProvider courses={COURSES} todayKey={TODAY} fixtureRecords={RECORDS}>
      <ActivityDailyPart />
    </ActivityProvider>,
  )
  const grid = screen.getByTestId('activity-calendar-grid')
  const tooltip = screen.getByTestId('activity-day-tooltip')
  const cell = (date: string) => grid.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!
  return { grid, tooltip, cell }
}

describe('Learning Activity behaves like GitHub and GitLab contribution calendars', () => {
  it('says how many lessons the range holds, over the calendar', () => {
    renderGrid()
    expect(screen.getByTestId('activity-day-headline').textContent).toContain('4 lessons in the last year')
  })

  it('shows a one-line readout on hover for filled and empty days', () => {
    const { tooltip, cell } = renderGrid()
    expect(tooltip.hidden).toBe(true)
    fireEvent.pointerOver(cell('2026-12-07'), { pointerType: 'mouse' })
    expect(tooltip.hidden).toBe(false)
    expect(tooltip.textContent).toBe('3 lessons on December 7')
    fireEvent.pointerOver(cell('2026-12-05'), { pointerType: 'mouse' })
    expect(tooltip.textContent).toBe('No lessons on December 5')
  })

  it('a press on an empty day shows only the pressed indent: no readout, no outline, nothing else', () => {
    const { tooltip, cell } = renderGrid()
    const empty = cell('2026-12-05')
    fireEvent.pointerOver(empty, { pointerType: 'mouse' })
    expect(tooltip.hidden).toBe(false)
    fireEvent.pointerDown(empty, { pointerType: 'mouse' })
    expect(tooltip.hidden).toBe(true)
    // The focus that follows the press does not bring the readout back.
    fireEvent.focus(empty)
    expect(tooltip.hidden).toBe(true)
    // Moving within the same day keeps it quiet.
    fireEvent.pointerMove(empty, { pointerType: 'mouse' })
    expect(tooltip.hidden).toBe(true)
    // No day carries a marker attribute that the old outline used.
    expect(empty.hasAttribute('data-hot')).toBe(false)
    // A touch on an empty day shows nothing either.
    fireEvent.pointerDown(cell('2026-12-04'), { pointerType: 'touch' })
    expect(tooltip.hidden).toBe(true)
  })

  it('a press on a filled day keeps its readout', () => {
    const { tooltip, cell } = renderGrid()
    fireEvent.pointerDown(cell('2026-12-07'), { pointerType: 'touch' })
    expect(tooltip.hidden).toBe(false)
    expect(tooltip.textContent).toBe('3 lessons on December 7')
  })

  it('moves by week with left and right, by day with up and down, and reads each day', () => {
    const { tooltip, cell } = renderGrid()
    const start = cell('2026-12-07')
    fireEvent.focus(start)
    expect(tooltip.textContent).toBe('3 lessons on December 7')
    fireEvent.keyDown(start, { key: 'ArrowLeft' })
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-11-30')
    expect(tooltip.textContent).toBe('No lessons on November 30')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-12-01')
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement?.getAttribute('data-date')).toBe(TODAY)
  })

  it('starts weeks on Sunday, labels Mon, Wed and Fri, and shows the Less to More legend', () => {
    const { cell } = renderGrid()
    // 2026-12-06 is a Sunday: the top row.
    expect(cell('2026-12-06').closest('[role="row"]')).toBe(
      cell('2026-11-29').closest('[role="row"]'),
    )
    const ruler = document.querySelector('.sx-activity-week-ruler')!
    const labels = Array.from(ruler.children).map(el => el.textContent)
    expect(labels).toEqual(['', 'Mon', '', 'Wed', '', 'Fri', ''])
    const legend = screen.getByTestId('activity-legend')
    expect(legend.textContent).toBe('LessMore')
    expect(legend.querySelectorAll('[data-level]').length).toBe(5)
  })
})

describe('calendarMonthLabels', () => {
  const fmt = createActivityFormatters('en-US').shortMonth
  const daysFrom = (first: string, count: number, leading: number) => {
    const firstUtc = Date.parse(`${first}T00:00:00Z`)
    return Array.from({ length: count }, (_, idx) => {
      const utcMs = firstUtc + idx * DAY_MS
      const slot = idx + leading
      return { utcMs, column: Math.floor(slot / 7), dayKey: new Date(utcMs).toISOString().slice(0, 10) }
    })
  }

  it('names each month over the first week whose first day is in it', () => {
    // 2026-01-04 is a Sunday; 2026-02-01 is a Sunday, the first day of week 4.
    const days = daysFrom('2026-01-04', 12 * 7, 0)
    const labels = calendarMonthLabels(days, 12, fmt)
    expect(labels.map(l => [l.label, l.column])).toEqual([
      ['Jan', 0],
      ['Feb', 4],
      ['Mar', 8],
    ])
  })

  it('drops a first label with fewer than three weeks before the next, and a last label near the edge', () => {
    // Starts Thursday 2026-01-22 (four leading blanks): Jan has two columns.
    const days = daysFrom('2026-01-22', 7 * 7 - 4, 4)
    const labels = calendarMonthLabels(days, 7, fmt)
    expect(labels.map(l => l.label)).toEqual(['Feb'])
    // A month that starts in the last two columns is not named.
    const end = calendarMonthLabels(daysFrom('2026-02-01', 6 * 7, 0), 6, fmt)
    expect(end.map(l => l.label)).toEqual(['Feb'])
  })
})
