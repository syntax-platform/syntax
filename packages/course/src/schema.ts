// The course format as JSON Schema, built from the same declarations the checker uses, with each
// installed kind's input in place. This is what an editor, a model or the MCP is given.
import { z } from 'zod'
import { Course } from './doc.js'
import type { KindRegistry } from './kinds.js'
import { listOps } from './ops.js'

export function courseJsonSchema(kinds: KindRegistry): Record<string, unknown> {
  const schema = z.toJSONSchema(Course, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>
  schema.$defs = Object.fromEntries(
    kinds.list().map(kind => [
      `kind:${kind.kind}`,
      {
        description: kind.purpose,
        ...(z.toJSONSchema(kind.input, { io: 'input', unrepresentable: 'any' }) as object),
        examples: [kind.example],
        ...(kind.question ? { 'x-answer': z.toJSONSchema(kind.question.answer, { unrepresentable: 'any' }) } : {}),
      },
    ]),
  )
  schema.description =
    'A Syntax course. Each page names a kind; its "input" must match that kind in $defs (kind:<name>).'
  return schema
}

/** Every kind and every edit, a line each. What an AI reads first, and `syntax-course kinds`. */
export function listKinds(kinds: KindRegistry) {
  return {
    kinds: kinds.list().map(({ kind, purpose, task }) => ({ kind, purpose, task })),
    ops: listOps().map(({ op, purpose }) => ({ op, purpose })),
  }
}

/** What a kind takes, without what says nothing to its reader: an AI pays for every word of it. */
function fieldsOf(input: z.ZodType) {
  const { $schema: _, ...fields } = z.toJSONSchema(input, {
    unrepresentable: 'any', io: 'input',
    override: ({ jsonSchema }) => {
      if (jsonSchema.minLength === 1) delete jsonSchema.minLength
      delete jsonSchema.additionalProperties
      if (Math.abs(Number(jsonSchema.maximum)) >= 1e9) delete jsonSchema.maximum
      if (Math.abs(Number(jsonSchema.minimum)) >= 1e9) delete jsonSchema.minimum
    },
  })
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

/** One kind among several asked for at once: its fields and an example. All of each came to a quarter of a free chat. */
export function kindInShort(kinds: KindRegistry, name: string) {
  const found = kinds.get(name)
  return found && { kind: found.kind, purpose: found.purpose, fields: found.inWords?.() ?? inShort(fieldsOf(found.input) as Fields), example: found.example }
}

/** One kind whole: its input's schema, its answer, an example that passes the checker, and advice. */
export function readKind(kinds: KindRegistry, name: string) {
  const found = kinds.get(name)
  if (!found) return undefined
  const { kind, purpose, task, input, question, example, advice } = found
  return {
    kind, purpose, task,
    input: found.inWords?.() ?? fieldsOf(input),
    ...(question ? { answer: z.toJSONSchema(question.answer, { unrepresentable: 'any' }) } : {}),
    example, advice,
  }
}
