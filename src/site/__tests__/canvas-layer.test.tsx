import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CanvasLayer, CANVAS_READY_TIMEOUT_MS } from '../canvas/CanvasLayer'
import { readCanvasMessage } from '../canvas/canvasLink'
import { closeCanvas, openCanvas } from '../canvas/canvasState'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { getSiteCourses, readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'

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
    vi.unstubAllGlobals()
    vi.useRealTimers()
    setSessionTokenGetter(null)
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

  it('tells Canvas what was asked for, with a fresh opening id each time', async () => {
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    renderLayer()
    const hellos: { intent: unknown; opening: string }[] = []
    for (let i = 0; i < 2; i += 1) {
      act(() => openCanvas())
      const frame = screen.getByTestId('canvas-frame') as HTMLIFrameElement
      const post = vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(() => {})
      fromCanvas({ type: 'canvas.ready', protocol: 1 })
      const hello = post.mock.calls.map(call => call[0] as { type: string; intent: unknown; opening: string }).find(m => m.type === 'syntax.hello')!
      expect(post.mock.calls.find(call => (call[0] as { type: string }).type === 'syntax.hello')![1]).toBe(CANVAS)
      hellos.push(hello)
      fromCanvas({ type: 'canvas.back' })
      await waitFor(() => expect(screen.queryByTestId('canvas-layer')).toBeNull())
    }
    expect(hellos[0]!.intent).toEqual({ kind: 'new-course' })
    expect(hellos[0]!.opening).toMatch(/\S{8,}/)
    expect(hellos[1]!.opening).not.toBe(hellos[0]!.opening)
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

  it('saves a course from Canvas to the signed-in account', async () => {
    const calls: string[] = []
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
    setSessionTokenGetter(async () => 'token')
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const path = String(url).replace('http://server.test', '')
      calls.push(`${init.method} ${path}`)
      if (init.method === 'POST' && path === '/api/courses') {
        return new Response(JSON.stringify({ id: 'srv-1', version: 1 }), { status: 201 })
      }
      return new Response(JSON.stringify({ error: 'not found' }), { status: 404 })
    }))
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
    await waitFor(() => {
      expect(readInstalledExtensions().find(item => item.id === 'made-in-canvas')?.serverId).toBe('srv-1')
    })
    expect(calls).toContain('POST /api/courses')
  })

  it('keeps a Canvas course on this device when nobody is signed in', async () => {
    const fetchMock = vi.fn()
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
    vi.stubGlobal('fetch', fetchMock)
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
    expect(getSiteCourses().courses.some(course => course.id === 'made-in-canvas')).toBe(true)
    await Promise.resolve()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
