import { useCallback, useEffect, useState } from 'react'
import { logInfo, logWarn } from '../core/log'
import type { CourseCoverHue } from './libraryModel'

/*
 * Schools and their classes. A person never adds a class on its own: they join a school, from a
 * link or a code the school gave them, and tick the classes they take. Every school, teacher and
 * class here is a placeholder until schools publish their own.
 */

export interface SchoolClass {
  id: string
  name: string
  teacher: string
  hue: CourseCoverHue
  /** Courses of the class, by course id. Ids this device does not know fall back to the subject. */
  courseIds: readonly string[]
  subject: string
  /** The school year is over: the class lives under Past Classes. */
  past?: boolean
  year: string
}

export interface School {
  id: string
  name: string
  code: string
  hue: CourseCoverHue
  classes: readonly SchoolClass[]
}

export const SCHOOLS: readonly School[] = [
  {
    id: 'example-academy',
    name: 'Example Academy',
    code: 'ACADEMY',
    hue: 'blue',
    classes: [
      { id: 'ea-math-9', name: 'Math 9', teacher: 'Teacher A', hue: 'blue', subject: 'Math', year: '2026 to 2027', courseIds: ['sample-counting-arrangements', 'sample-modular-clocks'] },
      { id: 'ea-science-9', name: 'Science 9', teacher: 'Teacher B', hue: 'teal', subject: 'Science', year: '2026 to 2027', courseIds: ['sample-orbits-and-gravity', 'sample-springs-and-pendulums', 'sample-patterns-in-sound'] },
      { id: 'ea-computing-9', name: 'Computing 9', teacher: 'Teacher C', hue: 'violet', subject: 'Computing', year: '2026 to 2027', courseIds: ['sample-boolean-circuits', 'sample-sorting-and-order'] },
      { id: 'ea-math-8', name: 'Math 8', teacher: 'Teacher A', hue: 'indigo', subject: 'Math', year: '2025 to 2026', past: true, courseIds: ['sample-modular-clocks'] },
    ],
  },
  {
    id: 'example-tutoring',
    name: 'Example Tutoring',
    code: 'TUTORING',
    hue: 'amber',
    classes: [
      { id: 'et-data', name: 'Data Club', teacher: 'Teacher D', hue: 'amber', subject: 'Data', year: '2026 to 2027', courseIds: ['sample-charts-that-tell-truth'] },
      { id: 'et-science', name: 'Science Help', teacher: 'Teacher E', hue: 'coral', subject: 'Science', year: '2026 to 2027', courseIds: ['sample-patterns-in-sound'] },
    ],
  },
]

/**
 * Finds a school from what a person pasted: its code ("academy"), or a link that carries one
 * (".../#/library?join=ACADEMY"). Spaces, case and a trailing slash do not matter.
 */
export function findSchoolFromCodeOrLink(raw: string): School | null {
  const text = raw.trim()
  if (!text) return null
  let code = text
  const match = /[?&]join=([^&#\s]+)/i.exec(text)
  if (match?.[1]) code = decodeURIComponent(match[1])
  code = code.replace(/[\s/-]+/g, '').toUpperCase()
  return SCHOOLS.find(school => school.code === code) ?? null
}

export interface JoinedSchool {
  schoolId: string
  classIds: string[]
}

const STORAGE_KEY = 'syntax.library.schools.v1'
const CHANGED_EVENT = 'syntax:schools-changed'

export function readJoinedSchools(): JoinedSchool[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap(item => {
      if (!item || typeof item !== 'object') return []
      const { schoolId, classIds } = item as Record<string, unknown>
      const school = SCHOOLS.find(s => s.id === schoolId)
      if (!school || !Array.isArray(classIds)) return []
      const known = classIds.filter((id): id is string => typeof id === 'string' && school.classes.some(c => c.id === id))
      return known.length > 0 ? [{ schoolId: school.id, classIds: known }] : []
    })
  } catch (error) {
    logWarn('library', 'library.schools_read_failed', 'Saved schools could not be read, so none are shown.', {
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}

function writeJoinedSchools(next: JoinedSchool[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch (error) {
    logWarn('library', 'library.schools_save_failed', 'Schools could not be saved on this device.', {
      error: error instanceof Error ? error.message : String(error),
    })
  }
  window.dispatchEvent(new Event(CHANGED_EVENT))
}

/** Sets the classes a person takes at one school. No classes left means the school is left. */
export function setSchoolClasses(schoolId: string, classIds: string[]): void {
  const rest = readJoinedSchools().filter(entry => entry.schoolId !== schoolId)
  const next = classIds.length > 0 ? [...rest, { schoolId, classIds: [...new Set(classIds)] }] : rest
  logInfo('library', 'library.school_classes_set', 'Changed the classes kept from a school.', {
    schoolId,
    classCount: classIds.length,
  })
  writeJoinedSchools(next)
}

export function useJoinedSchools(): JoinedSchool[] {
  const [joined, setJoined] = useState<JoinedSchool[]>(readJoinedSchools)
  const refresh = useCallback(() => setJoined(readJoinedSchools()), [])
  useEffect(() => {
    window.addEventListener(CHANGED_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(CHANGED_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [refresh])
  return joined
}

export function schoolById(id: string): School | undefined {
  return SCHOOLS.find(school => school.id === id)
}
