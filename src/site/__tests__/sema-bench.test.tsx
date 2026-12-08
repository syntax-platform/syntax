import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DevSemaPage } from '../pages/DevSemaPage'
import { MIN_SEMA_SIZE, PixelSema } from '../sema/pixel/PixelSema'

describe('Restored PixelSema minimum size and face avatar', () => {
  it('clamps sizes below 24 px to the minimum and supports the face variant', () => {
    expect(MIN_SEMA_SIZE).toBe(24)

    const { container, rerender } = render(
      <PixelSema size={12} expression="angry" animationPaused={true} decorative={true} />,
    )
    const host = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(host).not.toBeNull()
    expect(host.dataset.semaSize).toBe('24')
    expect(host.dataset.semaVariant).toBe('full')

    rerender(
      <PixelSema
        variant="face"
        size={42}
        expression="happy"
        interactive={true}
        animationPaused={true}
      />,
    )
    const faceHost = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(faceHost.classList.contains('sx-pixel-sema-face')).toBe(true)
    expect(faceHost.dataset.semaVariant).toBe('face')
    expect(faceHost.dataset.semaSize).toBe('42')
  })
})

describe('DevSemaPage bench', () => {
  it('renders stage, controls, face avatar row, and grid view', () => {
    const { getByTestId, queryByTestId } = render(<DevSemaPage />)
    expect(getByTestId('page-dev-sema')).toBeTruthy()
    expect(getByTestId('dev-sema-stage')).toBeTruthy()
    expect(getByTestId('dev-sema-mood-angry')).toBeTruthy()

    const gridBtn = getByTestId('dev-sema-view').querySelector('[data-choice="grid"]') as HTMLElement
    fireEvent.click(gridBtn)
    expect(getByTestId('bench-grid-island')).toBeTruthy()
    expect(queryByTestId('dev-sema-stage')).toBeNull()
  })
})
