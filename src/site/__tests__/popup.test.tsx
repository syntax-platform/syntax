import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Popup, PopupWords } from '../ui/popup'
import { ProgressDonut } from '../components/ProgressDonut'

afterEach(() => cleanup())

describe('the shared popup', () => {
  it('glides to the next mark without leaving the page', () => {
    const first = document.createElement('button')
    const second = document.createElement('button')
    document.body.append(first, second)
    const day = (total: number) => ({
      kind: 'day' as const,
      when: 'Tuesday, December 9',
      total,
      courses: [{ id: 'curves', name: 'Curves in Motion', count: total, hue: 'blue' as const }],
    })
    const { rerender } = render(
      <Popup open anchor={first} body={day(3)} testId="activity-popup" />,
    )
    const popup = screen.getByTestId('activity-popup')
    expect(popup.textContent).toContain('3 Lessons Finished')
    expect(popup.textContent).not.toContain('3 Lessons Finished3')
    rerender(<Popup open anchor={second} body={day(1)} testId="activity-popup" />)
    expect(popup.isConnected).toBe(true)
    expect(popup.textContent).toContain('1 Lesson Finished')
    expect(popup.getAttribute('data-motion')).toBe('glide')
    expect(popup.querySelectorAll('.sx-popup-count').length).toBe(0)
    first.remove()
    second.remove()
  })

  it('says the course and the lessons for a slice', () => {
    render(<PopupWords body={{ kind: 'slice', name: 'Curves in Motion', total: 6 }} />)
    expect(screen.getByText('Curves in Motion')).toBeTruthy()
    expect(screen.getByText('6 Lessons Finished')).toBeTruthy()
  })

  it('shows a slice readout when the progress chart is hovered', () => {
    render(
      <ProgressDonut
        donut={{
          mode: 'course',
          total: 6,
          slices: [
            {
              id: 'curves',
              label: 'Curves in Motion',
              count: 6,
              percentage: 100,
              color: { light: '#2656e8', dark: '#7fa6ff' },
            },
          ],
        }}
      />,
    )
    fireEvent.pointerEnter(screen.getByTestId('donut-legend-row-curves'), { pointerType: 'mouse' })
    const popup = screen.getByTestId('donut-popup')
    expect(popup.getAttribute('data-open')).toBe('true')
    expect(popup.textContent).toContain('Curves in Motion')
    expect(popup.textContent).toContain('6 Lessons Finished')
    expect(screen.getByTestId('donut-segment-curves').getAttribute('class')).toContain('is-active')
  })
})
