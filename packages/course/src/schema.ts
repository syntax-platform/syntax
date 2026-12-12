// The course format as JSON Schema, built from the same declarations the checker uses, with each
// installed kind's input in place. This is what an editor, a model or the MCP is given.
import { z } from 'zod'
import { Course } from './doc.js'
import type { KindRegistry } from './kinds.js'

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

/** A plain reference of every kind, for a person or a model writing a course. */
export function kindReference(kinds: KindRegistry): string {
  return kinds
    .list()
    .map(kind =>
      [
        `## ${kind.kind}`,
        kind.purpose,
        `Usual task: ${kind.task}`,
        '',
        'Example input:',
        '```json',
        JSON.stringify(kind.example, null, 2),
        '```',
        '',
        ...kind.advice.map(line => `- ${line}`),
      ].join('\n'),
    )
    .join('\n\n')
}
