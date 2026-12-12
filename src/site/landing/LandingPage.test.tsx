import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Challenge } from './LandingPage'

vi.mock('../sema/pixel/PixelSema', () => ({
  PixelSema: ({ state }: { state: string }) => <span data-testid="reaction">{state}</span>,
}))
vi.mock('framer-motion', async importOriginal => ({
  ...await importOriginal<typeof import('framer-motion')>(),
  useInView: () => true,
}))

describe('Landing challenge', () => {
  it('responds to keyboard moves, hits the target, and starts over', () => {
    render(<Challenge />)
    const point = screen.getByRole('slider')
    const move = () => fireEvent.keyDown(point, { key: 'ArrowUp' })
    move()
    expect(screen.getByTestId('reaction').textContent).toBe('nudge')
    move()
    expect(screen.getByRole('status').textContent).toContain('Bullseye')
    expect(screen.getByTestId('reaction').textContent).toBe('celebrate')
    move()
    move()
    expect(point.getAttribute('data-point-y')).toBe('4')
    fireEvent.click(screen.getByRole('button', { name: 'Reset Graph' }))
    expect(point.getAttribute('data-point-y')).toBe('1')
    expect(screen.getByTestId('reaction').textContent).toBe('guiding')
  })
})
