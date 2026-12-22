import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ProgressDonut } from '../components/ProgressDonut'
import { computeLearningStats } from '../courses/stats'
import { finishLog, placedCourses, threeItems, THREE_COURSES, TODAY } from './testCourses'

// The ring's rules, from the owner on 2026-12-13 (plan/design/profile.md section 6): the percent
// lives in the middle and the lessons in the list, and a selection holds until it is cleared.
const stats = computeLearningStats({
  courses: threeItems(),
  activityRecords: finishLog(placedCourses(THREE_COURSES), TODAY),
  todayKey: TODAY,
})
const [first, second] = stats.donut.slices
const hinted = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.sx-donut-segment.is-hint')).map(s => s.dataset.sliceId)

afterEach(() => cleanup())

describe('ProgressDonut rules', () => {
  it('shows the share of every lesson finished in the middle, and lessons in the list', () => {
    render(<ProgressDonut donut={stats.donut} lessonsInAll={stats.totalLessons} />)
    const share = Math.max(1, Math.floor((stats.lessonsFinished / stats.totalLessons) * 100))
    expect(screen.getByTestId('donut-center-count').textContent).toBe(`${share}%`)
    expect(screen.getByTestId('donut-center-label').textContent).toBe('Finished')
    for (const slice of stats.donut.slices) {
      const row = screen.getByTestId(`donut-legend-row-${slice.id}`)
      expect(row.textContent).toContain(`${slice.count} ${slice.count === 1 ? 'lesson' : 'lessons'}`)
      expect(row.textContent).not.toContain('%')
    }
  })

  it('keeps a selection whatever the pointer rests on, and tells the page only about it', () => {
    const onActiveSliceChange = vi.fn()
    render(
      <ProgressDonut
        donut={stats.donut}
        lessonsInAll={stats.totalLessons}
        onActiveSliceChange={onActiveSliceChange}
      />,
    )
    const firstRow = screen.getByTestId(`donut-legend-row-${first.id}`)
    const secondRow = screen.getByTestId(`donut-legend-row-${second.id}`)

    // Resting on a row only hints.
    fireEvent.pointerEnter(secondRow, { pointerType: 'mouse' })
    expect(hinted()).toEqual([second.id])
    expect(onActiveSliceChange).toHaveBeenLastCalledWith(second.id)
    fireEvent.pointerLeave(secondRow, { pointerType: 'mouse' })

    // A press selects: the middle shows its share and its name, and nothing else.
    fireEvent.click(firstRow)
    expect(screen.getByTestId('donut-center-count').textContent).toBe(`${first.percentage}%`)
    expect(screen.getByTestId('donut-center-label').textContent).toBe(first.label)
    expect(screen.queryByTestId('donut-center-sub')).toBeNull()

    // The pointer wanders over another row: nothing else lights, and the selection holds.
    fireEvent.pointerEnter(secondRow, { pointerType: 'mouse' })
    expect(hinted()).toEqual([])
    expect(onActiveSliceChange).toHaveBeenLastCalledWith(first.id)
    expect(screen.getByTestId('donut-center-label').textContent).toBe(first.label)
    fireEvent.pointerLeave(secondRow, { pointerType: 'mouse' })

    // A second press clears it, and the page is told nothing is selected.
    fireEvent.click(firstRow)
    expect(screen.getByTestId('donut-center-label').textContent).toBe('Finished')
    expect(onActiveSliceChange).toHaveBeenLastCalledWith(null)
  })

  it('clears a selection on Escape', () => {
    render(<ProgressDonut donut={stats.donut} lessonsInAll={stats.totalLessons} />)
    fireEvent.click(screen.getByTestId(`donut-legend-row-${first.id}`))
    expect(screen.getByTestId('progress-donut').getAttribute('data-active-slice')).toBe(first.id)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByTestId('progress-donut').getAttribute('data-active-slice')).toBe('')
  })

  it('assigns distinct color families when Science (teal) and Computing (emerald) are both present', () => {
    const mixed = computeLearningStats({
      courses: [
        { id: 'math', name: 'Math', subject: 'Math', hue: 'rose', completedLessons: 8, totalLessons: 8, hasOpenedLesson: true },
        { id: 'sci', name: 'Science', subject: 'Science', hue: 'teal', completedLessons: 3, totalLessons: 8, hasOpenedLesson: true },
        { id: 'comp', name: 'Computing', subject: 'Computing', hue: 'emerald', completedLessons: 2, totalLessons: 4, hasOpenedLesson: true },
      ],
      activityRecords: [],
      todayKey: TODAY,
      groupBy: 'subject',
    })
    const colors = new Map(mixed.subjects.map(s => [s.label, s.color.light]))
    // Science keeps teal (#0c7e7a); Computing must avoid green/emerald (#117c5b / #177f46) so the ring reads clearly.
    expect(colors.get('Science')).toBe('#0c7e7a')
    expect(colors.get('Computing')).not.toBe('#117c5b')
    expect(colors.get('Computing')).not.toBe('#177f46')
    expect(colors.get('Computing')).not.toBe('#0c7e7a')
    expect(new Set(colors.values()).size).toBe(3)
  })
})
