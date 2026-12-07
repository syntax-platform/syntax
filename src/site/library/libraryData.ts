import { useCallback, useEffect, useMemo, useState } from 'react'
import { topics as COURSE_CATALOG_TOPICS } from '../../courses/catalog'
import type { SyntaxPackageManifest } from '../../core/packages'
import { useInstalledPackages, type InstalledPackageRecord } from '../../core/registry'
import {
  readMpm2dProgressSummary,
  readThinkingInCodeProgressSummary,
} from '../../packages/courseMeta'
import { CS_PROGRESS_EVENT, readLocalProgressStore } from '../../services/progress'
import type { CourseArtKind, CourseCoverHue, LibraryCourse } from './libraryModel'

export type LibraryLoadStatus = 'ready' | 'loading' | 'failed'

const OPENED_KEY = 'syntax.library.opened.v1'
const FINISHED_KEY = 'syntax.library.finished.v1'
const LAST_COUNT_KEY = 'syntax.library.last-count.v1'
const CUSTOM_PROGRESS_KEY = 'syntax.custom.progress.v1'
const OPENED_EVENT = 'syntax:library-opened-changed'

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

const KNOWN_SUBJECT_TAGS: ReadonlyArray<{ match: RegExp; label: string }> = [
  { match: /^computer\s*science$/i, label: 'Computer science' },
  { match: /^programming$/i, label: 'Computer science' },
  { match: /^python$/i, label: 'Computer science' },
  { match: /^math(ematics)?$/i, label: 'Math' },
  { match: /^geometry$/i, label: 'Geometry' },
  { match: /^algebra$/i, label: 'Math' },
  { match: /^science$/i, label: 'Science' },
  { match: /^physics$/i, label: 'Science' },
  { match: /^data(\s*analysis)?$/i, label: 'Data' },
  { match: /^statistics$/i, label: 'Data' },
  { match: /^logic$/i, label: 'Logic' },
  { match: /^technology$/i, label: 'Technology' },
]

function readTimestampMap(key: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const result: Record<string, number> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        result[k] = v
      }
    }
    return result
  } catch {
    return {}
  }
}

function writeTimestampEntry(key: string, courseId: string, ts: number): void {
  try {
    const map = readTimestampMap(key)
    map[courseId] = ts
    localStorage.setItem(key, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

export function recordCourseOpened(courseId: string): void {
  writeTimestampEntry(OPENED_KEY, courseId, Date.now())
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPENED_EVENT, { detail: { courseId } }))
  }
}

export function readLastKnownCourseCount(): number | null {
  try {
    const raw = localStorage.getItem(LAST_COUNT_KEY)
    if (raw === null) return null
    const parsed = Number.parseInt(raw, 10)
    if (Number.isFinite(parsed) && parsed >= 0) return parsed
  } catch {
    // ignore storage errors
  }
  return null
}

export function saveLastKnownCourseCount(count: number): void {
  try {
    localStorage.setItem(LAST_COUNT_KEY, String(Math.max(0, Math.floor(count))))
  } catch {
    // ignore storage errors
  }
}

function readCustomCompletedCount(courseId: string): number {
  try {
    const raw = localStorage.getItem(CUSTOM_PROGRESS_KEY)
    if (!raw) return 0
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const list = parsed?.[courseId]
    return Array.isArray(list) ? list.filter(item => typeof item === 'string').length : 0
  } catch {
    return 0
  }
}

function hasOpenedThinkingInCode(): boolean {
  const store = readLocalProgressStore()
  for (const snap of Object.values(store)) {
    if (!snap || !Array.isArray(snap.contents)) continue
    for (const item of snap.contents) {
      if (item.courseSlug !== 'thinking-in-code') continue
      if (item.completed || (Array.isArray(item.problems) && item.problems.length > 0)) {
        return true
      }
    }
  }
  return false
}

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function hexToHue(hex?: string): CourseCoverHue {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return 'neutral'
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta < 0.08) return 'neutral'
  let deg = 0
  if (max === r) deg = ((g - b) / delta) % 6
  else if (max === g) deg = (b - r) / delta + 2
  else deg = (r - g) / delta + 4
  deg = Math.round(deg * 60)
  if (deg < 0) deg += 360

  if (deg < 20) return 'coral'
  if (deg < 38) return 'orange'
  if (deg < 62) return 'amber'
  if (deg < 145) return 'green'
  if (deg < 172) return 'emerald'
  if (deg < 196) return 'teal'
  if (deg < 214) return 'sky'
  if (deg < 236) return 'blue'
  if (deg < 254) return 'indigo'
  if (deg < 285) return 'violet'
  if (deg < 322) return 'plum'
  return 'rose'
}

function extractSubjectFromManifest(manifest: SyntaxPackageManifest): string | null {
  for (const tag of manifest.tags ?? []) {
    const trimmed = tag.trim()
    for (const rule of KNOWN_SUBJECT_TAGS) {
      if (rule.match.test(trimmed)) {
        return rule.label
      }
    }
  }
  return null
}

function cleanDisplayName(manifest: SyntaxPackageManifest): string {
  if (manifest.id === 'mpm2d-analytic-geometry' && manifest.name === 'Analytic Geometry (MPM2D)') {
    return 'Analytic Geometry'
  }
  return manifest.name.trim()
}

function resolveCourseArt(manifest: SyntaxPackageManifest): CourseArtKind {
  if (manifest.id === 'mpm2d-analytic-geometry') return 'slope'
  if (manifest.id === 'thinking-in-code') return 'path'
  if (!manifest.iconSvg) return 'letter'
  return ART_CYCLE[hashString(manifest.id) % ART_CYCLE.length] ?? 'letter'
}

function resolveCourseHue(manifest: SyntaxPackageManifest): CourseCoverHue {
  if (manifest.id === 'mpm2d-analytic-geometry') return 'blue'
  if (manifest.id === 'thinking-in-code') return 'violet'
  return hexToHue(manifest.accentColor)
}

function toLibraryCourse(
  record: InstalledPackageRecord,
  openedMap: Record<string, number>,
  finishedMap: Record<string, number>,
  index: number,
): LibraryCourse {
  const { manifest } = record
  const addedTs = Date.parse(record.installedAt)
  const addedAt = Number.isFinite(addedTs) ? addedTs : Date.now() - index * 1000
  const lastOpenedAt = openedMap[manifest.id] ?? null
  let completedLessons = 0
  let totalLessons = 0
  let hasOpenedLesson = false

  if (manifest.id === 'mpm2d-analytic-geometry') {
    const summary = readMpm2dProgressSummary()
    completedLessons = summary.completedCount
    totalLessons = summary.totalLessons
    hasOpenedLesson = summary.hasResume || summary.completedCount > 0
  } else if (manifest.id === 'thinking-in-code') {
    const summary = readThinkingInCodeProgressSummary()
    completedLessons = summary.completedCount
    totalLessons = summary.totalLessons
    hasOpenedLesson = summary.completedCount > 0 || hasOpenedThinkingInCode()
  } else if (manifest.customCourse) {
    totalLessons = manifest.customCourse.units.reduce(
      (sum, unit) => sum + unit.lessons.length,
      0,
    )
    completedLessons = Math.min(totalLessons, readCustomCompletedCount(manifest.id))
    hasOpenedLesson = completedLessons > 0
  }

  let finishedAt = finishedMap[manifest.id] ?? null
  if (totalLessons > 0 && completedLessons >= totalLessons && finishedAt === null) {
    finishedAt = lastOpenedAt ?? addedAt
    writeTimestampEntry(FINISHED_KEY, manifest.id, finishedAt)
  }

  return {
    id: manifest.id,
    name: cleanDisplayName(manifest),
    subject: extractSubjectFromManifest(manifest),
    author: manifest.author.official ? 'Syntax' : manifest.author.displayName,
    completedLessons,
    totalLessons,
    hasOpenedLesson,
    lastOpenedAt,
    addedAt,
    finishedAt,
    hue: resolveCourseHue(manifest),
    art: resolveCourseArt(manifest),
    disabled: !record.enabled,
  }
}

function mapTopicIdToSubject(topicId: string): string {
  if (topicId === 'computer-science' || topicId === 'python' || topicId === 'technology') {
    return 'Computer science'
  }
  if (topicId === 'data-analysis') return 'Data'
  if (topicId === 'science') return 'Science'
  return 'Math'
}

/**
 * Builds deterministic LibraryCourse items backed by the app's real course catalogue
 * (`src/courses/catalog.ts` + official courses) for multi-course tests and previews.
 */
export function buildLibraryCoursesFromCatalog(count: number): LibraryCourse[] {
  const baseNow = 1_765_000_000_000
  const seed: Array<{ id: string; name: string; subject: string; total: number }> = [
    { id: 'mpm2d-analytic-geometry', name: 'Analytic Geometry', subject: 'Math', total: 16 },
    { id: 'thinking-in-code', name: 'Thinking in Code', subject: 'Computer science', total: 4 },
  ]
  const seenIds = new Set(seed.map(item => item.id))

  for (const topic of COURSE_CATALOG_TOPICS) {
    const subject = mapTopicIdToSubject(topic.id)
    for (const course of topic.courses) {
      const slug = course.route.replace(/^\/courses\/|\/$/g, '').trim()
      if (!slug || seenIds.has(slug)) continue
      seenIds.add(slug)
      seed.push({
        id: slug,
        name: course.title,
        subject,
        total: 8 + (seenIds.size % 9),
      })
    }
  }

  const out: LibraryCourse[] = []
  for (let i = 0; i < count; i += 1) {
    const base = seed[i % seed.length]!
    const copyIndex = Math.floor(i / seed.length)
    const id = copyIndex === 0 ? base.id : `${base.id}-${copyIndex + 1}`
    const name = copyIndex === 0 ? base.name : `${base.name} ${copyIndex + 1}`
    const totalLessons = base.total

    // Realistic distribution across in-progress, finished, and not-started
    let completedLessons = 0
    let hasOpenedLesson = false
    let lastOpenedAt: number | null = null
    let finishedAt: number | null = null

    if (i < Math.min(6, Math.max(1, Math.floor(count * 0.25)))) {
      completedLessons = Math.max(1, Math.min(totalLessons - 1, (i % 5) + 2))
      hasOpenedLesson = true
      lastOpenedAt = baseNow - i * 3_600_000
    } else if (i < Math.min(10, Math.floor(count * 0.4))) {
      completedLessons = totalLessons
      hasOpenedLesson = true
      lastOpenedAt = baseNow - i * 7_200_000
      finishedAt = baseNow - i * 7_200_000
    }

    out.push({
      id,
      name,
      subject: base.subject,
      author: 'Syntax',
      completedLessons,
      totalLessons,
      hasOpenedLesson,
      lastOpenedAt,
      addedAt: baseNow - i * 86_400_000,
      finishedAt,
      hue: HUE_CYCLE[i % HUE_CYCLE.length]!,
      art: ART_CYCLE[i % ART_CYCLE.length]!,
    })
  }
  return out
}

export function readPreviewModeOverride(): {
  courses?: LibraryCourse[]
  status?: LibraryLoadStatus
  offline?: boolean
} | null {
  if (typeof window === 'undefined') return null
  try {
    const mode = sessionStorage.getItem('syntax.library.preview-mode')
    if (!mode) return null
    if (mode === '3') {
      return { courses: buildLibraryCoursesFromCatalog(3), status: 'ready' }
    }
    if (mode === '40') {
      return { courses: buildLibraryCoursesFromCatalog(40), status: 'ready' }
    }
    if (mode === '400') {
      return { courses: buildLibraryCoursesFromCatalog(400), status: 'ready' }
    }
    if (mode === 'empty') {
      return { courses: [], status: 'ready' }
    }
    if (mode === 'loading') {
      return { courses: [], status: 'loading' }
    }
    if (mode === 'failed') {
      return { courses: [], status: 'failed' }
    }
    if (mode === 'offline-empty') {
      return { courses: [], status: 'ready', offline: true }
    }
  } catch {
    // ignore storage errors
  }
  return null
}

export function useLibraryCourses(): {
  courses: LibraryCourse[]
  status: LibraryLoadStatus
  previewOffline: boolean
  retry: () => void
} {
  const records = useInstalledPackages()
  const [revision, setRevision] = useState(0)

  const refresh = useCallback(() => {
    setRevision(r => r + 1)
  }, [])

  useEffect(() => {
    const events = [
      'syntax:mpm2d-progress-changed',
      CS_PROGRESS_EVENT,
      'syntax:custom-progress-changed',
      OPENED_EVENT,
      'storage',
    ]
    for (const evt of events) {
      window.addEventListener(evt, refresh)
    }
    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, refresh)
      }
    }
  }, [refresh])

  const preview = useMemo(() => readPreviewModeOverride(), [revision])

  const courses = useMemo(() => {
    if (preview?.courses) return preview.courses
    const openedMap = readTimestampMap(OPENED_KEY)
    const finishedMap = readTimestampMap(FINISHED_KEY)
    const courseRecords = records.filter(rec => rec.manifest.kind === 'course')
    return courseRecords.map((rec, idx) => toLibraryCourse(rec, openedMap, finishedMap, idx))
  }, [preview, records, revision])

  const status: LibraryLoadStatus = preview?.status ?? 'ready'

  useEffect(() => {
    if (status === 'ready') {
      saveLastKnownCourseCount(courses.length)
    }
  }, [status, courses.length])

  return {
    courses,
    status,
    previewOffline: Boolean(preview?.offline),
    retry: refresh,
  }
}
