import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CourseStudio } from './CourseStudio'
import { Challenge, LandingPage } from './LandingPage'

vi.mock('../sema/pixel/PixelSema', () => ({
  PixelSema: ({ state }: { state: string }) => <span data-testid="reaction">{state}</span>,
}))
vi.mock('framer-motion', async importOriginal => ({
  ...await importOriginal<typeof import('framer-motion')>(),
  useInView: () => true,
}))

describe('Landing banner', () => {
  it('opens the changelog and lets Sema fly more than once', () => {
    render(<LandingPage />)
    const dialog = screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement
    const open = vi.fn()
    dialog.showModal = open
    fireEvent.click(screen.getByRole('button', { name: 'Changelog' }))
    expect(open).toHaveBeenCalledOnce()
    const sema = screen.getByRole('button', { name: 'Fly With Sema' })
    fireEvent.click(sema)
    expect(sema.classList.contains('land-tour')).toBe(true)
    // React listens for the prefixed event in DOMs without an AnimationEvent constructor.
    const end = 'AnimationEvent' in window ? 'animationend' : 'webkitAnimationEnd'
    fireEvent(sema, new Event(end, { bubbles: true }))
    expect(sema.classList.contains('land-tour')).toBe(false)
    fireEvent.click(sema)
    expect(sema.classList.contains('land-tour')).toBe(true)
  })
})

describe('Landing challenge', () => {
  it('responds to keyboard moves, hits the target, and starts over', () => {
    render(<Challenge />)
    const point = screen.getByRole('slider')
    const move = () => fireEvent.keyDown(point, { key: 'ArrowUp' })
    move()
    expect(screen.getByTestId('reaction').textContent).toBe('nudge')
    move()
    expect(screen.getByRole('status').textContent).toContain('Landed!')
    expect(screen.getByTestId('reaction').textContent).toBe('celebrate')
    move()
    move()
    expect(point.getAttribute('data-point-y')).toBe('4')
    fireEvent.click(screen.getByRole('button', { name: 'Reset Graph' }))
    expect(point.getAttribute('data-point-y')).toBe('1')
    expect(screen.getByTestId('reaction').textContent).toBe('guiding')
  })
})

describe('Course maker', () => {
  it('shows written examples and never invents lessons for a typed topic', () => {
    render(<CourseStudio />)
    const input = screen.getByRole('textbox')
    fireEvent.click(screen.getByText('How to Beat My Friend at Chess'))
    expect(screen.getByText('Find Mate in Two')).toBeTruthy()
    fireEvent.change(input, { target: { value: 'Sun' } })
    expect(screen.queryByText('Find Mate in Two')).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    fireEvent.change(input, { target: { value: 'Sun & Moon #1' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Your AI will fill in the lessons.')).toBeTruthy()
    fireEvent.click(screen.getByText('Make It With Your AI'))
    expect(window.location.hash).toBe('#/create?topic=Sun%20%26%20Moon%20%231')
  })

  it('keeps an empty submission here and points to the topic field', () => {
    render(<CourseStudio />)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.click(screen.getByText('Make It With Your AI'))
    expect(screen.getByRole('alert').textContent).toContain('Type a topic')
    expect(document.activeElement).toBe(input)
    fireEvent.click(screen.getByText('Photosynthesis for Grade 9'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Catching Sunlight')).toBeTruthy()
  })
})
