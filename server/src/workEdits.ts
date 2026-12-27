// Resolve the same author inputs as the paste reader. Only the server's earlier answer can be
// reused. A submitted "worked" is never evidence that the question has been checked.
import { isDeepStrictEqual } from 'node:util'
import type { CourseDoc, OpCall, Problem } from '@syntax-platform/course'
import { NOT_CHECKED, workPageApart } from '@syntax-platform/course/work/apart'
import { WORKED_KINDS } from '@syntax-platform/course/work/lesson-types'

type Fields = Record<string, unknown>
type Refusal = { error: string; problems?: Problem[] }
function object(value: unknown): value is Fields {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function question(input: Fields) {
  const { worked, ...written } = input
  return written
}

/** Work on a copy so a refused batch changes neither the course nor the caller's operations. */
/** `who` is the account that sends them. */
export async function workEdits(course: CourseDoc, calls: OpCall[], who: string) {
  const pages = new Map<string, { kind: unknown; input: unknown }>()
  for (const lesson of course.lessons) {
    for (const page of lesson.pages) pages.set(lesson.id + '/' + page.id, page)
  }

  async function page(lessonId: unknown, pageId: unknown, fields: unknown): Promise<Refusal | undefined> {
    if (typeof lessonId !== 'string' || typeof pageId !== 'string' || !object(fields)) return
    const key = lessonId + '/' + pageId
    const previous = pages.get(key)
    const kind = fields.kind ?? previous?.kind
    const input = fields.input
    if (typeof kind === 'string' && WORKED_KINDS.includes(kind)) {
      if (previous?.kind === kind && object(previous.input) && previous.input.worked &&
          object(input) && isDeepStrictEqual(question(input), question(previous.input))) {
        fields.input = previous.input
      } else {
        const result = await workPageApart(kind, input, who)
        if (!result.ok) return {
          error: result.problems[0]?.code === NOT_CHECKED ? result.fixes.join(' ') : `Check ${key}: ${result.fixes.join(' ')}`,
          problems: result.problems.map(p => ({ ...p, at: p.at ? `${key}.input.${p.at}` : `${key}.input` })),
        }
        fields.input = result.input
      }
    }
    pages.set(key, { kind, input: fields.input })
  }

  async function lesson(value: unknown): Promise<Refusal | undefined> {
    if (!object(value) || !Array.isArray(value.pages)) return
    for (const item of value.pages) {
      if (!object(item)) continue
      const error = await page(value.id, item.id, item)
      if (error) return error
    }
  }

  // A page.set may omit kind, including immediately after a page.add in the same batch.
  async function visit(call: unknown): Promise<Refusal | undefined> {
    if (!object(call) || !object(call.args)) return
    const { args } = call
    switch (call.op) {
      case 'page.set': return page(args.lessonId, args.pageId, args)
      case 'page.move': {
        const { lessonId, toLessonId, pageId } = args
        if (typeof lessonId === 'string' && typeof toLessonId === 'string' && typeof pageId === 'string') {
          const moved = pages.get(lessonId + '/' + pageId)
          if (moved) pages.set(toLessonId + '/' + pageId, moved)
        }
        break
      }
      case 'page.add': return object(args.page) ? page(args.lessonId, args.page.id, args.page) : undefined
      case 'lesson.add': return object(args.firstPage) ? page(args.id, args.firstPage.id, args.firstPage) : undefined
      case 'lesson.restore': return lesson(args.lesson)
      case 'course.replace':
        if (object(args.course) && Array.isArray(args.course.lessons)) {
          for (const item of args.course.lessons) {
            const error = await lesson(item)
            if (error) return error
          }
        }
        break
      case 'batch':
        if (!Array.isArray(args.calls)) return
        for (const nested of args.calls) {
          if (!object(nested) || typeof nested.op !== 'string') return { error: 'Each step needs an operation name and its arguments.' }
          const error = await visit(nested)
          if (error) return error
        }
    }
  }

  const ops = structuredClone(calls)
  for (const call of ops) {
    const error = await visit(call)
    if (error) return { ok: false as const, ...error }
  }
  return { ok: true as const, ops }
}
