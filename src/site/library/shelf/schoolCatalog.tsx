import type { ReactElement } from 'react'
import type { ClassDoc, School } from './model'

export interface SchoolDirectoryEntry {
  school: School
  code: string
  link: string
  tagline: string
}

/** Join codes and shareable links for the available placeholder schools. */
const SCHOOL_META: Readonly<Record<string, { code: string; tagline: string }>> = {
  'example-academy': {
    code: 'ACADEMY',
    tagline: 'Grades 8 to 12 · Math, Science, Computing, English and more',
  },
  'example-tutoring': {
    code: 'TUTOR',
    tagline: 'Grades 7 to 10 · Extra practice and reading sessions',
  },
  'example-coding-club': {
    code: 'CODING',
    tagline: 'Grades 8 to 10 · Games, robotics and hands-on projects',
  },
}

export function buildSchoolDirectory(schools: ReadonlyMap<string, School>): SchoolDirectoryEntry[] {
  const out: SchoolDirectoryEntry[] = []
  for (const school of schools.values()) {
    const meta = SCHOOL_META[school.id] ?? {
      code: school.id.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase(),
      tagline: `Grades ${school.grades.join(', ')}`,
    }
    out.push({
      school,
      code: meta.code,
      link: `https://syntax.school/join/${school.id}`,
      tagline: meta.tagline,
    })
  }
  return out
}

/**
 * Matches a pasted school link, join code, or school name without asking questions
 * the learner might not know.
 */
export function matchSchoolByCodeOrLink(
  rawInput: string,
  directory: readonly SchoolDirectoryEntry[],
): SchoolDirectoryEntry | null {
  const cleaned = rawInput.trim().toLowerCase()
  if (!cleaned) return null

  const normalizedToken = cleaned
    .replace(/^https?:\/\/[^/]+\/?/i, '')
    .replace(/^(join|school|schools|library)\//i, '')
    .replace(/[^a-z0-9-]/g, '')

  for (const entry of directory) {
    const id = entry.school.id.toLowerCase()
    const code = entry.code.toLowerCase()
    const name = entry.school.name.toLowerCase()
    if (
      cleaned === code ||
      cleaned === id ||
      cleaned === name ||
      normalizedToken === id ||
      normalizedToken === code ||
      cleaned.includes(id) ||
      (cleaned.length >= 3 && (name.includes(cleaned) || code.startsWith(cleaned)))
    ) {
      return entry
    }
  }
  return null
}

/** Current-year classes for a school (excluding past school years). */
export function currentClassesForSchool(
  school: School,
  classes: ReadonlyMap<string, ClassDoc>,
  today: string,
): ClassDoc[] {
  const currentYear =
    school.years.find(y => y.starts <= today && today <= y.ends) ?? school.years[school.years.length - 1]
  const seen = new Set<string>()
  const out: ClassDoc[] = []
  for (const placed of school.classes) {
    if (currentYear && placed.year !== currentYear.id) continue
    if (seen.has(placed.class)) continue
    const doc = classes.get(placed.class)
    if (!doc) continue
    seen.add(placed.class)
    out.push(doc)
  }
  return out
}

/** Crisp vector school crest icon for tabs, class tiles, and school headers. */
export function SchoolCrest({ mark, size = 18 }: { mark: string; size?: number }): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="sx-school-crest-svg"
    >
      {mark === 'spark' ? (
        <path
          d="M10 2.5L12.1 7.9L17.5 10L12.1 12.1L10 17.5L7.9 12.1L2.5 10L7.9 7.9L10 2.5Z"
          fill="currentColor"
        />
      ) : mark === 'code' || mark === 'circuit' ? (
        <>
          <rect x="4.5" y="4.5" width="11" height="11" rx="2.6" stroke="currentColor" strokeWidth="2" />
          <path
            d="M8.5 8L6.8 10L8.5 12M11.5 8L13.2 10L11.5 12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <path
          d="M10 2.2L16.5 4.8V9.8C16.5 13.9 13.7 16.9 10 18.2C6.3 16.9 3.5 13.9 3.5 9.8V4.8L10 2.2Z"
          fill="currentColor"
        />
      )}
    </svg>
  )
}
