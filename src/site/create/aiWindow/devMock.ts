// Mock MCP App host for standalone prototype & dev testing.
// Adapted from excalidraw-mcp/src/dev-mock.ts (MIT): drives the exact same SyntaxCourseAppCore
// through ontoolinputpartial, ontoolinput, ontoolresult, onhostcontextchanged and requestDisplayMode.
import type { AiName } from '../contract'
import type { AiWindowJob, AiWindowPage, DisplayMode, HostContext, McpAppBridge, RevealStage } from './mcpBridge'
import { PROTOTYPE_COURSE_ID, PROTOTYPE_COURSE_NAME, PROTOTYPE_MAKER_NAME, PROTOTYPE_PAGES } from './prototypeCourse'

export type DemoSpeed = 'slow' | 'normal' | 'fast'
export type DemoScenario = 'live' | 'ready' | 'stopped' | 'problem' | 'disconnected' | 'offline'

const SPEED_MS: Record<DemoSpeed, { stage: number; between: number; check: number }> = {
  slow: { stage: 900, between: 650, check: 1300 },
  normal: { stage: 480, between: 360, check: 850 },
  fast: { stage: 200, between: 160, check: 420 },
}

export interface MockCourseAppControls {
  app: McpAppBridge
  startLiveBuild: (speed?: DemoSpeed, ai?: AiName) => void
  setSpeed: (speed: DemoSpeed) => void
  jumpTo: (scenario: DemoScenario, ai?: AiName) => void
  publishNow: () => void
  setHostTheme: (theme: 'light' | 'dark') => void
  dispose: () => void
}

export function createMockCourseApp(options?: {
  onPublishLink?: (job: AiWindowJob) => void
  onOpenCourse?: (url: string) => void
  onModelContext?: (text: string) => void
}): MockCourseAppControls {
  let _ontoolinputpartial: McpAppBridge['ontoolinputpartial'] = null
  let _ontoolinput: McpAppBridge['ontoolinput'] = null
  let _ontoolresult: McpAppBridge['ontoolresult'] = null
  let _onhostcontextchanged: McpAppBridge['onhostcontextchanged'] = null

  let currentMode: DisplayMode = 'inline'
  let currentTheme: 'light' | 'dark' =
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  let currentSpeed: DemoSpeed = 'normal'
  let currentAi: AiName = 'claude'
  let currentJob: AiWindowJob = {
    courseId: PROTOTYPE_COURSE_ID,
    courseName: PROTOTYPE_COURSE_NAME,
    makerName: PROTOTYPE_MAKER_NAME,
    ai: currentAi,
    phase: 'making',
    pages: [],
    activePageId: null,
    plannedPages: PROTOTYPE_PAGES.length,
  }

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

  const emitPartial = (job: AiWindowJob) => {
    currentJob = job
    void _ontoolinputpartial?.({ arguments: { show: { window: job } } })
  }

  const emitFinal = (job: AiWindowJob) => {
    currentJob = job
    void _ontoolinput?.({ arguments: { show: { window: job } } })
    _ontoolresult?.({ structuredContent: { show: { window: job } } })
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
      if (name === 'publish_course') {
        return { content: [{ type: 'text', text: 'Only a person can publish in Syntax.' }], isError: true }
      }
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
      if (url.includes('#publish')) {
        options?.onPublishLink?.(currentJob)
        return
      }
      options?.onOpenCourse?.(url)
    },

    async updateModelContext({ content }) {
      const text = content.map(c => c.text).join('\n')
      options?.onModelContext?.(text)
    },

    sendLog() {},
  }

  const startLiveBuild = (speed: DemoSpeed = currentSpeed, ai: AiName = currentAi) => {
    clearTimers()
    runToken += 1
    currentSpeed = speed
    currentAi = ai

    const base = {
      courseId: PROTOTYPE_COURSE_ID,
      courseName: PROTOTYPE_COURSE_NAME,
      makerName: PROTOTYPE_MAKER_NAME,
      ai,
      plannedPages: PROTOTYPE_PAGES.length,
    }

    // Brief planning moment before page 1 arrives.
    emitPartial({ ...base, phase: 'making', pages: [], activePageId: null })

    const stepPage = (pageIndex: number, stage: RevealStage) => {
      const timing = SPEED_MS[currentSpeed]
      const target = PROTOTYPE_PAGES[pageIndex]!
      const built: AiWindowPage[] = [
        ...PROTOTYPE_PAGES.slice(0, pageIndex).map(p => ({ ...p, revealStage: 3 as RevealStage })),
        { ...target, revealStage: stage },
      ]
      emitPartial({
        ...base,
        phase: 'making',
        pages: built,
        activePageId: target.id,
      })

      // Text pages only need stages 1 -> 3; interactive pages stream 1 -> 2 -> 3.
      const nextStage: RevealStage | null =
        stage === 1 ? (target.page.kind === 'text' ? 3 : 2) : stage === 2 ? 3 : null

      if (nextStage !== null) {
        schedule(timing.stage, () => stepPage(pageIndex, nextStage))
      } else if (pageIndex + 1 < PROTOTYPE_PAGES.length) {
        schedule(timing.between, () => stepPage(pageIndex + 1, 1))
      } else {
        // All pages arrived -> quiet checking phase -> ready!
        schedule(timing.between, () => {
          const allDone = PROTOTYPE_PAGES.map(p => ({ ...p, revealStage: 3 as RevealStage }))
          emitPartial({ ...base, phase: 'checking', pages: allDone, activePageId: null })
          schedule(timing.check, () => {
            emitFinal({
              ...base,
              phase: 'ready',
              pages: allDone,
              activePageId: null,
              url: '#/course/slope-of-a-line#publish',
            })
          })
        })
      }
    }

    schedule(SPEED_MS[currentSpeed].between, () => stepPage(0, 1))
  }

  const jumpTo = (scenario: DemoScenario, ai: AiName = currentAi) => {
    clearTimers()
    runToken += 1
    currentAi = ai
    const aiLabel = ai === 'chatgpt' ? 'ChatGPT' : ai === 'gemini' ? 'Gemini' : 'Claude'
    const base = {
      courseId: PROTOTYPE_COURSE_ID,
      courseName: PROTOTYPE_COURSE_NAME,
      makerName: PROTOTYPE_MAKER_NAME,
      ai,
      plannedPages: PROTOTYPE_PAGES.length,
    }
    const allDone = PROTOTYPE_PAGES.map(p => ({ ...p, revealStage: 3 as RevealStage }))

    if (scenario === 'live') {
      startLiveBuild(currentSpeed, ai)
      return
    }
    if (scenario === 'ready') {
      emitFinal({
        ...base,
        phase: 'ready',
        pages: allDone,
        activePageId: null,
        url: '#/course/slope-of-a-line#publish',
      })
      return
    }
    if (scenario === 'stopped') {
      const partial = PROTOTYPE_PAGES.slice(0, 3).map(p => ({ ...p, revealStage: 3 as RevealStage }))
      emitFinal({
        ...base,
        phase: 'stopped',
        pages: partial,
        activePageId: null,
        problem: `${aiLabel} stopped on page 4. Your first 3 pages are saved as a draft.`,
      })
      return
    }
    if (scenario === 'problem') {
      emitFinal({
        ...base,
        phase: 'problem',
        pages: allDone,
        activePageId: null,
        problemPageId: PROTOTYPE_PAGES[3]!.id,
        problem: 'Page 4 has two choices with the same answer. Ask Claude to fix it before publishing.',
      })
      return
    }
    if (scenario === 'disconnected') {
      const partial = PROTOTYPE_PAGES.slice(0, 4).map(p => ({ ...p, revealStage: 3 as RevealStage }))
      emitFinal({
        ...base,
        phase: 'disconnected',
        pages: partial,
        activePageId: null,
        problem: `${aiLabel} is disconnected. Reconnect in Syntax Create to keep building. Your draft is safe.`,
      })
      return
    }
    if (scenario === 'offline') {
      const partial = PROTOTYPE_PAGES.slice(0, 3).map(p => ({ ...p, revealStage: 3 as RevealStage }))
      emitFinal({
        ...base,
        phase: 'offline',
        pages: partial,
        activePageId: null,
        problem: 'No internet connection. Your draft is saved here and will sync when you are back online.',
      })
    }
  }

  const publishNow = () => {
    const base = { ...currentJob }
    emitPartial({ ...base, phase: 'publishing' })
    schedule(380, () => {
      emitFinal({
        ...base,
        phase: 'published',
        url: '#/course/slope-of-a-line',
      })
    })
  }

  const setHostTheme = (theme: 'light' | 'dark') => {
    currentTheme = theme
    _onhostcontextchanged?.({
      theme,
      displayMode: currentMode,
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
