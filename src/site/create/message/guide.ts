// The page kinds, in the words the course core already uses, so a new kind shows up here
// on its own. The worked-out answer is left out: it is long, and the reader fills it in.
import { kindReference, type KindRegistry } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'

const HIDDEN = new Set(['graph'])

function withoutWorked(example: unknown): unknown {
  if (!example || typeof example !== 'object' || Array.isArray(example)) return example
  const copy = { ...(example as Record<string, unknown>) }
  delete copy.worked
  return copy
}

function shapeHint(kind: string, example: unknown): string {
  const rec = example && typeof example === 'object' && !Array.isArray(example) ? (example as Record<string, unknown>) : null
  if (!rec) return String(example ?? '')
  if (kind === 'text' && typeof rec.body === 'string') {
    return `read: ${typeof rec.title === 'string' ? rec.title : rec.body}`
  }
  if (kind === 'choose-one' && typeof rec.prompt === 'string' && Array.isArray(rec.choices)) {
    const labels = rec.choices
      .map(choice => (choice && typeof choice === 'object' && typeof (choice as { label?: unknown }).label === 'string' ? (choice as { label: string }).label : ''))
      .filter(Boolean)
    return `choose: ${rec.prompt} / ${labels.join(' / ')}`
  }
  if (kind === 'keypad' && typeof rec.prompt === 'string') return `type: ${rec.prompt}`
  if (kind === 'build-from-tiles' && typeof rec.line === 'string') return `tiles: ${rec.line}`
  if (kind === 'choose-many' && typeof rec.prompt === 'string') return `many: ${rec.prompt}`
  if (kind === 'match-pairs' && typeof rec.prompt === 'string') return `match: ${rec.prompt}`
  if (kind === 'put-in-order' && typeof rec.prompt === 'string') return `order: ${rec.prompt}`
  const dump = JSON.stringify(withoutWorked(example))
  return dump.length > 240 ? `${dump.slice(0, 240)}...` : dump
}

/** Purpose, advice and a one-line shape for every kind the core declares. */
export function kindGuide(kinds: KindRegistry = courseKinds()): string {
  const names = [...kindReference(kinds).matchAll(/^## (\S+)/gm)].map(match => match[1] ?? '')
  const lines: string[] = []
  for (const name of names) {
    const kind = kinds.get(name)
    // The designed graphs belong to one course of Syntax's own; a made course cannot use them well.
    if (!kind || HIDDEN.has(kind.kind)) continue
    lines.push(`${kind.kind}: ${kind.purpose}`)
    for (const line of kind.advice) lines.push(`- ${line}`)
    lines.push(`Shape: ${shapeHint(kind.kind, withoutWorked(kind.example))}`)
    lines.push('')
  }
  return lines.join('\n').trim()
}

export function authorExample<T>(example: T): T {
  return withoutWorked(example) as T
}
