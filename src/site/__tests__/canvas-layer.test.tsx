import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CanvasLayer, CANVAS_READY_TIMEOUT_MS } from '../canvas/CanvasLayer'
import { readCanvasMessage } from '../canvas/canvasLink'
import { closeCanvas, openCanvas } from '../canvas/canvasState'
import { getSiteCourses, readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { dismissNotice } from '../notice/notify'
import { SiteToaster } from '../notice/SiteToaster'

const CANVAS = 'http://canvas.test'

function renderLayer() {
  return render(
    <LazyMotion features={domAnimation}>
      <CanvasLayer />
      <SiteToaster />
    </LazyMotion>,
  )
}

const madeInCanvas = {
  schemaVersion: 1,
  kind: 'course',
  id: 'made-in-canvas',
  name: 'Made in Canvas',
  lessons: [{ id: 'one', name: 'One', pages: [{ id: 'p', kind: 'text', input: { body: 'Hi.' } }] }],
}

function fakeCourseServer(refuse = false) {
  const stored = new Map<string, unknown>()
  const calls: string[] = []
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    const path = String(url).replace('http://server.test', '')
    calls.push(`${init.method} ${path}`)
    const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status })
    if (refuse) return reply(500, { error: 'could not save' })
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    if (init.method === 'POST' && path === '/api/courses') {
      stored.set('srv-1', body.course)
      return reply(201, { id: 'srv-1', version: 1, course: body.course })
    }
    return reply(404, { error: 'not found' })
  })
  return { stored, calls, fetcher }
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
    act(() => {
      closeCanvas()
      dismissNotice()
    })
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

  it('adds a course saved in Canvas to the Library after the core checks it', async () => {
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    renderLayer()
    act(() => openCanvas())
    fromCanvas({ type: 'canvas.ready', protocol: 1 })
    fromCanvas({ type: 'course.saved', course: madeInCanvas })
    const added = getSiteCourses().courses.find(course => course.id === 'made-in-canvas')
    expect(added?.lessons[0]?.pages?.[0]?.kind).toBe('text')
    expect((await screen.findByTestId('site-notice')).textContent).toContain(
      'Made in Canvas is in your Library on this device. This version of Syntax cannot keep it on your account.',
    )

    fromCanvas({ type: 'course.saved', course: { schemaVersion: 1, kind: 'course', id: 'broken', name: 'Broken', lessons: [] } })
    expect(getSiteCourses().courses.some(course => course.id === 'broken')).toBe(false)
  })

  it('saves a Canvas course to the signed-in account through the course server', async () => {
    const server = fakeCourseServer()
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    renderLayer()
    act(() => openCanvas())
    fromCanvas({ type: 'canvas.ready', protocol: 1 })
    fromCanvas({ type: 'course.saved', course: madeInCanvas })
    await waitFor(() => expect(server.calls).toEqual(['POST /api/courses']))
    expect((server.stored.get('srv-1') as { name: string }).name).toBe('Made in Canvas')
    expect(getSiteCourses().courses.some(course => course.id === 'made-in-canvas')).toBe(true)
    expect(readInstalledExtensions().find(record => record.id === 'made-in-canvas')?.serverId).toBe('srv-1')
    expect((await screen.findByTestId('site-notice')).textContent).toContain('Made in Canvas is in your Library and on your account.')
  })

  it('keeps a Canvas course on this device when nobody is signed in', async () => {
    const server = fakeCourseServer()
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
    vi.stubGlobal('fetch', server.fetcher)
    renderLayer()
    act(() => openCanvas())
    fromCanvas({ type: 'canvas.ready', protocol: 1 })
    fromCanvas({ type: 'course.saved', course: madeInCanvas })
    expect(getSiteCourses().courses.some(course => course.id === 'made-in-canvas')).toBe(true)
    expect((await screen.findByTestId('site-notice')).textContent).toContain(
      'Made in Canvas is in your Library on this device. Sign in to keep it on your account.',
    )
    expect(server.calls).toEqual([])
  })

  it('keeps a Canvas course on this device when the account save does not finish', async () => {
    const server = fakeCourseServer(true)
    vi.stubEnv('VITE_SYNTAX_CANVAS_URL', `${CANVAS}/`)
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    renderLayer()
    act(() => openCanvas())
    fromCanvas({ type: 'canvas.ready', protocol: 1 })
    fromCanvas({ type: 'course.saved', course: madeInCanvas })
    await waitFor(() => expect(server.calls).toEqual(['POST /api/courses']))
    expect(getSiteCourses().courses.some(course => course.id === 'made-in-canvas')).toBe(true)
    expect((await screen.findByTestId('site-notice')).textContent).toContain(
      'Made in Canvas is in your Library on this device. Try again in a moment to keep it on your account.',
    )
  })
})
