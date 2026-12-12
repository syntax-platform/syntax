import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { UiKitPage } from '../core/dev/UiKitPage'
import { playSound, resetSoundForTests } from '../core/sound'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  resetSoundForTests()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  resetSoundForTests()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('playSound gates', () => {
  it('does nothing when Sounds is off', () => {
    localStorage.setItem('syntax.site.sound.v1', 'false')
    const Ctor = vi.fn()
    vi.stubGlobal('AudioContext', Ctor)
    expect(() => playSound('correct')).not.toThrow()
    expect(Ctor).not.toHaveBeenCalled()
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('does nothing while the page is hidden', () => {
    localStorage.setItem('syntax.site.sound.v1', 'true')
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    const Ctor = vi.fn()
    vi.stubGlobal('AudioContext', Ctor)
    expect(() => playSound('select')).not.toThrow()
    expect(Ctor).not.toHaveBeenCalled()
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  })

  it('logs once and stays quiet when audio is missing', () => {
    localStorage.setItem('syntax.site.sound.v1', 'true')
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    expect(() => playSound('press')).not.toThrow()
    expect(() => playSound('finish')).not.toThrow()
    const warnings = vi.mocked(console.warn).mock.calls.map(call => String(call[0]))
    const soundWarnings = warnings.filter(line => line.includes('sound.unavailable'))
    expect(soundWarnings).toHaveLength(1)
  })

  it('logs once when the audio engine refuses to start', () => {
    localStorage.setItem('syntax.site.sound.v1', 'true')
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('no audio')
        }
      },
    )
    expect(() => playSound('wrong')).not.toThrow()
    expect(() => playSound('flip')).not.toThrow()
    const warnings = vi.mocked(console.warn).mock.calls.map(call => String(call[0]))
    expect(warnings.filter(line => line.includes('sound.unavailable'))).toHaveLength(1)
  })
})

describe('Dev page sounds', () => {
  it('offers one button for each lesson sound', () => {
    render(<UiKitPage colorMode="light" onChangeColorMode={() => {}} />)
    for (const label of ['Select', 'Correct', 'Wrong', 'Progress', 'Finish', 'Flip', 'Press']) {
      expect(screen.getByTestId(`uikit-sound-${label.toLowerCase()}`)).toBeTruthy()
    }
  })
})
