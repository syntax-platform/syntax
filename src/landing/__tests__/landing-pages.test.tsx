// The landing page and the changelog (plan/blueprints/landing.md), drawn in the DOM.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { CoursesPage } from '../courses/CoursesPage'
import { COURSES } from '../courses/courseList'
import { LandingPage } from '../home/LandingPage'
import { ChangelogPage } from '../changelog/ChangelogPage'
import { MakePage } from '../make/MakePage'
import { OpenSourcePage } from '../open-source/OpenSourcePage'
import { startLearningUrl } from '../shared/links'

const PULLS = [
  {
    number: 331,
    title: 'feat(sound): lesson tones for a right answer',
    html_url: 'https://github.com/syntax-platform/syntax/pull/331',
    merged_at: '2026-12-12T09:00:00Z',
  },
  {
    number: 330,
    title: 'fix(course): make the path easy to read and start',
    html_url: 'https://github.com/syntax-platform/syntax/pull/330',
    merged_at: '2026-12-12T08:00:00Z',
  },
  {
    number: 320,
    title: 'test(site): speed up vitest without dropping coverage',
    html_url: 'https://github.com/syntax-platform/syntax/pull/320',
    merged_at: '2026-12-12T07:00:00Z',
  },
  {
    number: 300,
    title: 'feat(server): add the course server',
    html_url: 'https://github.com/syntax-platform/syntax/pull/300',
    merged_at: '2026-12-10T10:00:00Z',
  },
  { number: 299, title: 'fix: never merged', html_url: 'https://github.com/syntax-platform/syntax/pull/299', merged_at: null },
]

function answer(body: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 403, json: () => Promise.resolve(body) } as Response)
}

function mockGitHub(fail = false) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input: RequestInfo | URL) => {
    const url = String(input)
    if (fail) return answer({ message: 'API rate limit exceeded' }, false)
    if (url.includes('/pulls')) return answer(url.includes('page=1') ? PULLS : [])
    if (url.includes('/orgs/'))
      return answer([
        { name: 'syntax', html_url: 'https://github.com/syntax-platform/syntax', stargazers_count: 12, description: 'The app' },
      ])
    return answer({ stargazers_count: 12 })
  })
}

beforeEach(() => {
  localStorage.clear()
  window.matchMedia =
    window.matchMedia ??
    ((query: string) =>
      ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the changelog page', () => {
  it('shows merged changes by day, newest first, with the hidden work folded away', async () => {
    mockGitHub()
    render(<ChangelogPage />)
    const days = await screen.findAllByRole('heading', { level: 2 })
    expect(days).toHaveLength(2)
    const firstDay = days[0]!.closest('li')!
    const links = within(firstDay)
      .getAllByRole('link')
      .map(a => a.textContent)
    expect(links.slice(0, 2)).toEqual(['Lesson tones for a right answer', 'Make the path easy to read and start'])
    expect(within(firstDay).getByText('Behind the scenes')).toBeTruthy()
    expect(screen.queryByText('Never merged')).toBeNull()
  })

  it('filters to one kind of change', async () => {
    mockGitHub()
    render(<ChangelogPage />)
    await screen.findByText('Lesson tones for a right answer')
    fireEvent.click(screen.getByRole('radio', { name: 'Fixed' }))
    expect(screen.queryByText('Lesson tones for a right answer')).toBeNull()
    expect(screen.getByText('Make the path easy to read and start')).toBeTruthy()
  })

  it('says when GitHub cannot be reached and links to the changes there', async () => {
    mockGitHub(true)
    render(<ChangelogPage />)
    await screen.findByText('GitHub could not be reached just now.')
    const link = screen.getByRole('link', { name: 'See them there' })
    expect(link.getAttribute('href')).toContain('github.com/syntax-platform/syntax/pulls')
  })

  it('shows an older copy, and says so, when GitHub says no', async () => {
    localStorage.setItem(
      'syntax.landing.github.v1.pulls.1',
      JSON.stringify({
        at: Date.now() - 60 * 60 * 1000,
        value: [{ number: 1, title: 'fix(home): kept', url: 'https://github.com/a/b/pull/1', mergedAt: '2026-12-01T00:00:00Z' }],
      }),
    )
    mockGitHub(true)
    render(<ChangelogPage />)
    await screen.findByText('Kept')
    expect(screen.getByText(/GitHub is busy/)).toBeTruthy()
  })
})

describe('the landing page', () => {
  it('leads with the headline, Start Learning, and a real question to try', async () => {
    mockGitHub()
    render(<LandingPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Learn math, science, data and code by doing it.' })).toBeTruthy()
    const start = screen.getAllByRole('link', { name: 'Start Learning' })
    for (const link of start) expect(link.getAttribute('href')).toBe('../#/welcome')
    expect(screen.getByRole('heading', { name: 'Try a question from a real lesson' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: 'Make a Course' })[0]!.getAttribute('href')).toBe('../make/')
  })

  it('shows real courses, each starting its own first lesson', () => {
    mockGitHub()
    render(<LandingPage />)
    const starts = screen.getAllByRole('link').filter(a => a.getAttribute('href')?.startsWith('../#/start/'))
    expect(starts.length).toBe(3)
    expect(starts[0]!.getAttribute('href')).toBe(`../#/start/${COURSES[0]!.id}`)
    expect(starts[0]!.getAttribute('aria-label')).toBe(`Start ${COURSES[0]!.name}`)
    expect(screen.getByRole('link', { name: `All ${COURSES.length} courses` }).getAttribute('href')).toBe('../courses/')
  })

  it('keeps GitHub as its mark alone, with the changelog on the right of the bar and Open Source in the footer only', async () => {
    mockGitHub()
    render(<LandingPage />)
    const github = screen.getAllByRole('link', { name: /Syntax on GitHub/ })[0]!
    expect(github.textContent).toBe('')
    expect(github.getAttribute('href')).toBe('https://github.com/syntax-platform/syntax')
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Syntax on GitHub, 12 stars' }).length).toBeGreaterThan(0))
    const changelog = screen.getAllByRole('link', { name: 'Changelog' })[0]!
    expect(changelog.closest('.lp-header-actions')).toBeTruthy()
    const open = screen.getAllByRole('link', { name: 'Open Source' })
    expect(open.length).toBeGreaterThan(0)
    for (const link of open) {
      expect(link.closest('header')).toBeNull()
      expect(link.closest('footer')).toBeTruthy()
      expect(link.getAttribute('href')).toBe('../open-source/')
    }
  })

  it('opens a planet’s own question when it is pressed', async () => {
    mockGitHub()
    render(<LandingPage />)
    const scroll = vi.fn()
    const target = document.getElementById('try')!
    target.scrollIntoView = scroll
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Science: try a question' }))
    })
    expect(scroll).toHaveBeenCalled()
    expect(screen.getByRole('tab', { name: /Science/ }).getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(screen.getByText('How far does a cyclist go')).toBeTruthy())
  })

  it('switches the question from the subject chips', async () => {
    mockGitHub()
    render(<LandingPage />)
    fireEvent.click(screen.getByRole('tab', { name: /Data/ }))
    await waitFor(() => expect(within(document.getElementById('try')!).getByText('Read a chart')).toBeTruthy())
  })

  it('makes the hero blue, and starts the paper plane’s loop when it is pointed at', () => {
    mockGitHub()
    const { container } = render(<LandingPage />)
    expect(document.getElementById('hero')!.classList.contains('lp-blue')).toBe(true)
    const plane = container.querySelector('.lp-plane')!
    expect(plane.getAttribute('aria-hidden')).toBe('true')
    fireEvent.pointerEnter(plane)
    expect(plane.hasAttribute('data-looping')).toBe(true)
  })

  it('uses no long dashes in anything it says', () => {
    mockGitHub()
    const { container } = render(<LandingPage />)
    expect(container.textContent).not.toMatch(/[–—]/)
  })
})

describe('the Make a Course page', () => {
  it('names every step, and each step button jumps to it', () => {
    mockGitHub()
    render(<MakePage />)
    const titles = ['Connect your AI', 'Ask for a course', 'Syntax checks it', 'Play your course']
    for (const title of titles) expect(screen.getAllByText(title).length).toBeGreaterThan(0)
    const third = screen.getByRole('button', { name: /Syntax checks it/ })
    fireEvent.click(third)
    expect(third.getAttribute('aria-current')).toBe('step')
  })

  it('sends Connect Your AI to Syntax Create, and never shows a prompt to copy', () => {
    mockGitHub()
    const { container } = render(<MakePage />)
    const connect = screen.getAllByRole('link', { name: /Connect Your AI/ })
    expect(connect.length).toBeGreaterThan(0)
    for (const link of connect) expect(link.getAttribute('href')).toBe('../#/create')
    expect(container.textContent).not.toMatch(/prompt|paste the reply/i)
  })

  it('uses no long dashes in anything it says', () => {
    mockGitHub()
    const { container } = render(<MakePage />)
    expect(container.textContent).not.toMatch(/[–—]/)
  })
})

describe('the Courses page', () => {
  it('lists every course with its lessons and a link that starts it', () => {
    mockGitHub()
    render(<CoursesPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Courses' })).toBeTruthy()
    for (const course of COURSES) {
      expect(screen.getByRole('heading', { name: course.name })).toBeTruthy()
      for (const lesson of course.lessons) expect(screen.getAllByText(lesson.name).length).toBeGreaterThan(0)
    }
    const hrefs = screen
      .getAllByRole('link')
      .map(a => a.getAttribute('href'))
      .filter(href => href?.startsWith('../#/start/'))
    expect(hrefs).toEqual(COURSES.map(c => `../#/start/${c.id}`))
  })

  it('uses no long dashes in anything it says', () => {
    mockGitHub()
    const { container } = render(<CoursesPage />)
    expect(container.textContent).not.toMatch(/[–—]/)
  })
})

describe('Start Learning', () => {
  it('sends a newcomer to the welcome steps and someone who has started straight into the app', () => {
    expect(startLearningUrl(localStorage)).toBe('../#/welcome')
    localStorage.setItem('syntax.site.prefs.v1', JSON.stringify({ onboarding: { status: 'done' } }))
    expect(startLearningUrl(localStorage)).toBe('../')
    localStorage.clear()
    localStorage.setItem('syntax.site.had-course.v1', '1')
    expect(startLearningUrl(localStorage)).toBe('../')
  })
})

describe('the Open Source page', () => {
  it('shows the newest changes and the code, read from GitHub', async () => {
    mockGitHub()
    render(<OpenSourcePage />)
    await screen.findByText('Lesson tones for a right answer')
    expect(await screen.findByText('The app')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'See every change' }).getAttribute('href')).toBe('../changelog/')
  })

  it('says when GitHub cannot be reached', async () => {
    mockGitHub(true)
    render(<OpenSourcePage />)
    expect((await screen.findAllByText(/GitHub could not be reached just now/)).length).toBeGreaterThan(0)
  })

  it('uses no long dashes in anything it says', () => {
    mockGitHub()
    const { container } = render(<OpenSourcePage />)
    expect(container.textContent).not.toMatch(/[–—]/)
  })
})
