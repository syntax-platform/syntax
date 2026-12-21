// Lazy read-only loader for Syntax's official built-in courses (courses/*.syntax) so the server
// can enforce lesson locks on official courses in addition to Postgres-authored courses.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CourseDoc } from '@syntax-platform/course'

const COURSES_DIR = fileURLToPath(new URL('../../courses', import.meta.url))
let cached: Map<string, CourseDoc> | null = null

export function readOfficialCourses(): Map<string, CourseDoc> {
  if (cached) return cached
  const map = new Map<string, CourseDoc>()
  try {
    for (const entry of readdirSync(COURSES_DIR)) {
      if (!entry.endsWith('.syntax')) continue
      try {
        const raw = JSON.parse(readFileSync(path.join(COURSES_DIR, entry), 'utf8')) as CourseDoc
        if (raw && typeof raw.id === 'string' && Array.isArray(raw.lessons)) {
          map.set(raw.id, raw)
        }
      } catch {
        // Ignore malformed files outside core course catalog.
      }
    }
  } catch {
    // Official courses directory is optional in minimal deployments.
  }
  cached = map
  return map
}

export function officialCourseById(courseId: string): CourseDoc | null {
  return readOfficialCourses().get(courseId) ?? null
}
