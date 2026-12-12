import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { LessonFinishRecord } from '../courses/activityStore'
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
  const tooltip = screen.getByTestId('activity-popup')
  const cell = (date: string) => grid.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!
  return { grid, tooltip, cell }
}

describe('Learning Activity behaves like GitHub and GitLab contribution calendars', () => {
  it('says how many lessons the range holds, over the calendar', () => {
    renderGrid()
    expect(screen.getByTestId('activity-day-headline').textContent).toContain(
      '4 lessons in the last 12 months',
    )
    expect(screen.getByTestId('activity-day-headline').textContent).toContain('most often on Mondays')
  })

  it('shows the day readout on a filled day and nothing on an empty day', () => {
    const { tooltip, cell } = renderGrid()
    expect(tooltip.getAttribute('data-open')).toBe('false')
    fireEvent.pointerOver(cell('2026-12-07'), { pointerType: 'mouse' })
    expect(tooltip.getAttribute('data-open')).toBe('true')
    expect(tooltip.textContent).toContain('Monday, December 7')
    expect(tooltip.textContent).toContain('3 Lessons Finished')
    expect(tooltip.textContent).toContain('Curves in Motion')
    fireEvent.pointerOver(cell('2026-12-05'), { pointerType: 'mouse' })
    expect(tooltip.getAttribute('data-open')).toBe('false')
  })

  it('an empty day does nothing: no readout, including after a press or a touch', () => {
    const { tooltip, cell } = renderGrid()
    const empty = cell('2026-12-05')
    fireEvent.pointerOver(empty, { pointerType: 'mouse' })
    expect(tooltip.getAttribute('data-open')).toBe('false')
    fireEvent.pointerDown(empty, { pointerType: 'mouse' })
    fireEvent.focus(empty)
    fireEvent.pointerMove(empty, { pointerType: 'mouse' })
    expect(tooltip.getAttribute('data-open')).toBe('false')
    expect(empty.hasAttribute('data-hot')).toBe(false)
    fireEvent.pointerDown(cell('2026-12-04'), { pointerType: 'touch' })
    expect(tooltip.getAttribute('data-open')).toBe('false')
    expect(empty.getAttribute('aria-label')).toContain('0 Lessons Finished')
  })

  it('a tap on a filled day keeps its readout', () => {
    const { tooltip, cell } = renderGrid()
    fireEvent.pointerDown(cell('2026-12-07'), { pointerType: 'touch' })
    expect(tooltip.getAttribute('data-open')).toBe('true')
    expect(tooltip.textContent).toContain('3 Lessons Finished')
  })

  it('moves by week with left and right, by day with up and down, and reads each day', () => {
    const { tooltip, cell } = renderGrid()
    const start = cell('2026-12-07')
    fireEvent.focus(start)
    expect(tooltip.textContent).toContain('3 Lessons Finished')
    fireEvent.keyDown(start, { key: 'ArrowLeft' })
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-11-30')
    expect(document.activeElement?.getAttribute('aria-label')).toContain('0 Lessons Finished')
    expect(tooltip.getAttribute('data-open')).toBe('false')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-12-01')
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement?.getAttribute('data-date')).toBe(TODAY)
  })

  it('starts weeks on Sunday and labels Mon, Wed and Fri', () => {
    const { cell } = renderGrid()
    // 2026-12-06 is a Sunday: the top row.
    expect(cell('2026-12-06').closest('[role="row"]')).toBe(
      cell('2026-11-29').closest('[role="row"]'),
    )
    const ruler = document.querySelector('.sx-activity-week-ruler')!
    const labels = Array.from(ruler.children).map(el => el.textContent)
    expect(labels).toEqual(['', 'Mon', '', 'Wed', '', 'Fri', ''])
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
