import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CanvasLayer, CANVAS_READY_TIMEOUT_MS } from '../canvas/CanvasLayer'
import { readCanvasMessage } from '../canvas/canvasLink'
import { closeCanvas, openCanvas } from '../canvas/canvasState'
import { getSiteCourses, resetSiteExtensionsForTest } from '../courses'

const CANVAS = 'http://canvas.test'

function renderLayer() {
  return render(
    <LazyMotion features={domAnimation}>
      <CanvasLayer />
    </LazyMotion>,
  )
}

function fromCanvas(data: unknown, origin = CANVAS) {
  const frame = screen.getByTestId('canvas-frame') as HTMLIFrameElement
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source: frame.contentWindow }))
  })
}

describe('the Syntax Canvas layer', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })
  afterEach(() => {
    act(() => closeCanvas())
    cleanup()
    vi.unstubAllEnvs()
    vi.useRealTimers()
  })

  it('hears only checked messages from Canvas’s own origin', () => {
    expect(readCanvasMessage({ origin: CANVAS, data: { type: 'canvas.ready', protocol: 1 } }, CANVAS).ok).toBe(true)
    expect(readCanvasMessage({ origin: 'http://evil.test', data: { type: 'canvas.back' } }, CANVAS)).toEqual({
      ok: false,
      reason: 'from another origin (http://evil.test)',
    })
    expect(readCanvasMessage({ origin: CANVAS, data: { type: 'course.delete' } }, CANVAS)).toEqual({
      ok: false,
      reason: 'not a message Syntax knows (course.delete)',
    })
  })

  it('says plainly when this build has no Canvas, and the back arrow closes it', async () => {
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', '')
    renderLayer()
    act(() => openCanvas())
    expect(screen.getByTestId('canvas-cover').textContent).toContain("Syntax Canvas isn't set up here yet")
    fireEvent.click(screen.getByTestId('canvas-back'))
    await waitFor(() => expect(screen.queryByTestId('canvas-layer')).toBeNull())
  })

  it('shows Loading Syntax Canvas until Canvas is ready, then the frame', async () => {
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    renderLayer()
    act(() => openCanvas())
    expect(screen.getByTestId('canvas-cover').textContent).toContain('Loading Syntax Canvas')
    fromCanvas({ type: 'canvas.ready', protocol: 1 })
    expect(screen.queryByTestId('canvas-cover')).toBeNull()
    expect(screen.getByTestId('canvas-frame').getAttribute('data-phase')).toBe('ready')
    fromCanvas({ type: 'canvas.back' })
    await waitFor(() => expect(screen.queryByTestId('canvas-layer')).toBeNull())
  })

  it('offers Try Again when Canvas does not answer', () => {
    vi.useFakeTimers()
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    renderLayer()
    act(() => openCanvas())
    act(() => vi.advanceTimersByTime(CANVAS_READY_TIMEOUT_MS + 10))
    expect(screen.getByTestId('canvas-cover').textContent).toContain("Syntax Canvas didn't answer")
    fireEvent.click(screen.getByTestId('canvas-retry'))
    expect(screen.getByTestId('canvas-cover').textContent).toContain('Loading Syntax Canvas')
  })

  it('adds a course saved in Canvas to the Library after the core checks it', () => {
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    renderLayer()
    act(() => openCanvas())
    fromCanvas({ type: 'canvas.ready', protocol: 1 })
    fromCanvas({
      type: 'course.saved',
      course: {
        schemaVersion: 1,
        kind: 'course',
        id: 'made-in-canvas',
        name: 'Made in Canvas',
        lessons: [{ id: 'one', name: 'One', pages: [{ id: 'p', kind: 'text', input: { body: 'Hi.' } }] }],
      },
    })
    const added = getSiteCourses().courses.find(course => course.id === 'made-in-canvas')
    expect(added?.lessons[0]?.pages?.[0]?.kind).toBe('text')

    fromCanvas({ type: 'course.saved', course: { schemaVersion: 1, kind: 'course', id: 'broken', name: 'Broken', lessons: [] } })
    expect(getSiteCourses().courses.some(course => course.id === 'broken')).toBe(false)
  })
})
