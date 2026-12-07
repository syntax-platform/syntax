import { topics as COURSE_CATALOG_TOPICS } from '../../courses/catalog'
import type { SyntaxPackageManifest } from '../../core/packages'
import {
  COURSE_HUE_LINE_COLORS,
  hashCourseId,
  resolveSharedCourseCoverStyle,
} from '../components/courseColors'
import type { CourseCoverCourse, CourseCoverHue } from '../components/CourseCover'
import { cleanDisplayWords, slugFromTopicRoute } from '../home/homeData'
import { normalizeSearchText } from '../library/libraryModel'
import {
  buildCoverCourseForManifest,
  cleanExtensionName,
  formatExtensionAuthor,
  formatExtensionKindLabel,
} from './extensionsData'

export interface AddCatalogEntry {
  id: string
  name: string
  kind: 'course' | 'tool'
  subject: string | null
  authorLabel: string
  quietLine: string
  searchText: string
  manifest: SyntaxPackageManifest
  coverCourse: CourseCoverCourse | null
}

const ADD_HUE_CYCLE: readonly CourseCoverHue[] = [
  'blue',
  'amber',
  'violet',
  'emerald',
  'rose',
  'teal',
  'orange',
  'indigo',
  'green',
  'coral',
  'sky',
  'plum',
]

function mapTopicIdToSubject(topicId: string): string {
  if (topicId === 'computer-science' || topicId === 'python' || topicId === 'technology') {
    return 'Computer science'
  }
  if (topicId === 'data-analysis') return 'Data'
  if (topicId === 'science') return 'Science'
  return 'Math'
}

function normalizeHexColor(color?: string): string {
  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) return color
  return '#1d55ee'
}

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 62)
  return cleaned.length >= 2 ? cleaned : `course-${cleaned || 'item'}`
}

function makeTopicManifest(input: {
  id: string
  name: string
  subject: string
  accentColor: string
}): SyntaxPackageManifest {
  const safeAccent = normalizeHexColor(input.accentColor)
  return {
    schemaVersion: 1,
    id: input.id,
    kind: 'course',
    extension: '.syntaxcourse',
    name: input.name,
    tagline: `${input.subject} lessons with interactive practice.`,
    description: `Interactive ${input.subject.toLowerCase()} lessons covering ${input.name}.`,
    version: '1.0.0',
    author: {
      handle: 'syntax',
      displayName: 'Syntax',
      official: false,
      verified: false,
    },
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="16" fill="${safeAccent}"/></svg>`,
    accentColor: safeAccent,
    tags: [input.subject],
    touchesCore: false,
    builtIn: false,
    courseRoute: 'custom',
    customCourse: {
      units: [
        {
          title: 'Getting started',
          lessons: [
            {
              id: 'lesson-1',
              title: `${input.name} basics`,
              summary: `Work through the core ideas of ${input.name}.`,
            },
          ],
        },
      ],
    },
    safety: {
      automatedScan: 'passed',
      sandboxed: true,
      networkAccess: 'none',
      lastChecked: '2026-12-07',
      official: false,
    },
  }
}

function manifestToEntry(manifest: SyntaxPackageManifest): AddCatalogEntry {
  const name = cleanExtensionName(manifest)
  const isCourse = manifest.kind === 'course'
  const subject = isCourse ? (manifest.tags?.[0]?.trim() || 'Course') : null
  const authorLabel = formatExtensionAuthor(manifest)
  const quietLine = isCourse
    ? `${subject}, ${authorLabel}`
    : `${formatExtensionKindLabel(manifest.kind)}, ${authorLabel}`

  return {
    id: manifest.id,
    name,
    kind: isCourse ? 'course' : 'tool',
    subject,
    authorLabel,
    quietLine,
    searchText: normalizeSearchText(
      [name, subject ?? '', formatExtensionKindLabel(manifest.kind), authorLabel, ...(manifest.tags ?? [])].join(' '),
    ),
    manifest,
    coverCourse: isCourse ? buildCoverCourseForManifest(manifest, false) : null,
  }
}

export function buildAddCatalogEntries(
  catalogItems: readonly SyntaxPackageManifest[],
  hiddenInstalledIds: ReadonlySet<string>,
): AddCatalogEntry[] {
  const entries: AddCatalogEntry[] = []
  const seen = new Set<string>()

  for (const manifest of catalogItems) {
    if (seen.has(manifest.id) || hiddenInstalledIds.has(manifest.id)) continue
    seen.add(manifest.id)
    entries.push(manifestToEntry(manifest))
  }

  for (const topic of COURSE_CATALOG_TOPICS) {
    const subject = mapTopicIdToSubject(topic.id)
    for (const course of topic.courses) {
      const id = sanitizeSlug(slugFromTopicRoute(course.route))
      if (seen.has(id) || hiddenInstalledIds.has(id)) continue
      if (id === 'coordinate-geometry' && hiddenInstalledIds.has('mpm2d-analytic-geometry')) {
        continue
      }
      seen.add(id)
      const name = cleanDisplayWords(course.title)
      const hue = ADD_HUE_CYCLE[hashCourseId(id) % ADD_HUE_CYCLE.length]!
      const accent = normalizeHexColor(COURSE_HUE_LINE_COLORS[hue].light)
      const manifest = makeTopicManifest({ id, name, subject, accentColor: accent })
      const style = resolveSharedCourseCoverStyle(id, accent, true)
      entries.push({
        id,
        name,
        kind: 'course',
        subject,
        authorLabel: 'by Syntax',
        quietLine: `${subject}, by Syntax`,
        searchText: normalizeSearchText(`${name} ${subject} by Syntax`),
        manifest,
        coverCourse: {
          id,
          name,
          completedLessons: 0,
          totalLessons: 0,
          hasOpenedLesson: false,
          hue,
          art: style.art,
        },
      })
    }
  }

  return entries
}

export function filterAddCatalogEntries(
  entries: readonly AddCatalogEntry[],
  query: string,
  kindFilter: 'all' | 'course' | 'tool' = 'all',
): AddCatalogEntry[] {
  const needle = normalizeSearchText(query)
  return entries.filter(entry => {
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return false
    if (!needle) return true
    return entry.searchText.includes(needle)
  })
}

export function readAddPreviewMode(): 'offline' | 'failed' | 'loading' | null {
  if (typeof window === 'undefined') return null
  try {
    const mode = sessionStorage.getItem('syntax.settings.preview-mode')
    if (mode === 'add-offline') return 'offline'
    if (mode === 'add-failed') return 'failed'
    if (mode === 'add-loading') return 'loading'
  } catch {
    // ignore storage errors
  }
  return null
}
