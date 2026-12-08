import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useOverlayPresence } from '../ui/overlayPresence'

function TestOverlay({ open }: { open: boolean }) {
  const presence = useOverlayPresence<HTMLDivElement>(open)
  if (!presence.present) return null
  return (
    <div
      ref={presence.setNode}
      data-testid="test-overlay"
      data-state={presence.state}
      onAnimationEnd={presence.onAnimationEnd}
    >
      Overlay
    </div>
  )
}

function mockReducedMotion(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce') ? reduced : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('useOverlayPresence', () => {
  it('stays mounted with data-state="closed" until animationEnd when CSS animation is active', () => {
    mockReducedMotion(false)
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      animationName: 'sx-overlay-in',
    } as CSSStyleDeclaration)

    const { rerender } = render(<TestOverlay open={true} />)
    const node = screen.getByTestId('test-overlay')
    expect(node.getAttribute('data-state')).toBe('open')

    rerender(<TestOverlay open={false} />)
    const closing = screen.getByTestId('test-overlay')
    expect(closing.getAttribute('data-state')).toBe('closed')

    fireEvent.animationEnd(closing)
    expect(screen.queryByTestId('test-overlay')).toBeNull()
  })

  it('unmounts immediately when prefers-reduced-motion is reduce', () => {
    mockReducedMotion(true)
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      animationName: 'sx-overlay-in',
    } as CSSStyleDeclaration)

    const { rerender } = render(<TestOverlay open={true} />)
    expect(screen.getByTestId('test-overlay')).toBeTruthy()

    rerender(<TestOverlay open={false} />)
    expect(screen.queryByTestId('test-overlay')).toBeNull()
  })
})
