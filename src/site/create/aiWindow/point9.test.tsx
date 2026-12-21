// Point 9 (multi-card chat in Claude) tests:
// 1. Older card collapses to one quiet line + "Open Latest" when a newer card announces a higher version.
// 2. Without BroadcastChannel, clicking Publish on a stale card checks `read_course`, refuses stale Publish,
//    and switches to "Open Latest" without opening PublishSheet.
// 3. Clicking "Open Latest" calls `read_course` + `requestDisplayMode({ mode: 'fullscreen' })` (same path as Full Screen).
import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { SyntaxCourseAppCore } from './AiWindow'
import { createThreeCallsSnapshots } from './devMock'
import type { DisplayMode, McpAppBridge, ToolResultPayload } from './mcpBridge'

function makeTestBridge(latestSnapshot: CourseJobSnapshot): {
  app: McpAppBridge
  emitResult: (snap: CourseJobSnapshot) => void
  callServerTool: ReturnType<typeof vi.fn>
  requestDisplayMode: ReturnType<typeof vi.fn>
} {
  let mode: DisplayMode = 'inline'
  const callServerTool = vi.fn(async ({ name }: { name: string; arguments: Record<string, unknown> }): Promise<ToolResultPayload> => {
    if (name === 'read_course') {
      return {
        content: [{ type: 'text', text: JSON.stringify({ version: latestSnapshot.version }) }],
        _meta: { syntax: latestSnapshot },
      }
    }
    return { content: [], isError: false }
  })
  const requestDisplayMode = vi.fn(async ({ mode: next }: { mode: DisplayMode }) => {
    mode = next
    return { mode }
  })
  const app: McpAppBridge = {
    ontoolinputpartial: null,
    ontoolinput: null,
    ontoolresult: null,
    onhostcontextchanged: null,
    onteardown: null,
    onerror: null,
    requestDisplayMode,
    callServerTool,
    getHostContext: () => ({ displayMode: mode, availableDisplayModes: ['inline', 'fullscreen'] }),
    openLink: vi.fn(async () => ({})),
    updateModelContext: vi.fn(async () => {}),
  }
  return {
    app,
    callServerTool,
    requestDisplayMode,
    emitResult: snap => {
      app.ontoolresult?.({
        content: [{ type: 'text', text: JSON.stringify({ version: snap.version }) }],
        _meta: { syntax: snap },
      })
    },
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Point 9: multi-card chat behaviour', () => {
  it('collapses older card when a newer version announces via BroadcastChannel, and Open Latest loads read_course + fullscreen', async () => {
    const channels = new Map<string, Set<{ onmessage: ((ev: MessageEvent) => void) | null }>>()
    class FakeBroadcastChannel {
      name: string
      onmessage: ((ev: MessageEvent) => void) | null = null
      constructor(name: string) {
        this.name = name
        if (!channels.has(name)) channels.set(name, new Set())
        channels.get(name)!.add(this)
      }
      postMessage(data: unknown) {
        for (const peer of channels.get(this.name) ?? []) {
          if (peer !== this) peer.onmessage?.({ data } as MessageEvent)
        }
      }
      close() {
        channels.get(this.name)?.delete(this)
      }
    }
    vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel)

    const [v1, , v3] = createThreeCallsSnapshots('Claude')
    const card1 = makeTestBridge(v3!)
    const card3 = makeTestBridge(v3!)

    render(
      <LazyMotion features={domAnimation}>
        <div>
          <SyntaxCourseAppCore app={card1.app} />
          <SyntaxCourseAppCore app={card3.app} />
        </div>
      </LazyMotion>,
    )

    act(() => {
      card1.emitResult(v1!)
    })
    expect(screen.queryByTestId('ai-window-collapsed')).toBeNull()

    // Newer card (v3) settles -> card1 collapses to one quiet line + Open Latest.
    act(() => {
      card3.emitResult(v3!)
    })
    await waitFor(() => {
      expect(screen.getByTestId('ai-window-collapsed')).toBeTruthy()
    })
    expect(screen.getByText('Created Slope of a Line with 2 pages')).toBeTruthy()

    // Clicking Open Latest on card1 calls read_course and opens fullscreen on v3.
    fireEvent.click(screen.getByTestId('ai-window-open-latest'))
    await waitFor(() => {
      expect(card1.callServerTool).toHaveBeenCalledWith({
        name: 'read_course',
        arguments: { courseId: v1!.courseId },
      })
      expect(card1.requestDisplayMode).toHaveBeenCalledWith({ mode: 'fullscreen' })
    })
  })

  it('refuses stale Publish when BroadcastChannel is absent by checking read_course first', async () => {
    vi.stubGlobal('BroadcastChannel', undefined)

    const [v1, , v3] = createThreeCallsSnapshots('Claude')
    const staleCard = makeTestBridge(v3!)

    render(
      <LazyMotion features={domAnimation}>
        <SyntaxCourseAppCore app={staleCard.app} />
      </LazyMotion>,
    )

    act(() => {
      staleCard.emitResult(v1!)
    })

    // User clicks Publish on stale v1 card -> card checks read_course -> sees v3 -> refuses Publish & collapses!
    fireEvent.click(screen.getByTestId('ai-window-publish'))
    await waitFor(() => {
      expect(staleCard.callServerTool).toHaveBeenCalledWith({
        name: 'read_course',
        arguments: { courseId: v1!.courseId },
      })
      expect(screen.getByTestId('ai-window-collapsed')).toBeTruthy()
    })
    expect(screen.queryByTestId('ai-window-publish-sheet')).toBeNull()
  })

  it('draws a saved plot page whose `points` field is omitted without crashing', async () => {
    const [, , v3] = createThreeCallsSnapshots('Claude')
    const realPlot = v3!.pages!.find(p => p.page.kind === 'plot')!
    const inputWithoutPoints = { ...(realPlot.page.input as Record<string, unknown>) }
    delete inputWithoutPoints.points
    const plotWithoutPoints: CourseJobSnapshot = {
      ...v3!,
      outline: {
        lessons: [{ id: realPlot.lessonId, name: realPlot.lessonName, pages: [{ id: 'plot-no-points', kind: 'plot', task: 'Adjust the line' }] }],
      },
      pages: [
        {
          lessonId: realPlot.lessonId,
          lessonName: realPlot.lessonName,
          page: {
            ...realPlot.page,
            id: 'plot-no-points',
            input: inputWithoutPoints,
          },
        },
      ],
    }
    const card = makeTestBridge(plotWithoutPoints)
    render(
      <LazyMotion features={domAnimation}>
        <SyntaxCourseAppCore app={card.app} hideActions />
      </LazyMotion>,
    )
    act(() => {
      card.emitResult(plotWithoutPoints)
    })
    await waitFor(() => {
      expect(screen.getByTestId('aiw-page-plot-no-points')).toBeTruthy()
    })
    expect(screen.queryByText(/cannot be shown/i)).toBeNull()
    // hideActions hides the Publish button cleanly.
    expect(screen.queryByTestId('ai-window-publish')).toBeNull()
  })
})
