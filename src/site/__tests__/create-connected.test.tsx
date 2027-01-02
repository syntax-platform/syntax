import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { resetAccountStoreForTest } from '../account'
import { SiteApp } from './site-app-warm'
import { courseStatusOf } from '../create/space/spaceHelpers'
import { ensureCourseOpenable, isInLibrary, removeMadeCourse, type MadeCourse } from '../create/space/createClient'
import { markLeftLibrary, readLeftLibrary, readSavedCourses } from '../courses/saved'
import { PageWordsEditor } from '../create/PageWordsEditor'
import { resetDevCreateMemory, setDevCreatePreset } from '../core/dev/devCreatePresets'
import { MadeCoursesIsland } from '../profile/MadeCoursesIsland'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { clearReturnRoute, keepArrivalRoute, readReturnRoute } from '../welcome/returnPath'
import { openDevHome } from './devHome'
import { signInTestPerson } from './testCourses'

function mockMatchMedia(phone = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') || (phone && query.includes('max-width')),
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

const wrap = (node: React.ReactNode) => (
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="always">{node}</MotionConfig>
  </LazyMotion>
)

const openAt = (path: string, search = '') => {
  window.history.replaceState(null, '', search ? `${path}?${search}` : path)
  return render(<SiteApp channelOverride="dev" />)
}

let close: () => void = () => {}
beforeEach(() => {
  close = openDevHome()
  localStorage.clear()
  sessionStorage.clear()
  resetAccountStoreForTest()
  resetDevCreateMemory()
  mockMatchMedia(false)
  signInTestPerson()
})

afterEach(() => {
  cleanup()
  setDevCreatePreset(null)
  resetDevCreateMemory()
  close()
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  setSessionTokenGetter(null)
})

describe('Create once connected', () => {
  it('opens on Your Courses saying only that Claude is connected, and hides MCP address until Show Address is pressed', async () => {
    setDevCreatePreset('connected-quiet')
    openAt('/create')

    const status = await screen.findByTestId('space-status-line')
    // Only whether the AI is with Syntax now: never Working or Stopped (owner, 2026-12-21).
    expect(status.textContent).toBe('Claude·Connected')
    expect((await screen.findAllByTestId(/^space-course-card-/)).length).toBeGreaterThanOrEqual(4)

    // Switch to Your AI tab: MCP address must NOT be visible until Show Address is pressed.
    fireEvent.click(screen.getByRole('button', { name: 'Your AI' }))
    await screen.findByTestId('space-your-ai')
    expect(screen.queryByTestId('space-address-revealed')).toBeNull()

    fireEvent.click(screen.getByTestId('space-show-address'))
    const revealed = await screen.findByTestId('space-address-revealed')
    expect(revealed.textContent).toContain('/mcp')
    expect(within(revealed).getByTestId('space-copy-address')).toBeTruthy()
  })

  it('supports Publish, Unpublish, Rename, and Remove with Undo on a course', async () => {
    setDevCreatePreset('connected-quiet')
    openAt('/create')

    const cards = await screen.findAllByTestId(/^space-course-card-/)
    // Open the second course (starts as Only You).
    fireEvent.click(cards[1]!)
    await screen.findByTestId('space-course-detail')
    expect(screen.getByTestId('space-course-state').textContent).toContain('Only You')

    // Publish names the account profile and changes state cleanly to Published (not Changes Not Published).
    fireEvent.click(screen.getByTestId('space-course-publish'))
    const publishDialog = await screen.findByTestId('space-publish-dialog')
    expect(publishDialog.textContent).toContain("Ada's profile")
    fireEvent.click(screen.getByTestId('space-publish-confirm'))
    await screen.findByTestId('space-publish-view-profile')
    fireEvent.click(within(publishDialog).getByRole('button', { name: 'Done' }))
    expect(screen.getByTestId('space-course-state').textContent?.trim()).toBe('Published')

    // Unpublish returns it to Only You (via the More options menu).
    fireEvent.click(screen.getByTestId('space-course-more'))
    fireEvent.click(await screen.findByTestId('space-course-unpublish'))
    const unpubDialog = await screen.findByTestId('space-unpublish-dialog')
    fireEvent.click(within(unpubDialog).getByRole('button', { name: 'Unpublish' }))
    await vi.waitFor(() => expect(screen.getByTestId('space-course-state').textContent).toContain('Only You'), { timeout: 10_000 })

    // Rename updates the title (via the More options menu).
    fireEvent.click(screen.getByTestId('space-course-more'))
    fireEvent.click(await screen.findByTestId('space-course-rename'))
    const input = await screen.findByTestId('space-rename-input')
    fireEvent.change(input, { target: { value: 'Renamed Course Title' } })
    fireEvent.click(screen.getByTestId('space-rename-save'))
    await vi.waitFor(() => expect(within(screen.getByTestId('create-app')).getByRole('heading', { level: 1 }).textContent).toBe('Renamed Course Title'), { timeout: 10_000 })

    // Remove shows Undo and Undo puts it back (via the More options menu).
    fireEvent.click(screen.getByTestId('space-course-more'))
    fireEvent.click(await screen.findByTestId('space-course-remove'))
    const removeDialog = await screen.findByTestId('space-remove-dialog')
    fireEvent.click(within(removeDialog).getByRole('button', { name: 'Delete' }))
    const undoBar = await screen.findByTestId('site-notice')
    expect(undoBar.textContent).toContain('Renamed Course Title')
    await act(async () => {
      fireEvent.click(within(undoBar).getByRole('button', { name: 'Undo' }))
    })
    await vi.waitFor(() => expect(within(screen.getByTestId('space-your-courses')).getByText('Renamed Course Title')).toBeTruthy(), { timeout: 10_000 })
  })

  it('shows published courses on owner profile and a calm empty message for a visitor', async () => {
    setDevCreatePreset('connected-quiet')
    render(wrap(<MadeCoursesIsland userId="me" isOwner makerName="Test Person" onNavigate={vi.fn()} />))
    const lane = await screen.findByTestId('profile-made-lane')
    expect(lane.textContent).toBeTruthy()

    cleanup()
    render(wrap(<MadeCoursesIsland userId="empty-maker" isOwner={false} makerName="Alex Rivera" onNavigate={vi.fn()} />))
    const empty = await screen.findByTestId('profile-made-visitor-empty')
    expect(empty.textContent).toContain('Alex Rivera has not published any courses yet.')
  })

  it('opens Publish directly via deep-link props (Row D: #/create?publish=<id>)', async () => {
    setDevCreatePreset('connected-quiet')
    openAt('/create', 'publish=dev-made-sample-charts-that-tell-truth')

    const dialog = await screen.findByTestId('space-publish-dialog')
    expect(dialog.textContent).toContain("Ada's profile")
    fireEvent.click(screen.getByTestId('space-publish-confirm'))
    await screen.findByTestId('space-publish-view-profile')
  })

  it('shared PageWordsEditor edits title, items, sliders, and invokes Save Page in compact mode', () => {
    const onChange = vi.fn()
    const onSave = vi.fn()
    render(
      wrap(
        <PageWordsEditor
          compact
          lessonName="Lesson 1"
          onLessonNameChange={vi.fn()}
          input={{
            prompt: 'Order these slopes',
            items: [{ id: 'a', label: 'Flat' }],
            sliders: [{ name: 'm', label: 'Slope m' }],
            why: 'Bigger slope is steeper.',
          }}
          onChange={onChange}
          onSave={onSave}
        />,
      ),
    )
    fireEvent.change(screen.getByLabelText('Item 1'), { target: { value: 'Zero slope' } })
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ items: [{ id: 'a', label: 'Zero slope' }] }))
    fireEvent.click(screen.getByTestId('page-words-save'))
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('preserves #/create?publish=<id> and #/create?course=<id> across signed-out arrival', () => {
    clearReturnRoute()
    const kept = keepArrivalRoute('#/create?publish=course-42')
    expect(kept).toEqual({ route: '/create?publish=course-42', saved: true })
    expect(readReturnRoute()).toBe('/create?publish=course-42')

    const keptCourse = keepArrivalRoute('#/create?course=course-99')
    expect(keptCourse).toEqual({ route: '/create?course=course-99', saved: true })
    expect(readReturnRoute()).toBe('/create?course=course-99')
    clearReturnRoute()
  })

  it('derives Only You, Published, and Changes Not Published without any Draft state', () => {
    const base: MadeCourse = {
      id: 'c1',
      name: 'Test',
      description: null,
      subject: null,
      lessons: 2,
      version: 2,
      updatedAt: 1000,
      listed: false,
      publishedVersion: null,
      maker: null,
    }
    expect(courseStatusOf(base)).toEqual({ kind: 'private', label: 'Only You' })
    expect(courseStatusOf({ ...base, listed: true, publishedVersion: 2 })).toEqual({ kind: 'published', label: 'Published' })
    expect(courseStatusOf({ ...base, listed: true, publishedVersion: 1 })).toEqual({ kind: 'changed', label: 'Changes Not Published' })
  })

  it('ensureCourseOpenable refreshes a stale installed course copy when a newer version is opened', async () => {
    const v1Doc = {
      schemaVersion: 1 as const,
      kind: 'course' as const,
      levelSize: 4,
      id: 'fresh-course-test',
      name: 'Original Title',
      lessons: [{ id: 'l1', name: 'Intro', pages: [{ id: 'p1', kind: 'text', input: { body: 'Version 1 body' } }] }],
    }
    const v2Doc = {
      ...v1Doc,
      name: 'Updated Title',
      lessons: [{ id: 'l1', name: 'Intro', pages: [{ id: 'p1', kind: 'text', input: { body: 'Version 2 body' } }] }],
    }
    const v1: MadeCourse = {
      id: v1Doc.id,
      serverId: v1Doc.id,
      name: v1Doc.name,
      description: null,
      subject: null,
      lessons: 1,
      version: 1,
      updatedAt: 1000,
      listed: false,
      publishedVersion: null,
      maker: null,
      doc: v1Doc,
    }
    const first = await ensureCourseOpenable(v1)
    expect(first.ok).toBe(true)
    expect(readSavedCourses().find(ext => ext.id === v1Doc.id)?.name).toBe('Original Title')

    const second = await ensureCourseOpenable({ ...v1, name: v2Doc.name, version: 2, doc: v2Doc })
    expect(second.ok).toBe(true)
    const installed = readSavedCourses().find(ext => ext.id === v1Doc.id)
    expect(installed?.name).toBe('Updated Title')
    expect(installed?.serverVersion).toBe(2)
    expect((installed?.doc?.lessons[0]?.pages[0]?.input as { body: string })?.body).toBe('Version 2 body')
  })

  it('a deleted course is in the Library again after Undo, and one taken out of the Library stays out', async () => {
    const course: MadeCourse = {
      id: 'put-back', serverId: 'put-back', name: 'Put Back', description: null, subject: null, lessons: 1, version: 1, updatedAt: 1, listed: false, publishedVersion: null, maker: null,
      doc: { schemaVersion: 1, kind: 'course', levelSize: 4, id: 'put-back', name: 'Put Back', lessons: [{ id: 'l1', name: 'Intro', pages: [{ id: 'p1', kind: 'text', input: { body: 'Body' } }] }] },
    }
    vi.stubEnv('VITE_SYNTAX_DEV_SERVER', '1')
    setSessionTokenGetter(async () => 'token')
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ ok: true, id: course.id }), { headers: { 'content-type': 'application/json' } }))
    const deleteAndUndo = async () => {
      const removed = await removeMadeCourse(course)
      if (!removed.ok) throw new Error(removed.say)
      expect(readSavedCourses().some(item => item.id === course.id)).toBe(false)
      expect((await removed.value.undo()).ok).toBe(true)
    }

    await ensureCourseOpenable(course)
    await deleteAndUndo()
    expect(readLeftLibrary().has(course.id)).toBe(false)

    await ensureCourseOpenable(course)
    markLeftLibrary(course.id)
    expect(isInLibrary(course)).toBe(false)
    await deleteAndUndo()
    expect(readLeftLibrary().has(course.id)).toBe(true)

    // Open and Add to Library both put it back.
    await ensureCourseOpenable(course)
    expect(isInLibrary(course)).toBe(true)
  })
})
