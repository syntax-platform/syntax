// Mock MCP App host for standalone prototype & dev testing (#/dev/ai-window).
// Adapted from excalidraw-mcp/src/dev-mock.ts (MIT): emits the exact same `_meta.syntax`
// `CourseJobSnapshot` shape that `packages/mcp/src/card.ts` sends in production (Row A).
import type { CourseJobSnapshot, CourseWindowPage } from '@syntax-platform/course/actions'
import type { CardLocalPhase, DisplayMode, HostContext, McpAppBridge, RevealStage } from './mcpBridge'
import { PROTOTYPE_COURSE_ID, PROTOTYPE_COURSE_NAME, PROTOTYPE_MAKER_NAME, PROTOTYPE_PAGES } from './prototypeCourse'

export type DemoSpeed = 'slow' | 'normal' | 'fast'
export type DemoScenario = 'live' | 'ready' | 'publish-prompt' | 'stopped' | 'problem' | 'disconnected' | 'offline'

const SPEED_MS: Record<DemoSpeed, { stage: number; between: number; check: number }> = {
  slow: { stage: 900, between: 650, check: 1300 },
  normal: { stage: 480, between: 360, check: 850 },
  fast: { stage: 200, between: 160, check: 420 },
}

export interface MockCourseAppControls {
  app: McpAppBridge
  startLiveBuild: (speed?: DemoSpeed, aiName?: string) => void
  setSpeed: (speed: DemoSpeed) => void
  jumpTo: (scenario: DemoScenario, aiName?: string) => void
  publishNow: () => void
  setHostTheme: (theme: 'light' | 'dark') => void
  dispose: () => void
}

function toWindowPages(count: number): CourseWindowPage[] {
  return PROTOTYPE_PAGES.slice(0, count).map((item, idx) => ({
    lessonId: `lesson-${Math.floor(idx / 2) + 1}`,
    lessonName: item.lessonName,
    page: item.page,
  }))
}

function makeOutline(pages: readonly CourseWindowPage[]) {
  const lessonsMap = new Map<string, { id: string; name: string; pages: { id: string; kind: string; task: string }[] }>()
  for (const p of pages) {
    let lesson = lessonsMap.get(p.lessonId)
    if (!lesson) {
      lesson = { id: p.lessonId, name: p.lessonName, pages: [] }
      lessonsMap.set(p.lessonId, lesson)
    }
    lesson.pages.push({ id: p.page.id, kind: p.page.kind, task: p.page.task ?? '' })
  }
  return { lessons: [...lessonsMap.values()] }
}

export function createMockCourseApp(options?: {
  onOpenLink?: (url: string) => void
  onModelContext?: (text: string) => void
  onSendMessage?: (text: string) => void
}): MockCourseAppControls {
  let _ontoolinputpartial: McpAppBridge['ontoolinputpartial'] = null
  let _ontoolinput: McpAppBridge['ontoolinput'] = null
  let _ontoolresult: McpAppBridge['ontoolresult'] = null
  let _onhostcontextchanged: McpAppBridge['onhostcontextchanged'] = null

  let currentMode: DisplayMode = 'inline'
  let currentTheme: 'light' | 'dark' =
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  let currentSpeed: DemoSpeed = 'normal'
  let currentAiName = 'Claude'
  let version = 1
  const startedAt = Date.now()

  const makeSnapshot = (overrides: Partial<CourseJobSnapshot> & { pages?: CourseWindowPage[] }): CourseJobSnapshot => {
    const pages = overrides.pages ?? []
    const now = Date.now()
    return {
      runId: 'demo_run_slope_1',
      aiName: currentAiName,
      connected: true,
      state: 'working',
      line: null,
      startedAt,
      updatedAt: now,
      endedAt: null,
      courseId: PROTOTYPE_COURSE_ID,
      courseName: PROTOTYPE_COURSE_NAME,
      courseStatus: 'draft',
      version,
      publishedVersion: null,
      maker: { id: 'dev-account', name: PROTOTYPE_MAKER_NAME, official: false },
      active: null,
      outline: makeOutline(pages),
      pages,
      problems: undefined,
      urls: {
        publish: `#/create?publish=${encodeURIComponent(PROTOTYPE_COURSE_ID)}`,
        create: `#/create?course=${encodeURIComponent(PROTOTYPE_COURSE_ID)}`,
        open: `#/course/${encodeURIComponent(PROTOTYPE_COURSE_ID)}`,
      },
      ...overrides,
    }
  }

  let currentSnapshot: CourseJobSnapshot = makeSnapshot({ pages: [] })

  let runToken = 0
  let timers: ReturnType<typeof setTimeout>[] = []

  const clearTimers = () => {
    for (const id of timers) clearTimeout(id)
    timers = []
  }

  const schedule = (ms: number, fn: () => void) => {
    const token = runToken
    const id = setTimeout(() => {
      if (token !== runToken) return
      fn()
    }, ms)
    timers.push(id)
  }

  const emitPartial = (
    snapshot: CourseJobSnapshot,
    revealStages?: Record<string, RevealStage>,
    localPhase: CardLocalPhase = null,
  ) => {
    currentSnapshot = snapshot
    void _ontoolinputpartial?.({
      arguments: { syntax: snapshot, revealStages, localPhase },
    })
  }

  const emitResult = (
    snapshot: CourseJobSnapshot,
    revealStages?: Record<string, RevealStage>,
    localPhase: CardLocalPhase = null,
  ) => {
    currentSnapshot = snapshot
    _ontoolresult?.({
      content: [{ type: 'text', text: JSON.stringify({ version: snapshot.version }) }],
      _meta: { syntax: snapshot, revealStages, localPhase },
    })
  }

  const app: McpAppBridge = {
    set ontoolinputpartial(fn) {
      _ontoolinputpartial = fn
    },
    get ontoolinputpartial() {
      return _ontoolinputpartial
    },
    set ontoolinput(fn) {
      _ontoolinput = fn
    },
    get ontoolinput() {
      return _ontoolinput
    },
    set ontoolresult(fn) {
      _ontoolresult = fn
    },
    get ontoolresult() {
      return _ontoolresult
    },
    set onhostcontextchanged(fn) {
      _onhostcontextchanged = fn
    },
    get onhostcontextchanged() {
      return _onhostcontextchanged
    },
    onteardown: null,
    onerror: null,

    async requestDisplayMode({ mode }) {
      currentMode = mode
      _onhostcontextchanged?.({
        displayMode: mode,
        theme: currentTheme,
        availableDisplayModes: ['inline', 'fullscreen'],
        containerDimensions: {
          width: typeof window !== 'undefined' ? window.innerWidth : 1440,
          height: typeof window !== 'undefined' ? window.innerHeight : 900,
        },
      })
      return { mode }
    },

    async callServerTool({ name }) {
      if (name === 'allow_publish') {
        return { content: [{ type: 'text', text: 'The person allowed you to publish this course, once, within 30 minutes.' }], isError: false }
      }
      if (name === 'read_course') {
        const latestSnap =
          currentSnapshot.pages && currentSnapshot.pages.length > 0
            ? currentSnapshot
            : makeSnapshot({
                state: 'finished',
                endedAt: Date.now(),
                version,
                line: `${PROTOTYPE_PAGES.length} pages ready`,
                pages: toWindowPages(PROTOTYPE_PAGES.length),
              })
        return {
          content: [{ type: 'text', text: JSON.stringify({ version: latestSnap.version }) }],
          _meta: { syntax: latestSnap },
        }
      }
      if (name === 'take_back') return { content: [{ type: 'text', text: 'Taken back.' }], isError: false }
      return { content: [], isError: false }
    },

    getHostContext(): HostContext {
      return {
        theme: currentTheme,
        displayMode: currentMode,
        availableDisplayModes: ['inline', 'fullscreen'],
        containerDimensions: {
          width: typeof window !== 'undefined' ? window.innerWidth : 1440,
          height: typeof window !== 'undefined' ? window.innerHeight : 900,
        },
      }
    },

    async openLink({ url }) {
      options?.onOpenLink?.(url)
      return {}
    },

    async sendMessage({ content }) {
      const text = content.map(c => c.text).join('\n')
      options?.onSendMessage?.(text)
      // The pretend AI does what a real one does once allowed: it publishes.
      if (text.startsWith('You may publish')) schedule(900, publishNow)
      return {}
    },

    async updateModelContext({ content }) {
      const text = content.map(c => c.text).join('\n')
      options?.onModelContext?.(text)
    },

    sendLog() {},
  }

  const startLiveBuild = (speed: DemoSpeed = currentSpeed, aiName: string = currentAiName) => {
    clearTimers()
    runToken += 1
    currentSpeed = speed
    currentAiName = aiName
    version = 1

    emitPartial(makeSnapshot({ state: 'working', line: 'Planning', pages: [] }))

    const stepPage = (pageIndex: number, stage: RevealStage) => {
      const timing = SPEED_MS[currentSpeed]
      const pages = toWindowPages(pageIndex + 1)
      const target = pages[pageIndex]!
      const stages: Record<string, RevealStage> = {}
      for (let i = 0; i < pageIndex; i++) stages[pages[i]!.page.id] = 3
      stages[target.page.id] = stage
      version += 1

      emitPartial(
        makeSnapshot({
          state: 'working',
          line: `Page ${pageIndex + 1} of ${PROTOTYPE_PAGES.length}`,
          pages,
          active: {
            courseId: PROTOTYPE_COURSE_ID,
            courseName: PROTOTYPE_COURSE_NAME,
            lessonId: target.lessonId,
            lessonName: target.lessonName,
            pageId: target.page.id,
            pageNumber: pageIndex + 1,
          },
        }),
        stages,
      )

      const nextStage: RevealStage | null =
        stage === 1 ? (target.page.kind === 'text' ? 3 : 2) : stage === 2 ? 3 : null

      if (nextStage !== null) {
        schedule(timing.stage, () => stepPage(pageIndex, nextStage))
      } else if (pageIndex + 1 < PROTOTYPE_PAGES.length) {
        schedule(timing.between, () => stepPage(pageIndex + 1, 1))
      } else {
        schedule(timing.between, () => {
          const allPages = toWindowPages(PROTOTYPE_PAGES.length)
          emitPartial(makeSnapshot({ state: 'working', line: 'Checking', pages: allPages }), undefined, 'checking')
          schedule(timing.check, () => {
            emitResult(
              makeSnapshot({
                state: 'finished',
                endedAt: Date.now(),
                line: `${allPages.length} pages ready`,
                pages: allPages,
              }),
            )
          })
        })
      }
    }

    schedule(SPEED_MS[currentSpeed].between, () => stepPage(0, 1))
  }

  const jumpTo = (scenario: DemoScenario, aiName: string = currentAiName) => {
    clearTimers()
    runToken += 1
    currentAiName = aiName
    const allPages = toWindowPages(PROTOTYPE_PAGES.length)

    if (scenario === 'live') {
      startLiveBuild(currentSpeed, aiName)
      return
    }
    if (scenario === 'ready') {
      emitResult(
        makeSnapshot({
          state: 'finished',
          endedAt: Date.now(),
          line: `${allPages.length} pages ready`,
          pages: allPages,
        }),
      )
      return
    }
    if (scenario === 'publish-prompt') {
      emitResult(
        makeSnapshot({
          state: 'finished',
          endedAt: Date.now(),
          line: 'Ready to publish',
          pages: allPages,
        }),
      )
      return
    }
    if (scenario === 'stopped') {
      const partial = toWindowPages(3)
      emitResult(
        makeSnapshot({
          state: 'stopped',
          endedAt: Date.now(),
          line: `${aiName} stopped on page 4. Your first 3 pages are saved as a draft.`,
          pages: partial,
        }),
      )
      return
    }
    if (scenario === 'problem') {
      emitResult(
        makeSnapshot({
          state: 'finished',
          endedAt: Date.now(),
          line: 'Needs a fix',
          pages: allPages,
          problems: [
            {
              pageId: PROTOTYPE_PAGES[3]!.id,
              message: `Page 4 has two choices with the same answer. Ask ${aiName} to fix it before publishing.`,
            },
          ],
        }),
      )
      return
    }
    if (scenario === 'disconnected') {
      const partial = toWindowPages(4)
      emitResult(
        makeSnapshot({
          state: 'stopped',
          connected: false,
          endedAt: Date.now(),
          line: `${aiName} is disconnected. Reconnect in Syntax Create to keep building. Your draft is safe.`,
          pages: partial,
        }),
      )
      return
    }
    if (scenario === 'offline') {
      const partial = toWindowPages(3)
      emitResult(
        makeSnapshot({
          state: 'stopped',
          connected: false,
          endedAt: Date.now(),
          line: 'No internet connection. Your draft is saved here and will sync when you are back online.',
          pages: partial,
        }),
        undefined,
        'offline',
      )
    }
  }

  const publishNow = () => {
    const snap = currentSnapshot
    emitPartial(snap, undefined, 'publishing')
    schedule(380, () => {
      emitResult({
        ...snap,
        courseStatus: 'published',
        publishedVersion: snap.version ?? 1,
        line: 'Live in Syntax',
      })
    })
  }

  const setHostTheme = (theme: 'light' | 'dark') => {
    currentTheme = theme
    _onhostcontextchanged?.({
      theme,
      availableDisplayModes: ['inline', 'fullscreen'],
    })
  }

  return {
    app,
    startLiveBuild,
    setSpeed: speed => {
      currentSpeed = speed
    },
    jumpTo,
    publishNow,
    setHostTheme,
    dispose: () => {
      runToken += 1
      clearTimers()
    },
  }
}

/**
 * Point 9 mock helper for `AiWindowDevPage.tsx` ("Three Calls" state):
 * returns three sequential `CourseJobSnapshot` results (`create_course` v1, `edit_course` v2, `edit_course` v3)
 * so three stacked cards can be mounted in the pretend chat with only the newest (v3) alive.
 */
export function createThreeCallsSnapshots(aiName = 'Claude'): readonly CourseJobSnapshot[] {
  const now = Date.now()
  const v1Pages = toWindowPages(2)
  const v2Pages = toWindowPages(4)
  const v3Pages = toWindowPages(PROTOTYPE_PAGES.length)
  const base = {
    runId: 'demo_run_three_calls',
    aiName,
    connected: true,
    state: 'finished' as const,
    startedAt: now - 12_000,
    updatedAt: now,
    endedAt: now,
    courseId: PROTOTYPE_COURSE_ID,
    courseName: PROTOTYPE_COURSE_NAME,
    courseStatus: 'draft' as const,
    publishedVersion: null,
    maker: { id: 'dev-account', name: PROTOTYPE_MAKER_NAME, official: false },
    urls: {
      publish: `#/create?publish=${encodeURIComponent(PROTOTYPE_COURSE_ID)}`,
      create: `#/create?course=${encodeURIComponent(PROTOTYPE_COURSE_ID)}`,
      open: `#/course/${encodeURIComponent(PROTOTYPE_COURSE_ID)}`,
    },
  }
  return [
    {
      ...base,
      version: 1,
      line: 'Created Slope of a Line with 2 pages',
      active: { courseId: PROTOTYPE_COURSE_ID, lessonId: v1Pages[1]!.lessonId, pageId: v1Pages[1]!.page.id, pageNumber: 2 },
      outline: makeOutline(v1Pages),
      pages: v1Pages,
    },
    {
      ...base,
      version: 2,
      line: 'Added interactive graph and practice question (v2)',
      active: { courseId: PROTOTYPE_COURSE_ID, lessonId: v2Pages[2]!.lessonId, pageId: v2Pages[2]!.page.id, pageNumber: 3 },
      outline: makeOutline(v2Pages),
      pages: v2Pages,
    },
    {
      ...base,
      version: 3,
      line: `${v3Pages.length} pages ready`,
      active: { courseId: PROTOTYPE_COURSE_ID, lessonId: v3Pages[5]!.lessonId, pageId: v3Pages[5]!.page.id, pageNumber: 6 },
      outline: makeOutline(v3Pages),
      pages: v3Pages,
    },
  ]
}
