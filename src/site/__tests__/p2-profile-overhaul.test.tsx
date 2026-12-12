import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { PopupWords } from '../ui/popup'

afterEach(() => cleanup())

const course = (id: string, count: number) => ({
  id,
  name: id,
  count,
})

describe('P2 Profile overhaul', () => {
  it('lists three courses in a readout and counts the rest', () => {
    const many = Array.from({ length: 5 }, (_, i) => course(`c${i}`, i + 1))
    render(
      <PopupWords body={{ kind: 'day', when: 'Tuesday, December 9', total: 15, courses: many }} />,
    )
    const names = screen.getAllByText(/^c[0-4]$/).map(node => node.textContent)
    expect(names).toEqual(['c4', 'c3', 'c2'])
    expect(screen.getByText('and 2 more courses')).toBeTruthy()
    cleanup()
    render(
      <PopupWords body={{ kind: 'day', when: 'Tuesday, December 9', total: 6, courses: many.slice(0, 3) }} />,
    )
    expect(screen.queryByText(/more course/)).toBeNull()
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
