import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { CreateApp } from '../create/CreateApp'
import type { DraftStore } from '../create/contract'
import { keepUnder, letGo, useUnderPlace } from '../shell/place'
import { lessonArrived, nextLessonArrival } from '../shell/lessonDoor'
import { moving, stopTravel, travel, wayBetween } from '../shell/travel'
import { PageWait, setPageWaitImmediate } from '../ui/loading'
import { StepSwap } from '../ui/motion/StepSwap'

function emptyDraftStore(): DraftStore {
  return {
    list: () => [],
    get: () => undefined,
    save: () => ({ ok: true }),
    subscribe: () => () => {},
  } as unknown as DraftStore
}

interface FakeAnimation {
  currentTime: number | null
  playState: string
  finished: Promise<void>
  pause: ReturnType<typeof vi.fn>
  play: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
  finish: () => void
}

function makeFakeAnimation(): FakeAnimation {
  let resolveFinished = () => {}
  const finished = new Promise<void>(resolve => {
    resolveFinished = resolve
  })
  const anim: FakeAnimation = {
    currentTime: 0,
    playState: 'running',
    finished,
    pause: vi.fn(() => { anim.playState = 'paused' }),
    play: vi.fn(() => { anim.playState = 'running' }),
    cancel: vi.fn(() => {
      anim.playState = 'idle'
      resolveFinished()
    }),
    finish: () => {
      anim.playState = 'finished'
      resolveFinished()
    },
  }
  return anim
}

describe('Page transitions', () => {
  beforeEach(() => {
    stopTravel(true)
    setPageWaitImmediate(false)
  })

  afterEach(() => {
    stopTravel(true)
    setPageWaitImmediate(false)
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('keeps sub-steps inside Create, Community, Profile, and Settings out of shell slides', () => {
    expect(wayBetween('/create', '/create/connect')).toBeNull()
    expect(wayBetween('/create/connect', '/create/connect/claude')).toBeNull()
    expect(wayBetween('/create/connect/claude', '/create')).toBeNull()
    expect(wayBetween('/community', '/community/courses')).toBeNull()
    expect(wayBetween('/community/courses', '/community/course/demo')).toBeNull()
    expect(wayBetween('/profile', '/profile/statistics')).toBeNull()
    expect(wayBetween('/profile', '/profile/account')).toBeNull()
    expect(wayBetween('/settings', '/settings/labs')).toBeNull()
    expect(wayBetween('/settings/courses', '/add')).toBeNull()
    expect(wayBetween('/settings', '/settings/courses')).toBe('across')
    expect(wayBetween('/library', '/create')).toBe('across')
    expect(wayBetween('/create', '/library')).toBe('across')
    expect(wayBetween('/create', '/')).toBe('home')
    expect(wayBetween('/', '/create')).toBe('into')
  })

  it('tracks across animations, blocks turn overwrites, and cleans up on null way', async () => {
    const main = document.createElement('main')
    main.id = 'site-main-content'
    const motion = document.createElement('div')
    motion.className = 'sx-page-motion'
    main.appendChild(motion)
    document.body.appendChild(main)

    const mainAnim = makeFakeAnimation()
    const motionAnim = makeFakeAnimation()
    main.animate = vi.fn(() => mainAnim as unknown as Animation)
    motion.animate = vi.fn(() => motionAnim as unknown as Animation)

    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
      rafQueue.push(cb)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    travel('/library')('/community', () => {}, false)
    expect(document.documentElement.dataset.travel).toBe('across')
    expect(motionAnim.pause).toHaveBeenCalledTimes(1)

    moving('turn', 380)
    expect(document.documentElement.dataset.travel).toBe('across')

    while (rafQueue.length) rafQueue.shift()!(16)
    expect(motionAnim.play).toHaveBeenCalledTimes(1)

    travel('/community')('/community/courses', () => {}, false)
    expect(motionAnim.cancel).toHaveBeenCalled()
    expect(document.documentElement.dataset.travel).toBeUndefined()
  })

  it('freezes Create on its departing location when SiteApp renders it under Home', () => {
    const mem = memoryLocation({ path: '/' })
    render(
      <Router hook={mem.hook}>
        <CreateApp onNavigate={() => {}} store={emptyDraftStore()} location="/create" search="" />
      </Router>,
    )
    expect(screen.queryByTestId('create-missing')).toBeNull()
    expect(screen.getByTestId('create-app').getAttribute('data-screen')).toBe('home')
  })

  it('keeps both path and query on useUnderPlace until letGo', () => {
    window.history.replaceState({ steps: 0 }, '', '/create?course=abc')
    const Seen = () => {
      const under = useUnderPlace()
      return <span data-testid="under">{under ? `${under.path}${under.search}` : 'none'}</span>
    }
    act(() => {
      window.dispatchEvent(new Event('replaceState'))
      keepUnder()
    })
    render(<Seen />)
    expect(screen.getByTestId('under').textContent).toBe('/create?course=abc')
    act(() => letGo())
    expect(screen.getByTestId('under').textContent).toBe('none')
  })

  it('clones the outgoing step into an inert overlay with stripped IDs and cancels on rapid switches', () => {
    const anims: FakeAnimation[] = []
    const origAnimate = Element.prototype.animate
    Element.prototype.animate = vi.fn(() => {
      const anim = makeFakeAnimation()
      anims.push(anim)
      return anim as unknown as Animation
    })
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
      rafQueue.push(cb)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    try {
      const { rerender, container } = render(
        <StepSwap stepKey="one" direction={1}>
          <div id="step-id" data-testid="step-box">Step One</div>
        </StepSwap>,
      )

      rerender(
        <StepSwap stepKey="two" direction={1}>
          <div id="step-id" data-testid="step-box">Step Two</div>
        </StepSwap>,
      )

      const ghost = container.querySelector('.sx-step-leaving')
      expect(ghost).not.toBeNull()
      expect(ghost?.getAttribute('aria-hidden')).toBe('true')
      expect(ghost?.hasAttribute('inert')).toBe(true)
      expect(ghost?.querySelector('#step-id')).toBeNull()
      expect(ghost?.querySelector('[data-testid="step-box"]')).toBeNull()
      expect(screen.getAllByTestId('step-box')).toHaveLength(1)
      expect(screen.getByTestId('step-box').textContent).toBe('Step Two')

      rerender(
        <StepSwap stepKey="three" direction={-1}>
          <div id="step-id" data-testid="step-box">Step Three</div>
        </StepSwap>,
      )
      expect(container.querySelectorAll('.sx-step-leaving')).toHaveLength(1)
      expect(anims[0]?.cancel).toHaveBeenCalled()
    } finally {
      Element.prototype.animate = origAnimate
    }
  })

  it('shows PageWait immediately after a navigation chunk timeout', () => {
    setPageWaitImmediate(true)
    render(<PageWait label="Loading Create" />)
    expect(screen.getByTestId('page-loading').getAttribute('data-visible')).toBe('true')
  })

  it('cleans up nextLessonArrival when cancelled before the lesson arrives', async () => {
    const arrival = nextLessonArrival(5000)
    arrival.cancel()
    lessonArrived()
    await expect(arrival.promise).resolves.toBeUndefined()
  })

  it('never clips an incoming sheet rising up from Home', () => {
    const bar = document.createElement('header')
    bar.className = 'sx-shell-bar'
    Object.defineProperty(bar, 'offsetHeight', { value: 64 })
    const main = document.createElement('main')
    main.id = 'site-main-content'
    main.getBoundingClientRect = () => ({ top: 64, left: 0, right: 1440, bottom: 900, width: 1440, height: 836, x: 0, y: 64, toJSON: () => {} })
    main.animate = vi.fn(() => makeFakeAnimation() as unknown as Animation)
    document.body.append(bar, main)

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    travel('/')('/create', () => {}, false)
    expect(main.style.clipPath).toBe('')
    expect(document.documentElement.dataset.travel).toBe('into')
  })

  it('prevents moving("turn") inside show() from overwriting an active into travel', () => {
    const main = document.createElement('main')
    main.id = 'site-main-content'
    main.animate = vi.fn(() => makeFakeAnimation() as unknown as Animation)
    document.body.appendChild(main)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    travel('/')('/settings', () => {
      // Mirrors Search closing in useLayoutEffect during flushSync(show).
      moving('turn', 380)
    }, false)
    expect(document.documentElement.dataset.travel).toBe('into')
  })
})
