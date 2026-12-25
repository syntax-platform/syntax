import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { topBreakdown } from '../profile/activity/LessonBars'
import { FilterMenu } from '../ui/menu/FilterMenu'

afterEach(() => cleanup())

const course = (id: string, count: number) => ({
  courseId: id,
  name: id,
  count,
  color: { light: '#000', dark: '#fff' },
})

describe('P2 Profile overhaul', () => {
  it('lists the five busiest courses in a bar readout and counts the rest', () => {
    const many = Array.from({ length: 9 }, (_, i) => course(`c${i}`, i + 1))
    const { shown, more } = topBreakdown(many)
    expect(shown.map(item => item.courseId)).toEqual(['c8', 'c7', 'c6', 'c5', 'c4'])
    expect(more).toBe(4)
    // Six or fewer are all listed (no "1 more course" line).
    const six = many.slice(0, 6)
    expect(topBreakdown(six)).toEqual({ shown: six, more: 0 })
  })

  it('FilterMenu opens a radio list, marks the choice, and tints the trigger when narrowing', () => {
    const onSelect = vi.fn()
    const { rerender } = render(
      <FilterMenu
        triggerLabel="All Courses"
        ariaLabel="Course"
        groups={[
          {
            label: 'Course',
            options: [
              { value: 'all', label: 'All Courses' },
              { value: 'a', label: 'Curves in Motion' },
            ],
            value: 'all',
            onSelect,
            itemTestIdPrefix: 'opt',
          },
        ]}
        triggerTestId="trigger"
        panelTestId="panel"
      />,
    )
    const trigger = screen.getByTestId('trigger')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.className).not.toContain('is-filtered')
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('opt-all').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByTestId('opt-a'))
    expect(onSelect).toHaveBeenCalledWith('a')
    rerender(
      <FilterMenu
        triggerLabel="Curves in Motion"
        filtered={true}
        ariaLabel="Course"
        groups={[]}
        triggerTestId="trigger"
      />,
    )
    expect(screen.getByTestId('trigger').className).toContain('is-filtered')
  })
})
