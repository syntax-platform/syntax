import { useEffect, useMemo, useState } from 'react'
import { topics as COURSE_CATALOG_TOPICS } from '../../courses/catalog'
import type { CommunityCatalogState } from '../../core/community'
import type { SyntaxPackageManifest } from '../../core/packages'
import { useInstalledPackages, type InstalledPackageRecord } from '../../core/registry'
import {
  MPM2D_LESSON_INDEX,
  THINKING_IN_CODE_LESSONS,
  readMpm2dProgressSummary,
  readThinkingInCodeProgressSummary,
} from '../../packages/courseMeta'
import { CS_PROGRESS_EVENT, readLocalCourseProgress } from '../../services/progress'
import { logInfo } from '../log'
import type { CourseArtKind, CourseCoverHue, LibraryCourse } from '../library/libraryModel'
import type { ColorModePreference, ResolvedColorMode } from '../theme/colorMode'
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

const HUE_CYCLE: readonly CourseCoverHue[] = [
  'blue',
  'violet',
  'amber',
  'rose',
  'green',
  'teal',
  'indigo',
  'emerald',
  'sky',
  'orange',
  'coral',
  'plum',
]

const ART_CYCLE: readonly CourseArtKind[] = [
  'slope',
  'path',
  'wave',
  'dice',
  'dots',
  'gate',
  'bars',
  'tree',
  'orbit',
  'angle',
  'arc',
  'sort',
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function mapTopicIdToSubject(topicId: string): string {
  if (topicId === 'computer-science' || topicId === 'python' || topicId === 'technology') {
    return 'Computer science'
  }
  if (topicId === 'data-analysis') return 'Data'
  if (topicId === 'science') return 'Science'
  return 'Math'
}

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
    // ignore storage errors
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(RECENT_STORAGE_KEY)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(RECENT_EVENT))
    }
  } catch {
    // ignore storage errors
  }
}

function readMpm2dCompletedSet(): Set<string> {
  const out = new Set<string>()
  try {
    const raw = localStorage.getItem('mpm2d-brilliant-progress-v1')
    if (!raw) return out
    const parsed = JSON.parse(raw) as { completed?: Record<string, { correct: number; total: number }> }
    if (!parsed?.completed || typeof parsed.completed !== 'object') return out
    for (const [id, stat] of Object.entries(parsed.completed)) {
      if (stat && (stat.total === 0 || stat.correct > 0)) {
        out.add(id)
      }
    }
  } catch {
    // ignore
  }
  return out
}

function readMpm2dResumedSet(): Set<string> {
  const out = new Set<string>()
  try {
    const raw = localStorage.getItem('mpm2d-resume-v1')
    if (!raw) return out
    const parsed = JSON.parse(raw) as Record<string, { pageIndex?: number }>
    if (!parsed || typeof parsed !== 'object') return out
    for (const [id, entry] of Object.entries(parsed)) {
      if (entry && typeof entry.pageIndex === 'number' && entry.pageIndex > 0) {
        out.add(id)
      }
    }
  } catch {
    // ignore
  }
  return out
}

function readCustomCompletedSet(courseId: string): Set<string> {
  const out = new Set<string>()
  try {
    const raw = localStorage.getItem('syntax.custom.progress.v1')
    if (!raw) return out
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const list = parsed?.[courseId]
    if (Array.isArray(list)) {
      for (const id of list) {
        if (typeof id === 'string') out.add(id)
      }
    }
  } catch {
    // ignore
  }
  return out
}

export function buildInstalledLessons(
  installedCourses: readonly LibraryCourse[],
  records: readonly InstalledPackageRecord[],
): SearchLessonItem[] {
  const installedIds = new Set(installedCourses.map(c => c.id))
  const lessons: SearchLessonItem[] = []

  if (installedIds.has('mpm2d-analytic-geometry')) {
    const completed = readMpm2dCompletedSet()
    const resumed = readMpm2dResumedSet()
    const summary = readMpm2dProgressSummary()
    MPM2D_LESSON_INDEX.forEach((stub, idx) => {
      let status: SearchLessonStatus = 'not-started'
      if (completed.has(stub.id)) {
        status = 'finished'
      } else if (resumed.has(stub.id)) {
        status = 'in-progress'
      } else if (summary.nextLessonId === stub.id) {
        status = 'next'
      }
      lessons.push({
        id: stub.id,
        courseId: 'mpm2d-analytic-geometry',
        courseName: 'Analytic Geometry',
        lessonNumber: idx + 1,
        title: stub.title,
        status,
        path: `/course/mpm2d-analytic-geometry/lesson/${encodeURIComponent(stub.id)}`,
      })
    })
  }

  if (installedIds.has('thinking-in-code')) {
    const courseProgress = readLocalCourseProgress('thinking-in-code')
    const completed = new Set(courseProgress.completedLessons.map(l => l.slug))
    const summary = readThinkingInCodeProgressSummary()
    THINKING_IN_CODE_LESSONS.forEach((stub, idx) => {
      let status: SearchLessonStatus = 'not-started'
      if (completed.has(stub.id)) {
        status = 'finished'
      } else if (summary.nextLessonId === stub.id) {
        status = 'next'
      }
      lessons.push({
        id: stub.id,
        courseId: 'thinking-in-code',
        courseName: 'Thinking in Code',
        lessonNumber: idx + 1,
        title: stub.title,
        status,
        path: `/course/thinking-in-code/lesson/${encodeURIComponent(stub.id)}`,
      })
    })
  }

  for (const rec of records) {
    if (rec.manifest.kind !== 'course' || !rec.manifest.customCourse) continue
    if (!installedIds.has(rec.manifest.id)) continue
    const completed = readCustomCompletedSet(rec.manifest.id)
    let lessonNumber = 0
    let markedNext = false
    for (const unit of rec.manifest.customCourse.units) {
      for (const lesson of unit.lessons) {
        lessonNumber += 1
        let status: SearchLessonStatus = 'not-started'
        if (completed.has(lesson.id)) {
          status = 'finished'
        } else if (!markedNext) {
          status = 'next'
          markedNext = true
        }
        lessons.push({
          id: lesson.id,
          courseId: rec.manifest.id,
          courseName: rec.manifest.name.trim(),
          lessonNumber,
          title: lesson.title,
          status,
          path: `/course/${encodeURIComponent(rec.manifest.id)}/lesson/${encodeURIComponent(lesson.id)}`,
        })
      }
    }
  }

  return lessons
}

function manifestToCatalogCourse(manifest: SyntaxPackageManifest, idx: number): LibraryCourse {
  const cleanName =
    manifest.id === 'mpm2d-analytic-geometry' && manifest.name === 'Analytic Geometry (MPM2D)'
      ? 'Analytic Geometry'
      : manifest.name.trim()
  const hue: CourseCoverHue =
    manifest.id === 'mpm2d-analytic-geometry'
      ? 'blue'
      : manifest.id === 'thinking-in-code'
        ? 'violet'
        : HUE_CYCLE[hashString(manifest.id) % HUE_CYCLE.length]!
  const art: CourseArtKind =
    manifest.id === 'mpm2d-analytic-geometry'
      ? 'slope'
      : manifest.id === 'thinking-in-code'
        ? 'path'
        : ART_CYCLE[hashString(manifest.id) % ART_CYCLE.length]!

  return {
    id: manifest.id,
    name: cleanName,
    subject: manifest.tags?.[0] ?? null,
    author: manifest.author.official ? 'Syntax' : manifest.author.displayName,
    completedLessons: 0,
    totalLessons: 0,
    hasOpenedLesson: false,
    lastOpenedAt: null,
    addedAt: idx,
    finishedAt: null,
    hue,
    art,
  }
}

export function buildCatalogCourses(remoteItems: readonly SyntaxPackageManifest[]): LibraryCourse[] {
  const byId = new Map<string, LibraryCourse>()

  remoteItems
    .filter(item => item.kind === 'course')
    .forEach((manifest, idx) => {
      byId.set(manifest.id, manifestToCatalogCourse(manifest, idx))
    })

  let seedIndex = 0
  for (const topic of COURSE_CATALOG_TOPICS) {
    const subject = mapTopicIdToSubject(topic.id)
    for (const entry of topic.courses) {
      const slug = entry.route.replace(/^\/courses\/|\/$/g, '').trim()
      if (!slug || byId.has(slug)) continue
      const h = hashString(slug)
      byId.set(slug, {
        id: slug,
        name: entry.title,
        subject,
        author: 'Syntax',
        completedLessons: 0,
        totalLessons: 0,
        hasOpenedLesson: false,
        lastOpenedAt: null,
        addedAt: seedIndex,
        finishedAt: null,
        hue: HUE_CYCLE[h % HUE_CYCLE.length]!,
        art: ART_CYCLE[h % ART_CYCLE.length]!,
      })
      seedIndex += 1
    }
  }

  return [...byId.values()]
}

export function downloadSyntaxBackup(): boolean {
  try {
    const data: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key) continue
      if (key.startsWith('syntax') || key.startsWith('mpm2d')) {
        const val = localStorage.getItem(key)
        if (val !== null) {
          data[key] = val
        }
      }
    }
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
  catalog: CommunityCatalogState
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
  catalog,
  catalogStatus,
  isOffline,
  soundOn,
  colorMode,
  resolvedTheme,
  isSignedIn,
}: UseSearchIndexInput): SearchIndexData {
  const records = useInstalledPackages()
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const bump = () => setRevision(r => r + 1)
    const events = [
      RECENT_EVENT,
      'syntax:mpm2d-progress-changed',
      CS_PROGRESS_EVENT,
      'syntax:custom-progress-changed',
      'storage',
    ]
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
    () => buildInstalledLessons(installedCourses, records),
    [installedCourses, records, revision],
  )

  const catalogCourses = useMemo(
    () => buildCatalogCourses(catalog.items),
    [catalog.items],
  )

  const settings = useMemo(
    () => buildSettingsEntries({ soundOn, colorMode, resolvedTheme, isSignedIn }),
    [soundOn, colorMode, resolvedTheme, isSignedIn],
  )

  const recent = useMemo(() => {
    if (previewMode === 'empty-recent') return []
    return readRecentSearches()
  }, [previewMode, revision])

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
