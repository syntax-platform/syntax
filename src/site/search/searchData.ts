import { readBackupKeys } from '../core/storage/backupKeys'
import { useEffect, useMemo, useState } from 'react'
import {
  SITE_COURSES_EVENT,
  useSiteCourses,
  type SiteCourse,
} from '../courses'
import { lessonToFinishFirst } from '../course/courseReading'
import { logInfo } from '../core/log'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import type { LibraryCourse } from '../library/libraryModel'
import type { ColorModePreference, ResolvedColorMode } from '../core/theme/colorMode'
import {
  buildSettingsEntries,
  type SearchCatalogStatus,
  type SearchLessonItem,
  type SearchLessonStatus,
  type SearchRecentEntry,
  type SearchSettingItem,
} from './searchModel'

const RECENT_STORAGE_KEY = 'syntax.search.recent.v1'
const RECENT_EVENT = 'syntax:search-recent-changed'
const RECENT_LIMIT = 5

export function readRecentSearches(): SearchRecentEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const valid: SearchRecentEntry[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Partial<SearchRecentEntry>
      if (
        typeof rec.id === 'string' &&
        (rec.kind === 'course' || rec.kind === 'lesson') &&
        typeof rec.title === 'string' &&
        typeof rec.meta === 'string' &&
        typeof rec.path === 'string'
      ) {
        valid.push({
          id: rec.id,
          kind: rec.kind,
          title: rec.title,
          meta: rec.meta,
          path: rec.path,
          hue: rec.hue ?? 'blue',
          art: rec.art ?? 'slope',
          openedAt: typeof rec.openedAt === 'number' ? rec.openedAt : 0,
        })
      }
    }
    return valid.slice(0, RECENT_LIMIT)
  } catch {
    return []
  }
}

export function recordRecentSearch(entry: Omit<SearchRecentEntry, 'openedAt'>): void {
  try {
    const current = readRecentSearches().filter(item => item.path !== entry.path)
    const next: SearchRecentEntry[] = [{ ...entry, openedAt: Date.now() }, ...current].slice(
      0,
      RECENT_LIMIT,
    )
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(RECENT_EVENT))
    }
  } catch {
    // Ignore storage errors.
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(RECENT_STORAGE_KEY)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(RECENT_EVENT))
    }
  } catch {
    // Ignore storage errors.
  }
}

export function buildInstalledLessons(courses: readonly SiteCourse[]): SearchLessonItem[] {
  const lessons: SearchLessonItem[] = []

  for (const course of courses) {
    if (!course.enabled) continue
    const completed = new Set(course.progress.completedLessonIds)
    let markedNext = false

    course.lessons.forEach((lesson, idx) => {
      const finishFirst = lessonToFinishFirst(course, lesson.id)
      let status: SearchLessonStatus = 'not-started'
      if (completed.has(lesson.id)) {
        status = 'finished'
      } else if (course.progress.lastOpenedLessonId === lesson.id) {
        status = 'in-progress'
        markedNext = true
      } else if (finishFirst) {
        status = 'locked'
      } else if (!markedNext) {
        status = 'next'
        markedNext = true
      }

      const coursePath = `/course/${encodeURIComponent(course.id)}`
      lessons.push({
        id: lesson.id,
        courseId: course.id,
        courseName: course.name,
        lessonNumber: idx + 1,
        title: lesson.name,
        status,
        lockedBy: status === 'locked' ? finishFirst : null,
        path: status === 'locked'
          ? coursePath
          : `${coursePath}/lesson/${encodeURIComponent(lesson.id)}`,
      })
    })
  }

  return lessons
}

export function downloadSyntaxBackup(): boolean {
  try {
    const data = readBackupKeys()
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        data,
      },
      null,
      2,
    )
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const dateStamp = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `syntax-backup-${dateStamp}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    logInfo('search', 'search.backup_downloaded', 'Downloaded local Syntax backup.', {
      keyCount: Object.keys(data).length,
    })
    return true
  } catch {
    return false
  }
}

function readSearchPreviewMode(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return sessionStorage.getItem('syntax.search.preview-mode')
  } catch {
    return null
  }
}

export interface UseSearchIndexInput {
  installedCourses: readonly LibraryCourse[]
  catalogStatus: SearchCatalogStatus
  isOffline: boolean
  soundOn: boolean
  colorMode: ColorModePreference
  resolvedTheme: ResolvedColorMode
  isSignedIn: boolean
}

export interface SearchIndexData {
  installedCourses: readonly LibraryCourse[]
  lessons: SearchLessonItem[]
  catalogCourses: LibraryCourse[]
  settings: SearchSettingItem[]
  recent: SearchRecentEntry[]
  catalogStatus: SearchCatalogStatus
  isOffline: boolean
}

export function useSearchIndex({
  installedCourses,
  catalogStatus,
  isOffline,
  soundOn,
  colorMode,
  resolvedTheme,
  isSignedIn,
}: UseSearchIndexInput): SearchIndexData {
  const { courses: siteCourses, available: availableCourses } = useSiteCourses()
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const bump = () => setRevision(r => r + 1)
    const events = [RECENT_EVENT, SITE_COURSES_EVENT, 'storage']
    for (const evt of events) {
      window.addEventListener(evt, bump)
    }
    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, bump)
      }
    }
  }, [])

  const previewMode = useMemo(() => readSearchPreviewMode(), [revision])

  const lessons = useMemo(
    () => buildInstalledLessons(siteCourses),
    [siteCourses],
  )

  const catalogCourses = useMemo(
    () => availableCourses.map(siteCourseToLibraryCourse),
    [availableCourses],
  )

  const settings = useMemo(
    () => buildSettingsEntries({ soundOn, colorMode, resolvedTheme, isSignedIn }),
    [soundOn, colorMode, resolvedTheme, isSignedIn],
  )

  const recent = useMemo(() => {
    if (previewMode === 'empty-recent') return []
    const validCourseIds = new Set(siteCourses.map(c => c.id))
    const validLessonPaths = new Set(lessons.map(l => l.path))
    return readRecentSearches().filter(entry => {
      if (entry.kind === 'course') return validCourseIds.has(entry.id)
      if (entry.kind === 'lesson') return validLessonPaths.has(entry.path)
      return true
    })
  }, [previewMode, revision, siteCourses, lessons])

  const effectiveStatus: SearchCatalogStatus =
    previewMode === 'loading'
      ? 'loading'
      : previewMode === 'failed'
        ? 'failed'
        : catalogStatus

  const effectiveOffline = previewMode === 'offline' ? true : isOffline

  return {
    installedCourses,
    lessons,
    catalogCourses,
    settings,
    recent,
    catalogStatus: effectiveStatus,
    isOffline: effectiveOffline,
  }
}
