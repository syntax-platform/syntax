import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { dayName } from '../whatsNew/day'
import { CHANGES, changesForChannel, changesSince, oneForEachVersion, type Change } from '../whatsNew/changes'
import { OPEN_AFTER_MS, WhatsNew } from '../whatsNew/WhatsNew'
import { UpdateTold } from '../whatsNew/Update'
import { WhatsNewPage } from '../whatsNew/WhatsNewPage'
import { markWhatsNewSeen, SEEN_AFTER_MS, unseenChanges, WHATS_NEW_SEEN_KEY } from '../whatsNew/whatsNewState'

const NEWEST = CHANGES[0]!
const seen = () => localStorage.getItem(WHATS_NEW_SEEN_KEY)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const shown = () => screen.queryByTestId('whats-new')
const release = (version: string, lead: string, channel?: 'beta'): Change => ({ id: `release-${version}`, version, name: lead, date: '2026-12-24', ...(channel && { channel }), changes: [{ title: lead }] })
const written = (version: string, date = '2026-12-24'): Change => ({ id: version, version, date, name: `About ${version}`, changes: [] })

let hidden = false
beforeEach(() => {
  localStorage.clear()
  hidden = false
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.useFakeTimers()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('what is new to someone', () => {
  it('is everything since the version they last saw, small ones too', () => {
    // What every device holds today: the last update that had a picture.
    localStorage.setItem(WHATS_NEW_SEEN_KEY, 'v0.2.5')
    const unseen = unseenChanges()
    expect(unseen[0]).toBe(NEWEST)
    expect(unseen).toEqual(CHANGES.slice(0, CHANGES.findIndex(change => change.id === 'v0.2.5')))
    markWhatsNewSeen()
    expect(unseenChanges()).toEqual([])
  })

  it('goes by the version where the entry itself is gone or renamed', () => {
    const list = [written('v0.2.10'), written('v0.2.9'), written('v0.2.8')]
    const ids = (id: string) => changesSince(id, list).map(change => change.id)
    expect(ids('release-v0.2.9-beta')).toEqual(['v0.2.10'])
    expect(ids('release-v0.2.8-beta.20261224.136')).toEqual(['v0.2.10', 'v0.2.9'])
    expect(ids('release-v0.2.7')).toHaveLength(3)
    // Seen in a newer copy than this one.
    expect(ids('v0.3.0')).toEqual([])
    expect(ids('nothing-we-know')).toEqual(['v0.2.10'])
  })

  it('is the newest alone on a new device, and nothing for an account younger than it', () => {
    expect(unseenChanges('2026-12-01T10:00:00Z')).toEqual([NEWEST])
    expect(seen()).toBeNull()
    expect(unseenChanges(`${NEWEST.date}T10:00:00Z`)).toEqual([])
    expect(seen()).toBe(NEWEST.id)
  })

  it('is never taken back by an older copy of Syntax', () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, 'v9.0.0')
    markWhatsNewSeen()
    expect(unseenChanges()).toEqual([])
    expect(seen()).toBe('v9.0.0')
  })
})

describe("the What's New pop-up", () => {
  beforeEach(() => localStorage.setItem(WHATS_NEW_SEEN_KEY, 'v0.2.5'))

  it('opens once after an update, with the rest of what was missed under it', () => {
    const { unmount } = render(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    expect(shown()).toBeNull()
    wait(OPEN_AFTER_MS)
    const unseen = unseenChanges()
    expect(screen.getByTestId('whats-new-headline').textContent).toContain(NEWEST.changes[0]!.title)
    expect(shown()!.textContent).toContain(`And ${unseen.length - 1 - 4} more`)
    expect(screen.getAllByTestId('whats-new-update').length).toBeLessThan(6)
    expect(screen.getByTestId('whats-new-all').getAttribute('href')).toBe('/whats-new')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(shown()).toBeNull()
    expect(seen()).toBe(NEWEST.id)
    unmount()
    render(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS * 3)
    expect(shown()).toBeNull()
  })

  it('leads to every update, and closes', () => {
    const onNavigate = vi.fn()
    render(<WhatsNew mayOpenNow onNavigate={onNavigate} />)
    wait(OPEN_AFTER_MS)
    fireEvent.click(screen.getByTestId('whats-new-all'))
    expect(onNavigate).toHaveBeenCalledWith('/whats-new')
    expect(shown()).toBeNull()
    expect(seen()).toBe(NEWEST.id)
    window.history.replaceState(null, '', '/')
  })

  it('counts as seen once it was on screen, and not before', () => {
    const { unmount } = render(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS)
    expect(shown()).toBeTruthy()
    hidden = true
    fireEvent(document, new Event('visibilitychange'))
    wait(SEEN_AFTER_MS * 5)
    expect(seen()).toBe('v0.2.5')
    unmount()
    hidden = false
    render(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS)
    wait(SEEN_AFTER_MS)
    expect(seen()).toBe(NEWEST.id)
  })

  it('stays away from a lesson, and comes on the way back', () => {
    const { rerender } = render(<WhatsNew mayOpenNow={false} onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS * 3)
    expect(shown()).toBeNull()
    expect(seen()).toBe('v0.2.5')
    rerender(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS)
    expect(shown()).toBeTruthy()
  })

  it.each([
    ['the first screen', '<div id="boot"></div>'],
    ['another pop-up', '<div role="dialog" aria-modal="true"></div>'],
    ['an open menu', '<div role="menu"></div>'],
  ])('waits for %s to go, however long that takes', (_, html) => {
    const other = document.createElement('div')
    other.innerHTML = html
    document.body.append(other)
    render(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS * 10)
    expect(shown()).toBeNull()
    other.remove()
    wait(OPEN_AFTER_MS)
    expect(shown()).toBeTruthy()
  })

  it('does not take the keyboard from someone who is typing', () => {
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    render(<WhatsNew mayOpenNow onNavigate={() => {}} />)
    wait(OPEN_AFTER_MS * 3)
    expect(shown()).toBeNull()
    field.blur()
    wait(OPEN_AFTER_MS)
    expect(shown()).toBeTruthy()
  })
})

describe("the What's New page", () => {
  it('opens with the newest of its banners open, then one line for every older version', () => {
    const onTryBeta = vi.fn()
    render(<WhatsNewPage channel="stable" onTryBeta={onTryBeta} />)
    const newest = changesForChannel('stable')[0]!
    const cards = screen.getAllByTestId('whats-new-card')
    expect(cards[0]!.textContent).toContain(newest.name)
    expect(cards.map(card => card.querySelector('details')!.open)).toEqual(cards.map((_, i) => i === 0))
    // Another one takes its place.
    fireEvent.click(cards[2]!.querySelector('summary')!)
    expect(cards.map(card => card.querySelector('details')!.open)).toEqual(cards.map((_, i) => i === 2))
    for (let more; (more = screen.queryByTestId('whats-new-show-more')); ) fireEvent.click(more)
    expect(screen.getAllByTestId('whats-new-update')).toHaveLength(CHANGES.length - cards.length)
    fireEvent.click(screen.getAllByTestId('whats-new-try-beta')[0]!)
    expect(onTryBeta.mock.calls[0]?.[0]).toContain('?channel=beta')
  })

  it('finds an older one by its words, its version or its day', () => {
    render(<WhatsNewPage channel="beta" />)
    const find = (value: string) => {
      fireEvent.change(screen.getByTestId('whats-new-search'), { target: { value } })
      return screen.queryAllByTestId('whats-new-update').map(row => row.querySelector('summary')!.textContent)
    }
    expect(find('charts safari').join()).toContain('Charts on iPhone')
    expect(find('v0.2.22').join()).toContain('Charts on iPhone')
    expect(find('12 december').join()).toContain('Clocks and Leftovers')
    expect(find('zzz')).toHaveLength(0)
    expect(screen.getByRole('status').textContent).toBe('No update says that.')
  })
})

describe('the list of updates', () => {
  it('has one entry for each version: the written one, or what its release notes said', () => {
    const update = written('v0.3.0', '2026-12-25')
    const list = oneForEachVersion([release('v0.4.0-beta.2', 'Second', 'beta'), release('v0.4.0-beta.1', 'First', 'beta'), release('v0.2.9', 'Older')], [update])
    expect(list.map(change => [change.version, change.channel, change.name])).toEqual([['v0.3.0', 'beta', 'About v0.3.0'], ['v0.4.0-beta.2', 'beta', 'Second'], ['v0.4.0-beta.1', 'beta', 'First'], ['v0.2.9', undefined, 'Older']])
    // Once the version is on Stable, its written entry is there for everybody.
    expect(oneForEachVersion([release('v0.3.0', 'Notes.')], [update])).toEqual([update])
  })

  it('has an entry for each counted Beta, in the order they were counted', () => {
    const list = oneForEachVersion([release('v1.0.0-beta.9', 'Ninth.', 'beta'), release('v1.0.0-beta.10', 'Tenth.', 'beta'), release('v0.2.42', 'Stable.')], [])
    expect(list.map(change => change.version)).toEqual(['v1.0.0-beta.10', 'v1.0.0-beta.9', 'v0.2.42'])
    expect(changesSince('release-v1.0.0-beta.9', list).map(change => change.version)).toEqual(['v1.0.0-beta.10'])
    expect(changesSince('release-v0.2.41', list)).toHaveLength(3)
    // The version itself comes after all of its Betas.
    expect(oneForEachVersion([release('v1.0.0', 'Out.'), ...list], [])[0]!.version).toBe('v1.0.0')
  })

  it('keeps a version on Stable when its notes, or a whole release, are missing', () => {
    const silent: Change = { ...release('v0.3.1', ''), changes: [] }
    const list = oneForEachVersion([silent], [written('v0.3.2'), written('v0.3.1'), written('v0.3.0')])
    expect(list.map(change => [change.version, change.channel])).toEqual([['v0.3.2', 'beta'], ['v0.3.1', undefined], ['v0.3.0', undefined]])
    // Nothing was written or said about it, so there is nothing to show.
    expect(oneForEachVersion([silent], [])).toEqual([])
  })

  it('says who made it, folds the small fixes away as plain words, and opens what can be seen', () => {
    render(<UpdateTold change={{ id: 'x', name: 'Shelves', date: '2026-12-21', by: ['ada', 'lin'], changes: [{ title: 'Sort by Subject', text: 'Press Sort.', to: '/library' }], fixes: ['Search finds it.'] }} />)
    expect(screen.getAllByTestId('whats-new-by')[0]!.textContent).toBe('@ada and @lin')
    expect(screen.getAllByText('@lin')[0]!.closest('a')!.getAttribute('href')).toBe('https://github.com/lin')
    expect(screen.getByText('Sort by Subject').closest('a')!.getAttribute('href')).toBe('/library')
    const fixes = screen.getByTestId('whats-new-fixes') as HTMLDetailsElement
    expect(fixes.open).toBe(false)
    expect(fixes.textContent).toBe('1 Small FixSearch finds it.')
    fireEvent.click(screen.getByText('1 Small Fix'))
    expect(fixes.open).toBe(true)
  })
})

it('makes a button only of words that were cut off, and shows the rest when it is pressed', () => {
  const looks = new Set<() => void>()
  vi.stubGlobal('ResizeObserver', class { constructor(private look: () => void) { looks.add(look) } observe() {} disconnect() { looks.delete(this.look) } })
  const change: Change = { id: 'x', date: '2026-12-24', name: 'Long', changes: [{ title: 'Short', text: 'It fits.' }, { title: 'Long', text: 'It does not fit.' }] }
  render(<UpdateTold change={change} />)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(40)
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) { return this.isConnected && this.textContent === 'It does not fit.' ? 80 : 40 })
  // A browser looks again once the row has become a button, and must find it still cut.
  for (let i = 0; i < 2; i++) act(() => [...looks].forEach(look => look()))
  const rest = screen.getByTestId('whats-new-rest')
  expect(rest.getAttribute('aria-label')).toBe('All of Long')
  fireEvent.click(rest)
  expect(rest.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(rest)
  expect(rest.getAttribute('aria-expanded')).toBe('false')
  vi.unstubAllGlobals()
})

it('names who made each change at that change, and opens a new course from its row', () => {
  render(<UpdateTold change={{ id: 'x', date: '2026-12-24', name: 'Two', by: ['ada'], changes: [{ title: 'Hers', text: 'One.' }, { title: 'Clocks', course: 'sample-modular-clocks', by: ['lin'] }], fixes: ['Mended.'] }} />)
  expect(screen.getAllByTestId('whats-new-by').map(by => by.textContent)).toEqual(['@ada', '@lin'])
  expect(screen.getByText('Clocks').getAttribute('href')).toBe('/course/sample-modular-clocks')
})

it('says a day as people do, with its year only when it could be another', () => {
  const now = new Date(2027, 0, 1, 23)
  expect(['2027-01-01', '2026-12-31', '2026-12-24', '2026-01-24'].map(day => dayName(day, now))).toEqual(['Today', 'Yesterday', '24 December', '24 January 2026'])
})
