// The course format as JSON Schema, built from the same declarations the checker uses, with each
// installed kind's input in place. This is what an editor, a model or the MCP is given.
import { z } from 'zod'
import { Course } from './doc.js'
import type { LessonType, LessonTypes } from './lesson-types.js'
import { listOps } from './ops.js'

export function courseJsonSchema(lessonTypes: LessonTypes): Record<string, unknown> {
  const schema = z.toJSONSchema(Course, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>
  schema.$defs = Object.fromEntries(
    lessonTypes.list().map(lessonType => [
      `kind:${lessonType.kind}`,
      {
        description: lessonType.purpose,
        ...(z.toJSONSchema(lessonType.input, { io: 'input', unrepresentable: 'any' }) as object),
        examples: [lessonType.example],
        ...(lessonType.question ? { 'x-answer': z.toJSONSchema(lessonType.question.answer, { unrepresentable: 'any' }) } : {}),
      },
    ]),
  )
  schema.description =
    'A Syntax course. Each page names its lesson type in "kind"; its "input" must match that type in $defs (kind:<name>).'
  return schema
}

/** Every lesson type and every edit, a line each. What an AI reads first, and `syntax-course types`. */
export function listLessonTypes(lessonTypes: LessonTypes) {
  return {
    lessonTypes: lessonTypes.list().map(({ kind, purpose, task }) => ({ kind, purpose, task })),
    ops: listOps().map(({ op, purpose }) => ({ op, purpose })),
  }
}

/** What a lesson type takes, without what says nothing to its reader: an AI pays for every word of it. */
const SERVER_MADE = ['worked']
function fieldsOf(found: LessonType) {
  const { input } = found.authoring ?? found
  const { $schema: _, ...fields } = z.toJSONSchema(input, {
    unrepresentable: 'any', io: 'input',
    override: ({ jsonSchema }) => {
      if (jsonSchema.minLength === 1) delete jsonSchema.minLength
      delete jsonSchema.additionalProperties
      if (Math.abs(Number(jsonSchema.maximum)) >= 1e9) delete jsonSchema.maximum
      if (Math.abs(Number(jsonSchema.minimum)) >= 1e9) delete jsonSchema.minimum
    },
  })
  if (found.warnWithoutWhy && fields.properties?.why && !fields.required?.includes('why')) fields.required = [...fields.required ?? [], 'why']
  // What Syntax works out itself is never the author's to write, so it is not in the shape they are shown.
  for (const made of SERVER_MADE) {
    if (fields.properties) delete (fields.properties as Record<string, unknown>)[made]
    if (fields.required) fields.required = fields.required.filter(name => name !== made)
  }
  return fields
}

type Fields = { type?: unknown; properties?: Record<string, Fields>; required?: string[]; items?: Fields; enum?: unknown[] }
/** "prompt, controls: [{name, min?}], form?: any | number" */
function inShort({ properties = {}, required = [] }: Fields): string {
  return Object.entries(properties).map(([name, field]) => {
    const inner = field.items?.properties ? `[{${inShort(field.items)}}]` : field.properties ? `{${inShort(field)}}` : field.enum ? field.enum.join(' | ') : field.type === 'array' ? '[]' : ''
    return `${name}${required.includes(name) ? '' : '?'}${inner && `: ${inner}`}`
  }).join(', ')
}

/** One lesson type among several asked for at once: its fields and an example. All of each came to a quarter of a free chat. */
export function lessonTypeInShort(lessonTypes: LessonTypes, name: string) {
  const found = lessonTypes.get(name)
  if (!found) return undefined
  const { example } = found.authoring ?? found
  return { kind: found.kind, purpose: found.purpose, fields: found.inWords?.() ?? inShort(fieldsOf(found) as Fields), example }
}

/** One lesson type whole: its input's schema, its answer, an example that passes the checker, and advice. */
export function readLessonType(lessonTypes: LessonTypes, name: string) {
  const found = lessonTypes.get(name)
  if (!found) return undefined
  const { kind, purpose, task, question, advice } = found
  const { example } = found.authoring ?? found
  return {
    kind, purpose, task,
    input: found.inWords?.() ?? fieldsOf(found),
    ...(question ? { answer: z.toJSONSchema(question.answer, { unrepresentable: 'any' }) } : {}),
    example, advice,
  }
}
