import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CapsuleControl } from '../components/capsule/CapsuleControl'
import { LibraryStrip } from '../library/LibraryStrip'

afterEach(() => cleanup())

const CHOICES = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const

describe('the shared capsule', () => {
  it('marks the chosen word and reports a new choice once', () => {
    const onChange = vi.fn()
    render(<CapsuleControl choices={CHOICES} value="month" onChange={onChange} ariaLabel="Period" testId="cap" />)
    const capsule = screen.getByTestId('cap')
    expect(capsule.classList.contains('sx-capsule')).toBe(true)
    expect(screen.getByRole('button', { name: 'Month' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Month' }))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Year' }))
    expect(onChange).toHaveBeenCalledWith('year')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('does nothing while disabled', () => {
    const onChange = vi.fn()
    render(<CapsuleControl choices={CHOICES} value="week" onChange={onChange} ariaLabel="Period" disabled testId="cap" />)
    fireEvent.click(screen.getByRole('button', { name: 'Year' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('cap').getAttribute('data-disabled')).toBe('true')
  })

  it('is the same look as the Library strip', () => {
    render(<LibraryStrip states={['all', 'in-progress']} activeState="all" onSelect={() => {}} />)
    const strip = screen.getByTestId('library-strip')
    expect(strip.classList.contains('sx-capsule')).toBe(true)
    expect(screen.getByTestId('library-strip-pill').classList.contains('sx-capsule-pill')).toBe(true)
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.classList.contains('sx-capsule-item')).toBe(true)
    }
  })
})
