// One source for page kind names and one-line previews, shared by Create and the chat card.

import { saysOf } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'

export function kindName(kind: string): string {
  return siteCourseKinds.get(kind)?.name ?? kind.replace(/(^|-)(\w)/g, (_, gap: string, letter: string) => (gap ? ' ' : '') + letter.toUpperCase())
}

export function previewLine(input: Record<string, unknown>, fallback = ''): string {
  for (const key of ['prompt', 'title', 'body', 'text', 'why']) {
    const value = key === 'body' ? saysOf(input) : input[key]
    if (typeof value === 'string' && value.trim()) {
      const clean = value.trim().replace(/\s+/g, ' ')
      return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean
    }
  }
  return fallback || 'Interactive page'
}
