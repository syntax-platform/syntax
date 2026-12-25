import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { CreateApp } from '../create/CreateApp'
import type { DraftStore } from '../create/contract'
import { keepUnder, letGo, useUnderPlace } from '../shell/place'
import { lessonArrived, nextLessonArrival } from '../shell/lessonArrival'
import { moving, travel, wayBetween } from '../shell/travel'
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
    travel('/library')('/library', () => {}, false)
    setPageWaitImmediate(false)
  })

  afterEach(() => {
    travel('/library')('/library', () => {}, false)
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
    expect(wayBetween('/create', '/')).toBe('sheet')
    expect(wayBetween('/', '/create')).toBe('sheet')
  })

  /** A page whose one movement ends when it is told to, as the browser's own does. */
  function pageThatMoves() {
    const main = document.createElement('main')
    main.id = 'site-main-content'
    const moves: FakeAnimation[] = []
    main.getAnimations = () => {
      moves.push(makeFakeAnimation())
      return [moves.at(-1)] as unknown as Animation[]
    }
    document.body.appendChild(main)
    return { main, moves }
  }
  const way = () => document.documentElement.dataset.travel

  it('is on its way until the movement itself has ended, however slow, and turned round it follows the last one', async () => {
    const { moves } = pageThatMoves()
    travel('/')('/library', () => {}, false)
    travel('/library')('/', () => {}, false)
    moves[0]!.finish()
    await vi.waitFor(() => expect(moves).toHaveLength(2))
    expect(way()).toBe('sheet')
    moves[1]!.finish()
    await vi.waitFor(() => expect(way()).toBeUndefined())
  })

  it('pressed on the way first stands still for one picture, and of two presses within it neither is lost', async () => {
    pageThatMoves()
    const shown: string[] = []
    const go = (from: string, to: string) => travel(from)(to, () => shown.push(to), false)
    go('/', '/library')
    go('/library', '/')
    expect(shown).toEqual(['/library'])
    go('/library', '/community')
    expect(shown).toEqual(['/library', '/'])
    await vi.waitFor(() => expect(shown).toEqual(['/library', '/', '/community']))
  })

  it('pressed many times ends with nothing on its way', async () => {
    const { moves } = pageThatMoves()
    for (let i = 0; i < 9; i += 1) travel(i % 2 ? '/library' : '/')(i % 2 ? '/' : '/library', () => {}, false)
    await vi.waitFor(() => expect(moves).toHaveLength(9))
    moves.forEach(move => move.finish())
    await vi.waitFor(() => expect(way()).toBeUndefined())
  })

  it('puts everything in its new place at once for someone who asked for less motion', () => {
    pageThatMoves()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion'), addEventListener: () => {}, removeEventListener: () => {} }))
    const show = vi.fn()
    travel('/')('/library', show, false)
    expect(show).toHaveBeenCalledOnce()
    expect(way()).toBeUndefined()
    vi.unstubAllGlobals()
  })

  it('is not cut short by something smaller that moves, such as Search closing', () => {
    pageThatMoves()
    travel('/')('/settings', () => moving(1), false)
    expect(way()).toBe('sheet')
  })

  it('keeps what was scrolled away above the page out of sight', () => {
    const { main } = pageThatMoves()
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(240)
    travel('/library')('/', () => {}, false)
    expect(main.style.clipPath).toBe('inset(240px 0 0)')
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
    expect(screen.getByTestId('page-loading').style.animationDelay).toBe('0ms')
  })

  it('cleans up nextLessonArrival when cancelled before the lesson arrives', async () => {
    const arrival = nextLessonArrival(5000)
    arrival.cancel()
    lessonArrived()
    await expect(arrival.promise).resolves.toBeUndefined()
  })
})
