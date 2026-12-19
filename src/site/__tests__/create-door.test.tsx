import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { CreateSheet } from '../create/CreateSheet'
import { closeCreate, type CreatePage } from '../create/createSheetState'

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

function open(start: CreatePage = 'make') {
  render(
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">
        <CreateSheet request={{ topic: '', from: 'test', start }} />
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

describe('Create before an AI is connected', () => {
  it('page 1 is Make Your Own Lesson: one picture, one line about Syntax with no AI, and Next', () => {
    open()
    const sheet = screen.getByTestId('create-sheet')
    expect(within(sheet).getByText('Make Your Own Lesson')).toBeTruthy()
    expect(screen.getByTestId('create-making-picture')).toBeTruthy()
    const make = screen.getByTestId('create-page-make')
    expect(within(make).getByText('Make a lesson in minutes, right here in Syntax.')).toBeTruthy()
    expect(make.textContent).not.toMatch(/\bAI\b|ChatGPT|Claude|Gemini/)
    const buttons = within(make).getAllByRole('button')
    expect(buttons.map(b => b.textContent)).toEqual(['Next'])
    expect(buttons[0]!.className).toContain('sx-key')
  })

  it('page 2 is the approved How to Connect Your AI panel, unchanged', async () => {
    open()
    await act(async () => {
      fireEvent.click(screen.getByTestId('create-next'))
    })
    const page = await screen.findByTestId('create-page-connect')
    expect(within(screen.getByTestId('create-sheet')).getByText('How to Connect Your AI')).toBeTruthy()
    expect(within(page).getByTestId('create-start')).toBeTruthy()
    for (const id of ['chatgpt', 'claude', 'gemini']) {
      expect(screen.getByTestId(`create-ai-${id}`).className).toContain('sx-connect-ai')
    }
    expect(screen.queryByTestId('create-choose-strip')).toBeNull()
    expect(screen.queryByTestId('create-making-picture')).toBeNull()
  })

  it('the activity button can open it on Connected AI, and Connect an AI goes to the steps', async () => {
    open('connected')
    const page = await screen.findByTestId('create-page-connected')
    expect(within(screen.getByTestId('create-sheet')).getByText('Connected AI')).toBeTruthy()
    expect(within(page).getByText('Connected Now')).toBeTruthy()
    await act(async () => {
      fireEvent.click(within(page).getByTestId('ai-connect'))
    })
    expect(await screen.findByTestId('create-page-connect')).toBeTruthy()
  })
})
