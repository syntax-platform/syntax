// Tiny shared helpers for the Syntax Create space tabs.
import type { CourseDoc } from '@syntax-platform/course'
import { whenInWords } from '../../ai/names'
import { aiChoice } from '../ai'
import type { AiName } from '../contract'
import type { MadeCourse } from './createClient'

export type CourseStatus = 'only-you' | 'published' | 'changes'

export function courseStatusOf(course: MadeCourse): { status: CourseStatus; label: string } {
  if (!course.listed) return { status: 'only-you', label: 'Only You' }
  if (course.publishedVersion !== null && course.version > course.publishedVersion) {
    return { status: 'changes', label: 'Changes Not Published' }
  }
  return { status: 'published', label: 'Published' }
}

export function pageCountOf(course: MadeCourse, doc?: CourseDoc | null): number | null {
  const source = doc ?? course.doc
  if (!source) return null
  return source.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)
}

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

export function formatChanged(at: number): string {
  return `Updated ${whenInWords(at)}`
}
