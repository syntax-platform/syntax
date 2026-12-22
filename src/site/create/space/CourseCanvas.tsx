// A course in Create, drawn exactly as the chat card draws it: the same canvas and outline (aiWindow/), fed from the
// course Create already has instead of from a chat. One way to see a course, in the chat and in Syntax.
import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { builtInKinds, type CourseDoc, type PageDoc } from '@syntax-platform/course'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { callAction } from '../../core/server'
import { logError, logWarn } from '../../core/log'
import { StateBlock } from '../../ui/state'
import { SyntaxCourseAppCore } from '../aiWindow/AiWindow'
import type { DisplayMode, McpAppBridge, ToolResultPayload } from '../aiWindow/mcpBridge'
import { notifyMadeCourseUpdated, type MadeCourse } from './createClient'

export function CourseCanvas({
  course,
  doc,
  aiName,
  onVersionUpdated,
}: {
  course: MadeCourse
  doc: CourseDoc
  aiName: string
  onVersionUpdated?: (version: number) => void
}) {
  const onVersionRef = useRef(onVersionUpdated)
  onVersionRef.current = onVersionUpdated
  const bridge = useMemo(
    () => localBridge(course.serverId ?? null, version => onVersionRef.current?.(version)),
    [course.serverId],
  )
  const snapshot = useMemo(() => snapshotOf(course, doc, aiName), [course, doc, aiName])
  const sent = useRef<CourseJobSnapshot | null>(null)

  // The card hears a course the way it hears a chat's tool result.
  useEffect(() => {
    if (sent.current === snapshot) return
    sent.current = snapshot
    bridge.ontoolresult?.({ content: [], _meta: { syntax: snapshot } } as ToolResultPayload)
  }, [bridge, snapshot])

  return (
    <div className="sx-space-canvas" data-testid="space-course-canvas">
      <CanvasBoundary key={`${course.id}:${course.version}`} courseId={course.id}>
        <SyntaxCourseAppCore app={bridge} primaryAction={false} />
      </CanvasBoundary>
    </div>
  )
}

/** A page the canvas cannot draw takes down only the canvas, never Create around it. */
class CanvasBoundary extends Component<{ courseId: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    logError('create', 'create.canvas_failed', 'The course canvas could not draw this course.', { courseId: this.props.courseId, error: String(error) })
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <StateBlock
        compact
        title="This Course Could Not Be Drawn Here"
        description="One of its pages has a shape Create cannot show yet. Open it to play it, or change its words with Edit Words."
      />
    )
  }
}

function snapshotOf(course: MadeCourse, doc: CourseDoc, aiName: string): CourseJobSnapshot {
  const pages = doc.lessons.flatMap(lesson => lesson.pages.map(page => ({ lessonId: lesson.id, lessonName: lesson.name, page: withDefaults(page) })))
  return {
    runId: `create-${course.id}`,
    aiName,
    connected: true,
    state: 'finished',
    line: null,
    startedAt: course.updatedAt,
    updatedAt: course.updatedAt,
    endedAt: course.updatedAt,
    courseId: course.id,
    courseName: doc.name,
    courseStatus: course.listed ? 'published' : 'draft',
    version: course.version ?? null,
    publishedVersion: null,
    maker: null,
    active: pages[0] ? { courseId: course.id, lessonId: pages[0].lessonId, pageId: pages[0].page.id } : null,
    outline: { lessons: doc.lessons.map(lesson => ({ id: lesson.id, name: lesson.name, pages: lesson.pages.map(page => ({ id: page.id, kind: page.kind, task: page.task ?? '' })) })) },
    pages,
  }
}

const KINDS = builtInKinds()

/** A saved page may leave out what its kind fills in by default (a plot with no points); the card draws the full page. */
function withDefaults(page: PageDoc): PageDoc {
  const parsed = KINDS.get(page.kind)?.input.safeParse(page.input)
  return parsed?.success ? { ...page, input: parsed.data as PageDoc['input'] } : page
}

/** The host side of the card, inside Syntax: the person's edits go to the server as theirs; nothing else leaves. */
function localBridge(serverId: string | null, onVersionUpdated?: (version: number) => void): McpAppBridge {
  let mode: DisplayMode = 'inline'
  const bridge: McpAppBridge = {
    ontoolinputpartial: null,
    ontoolinput: null,
    ontoolresult: null,
    onhostcontextchanged: null,
    onteardown: null,
    onerror: null,
    async requestDisplayMode(opts) {
      mode = opts.mode
      bridge.onhostcontextchanged?.({ displayMode: mode })
      return { mode }
    },
    async callServerTool({ name, arguments: args }) {
      if (name !== 'person_edit') return { content: [{ type: 'text', text: 'Not available in Syntax.' }], isError: true }
      if (!serverId) return { content: [{ type: 'text', text: 'This course is only on this device. Change its words with Edit Words.' }], isError: true }
      // Over HTTP a signed-in person's edit is already theirs: the same route the card's person_edit takes.
      const { ops, baseVersion, summary } = args as { ops?: unknown; baseVersion?: number; summary?: string }
      const answer = await callAction('edit_course', { courseId: serverId, ops, ...(baseVersion ? { baseVersion } : {}), summary: summary ?? 'Edited in Syntax Create' })
      if (!answer.ok) {
        logWarn('create', 'create.canvas_edit_failed', answer.say, { courseId: serverId })
        return { content: [{ type: 'text', text: answer.say }], isError: true }
      }
      const { version } = answer.value
      onVersionUpdated?.(version)
      notifyMadeCourseUpdated()
      return { content: [], _meta: { syntax: { version } } } as ToolResultPayload
    },
    getHostContext: () => ({ displayMode: mode }),
    async openLink({ url }) {
      window.open(url, '_blank', 'noopener')
    },
    async updateModelContext() {},
  }
  return bridge
}
