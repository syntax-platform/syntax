// What the Showcase hangs on its wall, read from the registry a lesson plays from. A new kind registered in
// packages/course with a view in course/pages.tsx appears here by itself.
import { z } from 'zod'
import { DESIGNED_GRAPHS, motionPage, type CourseDoc, type DesignedGraph, type KindDeclaration, type PageDoc } from '@syntax-platform/course'
import { KIND_NAMES, kindName } from '../site/create/pagePreview'
import { canDrawPage } from '../site/course/pages'
import { siteCourseKinds } from '../site/course/kinds'

export interface Exhibit {
  id: string
  name: string
  purpose: string
  /** Missing for a picture that sits above a page's own component. */
  declaration?: KindDeclaration
  pages: PageDoc[]
}

const firstSentence = (text: string) => /^.*?[.!?](?=\s|$)/s.exec(text)?.[0] ?? text

/** Every kind a lesson can play, in the order Create names them, and any newer kind after those. */
export function exhibits(kinds: readonly KindDeclaration[] = siteCourseKinds.list(), draws: (kind: string) => boolean = canDrawPage): Exhibit[] {
  const known = Object.keys(KIND_NAMES)
  const place = (kind: string) => (known.includes(kind) ? known.indexOf(kind) : known.length)
  return kinds
    .filter(declaration => draws(declaration.kind))
    .sort((a, b) => place(a.kind) - place(b.kind) || a.kind.localeCompare(b.kind))
    .map(declaration => ({
      id: declaration.kind,
      name: kindName(declaration.kind),
      purpose: firstSentence(declaration.purpose),
      declaration,
      pages: [{ id: `show-${declaration.kind}`, kind: declaration.kind, input: structuredClone(declaration.example) } as PageDoc],
    }))
}

const reading = (id: string, before: PageDoc['before'], body: string): PageDoc => ({ id, kind: 'text', before, input: { body } })

/** What can stand above any page: the moving graphs, a chart and a block of code. */
export function figures(): Exhibit[] {
  return [
    {
      id: 'moving-graph',
      name: 'Moving Graph',
      purpose: 'A drawn graph the learner drags, placed above any page.',
      pages: (Object.keys(DESIGNED_GRAPHS) as DesignedGraph[]).map(graph => motionPage(`show-${graph}`, graph)),
    },
    {
      id: 'chart',
      name: 'Bar Chart',
      purpose: 'A small chart to read before answering.',
      pages: [reading('show-chart', [{ figure: {
        type: 'bars', title: 'Cups of tea by day', unit: 'cups',
        bars: [{ label: 'Mon', value: 3 }, { label: 'Tue', value: 5 }, { label: 'Wed', value: 2 }, { label: 'Thu', value: 6 }, { label: 'Fri', value: 4 }],
      } }], 'Thursday is the tallest bar, so it had the most tea.')],
    },
    {
      id: 'code',
      name: 'Code Block',
      purpose: 'A short program to read before answering.',
      pages: [reading('show-code', [{ figure: { type: 'code', code: 'total = 0\nfor n in [2, 3, 5]:\n    total = total + n\nprint(total)' } }], 'The loop adds each number to the total, so this prints 10.')],
    },
  ]
}

const FROM_COURSES = 5

/** Pages of each kind out of Syntax's own courses, taken a course at a time so they differ. */
export function coursePages(courses: Iterable<CourseDoc>): Map<string, PageDoc[]> {
  const byCourse = [...courses].map(course => course.lessons.flatMap(lesson => lesson.pages))
  const found = new Map<string, PageDoc[]>()
  for (const kind of new Set(byCourse.flat().map(page => page.kind))) {
    const shelves = byCourse.map(pages => pages.filter(page => page.kind === kind))
    const picked: PageDoc[] = []
    for (let row = 0; picked.length < FROM_COURSES && shelves.some(shelf => shelf[row]); row += 1) {
      picked.push(...shelves.flatMap(shelf => shelf[row] ?? []))
    }
    found.set(kind, picked.slice(0, FROM_COURSES))
  }
  return found
}

/** A page as its author writes it. "worked" is worked out by Syntax, never typed. */
export function authored(page: PageDoc): unknown {
  const { input, ...rest } = page
  if (!input || typeof input !== 'object' || !('worked' in input)) return page
  const { worked: _worked, ...written } = input as Record<string, unknown>
  return { ...rest, input: written }
}

/** JSON that keeps a short object or list on one line, so a page reads at a glance. */
export function tidyJson(value: unknown, width = 64, indent = ''): string {
  const flat = JSON.stringify(value)
  if (value === null || typeof value !== 'object') return flat
  const spaced = Array.isArray(value)
    ? `[${value.map(item => tidyJson(item, Infinity)).join(', ')}]`
    : `{ ${Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => `${JSON.stringify(key)}: ${tidyJson(item, Infinity)}`).join(', ')} }`
  if (indent.length + spaced.length <= width) return spaced
  const deeper = `${indent}  `
  const lines = Array.isArray(value)
    ? value.map(item => deeper + tidyJson(item, width, deeper))
    : Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => `${deeper}${JSON.stringify(key)}: ${tidyJson(item, width, deeper)}`)
  const [open, close] = Array.isArray(value) ? '[]' : '{}'
  return `${open}\n${lines.join(',\n')}\n${indent}${close}`
}

export interface Field { name: string; shape: string; needed: boolean; about: string }

interface Shape {
  type?: string; description?: string; enum?: unknown[]; const?: unknown; items?: Shape; anyOf?: Shape[]; oneOf?: Shape[]
  properties?: Record<string, Shape>; required?: string[]; minItems?: number; maxItems?: number; maxLength?: number; minimum?: number; maximum?: number
}

function sayShape(shape: Shape): string {
  if (shape.enum) return shape.enum.map(String).join(', ')
  if (shape.const !== undefined) return String(shape.const)
  if (shape.type === 'array') {
    const { minItems: least, maxItems: most } = shape
    const many = least && most ? `${least} to ${most}` : most ? `Up to ${most}` : least ? `${least} or more` : 'Any number'
    return `List, ${many.toLowerCase()}`
  }
  if (shape.type === 'string') return shape.maxLength ? `Text, up to ${shape.maxLength} letters` : 'Text'
  if (shape.type === 'number' || shape.type === 'integer') return 'Number'
  if (shape.type === 'boolean') return 'Yes or no'
  if (shape.anyOf ?? shape.oneOf) return 'One of several shapes'
  return 'Group'
}

/** The fields of a kind's input, one flat row each, with the parts of a list item under it. */
export function fieldsOf(declaration: KindDeclaration): Field[] {
  let root: Shape
  try {
    root = z.toJSONSchema(declaration.input, { io: 'input', unrepresentable: 'any' }) as Shape
  } catch {
    return []
  }
  const rows = (shape: Shape, before: string): Field[] => Object.entries(shape.properties ?? {})
    .filter(([name]) => name !== 'worked')
    .flatMap(([name, field]) => [
      { name: before + name, shape: sayShape(field), needed: !!shape.required?.includes(name), about: field.description ?? '' },
      ...(before ? [] : rows(field.items ?? field, `${name}.`)),
    ])
  return rows(root, '')
}
