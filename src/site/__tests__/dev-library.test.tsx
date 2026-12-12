import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { memoryLocation } from 'wouter/memory-location'
import { SHELF_EIGHT } from '../courseCard/fixtures'
import { LibraryShelf } from '../courseCard/LibraryShelf'
import { SCENES } from '../courseCard/scenes'
import { pixelScale } from '../courseCard/scale'
import {
  courseStatus,
  emptyShelf,
  pickContinue,
  quietLine,
  shelfView,
  type ShelfCourse,
} from '../courseCard/shelf'
import { parseSiteRoute } from '../frame/routeState'
import { SiteApp } from '../SiteApp'

describe('pixel course scenes', () => {
  it('keeps eight different pictures, each with a full set of drawn frames', () => {
    expect(SCENES).toHaveLength(8)
    const ids = new Set(SCENES.map(scene => scene.id))
    expect(ids.size).toBe(8)
    const grounds = SCENES.map(scene => scene.palette[0])
    expect(new Set(grounds).size).toBe(8)

    for (const scene of SCENES) {
      expect(scene.palette.length).toBeGreaterThanOrEqual(12)
      expect(scene.palette.length).toBeLessThanOrEqual(16)
      expect(scene.frames.length).toBeGreaterThanOrEqual(8)
      expect(scene.frames.length).toBeLessThanOrEqual(16)
      const rest = scene.frames[scene.rest[0] ?? 0]
      const later = scene.frames[Math.min(3, scene.frames.length - 1)]
      expect(rest).toBeTruthy()
      expect(later).toBeTruthy()
      expect(rest).not.toEqual(later)
      for (const frame of scene.frames) {
        expect(frame.length).toBe(96 * 72)
        for (let i = 0; i < frame.length; i += 97) {
          expect(frame[i]).toBeLessThan(scene.palette.length)
        }
      }
    }
  })

  it('scales by whole pixels, showing more of a large box and cropping a small one', () => {
    expect(pixelScale(320, 240)).toBe(3)
    expect(pixelScale(160, 120)).toBe(2)
    expect(pixelScale(80, 60)).toBe(1)
    expect(pixelScale(288, 216)).toBe(3)
    expect(pixelScale(0, 0)).toBe(1)
  })
})

describe('shelf choice', () => {
  it('names the continue course and keeps progress words exact', () => {
    const featured = pickContinue(SHELF_EIGHT, 'all', '')
    expect(featured?.name).toBe('Springs and Pendulums')
    expect(featured?.nextLesson).toBe('Damping smoothly')
    expect(quietLine(featured!)).toBe('2 of 5 lessons')

    const finished = SHELF_EIGHT.find(course => course.name === 'Forces and Balance')!
    const fresh = SHELF_EIGHT.find(course => course.name === 'Fair Games')!
    expect(quietLine(finished)).toBe('Finished')
    expect(quietLine(fresh)).toBe('Not Started')
    expect(courseStatus(finished)).toBe('finished')
    expect(courseStatus(fresh)).toBe('not-started')
  })

  it('hides the continue course from the grid and filters the rest', () => {
    const all = shelfView(SHELF_EIGHT, 'all', '')
    expect(all.grid.map(course => course.id)).not.toContain(all.featured?.id)
    expect(all.grid).toHaveLength(7)

    const done = shelfView(SHELF_EIGHT, 'finished', '')
    expect(done.featured).toBeNull()
    expect(done.grid.map(course => course.name).sort()).toEqual([
      'Forces and Balance',
      'Recursion and Branching Trees',
    ])

    const found = shelfView(SHELF_EIGHT, 'all', 'knight')
    expect(found.grid).toHaveLength(0)
    expect(found.featured).toBeNull()
    expect(emptyShelf(found, 'all', SHELF_EIGHT.length)).toBe('search')
  })

  it('shows nothing at the top when no course is underway', () => {
    const idle: ShelfCourse[] = SHELF_EIGHT.map(course => ({
      ...course,
      completedLessons: 0,
      lastOpenedAt: null,
    }))
    expect(pickContinue(idle, 'all', '')).toBeNull()
  })
})

function ShelfHarness({ courses = SHELF_EIGHT }: { courses?: readonly ShelfCourse[] }) {
  const [path, setPath] = useState('')
  return (
    <div>
      <LibraryShelf courses={courses} onOpen={course => setPath(`/course/${course.id}`)} onNavigate={setPath} />
      <div data-testid="gone">{path}</div>
    </div>
  )
}

describe('Library shelf', () => {
  it('offers continue, then the other courses, and opens on click', () => {
    render(<ShelfHarness />)
    expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy()
    expect(screen.getByTestId('shelf-continue-button').textContent).toBe('Continue')
    expect(screen.getByTestId('shelf-continue').textContent).toContain('Damping smoothly')
    expect(screen.queryByTestId('shelf-card-sample-springs-and-pendulums')).toBeNull()
    expect(screen.getByTestId('shelf-card-sample-fair-games').textContent).toContain('Not Started')
    expect(screen.getByTestId('shelf-card-sample-forces-and-balance').textContent).toContain('Finished')
    expect(screen.getByTestId('shelf-card-sample-patterns-in-sound').textContent).toContain('2 of 6 lessons')

    const started = screen.getByTestId('shelf-card-sample-patterns-in-sound')
    expect(started.querySelector('.sx-cc-progress.is-on')).toBeTruthy()
    const fresh = screen.getByTestId('shelf-card-sample-fair-games')
    expect(fresh.querySelector('.sx-cc-progress.is-on')).toBeNull()

    fireEvent.click(screen.getByTestId('shelf-card-sample-fair-games'))
    expect(screen.getByTestId('gone').textContent).toBe('/course/sample-fair-games')
  })

  it('filters to finished courses and says so when a search misses', () => {
    render(<ShelfHarness />)
    fireEvent.click(screen.getByRole('button', { name: 'Finished' }))
    expect(screen.queryByTestId('shelf-continue')).toBeNull()
    expect(screen.getByTestId('shelf-card-sample-forces-and-balance')).toBeTruthy()
    expect(screen.queryByTestId('shelf-card-sample-fair-games')).toBeNull()

    fireEvent.change(screen.getByTestId('shelf-search'), { target: { value: 'zebra weaving' } })
    expect(screen.getByTestId('shelf-empty').textContent).toContain(
      'No course on zebra weaving yet. Make one with the AI you already use.',
    )
    fireEvent.click(screen.getByTestId('shelf-make'))
    expect(screen.getByTestId('gone').textContent).toBe('/create?topic=zebra%20weaving')
  })

  it('turns tilt off when motion is reduced', () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
        onchange: null,
      }) as MediaQueryList) as typeof window.matchMedia

    try {
      render(<ShelfHarness />)
      expect(screen.getByTestId('shelf-card-sample-fair-games').getAttribute('data-tilt')).toBe('off')
      const picture = document.querySelector('[data-scene="guitar"]')
      expect(picture?.getAttribute('data-playing')).toBe('false')
    } finally {
      window.matchMedia = original
    }
  })
})

describe('Dev library route', () => {
  it('is a dev page and stays missing when dev routes are off', () => {
    const open = parseSiteRoute('/dev/library', undefined, true)
    expect(open.screenTitle).toBe('Library')
    expect(open.isNotHere).toBe(false)
    expect(open.pageKey).toBe('dev-library')
    expect(parseSiteRoute('/dev/library', undefined, false).isNotHere).toBe(true)
  })

  it('renders the shelf on the dev channel', async () => {
    const { hook } = memoryLocation({ path: '/dev/library' })
    render(<SiteApp routerHook={hook} channelOverride="dev" samplesOverride={true} />)
    expect(await screen.findByTestId('page-dev-library')).toBeTruthy()
    expect(screen.getByTestId('shelf-continue')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /lessons|Not Started|Finished/ }).length).toBeGreaterThan(3)
  })
})

describe('shelf harness stays quiet', () => {
  it('does not call navigate while typing a match', () => {
    const onNavigate = vi.fn()
    render(<LibraryShelf courses={SHELF_EIGHT} onOpen={vi.fn()} onNavigate={onNavigate} />)
    fireEvent.change(screen.getByTestId('shelf-search'), { target: { value: 'Fair' } })
    expect(screen.getByTestId('shelf-card-sample-fair-games')).toBeTruthy()
    expect(screen.queryByTestId('shelf-card-sample-forces-and-balance')).toBeNull()
    expect(onNavigate).not.toHaveBeenCalled()
  })
})
