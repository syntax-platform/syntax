// Clean typed selectors and single-writer mutations over syntax.site.extensions.v1.
// Keeps course vs tool separation and official-course document resolution explicit so screens
// and services never dig into raw extension arrays or duplicate metadata derivation.
import type { CourseDoc } from '@syntax-platform/course'
import { deriveCourseOrigin } from './courseStateStore'
import {
  installSiteExtension,
  readAllCourseProgress,
  readInstalledExtensions,
  readLeftLibrary,
  removeSiteExtension,
  setSiteExtensionEnabled,
  type InstallSiteExtensionInput,
} from './deviceStore'
import { docFromLegacy, siteCourseFromDoc } from './fromDoc'
import { SYNTAX_MAKER, type Maker } from './maker'
import { syntaxCourse } from './realCourses'
import type { SiteCourse, SiteCourseProgress, SiteExtensionRecord } from './types'

export interface ResolvedCourseDocument {
  doc: CourseDoc
  isOfficial: boolean
  maker: Maker | null | undefined
  author?: string
  quietLine?: string
}

/**
 * Resolves the authoritative CourseDoc for an installed course record.
 * Official Syntax courses always read the live bundled file so fixes reach learners who added
 * them earlier; all other courses read their stored document (or upgrade legacy fields).
 */
export function resolveCourseDocument(record: SiteExtensionRecord): ResolvedCourseDocument {
  const officialDoc = syntaxCourse(record.id)
  if (officialDoc) {
    return {
      doc: officialDoc,
      isOfficial: true,
      maker: SYNTAX_MAKER,
    }
  }
  return {
    doc: record.doc ?? docFromLegacy(record),
    isOfficial: false,
    maker: record.maker,
    author: record.author,
    quietLine: record.quietLine,
  }
}

function currentProgress(
  lessons: readonly { id: string }[],
  ids: readonly string[],
  finished: number | null | undefined,
  opened: number | null,
) {
  const current = new Set(lessons.map(lesson => lesson.id))
  const completedLessonIds = ids.filter(id => current.has(id))
  const complete = current.size > 0 && completedLessonIds.length === current.size
  return { completedLessonIds, finishedAt: complete ? finished ?? opened : null }
}

/** Converts an installed course record into the full SiteCourse view model. */
export function recordToSiteCourse(
  record: SiteExtensionRecord,
  progressMap: Record<string, SiteCourseProgress> = readAllCourseProgress(),
): SiteCourse {
  const resolved = resolveCourseDocument(record)
  const saved = progressMap[record.id]
  const lastOpenedAt = saved?.lastOpenedAt ?? null
  const lastPlayedAt = saved?.lastPlayedAt ?? null
  return siteCourseFromDoc(resolved.doc, {
    maker: resolved.maker,
    ...(resolved.isOfficial ? {} : { author: resolved.author, quietLine: resolved.quietLine }),
    progress: {
      ...currentProgress(
        resolved.doc.lessons,
        saved?.completedLessonIds ?? [],
        saved?.finishedAt,
        lastOpenedAt,
      ),
      lastOpenedLessonId: saved?.lastOpenedLessonId ?? null,
      lastOpenedAt,
      lastPlayedAt,
    },
    addedAt: record.installedAt,
    createdAt: record.createdAt ?? record.installedAt,
    origin: resolved.isOfficial ? 'builtin' : deriveCourseOrigin(record),
    enabled: record.enabled,
    isSample: record.isSample || resolved.isOfficial,
  })
}

/** All installed course records on this device (tools filtered out). */
export function readInstalledCourseRecords(): SiteExtensionRecord[] {
  return readInstalledExtensions().filter(record => record.kind === 'course')
}

/** All installed tool extension records on this device (courses filtered out). */
export function readInstalledToolRecords(): SiteExtensionRecord[] {
  return readInstalledExtensions().filter(record => record.kind === 'tool')
}

/** Finds an installed course record by its local id. */
export function findInstalledCourseById(id: string): SiteExtensionRecord | undefined {
  return readInstalledCourseRecords().find(record => record.id === id)
}

/** Finds an installed course record by its course server id. */
export function findInstalledCourseByServerId(serverId: string): SiteExtensionRecord | undefined {
  return readInstalledCourseRecords().find(record => record.serverId === serverId)
}

/** Official Syntax courses currently installed on this device. */
export function readOfficialInstalledCourseRecords(excludeLeftLibrary = true): SiteExtensionRecord[] {
  const left = excludeLeftLibrary ? readLeftLibrary() : null
  return readInstalledCourseRecords().filter(
    record => record.isSample && !record.serverId && (!left || !left.has(record.id)),
  )
}

/** Set of local ids for all installed courses on this device. */
export function readInstalledCourseIds(): Set<string> {
  return new Set(readInstalledCourseRecords().map(record => record.id))
}

/** Single-writer mutation for installing or updating a course record. */
export function upsertInstalledCourse(
  input: Omit<InstallSiteExtensionInput, 'kind'>,
): { ok: true; record: SiteExtensionRecord } | { ok: false; error: string } {
  return installSiteExtension({ ...input, kind: 'course' })
}

/** Single-writer mutation for installing or updating a tool extension record. */
export function upsertInstalledTool(
  input: Omit<InstallSiteExtensionInput, 'kind' | 'doc' | 'lessons' | 'cover'>,
): { ok: true; record: SiteExtensionRecord } | { ok: false; error: string } {
  return installSiteExtension({ ...input, kind: 'tool' })
}

/** Single-writer mutation for removing a course from the Library while preserving progress. */
export function removeInstalledCourse(id: string): boolean {
  return removeSiteExtension(id)
}

/** Single-writer mutation for enabling or disabling an installed course. */
export function setInstalledCourseEnabled(id: string, enabled: boolean): boolean {
  return setSiteExtensionEnabled(id, enabled)
}
