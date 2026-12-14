import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  getSiteCourses,
  installSiteExtension,
  readInstalledExtensions,
  resetSiteExtensionsForTest,
  setSamplesEnabledForTest,
} from '../courses'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { SiteApp } from './site-app-warm'
import { resetHasEverHadCourseForTest } from '../welcome/welcomeRule'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
          ? Boolean(overrides?.phone)
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(overrides?.reducedMotion)
            : false,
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
  sessionStorage.clear()
  resetHasEverHadCourseForTest()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  setSamplesEnabledForTest(null)
  vi.restoreAllMocks()
})

describe('3D reworks: Settings, Add, and Course page tools', () => {
  it('Settings uses Thick tabs, 3D color mode tiles, 3D choice grids, and 3D Key actions', () => {
    const loc = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    const page = screen.getByTestId('page-settings')
    expect(page.querySelectorAll('.sx-island')).toHaveLength(4)

    const modeGroup = screen.getByTestId('settings-color-mode')
    const modeButtons = within(modeGroup).getAllByRole('button')
    expect(modeButtons).toHaveLength(3)
    for (const button of modeButtons) {
      expect(button.classList.contains('sx-key-choice')).toBe(true)
      expect(button.dataset.layout).toBe('tile')
    }

    const shapeButtons = within(screen.getByTestId('settings-sema-shape')).getAllByRole('button')
    expect(shapeButtons).toHaveLength(10)
    expect(shapeButtons.every(b => b.classList.contains('sx-key-choice'))).toBe(true)

    expect(screen.getByTestId('settings-sema-expression').classList.contains('sx-key-select')).toBe(true)
    expect(screen.getByTestId('settings-see-welcome').classList.contains('sx-key')).toBe(true)
    expect(screen.getByTestId('settings-reset-all').classList.contains('sx-key')).toBe(true)
  })

  it('Add uses Home-style raised 3D PressFace tiles and 3D Key import triggers', () => {
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    expect(screen.getByTestId('add-from-file-trigger').classList.contains('sx-key')).toBe(true)
    expect(screen.getByTestId('add-from-link-trigger').classList.contains('sx-key')).toBe(true)

    const courseTile = screen.getByTestId('add-card-sample-charts-that-tell-truth')
    expect(courseTile.classList.contains('sx-press')).toBe(true)
    expect(courseTile.querySelector('.sx-press-face')).toBeTruthy()
    expect(courseTile.querySelector('.sx-press-name-words')?.textContent).toBe('Charts That Fool You')

    const toolTile = screen.getByTestId('add-card-sample-pen-studio')
    expect(toolTile.classList.contains('sx-press')).toBe(true)
    expect(toolTile.getAttribute('role')).toBe('button')
  })

  it('Course page renders a 3D More key tool, 3D menu actions, and Turn Off / Turn On controls for installed courses', () => {
    installSiteExtension({
      id: 'local-circuits',
      kind: 'course',
      name: 'Local Circuits',
      subject: 'Computing',
      author: 'Syntax',
      quietLine: 'Wires and gates.',
      lessons: [
        { id: 'l1', name: 'First Wire' },
        { id: 'l2', name: 'Second Wire' },
      ],
    })
    const { courses } = getSiteCourses({ samples: false })
    const course = courses.find(item => item.id === 'local-circuits')!
    const onNotice = vi.fn()
    render(
      <CourseRemakePage
        courseId={course.id}
        lessonId={null}
        course={{
          ...course,
          progress: { ...course.progress, completedLessonIds: ['l1'], lastOpenedLessonId: 'l2' },
        }}
        onNotice={onNotice}
        onNavigate={vi.fn()}
      />,
    )

    const more = screen.getByTestId('course-more')
    expect(more.classList.contains('sx-key-tool')).toBe(true)
    expect(screen.getByTestId('course-jump-current').classList.contains('sx-key')).toBe(true)

    fireEvent.click(more)
    const menu = screen.getByTestId('course-more-menu')
    expect(menu.classList.contains('sx-cp-more-menu')).toBe(true)
    expect(within(menu).getByTestId('course-menu-jump-current')).toBeTruthy()

    fireEvent.click(within(menu).getByTestId('course-menu-toggle-enabled'))
    expect(onNotice).toHaveBeenCalledWith('Local Circuits is off')
    expect(readInstalledExtensions().find(r => r.id === course.id)?.enabled).toBe(false)
  })
})
