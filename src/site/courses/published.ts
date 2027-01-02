// The courses someone can add who does not have them yet: Syntax's own, and the ones people published.
import { useEffect, useState } from 'react'
import { isLevel, LEVEL_NAMES, type CourseDoc } from '@syntax-platform/course'
import { logWarn } from '../core/log'
import { serverUrl } from '../core/server'
import { officialCourses } from '.'
import { coverOfDoc, EMPTY_PROGRESS, withDoc } from './fromDoc'
import { getUnitCircleStarterCourse } from './installCourse'
import type { SiteCourse } from './types'

/** All of Syntax's own, with The Unit Circle, which the Library does not offer by itself. */
export function coursesFromSyntax(): SiteCourse[] {
  const official = officialCourses()
  const circle = getUnitCircleStarterCourse()
  return official.some(course => course.id === circle.id) ? official : [...official, circle]
}

/** What the server says about one published course. */
export interface PublishedSummary {
  id: string
  name: string
  subject: string | null
  description: string | null
  colour: string | null
  picture: string | null
  level: string | null
  lessons: number
  publishedAt: number
  maker: { id: string; name: string; official: boolean } | null
}

/** Enough of a course to find it and draw its picture. Its lessons are only counted: it is read whole when it is added. */
function fromSummary(item: PublishedSummary): SiteCourse {
  return withDoc({
    id: item.id,
    name: item.name,
    subject: item.subject?.trim() || null,
    level: isLevel(item.level) ? LEVEL_NAMES[item.level] : null,
    author: item.maker?.name ?? '',
    maker: item.maker ?? null,
    quietLine: item.description?.trim() ?? '',
    cover: coverOfDoc({
      id: item.id,
      name: item.name,
      colour: (item.colour ?? undefined) as CourseDoc['colour'],
      picture: item.picture ?? undefined,
      subject: item.subject ?? undefined,
    }),
    lessons: Array.from({ length: Math.max(0, Math.floor(item.lessons || 0)) }, (_, index) => ({ id: `lesson-${index + 1}`, name: `Lesson ${index + 1}` })),
    progress: EMPTY_PROGRESS,
    addedAt: item.publishedAt || 0,
    createdAt: item.publishedAt || 0,
    origin: 'community',
    enabled: true,
    isSample: false,
  })
}

/** The server still calls this list `community`: older open tabs ask for it by that name. 100 is the most it sends. */
function listUrl(): string | null {
  const base = serverUrl()
  if (!base) return null
  return `${base === window.location.origin ? '' : base}/api/community?limit=100`
}

async function fetchPublished(url: string): Promise<SiteCourse[] | null> {
  if (navigator.onLine === false) return null
  try {
    const response = await fetch(url)
    const payload = response.ok ? ((await response.json()) as { courses?: unknown }) : null
    if (!payload || !Array.isArray(payload.courses)) {
      logWarn('search', 'search.published_failed', 'Published courses could not be loaded.', { status: response.status })
      return null
    }
    return (payload.courses as Array<Partial<PublishedSummary> | null>)
      .filter((item): item is PublishedSummary => typeof item?.id === 'string' && Boolean(item.id) && typeof item.name === 'string' && Boolean(item.name))
      .map(fromSummary)
  } catch (error) {
    logWarn('search', 'search.published_failed', 'Published courses could not be loaded.', { error: String(error) })
    return null
  }
}

let kept: readonly SiteCourse[] = []

/** Tests start with no published courses kept from an earlier one. */
export function resetPublishedForTest(): void {
  kept = []
}

/** The published courses, asked for each time `wanted` turns on. The last answer stands until the next one. */
export function usePublishedCourses(wanted: boolean): readonly SiteCourse[] {
  const [courses, setCourses] = useState(kept)
  useEffect(() => {
    const url = wanted ? listUrl() : null
    if (!url) return
    let active = true
    void fetchPublished(url).then(found => {
      if (!found) return
      if (JSON.stringify(found) !== JSON.stringify(kept)) kept = found
      if (active) setCourses(kept)
    })
    return () => {
      active = false
    }
  }, [wanted])
  return courses
}
