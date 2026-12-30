// The chat card's memory: what the host says, in the order it says it, as one course and one state.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import type { PageDoc } from '@syntax-platform/course'
import { courseOf, draftOfCreate, draftOfEdit, draftOfWrite, wholePage, type CardCourse, type Draft } from './cardState'
import { snapshotFromPayload, textOf, type McpAppBridge, type ToolResultPayload } from './mcpBridge'

export type CardStage =
  /** Nothing has been said yet. */
  | 'waiting'
  /** The call is still being written. */
  | 'arriving'
  | 'saved'
  | 'refused'
  | 'stopped'

/** What one card says to the others in the same chat, so only the newest is a lesson. */
interface Said { courseId: string; version: number; from: string }

const LOST = 'Syntax did not answer. Check your connection, then try again.'

export function useCourseCard(app: McpAppBridge) {
  const [stage, setStage] = useState<CardStage>('waiting')
  const [course, setCourse] = useState<CardCourse | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [snapshot, setSnapshot] = useState<CourseJobSnapshot | null>(null)
  const [newer, setNewer] = useState(false)
  const me = useRef(Math.random().toString(36).slice(2))
  const base = useRef<{ courseId: string; course: CardCourse | null } | null>(null)

  const callTool = useCallback(async (name: string, args: Record<string, unknown>): Promise<ToolResultPayload> => {
    try {
      const result = await app.callServerTool({ name, arguments: args })
      if (result.isError) app.sendLog?.({ level: 'warning', logger: 'syntax-card', data: `${name} refused: ${textOf(result)}` })
      return result
    } catch (error) {
      app.sendLog?.({ level: 'error', logger: 'syntax-card', data: `${name} failed: ${String(error)}` })
      return { isError: true, content: [{ type: 'text', text: LOST }] }
    }
  }, [app])

  const take = useCallback((next: CourseJobSnapshot) => {
    setSnapshot(next)
    setCourse(had => courseOf(next, had))
    // A course that was refused was never saved, and still has the name it was given.
    if (next.outline) setDraft(null)
  }, [])

  useEffect(() => {
    let settled = false
    const arrive = (args: Record<string, unknown> | undefined, whole: boolean) => {
      if (settled || !args) return
      setStage('arriving')
      const courseId = typeof args.courseId === 'string' ? args.courseId : null
      if (courseId && (typeof args.chapter === 'number' || Array.isArray(args.pages))) return setDraft(draftOfWrite(args, whole))
      if (!Array.isArray(args.ops) || !courseId) return setDraft(draftOfCreate(args, whole))
      if (base.current?.course && base.current.courseId === courseId) return setDraft(draftOfEdit(args, whole, base.current.course))
      if (base.current?.courseId === courseId) return
      // Edits are shown on the course they change, so it is read once.
      base.current = { courseId, course: null }
      void callTool('read_course', { courseId }).then(result => {
        const read = snapshotFromPayload(result)
        const found = read && courseOf(read, null)
        if (found) base.current = { courseId, course: found }
        if (found && !settled) { setCourse(found); setDraft(draftOfEdit(args, whole, found)) }
      })
    }
    app.ontoolinputpartial = input => arrive(input.arguments, false)
    app.ontoolinput = input => arrive(input.arguments, true)
    app.ontoolresult = result => {
      settled = true
      const next = snapshotFromPayload(result)
      if (next) take(next)
      setStage(result.isError || next?.problems?.length ? 'refused' : 'saved')
    }
    app.ontoolcancelled = () => { settled = true; setStage('stopped') }
    app.onteardown = async () => ({})
    app.onerror = error => app.sendLog?.({ level: 'error', logger: 'syntax-card', data: String(error) })
  }, [app, callTool, take])

  // Each change an AI makes draws a card of its own. The newest is the lesson; the others say so and step aside.
  const courseId = snapshot?.courseId ?? null
  const version = snapshot?.version ?? null
  useEffect(() => {
    if (!courseId || version === null || typeof BroadcastChannel === 'undefined') return
    let channel: BroadcastChannel
    try { channel = new BroadcastChannel(`syntax-card:${courseId}`) } catch { return }
    channel.onmessage = ({ data }: MessageEvent<Said>) => {
      if (data?.courseId !== courseId || data.from === me.current) return
      if (data.version > version) setNewer(true)
      // A card that opens late asks by saying its own version.
      else if (data.version < version) channel.postMessage({ courseId, version, from: me.current } satisfies Said)
    }
    channel.postMessage({ courseId, version, from: me.current } satisfies Said)
    return () => channel.close()
  }, [courseId, version])

  /** The course as it is now, which may be newer than this card. */
  const readLatest = useCallback(async () => {
    if (!courseId) return null
    const next = snapshotFromPayload(await callTool('read_course', { courseId }))
    if (next) { take(next); setNewer(false); setStage('saved') }
    return next
  }, [callTool, courseId, take])

  /** The pages of one lesson of a long course. */
  const readLesson = useCallback(async (lessonId: string): Promise<boolean> => {
    const result = await callTool('read_lesson', { courseId, lessonId })
    if (result.isError) return false
    try {
      const pages = (JSON.parse(textOf(result)) as { lesson: { pages: PageDoc[] } }).lesson.pages.map(page => wholePage(page) ?? page)
      setCourse(now => now && { ...now, lessons: now.lessons.map(lesson => (lesson.id === lessonId ? { ...lesson, pages, count: pages.length } : lesson)) })
      return true
    } catch {
      return false
    }
  }, [callTool, courseId])

  return useMemo(() => ({ stage, course, draft, snapshot, newer, setNewer, callTool, readLatest, readLesson, take }),
    [stage, course, draft, snapshot, newer, callTool, readLatest, readLesson, take])
}
