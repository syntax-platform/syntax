import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { resetAccountStoreForTest } from '../account'
import { CreateSpace, CreateSpaceBody } from '../create/space/CreateSpace'
import { PageWordsEditor } from '../create/PageWordsEditor'
import { CourseDetailView } from '../create/space/CourseDetailView'
import { listMadeCourses, readMadeCourseDoc } from '../create/space/createClient'
import { resetDevCreateMemory, setDevCreatePreset } from '../core/dev/devCreatePresets'
import { MadeCoursesIsland } from '../profile/MadeCoursesIsland'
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
  vi.restoreAllMocks()
})

describe('Create once connected', () => {
  it('lights up a page the AI just changed, softly, and nothing when the course first opens', async () => {
    setDevCreatePreset('connected-quiet')
    const listed = await listMadeCourses()
    if (!listed.ok) throw new Error(listed.say)
    const course = listed.value[0]!
    const read = await readMadeCourseDoc(course)
    if (!read.ok) throw new Error(read.say)
    const doc = read.value
    const props = { course, startPublishOpen: false, onBack() {}, onOpen() {}, onEditWords() {}, onUpdated() {}, onRemove() {}, onViewProfile() {} }
    const { rerender, container } = render(wrap(<CourseDetailView {...props} doc={doc} />))
    expect(container.querySelectorAll('[data-fresh]').length).toBe(0)
    const [lesson, ...rest] = doc.lessons
    const [page, ...others] = lesson!.pages
    const changed = { ...doc, lessons: [{ ...lesson!, pages: [{ ...page!, task: 'A new question' }, ...others] }, ...rest] }
    rerender(wrap(<CourseDetailView {...props} doc={changed} />))
    expect(container.querySelectorAll('[data-fresh]').length).toBe(1)
  })

  it('opens on Your Courses saying only that Claude is connected, and hides MCP address until Show Address is pressed', async () => {
    setDevCreatePreset('connected-quiet')
    render(wrap(<CreateSpace request={{ from: 'top-bar', start: 'make' }} />))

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
    render(wrap(<CreateSpace request={{ from: 'top-bar', start: 'make' }} />))

    const cards = await screen.findAllByTestId(/^space-course-card-/)
    // Open the second course (starts as Only You).
    fireEvent.click(cards[1]!)
    await screen.findByTestId('space-course-detail')
    expect(screen.getByTestId('space-course-state').textContent).toContain('Only You')

    // Publish names the account profile and changes state to Published.
    fireEvent.click(screen.getByTestId('space-course-publish'))
    const publishDialog = await screen.findByTestId('space-publish-dialog')
    expect(publishDialog.textContent).toContain("Ada's profile")
    fireEvent.click(screen.getByTestId('space-publish-confirm'))
    await screen.findByTestId('space-publish-view-profile')
    fireEvent.click(within(publishDialog).getByRole('button', { name: 'Done' }))
    expect(screen.getByTestId('space-course-state').textContent).toContain('Published')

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
    await vi.waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Renamed Course Title'), { timeout: 10_000 })

    // Remove shows Undo and Undo puts it back (via the More options menu).
    fireEvent.click(screen.getByTestId('space-course-more'))
    fireEvent.click(await screen.findByTestId('space-course-remove'))
    const removeDialog = await screen.findByTestId('space-remove-dialog')
    fireEvent.click(within(removeDialog).getByRole('button', { name: 'Remove' }))
    const undoBar = await screen.findByTestId('create-remove-undo')
    expect(undoBar.textContent).toContain('Renamed Course Title')
    await act(async () => {
      fireEvent.click(screen.getByTestId('create-undo-remove-btn'))
    })
    await vi.waitFor(() => expect(screen.getByText('Renamed Course Title')).toBeTruthy(), { timeout: 10_000 })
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
    render(wrap(<CreateSpaceBody phone={false} embedded initialCourseId="dev-made-sample-charts-that-tell-truth" autoOpenPublish />))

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
})
