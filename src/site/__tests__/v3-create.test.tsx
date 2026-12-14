import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { CreateSheet } from '../create/CreateSheet'
import { closeCreate } from '../create/createSheetState'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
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

function open() {
  render(
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">
        <CreateSheet request={{ topic: '', from: 'test' }} />
      </MotionConfig>
    </LazyMotion>,
  )
}

beforeEach(() => {
  mockMatchMedia()
  closeCreate()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Syntax v3 section 8: Create before an AI is connected', () => {
  it('page 1 is Make Your Own Course: one moving picture, one line, and Next', () => {
    open()
    const sheet = screen.getByTestId('create-sheet')
    expect(within(sheet).getByText('Make Your Own Course')).toBeTruthy()
    expect(screen.getByTestId('create-making-picture')).toBeTruthy()
    expect(within(screen.getByTestId('create-page-make')).getByText('Your AI writes it, Syntax checks it, you publish it.')).toBeTruthy()
    const buttons = within(screen.getByTestId('create-page-make')).getAllByRole('button')
    expect(buttons.map(b => b.textContent)).toEqual(['Next'])
    expect(buttons[0]!.className).toContain('sx-key')
  })

  it('page 2 is Connect Your AI: three AI 3D buttons, Back, and a strip that is not a button', async () => {
    open()
    await act(async () => {
      fireEvent.click(screen.getByTestId('create-next'))
    })
    const page = await screen.findByTestId('create-page-connect')
    expect(within(screen.getByTestId('create-sheet')).getByText('Connect Your AI')).toBeTruthy()
    const ais = ['chatgpt', 'claude', 'gemini'].map(id => screen.getByTestId(`create-ai-${id}`))
    expect(ais.map(b => b.textContent)).toEqual(['ChatGPT', 'Claude', 'Gemini'])
    for (const ai of ais) expect(ai.className).toContain('sx-key-choice')

    const strip = screen.getByTestId('create-choose-strip')
    expect(strip.textContent).toBe('Choose Your AI')
    expect(strip.tagName).not.toBe('BUTTON')
    expect(strip.closest('button')).toBeNull()
    expect(within(page).getByRole('button', { name: 'Back' }).className).toContain('sx-key')

    // Choosing an AI shows its one step in place, with no numbered steps.
    fireEvent.click(screen.getByTestId('create-ai-claude'))
    const step = screen.getByTestId('create-route-claude')
    expect(step.textContent).toContain('add it in Claude')
    expect(page.querySelector('ol')).toBeNull()
    expect(screen.getByTestId('create-ai-claude').getAttribute('aria-pressed')).toBe('true')

    await act(async () => {
      fireEvent.click(screen.getByTestId('create-back'))
    })
    expect(await screen.findByTestId('create-page-make')).toBeTruthy()
  })
})
