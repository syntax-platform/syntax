import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { UiKitPage } from '../core/dev/UiKitPage'
import { playSound, resetSoundForTests } from '../core/sound'
import { prepareSounds, scheduleSound } from '../core/sound/voices'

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

function createMockAudioContext(initialState: AudioContextState = 'suspended') {
  let state: AudioContextState = initialState
  let resolveResume: (() => void) | null = null
  const oscillatorStarts: number[] = []
  const makeParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  })
  const makeNode = () => ({
    connect: vi.fn(),
    gain: makeParam(),
    frequency: makeParam(),
    Q: makeParam(),
    type: 'sine',
    buffer: null as AudioBuffer | null,
    start: vi.fn((when = 0) => oscillatorStarts.push(when)),
    stop: vi.fn(),
  })
  const begun = Date.now()
  const instance = {
    get state() {
      return state
    },
    get currentTime() {
      return 1.5 + (Date.now() - begun) / 1000
    },
    suspend: vi.fn(async () => {
      state = 'suspended'
    }),
    sampleRate: 44100,
    destination: {},
    createGain: vi.fn(makeNode),
    createBiquadFilter: vi.fn(makeNode),
    createConvolver: vi.fn(makeNode),
    createOscillator: vi.fn(makeNode),
    createBufferSource: vi.fn(makeNode),
    createBuffer: vi.fn((_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    })),
    resume: vi.fn(() => new Promise<void>(resolve => {
      resolveResume = () => {
        state = 'running'
        resolve()
      }
    })),
    close: vi.fn(async () => {
      state = 'closed'
    }),
  }
  return {
    instance,
    oscillatorStarts,
    finishResume: () => resolveResume?.(),
  }
}

describe('playSound suspended unlock', () => {
  it('awaits resume before scheduling when AudioContext starts suspended', async () => {
    localStorage.setItem('syntax.site.sound.v1', 'true')
    const mock = createMockAudioContext('suspended')
    vi.stubGlobal('AudioContext', vi.fn(function () { return mock.instance }))

    playSound('press')
    expect(mock.instance.resume).toHaveBeenCalledTimes(1)
    expect(mock.oscillatorStarts).toHaveLength(0)

    mock.finishResume()
    await Promise.resolve()
    await Promise.resolve()
    expect(mock.oscillatorStarts.length).toBeGreaterThan(0)
  })

  it('drops stale sounds if AudioContext unlock takes longer than 250ms', async () => {
    vi.useFakeTimers()
    localStorage.setItem('syntax.site.sound.v1', 'true')
    const mock = createMockAudioContext('suspended')
    vi.stubGlobal('AudioContext', vi.fn(function () { return mock.instance }))

    playSound('select')
    expect(mock.oscillatorStarts).toHaveLength(0)

    vi.advanceTimersByTime(300)
    mock.finishResume()
    await Promise.resolve()
    await Promise.resolve()
    expect(mock.oscillatorStarts).toHaveLength(0)
    vi.useRealTimers()
  })

  it('plays again after a phone call or a locked screen interrupted it', async () => {
    localStorage.setItem('syntax.site.sound.v1', 'true')
    // Safari's own state, not in every TypeScript library.
    const mock = createMockAudioContext('interrupted' as AudioContextState)
    vi.stubGlobal('AudioContext', vi.fn(function () { return mock.instance }))
    playSound('press')
    mock.finishResume()
    await Promise.resolve()
    await Promise.resolve()
    expect(mock.oscillatorStarts.length).toBeGreaterThan(0)
  })

  it('unlocks AudioContext on the first user gesture', async () => {
    localStorage.setItem('syntax.site.sound.v1', 'true')
    const mock = createMockAudioContext('suspended')
    const Ctor = vi.fn(function () { return mock.instance })
    vi.stubGlobal('AudioContext', Ctor)

    window.dispatchEvent(new Event('pointerdown'))
    expect(Ctor).toHaveBeenCalledTimes(1)
    expect(mock.instance.resume).toHaveBeenCalledTimes(1)

    mock.finishResume()
    await Promise.resolve()
    await Promise.resolve()

    // Once running, subsequent gestures do not call resume again and playSound schedules immediately.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(mock.instance.resume).toHaveBeenCalledTimes(1)

    playSound('press')
    expect(mock.oscillatorStarts.length).toBeGreaterThan(0)
  })
})

describe('a player with nothing to play', () => {
  const settle = () => vi.advanceTimersByTimeAsync(0)
  const hide = (hidden: boolean) => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
    document.dispatchEvent(new Event('visibilitychange'))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.setItem('syntax.site.sound.v1', 'true')
  })
  afterEach(() => void vi.useRealTimers())

  async function playing(name: 'press' | 'finish') {
    const mock = createMockAudioContext('running')
    vi.stubGlobal('AudioContext', vi.fn(function () { return mock.instance }))
    playSound(name)
    await settle()
    return mock
  }

  it('rests, wakes with the press and plays when it is let go', async () => {
    const mock = await playing('press')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(mock.instance.suspend).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(400)
    expect(mock.instance.suspend).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new Event('pointerdown'))
    expect(mock.instance.resume).toHaveBeenCalledTimes(1)
    mock.finishResume()
    await settle()
    const before = mock.oscillatorStarts.length
    playSound('press')
    expect(mock.oscillatorStarts.length).toBeGreaterThan(before)
  })

  it('never rests on a sound, also not on a page that is hidden', async () => {
    const mock = await playing('finish')
    hide(true)
    await vi.advanceTimersByTimeAsync(1200)
    expect(mock.instance.suspend).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(200)
    expect(mock.instance.suspend).toHaveBeenCalledTimes(1)
  })

  it('rests at once on a hidden page when all is quiet, and counts again from each press', async () => {
    const mock = await playing('press')
    await vi.advanceTimersByTimeAsync(15_000)
    window.dispatchEvent(new Event('pointerdown'))
    await vi.advanceTimersByTimeAsync(15_000)
    expect(mock.instance.suspend).not.toHaveBeenCalled()
    hide(true)
    expect(mock.instance.suspend).toHaveBeenCalledTimes(1)
  })

  it('loses no press that comes while it is lying down', async () => {
    const mock = await playing('press')
    let lieDown = () => {}
    mock.instance.suspend.mockImplementation(() => new Promise<void>(resolve => { lieDown = resolve }))
    await vi.advanceTimersByTimeAsync(20_400)
    expect(mock.instance.state).toBe('running')
    window.dispatchEvent(new Event('pointerdown'))
    expect(mock.instance.resume).toHaveBeenCalledTimes(1)
    lieDown()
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

describe('sounds worked out ahead', () => {
  it('plays the one that is ready, and makes any that is not', async () => {
    const lengths: number[] = []
    vi.stubGlobal('OfflineAudioContext', class {
      constructor(_channels: number, length: number) {
        lengths.push(length)
        return { ...createMockAudioContext('running').instance, startRendering: async () => ({ length }) }
      }
    })
    const page = createMockAudioContext('running').instance
    const ctx = page as unknown as BaseAudioContext
    scheduleSound(ctx, ctx.destination, 'select')
    expect(page.createOscillator).toHaveBeenCalled()

    await prepareSounds(ctx, run => run())
    page.createOscillator.mockClear()
    scheduleSound(ctx, ctx.destination, 'select', undefined, 3)
    scheduleSound(ctx, ctx.destination, 'progress', { step: 4 }, 3)
    expect(page.createOscillator).not.toHaveBeenCalled()
    const played = page.createBufferSource.mock.results.slice(-2).map(({ value }) => value)
    expect(played.every(source => source.start.mock.calls[0][0] === 3)).toBe(true)
    // Nine sounds, and five steps of progress.
    expect(lengths).toHaveLength(14)
    expect(played[0].buffer.length).toBe(Math.ceil(44100 * 0.3))
  })
})
