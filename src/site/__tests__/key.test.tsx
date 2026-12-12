import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { Key } from '../ui/key'

afterEach(cleanup)

const channels = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))
function light(rgb: number[]): number {
  const [r, g, b] = rgb.map(c => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
function contrast(a: number[], b: number[]): number {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('the key', () => {
  it('has a label that reads on all 13 course colours, in both themes', () => {
    const hues = Object.entries(COURSE_HUE_LINE_COLORS)
    expect(hues).toHaveLength(13)
    for (const [hue, line] of hues) {
      // The same 4% of black key.css mixes in.
      expect(contrast(channels(line.light).map(c => c * 0.96), [255, 255, 255]), `${hue}, light`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(channels(line.dark), channels('#111318')), `${hue}, dark`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('can still be pressed while it waits, so the page can say what to do first', () => {
    const press = vi.fn()
    render(<Key waiting onClick={press}>Check</Key>)
    const key = screen.getByRole('button', { name: 'Check' })
    expect(key.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(key)
    expect(press).toHaveBeenCalledOnce()
  })

  it('is a real link when it leads somewhere', () => {
    render(<Key href="#/course/a" tone="course" width="words">Continue</Key>)
    const key = screen.getByRole('link', { name: 'Continue' })
    expect(key.getAttribute('href')).toBe('#/course/a')
    expect(key.dataset).toMatchObject({ tone: 'course', width: 'words' })
  })
})
