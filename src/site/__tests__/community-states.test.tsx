import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { resetSiteExtensionsForTest } from '../courses'

const read = vi.hoisted(() => ({ mode: 'fail' as 'fail' | 'empty' | 'real' }))

vi.mock('../community/community', async original => {
  const real = await original<typeof import('../community/community')>()
  return {
    ...real,
    readCommunityCourses: () => {
      if (read.mode === 'fail') throw new Error('unreadable')
      if (read.mode === 'empty') return []
      return real.readCommunityCourses()
    },
  }
})

import { COMMUNITY, COMMUNITY_PLACES } from '../community/communityPath'
import { CommunityPage } from '../community/CommunityPage'
import { PageVisibilityProvider } from '../frame/pageVisibility'
import { arrangeCommunity, readCommunityCourses } from '../community/community'
import { CommunityHostProvider } from '../community/communityHost'
import { CourseRows } from '../community/CommunityCards'
import { COMMUNITY_BUNDLES } from '../community/bundles'
import { FEATURED_IDS, NEW_ARRIVALS } from '../community/communityShelves'
import { COMMUNITY_TABS, NO_CHOICE } from '../community/CommunityTabs'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  resetSiteExtensionsForTest()
})

afterEach(cleanup)

/** Community at one of its addresses, for someone with an account. */
const community = (onNavigate = vi.fn(), path = '/community', signedIn = true) => render(<CommunityPage path={path} signedIn={signedIn} onNavigate={onNavigate} onNotice={vi.fn()} />)

describe('Community states', () => {
  it('says when it cannot be read, and Try Again reads it again', () => {
    read.mode = 'fail'
    community()
    expect(screen.getByTestId('community-failed').getAttribute('role')).toBe('alert')
    read.mode = 'real'
    fireEvent.click(screen.getByTestId('community-try-again'))
    expect(screen.queryByTestId('community-failed')).toBeNull()
    expect(screen.getByTestId('library-community-featured')).toBeTruthy()
  })

  it('says when there is nothing on it yet', () => {
    read.mode = 'empty'
    community()
    expect(within(screen.getByTestId('community-empty')).getByText('Nothing on Community Yet')).toBeTruthy()
  })

  it('opens a course on a page of its own, with one key to add it', () => {
    read.mode = 'real'
    const onNavigate = vi.fn()
    const { unmount } = community(onNavigate)
    fireEvent.click(screen.getByTestId('community-featured-sample-boolean-circuits'))
    expect(onNavigate).toHaveBeenCalledWith('/community/course/sample-boolean-circuits')
    unmount()
    community(onNavigate, '/community/course/sample-boolean-circuits')
    const page = screen.getByTestId('community-course-page')
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toContain('Circuits That Decide')
    fireEvent.click(within(page).getByTestId('community-add'))
    expect(within(page).getByTestId('community-start').textContent).toBe('Start')
    expect(within(page).queryByTestId('community-add')).toBeNull()
  })

  it('a page for something that is not there says so, with the way back', () => {
    read.mode = 'real'
    const onNavigate = vi.fn()
    community(onNavigate, '/community/bundle/never-was')
    fireEvent.click(within(screen.getByTestId('community-missing')).getByTestId('community-missing-back'))
    expect(onNavigate).toHaveBeenCalledWith('/community')
  })

  it('every place, subject, course, bundle and maker has one address, and nothing else is Community', () => {
    const { parse } = COMMUNITY
    for (const { view } of COMMUNITY_PLACES) expect(parse(COMMUNITY.place(view))).toEqual({ kind: 'place', view })
    expect(parse('/community/')).toEqual({ kind: 'place', view: 'discover' })
    expect(parse('/community?from=mail')).toEqual({ kind: 'place', view: 'discover' })
    expect(parse(COMMUNITY.course('a b/c'))).toEqual({ kind: 'course', id: 'a b/c' })
    expect(parse(COMMUNITY.bundle('x'))).toEqual({ kind: 'bundle', id: 'x' })
    expect(parse(COMMUNITY.maker('Ada L'))).toEqual({ kind: 'maker', id: 'Ada L' })
    expect(parse(COMMUNITY.subject('Math'))).toEqual({ kind: 'place', view: 'courses', subject: 'Math' })
    expect(parse('/community/course/%E0%A4%A')).toEqual({ kind: 'course', id: '%E0%A4%A' })
    for (const other of ['/community/course', '/communityx', '/library', '/']) expect(parse(other)).toBeNull()
  })

  it('signed out, everything can be looked at, and adding asks for an account and then adds', () => {
    read.mode = 'real'
    const onNavigate = vi.fn()
    community(onNavigate, '/community/course/sample-boolean-circuits', false)
    fireEvent.click(within(screen.getByTestId('community-course-page')).getByTestId('community-add'))
    expect(onNavigate).toHaveBeenCalledWith('/get/course/sample-boolean-circuits')
  })

  it('Newest First puts the latest arrivals at the top, and courses with no day after them', () => {
    const courses = readCommunityCourses()
    const { shown } = arrangeCommunity({ courses, inLibrary: new Set(), choice: { subject: null, maker: null }, query: '', order: 'newest', onChoose: vi.fn() })
    expect(shown.slice(0, 3).map(item => item.course.id)).toEqual(NEW_ARRIVALS.map(item => item.id))
    expect(shown).toHaveLength(courses.length)
  })

  it('stands every course under its subject, and one with no subject, or one nobody knows, under Other', () => {
    const real = readCommunityCourses()
    const [first, second, ...rest] = real
    const about = (item: (typeof real)[number], subject: string | null) => ({ ...item, course: { ...item.course, subject } })
    const courses = [about(first!, null), about(second!, 'Beekeeping'), ...rest]
    const arrange = (subject: string | null) => arrangeCommunity({ courses, inLibrary: new Set(), choice: { subject, maker: null }, query: '', order: 'name', onChoose: vi.fn() })
    const { shelves, shown } = arrange(null)
    expect(shelves.at(-1)!.subject).toBe('Other')
    expect(shelves.at(-1)!.courses.map(item => item.course.id).sort()).toEqual([first!, second!].map(item => item.course.id).sort())
    expect(shelves.flatMap(shelf => shelf.courses)).toHaveLength(shown.length)
    expect(arrange('Other').shown).toHaveLength(2)
  })
})

describe('What is already added', () => {
  it('waits at the end of the list and of every shelf, greyed, with Featured still on its card', async () => {
    read.mode = 'real'
    const courses = readCommunityCourses()
    const added = new Set(['sample-boolean-circuits', 'sample-modular-clocks'])
    const { shown, shelves } = arrangeCommunity({ courses, inLibrary: added, choice: { subject: null, maker: null }, query: '', order: 'name', onChoose: vi.fn() })
    const last = (list: readonly { course: { id: string } }[]) => list.slice(list.length - list.filter(item => added.has(item.course.id)).length)
    expect(last(shown).map(item => item.course.id).sort()).toEqual([...added].sort())
    for (const shelf of shelves) expect(last(shelf.courses).every(item => added.has(item.course.id))).toBe(true)
    render(
      <CommunityHostProvider value={{ courses, inLibrary: added, go: vi.fn() } as never}>
        <CourseRows courses={shown} />
      </CommunityHostProvider>,
    )
    const tile = screen.getByTestId('community-course-sample-boolean-circuits')
    expect(tile.hasAttribute('data-added')).toBe(true)
    expect(within(tile).getByText('Added')).toBeTruthy()
    expect(within(tile).getByText('Featured')).toBeTruthy()
    expect(screen.getByTestId('community-course-sample-orbits-and-gravity').hasAttribute('data-added')).toBe(false)
    expect(within(screen.getByTestId('community-course-sample-orbits-and-gravity')).getByText('Featured')).toBeTruthy()
  })

  it('Discover hides already-added Featured, New and complete Bundles, while the Bundles tab still shows all bundles', () => {
    read.mode = 'real'
    const courses = readCommunityCourses()
    const allIds = new Set([
      ...FEATURED_IDS,
      ...NEW_ARRIVALS.map(item => item.id),
      ...COMMUNITY_BUNDLES.flatMap(bundle => bundle.courseIds),
    ])
    const Discover = COMMUNITY_TABS.discover
    const Bundles = COMMUNITY_TABS.bundles
    const host = { courses, inLibrary: allIds, go: vi.fn(), addCourse: { label: 'Add to Library', run: vi.fn() } } as never

    const { unmount } = render(
      <CommunityHostProvider value={host}>
        <Discover query="" onQuery={vi.fn()} choice={NO_CHOICE} onChoice={vi.fn()} />
      </CommunityHostProvider>,
    )
    expect(screen.queryByTestId('library-community-featured')).toBeNull()
    expect(screen.queryByTestId('community-discover-new')).toBeNull()
    expect(screen.queryByTestId('community-discover-bundles')).toBeNull()
    unmount()

    // Dedicated Bundles tab still shows every bundle with its Added state.
    render(
      <CommunityHostProvider value={host}>
        <Bundles query="" onQuery={vi.fn()} choice={NO_CHOICE} onChoice={vi.fn()} />
      </CommunityHostProvider>,
    )
    for (const bundle of COMMUNITY_BUNDLES) {
      expect(screen.getByText(bundle.name)).toBeTruthy()
    }
  })
})

describe('The top of Discover', () => {
  const discover = (inLibrary: ReadonlySet<string>, website = false) => {
    read.mode = 'real'
    const go = vi.fn()
    const host = { courses: readCommunityCourses(), inLibrary, go, addCourse: { label: 'Add to Library', run: vi.fn() }, start: website ? undefined : vi.fn() } as never
    const Discover = COMMUNITY_TABS.discover
    render(
      <CommunityHostProvider value={host}>
        <Discover query="" onQuery={vi.fn()} choice={NO_CHOICE} onChoice={vi.fn()} />
      </CommunityHostProvider>,
    )
    return go
  }

  it('puts forward Featured first, and what is not yours yet once those are added', () => {
    discover(new Set())
    expect(screen.getByTestId('library-community-featured')).toBeTruthy()
    expect(screen.queryByTestId('community-discover-next')).toBeNull()
    cleanup()
    discover(new Set(FEATURED_IDS))
    expect(screen.queryByTestId('library-community-featured')).toBeNull()
    const next = within(screen.getByTestId('community-discover-next'))
    expect(next.getAllByRole('button', { name: 'Add to Library' })).toHaveLength(2)
    for (const id of FEATURED_IDS) expect(next.queryByTestId(`community-next-${id}`)).toBeNull()
  })

  it('says so when every course is yours, and leads on to the Library', () => {
    const go = discover(new Set(readCommunityCourses().map(item => item.course.id)))
    expect(screen.queryByTestId('community-discover-next')).toBeNull()
    fireEvent.click(within(screen.getByTestId('community-complete')).getByTestId('community-complete-library'))
    expect(go).toHaveBeenCalledWith('/library')
  })
})

describe('Moving around Community', () => {
  it('a name opens that person\'s profile, drawn at once, with what they made', () => {
    read.mode = 'real'
    const onNavigate = vi.fn()
    const { unmount } = community(onNavigate)
    fireEvent.click(within(screen.getByTestId('community-featured-sample-boolean-circuits')).getByText('Syntax'))
    expect(onNavigate).toHaveBeenCalledWith('/community/by/Syntax')
    unmount()
    community(onNavigate, '/community/by/Syntax')
    const page = screen.getByTestId('community-maker-page')
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toContain('Syntax')
    expect(within(page).getByTestId('community-course-sample-boolean-circuits')).toBeTruthy()
  })

  it('made ready behind another page, leaves the page in front where it is', () => {
    read.mode = 'real'
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    Object.assign(window, { scrollY: 300 })
    render(
      <PageVisibilityProvider visible={false}>
        <CommunityPage path="/community" signedIn onNavigate={vi.fn()} onNotice={vi.fn()} />
      </PageVisibilityProvider>,
    )
    expect(scrollTo).not.toHaveBeenCalled()
    Object.assign(window, { scrollY: 0 })
    scrollTo.mockRestore()
  })

  it('opens a course at its top, and comes back to the list where it was left, with its search', async () => {
    read.mode = 'real'
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(((to: ScrollToOptions) => Object.assign(window, { scrollY: to.top })) as never)
    const at = (path: string, go = vi.fn()) => <CommunityPage path={path} signedIn onNavigate={go} onNotice={vi.fn()} />
    // The bar's marker stands 120 px down the page.
    const rect = Element.prototype.getBoundingClientRect
    const edge = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.classList.contains('cp-edge') ? ({ top: 120 - window.scrollY } as DOMRect) : rect.call(this)
    })
    const { rerender } = render(at('/community/courses'))
    fireEvent.change(screen.getByTestId('community-search'), { target: { value: 'clock' } })
    Object.assign(window, { scrollY: 640 })
    fireEvent.click(screen.getByTestId('community-course-sample-modular-clocks'))
    rerender(at('/community/course/sample-modular-clocks'))
    await screen.findByTestId('community-course-page')
    // Pressed, it opens at the top of its own content, with the bar still held at the top.
    expect(window.scrollY).toBe(120)
    rerender(at('/community/courses'))
    expect(((await screen.findByTestId('community-search')) as HTMLInputElement).value).toBe('clock')
    expect(window.scrollY).toBe(640)
    scrollTo.mockRestore()
    edge.mockRestore()
    Object.assign(window, { scrollY: 0 })
  })
})

describe('Postgres published courses in Community', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('loads published courses from GET /api/community and merges them without duplicating official courses', async () => {
    read.mode = 'real'
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://api.syntax1.one')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        courses: [
          {
            id: 'pub-harmonic-waves',
            name: 'Harmonic Waves',
            subject: 'Science',
            description: 'Build standing waves interactively.',
            colour: 'teal',
            picture: 'wave',
            lessons: 3,
            pages: 12,
            releaseNumber: 1,
            version: 4,
            publishedAt: Date.UTC(2026, 11, 20),
            maker: { id: 'user_ada', name: 'Ada Rivera', official: false },
          },
          {
            id: 'sample-boolean-circuits',
            name: 'Duplicate Built-in',
            subject: 'Computer Science',
            description: 'Should not duplicate built-in course.',
            colour: 'blue',
            picture: 'gate',
            lessons: 2,
            pages: 4,
            releaseNumber: 1,
            version: 1,
            publishedAt: Date.UTC(2026, 11, 19),
            maker: { id: 'syntax', name: 'Syntax', official: true },
          },
        ],
        subjects: ['Science', 'Computer Science'],
        total: 2,
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    community(vi.fn(), '/community/courses')
    expect(await screen.findByTestId('community-course-pub-harmonic-waves')).toBeTruthy()
    expect(screen.getByText('Harmonic Waves')).toBeTruthy()
    expect(screen.getAllByTestId('community-course-sample-boolean-circuits')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledWith('https://api.syntax1.one/api/community', expect.objectContaining({ signal: expect.any(AbortSignal) }))
  })

  it('falls back to built-in official courses and logs a warning when the server is unreachable', async () => {
    read.mode = 'real'
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://api.syntax1.one')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))

    community(vi.fn(), '/community/courses')
    expect(screen.getByTestId('community-course-sample-boolean-circuits')).toBeTruthy()
    await vi.waitFor(() => {
      const messages = warn.mock.calls.map(call => String(call[0]))
      expect(messages.some(line => line.includes('community.fetch_failed'))).toBe(true)
    })
    expect(screen.queryByTestId('community-failed')).toBeNull()
  })
})
