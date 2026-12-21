// Tiny shared helpers for the Syntax Create space tabs.
import { whenInWords } from '../../ai/names'
import { aiChoice } from '../ai'
import type { AiName } from '../contract'

export function aiHrefForName(name: string): string {
  const lower = name.toLowerCase()
  if (lower.includes('claude')) return aiChoice('claude').href
  if (lower.includes('gemini')) return aiChoice('gemini').href
  if (lower.includes('chatgpt') || lower.includes('openai')) return aiChoice('chatgpt').href
  return aiChoice('claude').href
}

export function aiKeyForName(name: string): AiName | null {
  const lower = name.toLowerCase()
  if (lower.includes('claude')) return 'claude'
  if (lower.includes('gemini')) return 'gemini'
  if (lower.includes('chatgpt') || lower.includes('openai')) return 'chatgpt'
  return null
}

export function formatSince(at: number): string {
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

import type { MadeCourse } from './createClient'

export function formatChanged(at: number): string {
  return `Changed ${whenInWords(at)}`
}

export type CourseStatusKind = 'private' | 'changed' | 'published'

export function courseStatusOf(course: MadeCourse): { kind: CourseStatusKind; label: string } {
  if (!course.listed) return { kind: 'private', label: 'Only You' }
  if (course.publishedVersion !== null && course.version > course.publishedVersion) {
    return { kind: 'changed', label: 'Changes Not Published' }
  }
  return { kind: 'published', label: 'Published' }
}

export function pageCountOf(course: MadeCourse): number {
  return course.doc?.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0) ?? 0
}
