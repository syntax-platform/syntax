import type { PageDoc } from './doc.js'

export const SCHEMA_VERSION = 1

export const DESIGNED_GRAPHS = {
  'cm-1': 'Distance over time: drag a point along the line',
  'cm-2': 'Average speed: distance over a stretch of time',
  'cm-3': 'Steeper curves: rise for the same step across',
  'cm-4': 'Turning points: drag the peak of a path',
  'cm-5': 'Area under a path',
  'cm-6': 'Acceleration',
  'cm-7': 'Curved trajectories',
  'cm-8': 'Putting motion together',
} as const

export type DesignedGraph = keyof typeof DESIGNED_GRAPHS

// Preserve the original interactions as figures. New graphs are authored as plots.
export function motionPage(id: string, motion: DesignedGraph): PageDoc {
  return { id, kind: 'text', task: 'Drag the graph', before: [{ motion }], input: { body: DESIGNED_GRAPHS[motion] } }
}

/** Lines of a robot that read whole pages out, in courses tried on 1 January 2027. They would read out nothing now. */
function withoutAloud(page: any) {
  if (!page || typeof page !== 'object' || !('aloud' in page)) return page
  const { aloud: _, ...rest } = page
  return rest
}

// Older course files still open. Syntax's first export (schemaVersion 1) kept a lesson's text in
// "body"; here it becomes the lesson's first text page. Every change is reported, never silent.
export interface Upgraded {
  input: unknown
  notes: string[]
}

export function upgradeCourse(input: unknown): Upgraded {
  const notes: string[] = []
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { input, notes }
  // A file written by hand may hold its plan beside the course (trail.ts). It is for its author, and no part of the course.
  const { plan: _, ...course } = input as Record<string, unknown>
  // Each has one possible value, so a course that leaves them out means them.
  if (course.schemaVersion === undefined) {
    course.schemaVersion = SCHEMA_VERSION
    notes.push(`schemaVersion was left out and read as ${SCHEMA_VERSION}.`)
  }
  if (course.kind === undefined) {
    course.kind = 'course'
    notes.push('kind was left out and read as "course".')
  }
  if (Array.isArray(course.lessons)) {
    course.lessons = course.lessons.map((lesson, index) => {
      if (!lesson || typeof lesson !== 'object') return lesson
      const { body, ...rest } = lesson as Record<string, unknown>
      if (Array.isArray(rest.pages)) {
        return { ...lesson, pages: rest.pages.map((sent, pi) => {
          const page = withoutAloud(sent)
          const motion = page?.input?.graph
          if (page?.kind !== 'graph' || typeof motion !== 'string' || !Object.hasOwn(DESIGNED_GRAPHS, motion)) return page
          notes.push(`lessons[${index}].pages[${pi}] keeps its graph as a figure.`)
          const upgraded = motionPage(page.id, motion as DesignedGraph)
          return { ...page, ...upgraded, task: page.task ?? upgraded.task,
            before: [...(Array.isArray(page.before) ? page.before : []), ...upgraded.before!] }
        }) }
      }
      if (typeof body !== 'string' || 'pages' in rest) return lesson
      notes.push(`lessons[${index}].body became the lesson's first text page.`)
      return { ...rest, pages: [{ id: 'text-1', kind: 'text', input: { body } }] }
    })
  }
  return { input: course, notes }
}
