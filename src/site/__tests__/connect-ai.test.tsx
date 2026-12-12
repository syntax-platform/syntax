import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ConnectAiButton } from '../canvas/ConnectAiButton'
import { closeCanvas, useCanvasIntent } from '../canvas/canvasState'

function IntentProbe() {
  const intent = useCanvasIntent()
  return <span data-testid="intent">{intent ? intent.kind : 'closed'}</span>
}

describe('the AI button', () => {
  afterEach(() => {
    act(() => closeCanvas())
    cleanup()
  })

  it('opens Syntax Canvas to connect an AI', () => {
    render(
      <>
        <ConnectAiButton />
        <IntentProbe />
      </>,
    )
    const button = screen.getByTestId('connect-ai')
    expect(button.getAttribute('aria-label')).toBe('Make a course with your AI')
    expect(button.querySelectorAll('img')).toHaveLength(3)
    fireEvent.click(button)
    expect(screen.getByTestId('intent').textContent).toBe('connect-ai')
  })
})
