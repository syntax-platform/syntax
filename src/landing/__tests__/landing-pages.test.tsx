// The landing page and the changelog (plan/blueprints/landing.md), drawn in the DOM.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AboutPage } from '../about/AboutPage'
import { ChangelogPage } from '../changelog/ChangelogPage'

const PULLS = [
  { number: 331, title: 'feat(sound): lesson tones for a right answer', html_url: 'https://github.com/syntax-platform/syntax/pull/331', merged_at: '2026-12-12T09:00:00Z' },
  { number: 330, title: 'fix(course): make the path easy to read and start', html_url: 'https://github.com/syntax-platform/syntax/pull/330', merged_at: '2026-12-12T08:00:00Z' },
  { number: 320, title: 'test(site): speed up vitest without dropping coverage', html_url: 'https://github.com/syntax-platform/syntax/pull/320', merged_at: '2026-12-12T07:00:00Z' },
  { number: 300, title: 'feat(server): add the course server', html_url: 'https://github.com/syntax-platform/syntax/pull/300', merged_at: '2026-12-10T10:00:00Z' },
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
    if (url.includes('/orgs/')) return answer([{ name: 'syntax', html_url: 'https://github.com/syntax-platform/syntax', stargazers_count: 12, description: 'The app' }])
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
    const links = within(firstDay).getAllByRole('link').map(a => a.textContent)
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
      JSON.stringify({ at: Date.now() - 60 * 60 * 1000, value: [{ number: 1, title: 'fix(home): kept', url: 'https://github.com/a/b/pull/1', mergedAt: '2026-12-01T00:00:00Z' }] }),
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
    render(<AboutPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Learn maths and code by doing it.' })).toBeTruthy()
    const start = screen.getAllByRole('link', { name: 'Start Learning' })
    expect(start[0]!.getAttribute('href')).toBe('../')
    expect(screen.getByRole('heading', { name: /Try one right here/ })).toBeTruthy()
    await screen.findByText('Lesson tones for a right answer')
  })

  it('opens a planet’s own question when it is pressed', async () => {
    mockGitHub()
    render(<AboutPage />)
    const scroll = vi.fn()
    const target = document.getElementById('try')!
    target.scrollIntoView = scroll
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Physics: try a question' }))
    })
    expect(scroll).toHaveBeenCalled()
    expect(screen.getByRole('tab', { name: /Physics/ }).getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(screen.getByText('How far does a cyclist go')).toBeTruthy())
  })

  it('switches the question from the subject chips', async () => {
    mockGitHub()
    render(<AboutPage />)
    fireEvent.click(screen.getByRole('tab', { name: /Data/ }))
    await waitFor(() => expect(screen.getByText('Read a chart')).toBeTruthy())
  })

  it('names every step of making a course', () => {
    mockGitHub()
    render(<AboutPage />)
    for (const title of ['Say what you want to learn.', 'Paste it into the AI you already use.', 'Paste its answer back.', 'Your course is ready.']) {
      expect(screen.getByText(title)).toBeTruthy()
    }
  })

  it('uses no long dashes in anything it says', () => {
    mockGitHub()
    const { container } = render(<AboutPage />)
    expect(container.textContent).not.toMatch(/[–—]/)
  })
})
