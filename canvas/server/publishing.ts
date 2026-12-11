import { isCommunityCategory, type Canvas, type CommunityItem } from '../shared/types.ts'

const MAX_DESCRIPTION = 280

/** Exclude welcome tour frames from publication. */
export function publishableFrames(canvas: Canvas) {
  return canvas.frames.filter((frame) => !frame.demo)
}

export function parsePublication(body: unknown): { description: string; category: CommunityItem['category'] } | string {
  const { description, category } = (body ?? {}) as { description?: unknown; category?: unknown }
  if (category !== undefined && !isCommunityCategory(category)) return 'invalid publication category'
  if (description !== undefined && typeof description !== 'string') return 'description must be text'
  const clean = (description ?? '').trim()
  if (clean.length > MAX_DESCRIPTION) return `description must be ${MAX_DESCRIPTION} characters or fewer`
  return { description: clean, category: category ?? 'subject' }
}
