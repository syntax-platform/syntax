import type {
  SiteCourse,
  SiteCourseCover,
  SiteCourseLesson,
  SiteExtensionKind,
} from '../courses'
import type { CourseCoverCourse } from '../components/CourseCover'
import { normalizeSearchText } from '../library/libraryModel'
import { buildCoverCourseForExtension, formatExtensionAuthor } from './extensionsData'

export interface AddCatalogEntry {
  id: string
  name: string
  kind: SiteExtensionKind
  subject: string | null
  author: string
  authorLabel: string
  quietLine: string
  searchText: string
  cover?: SiteCourseCover
  lessons?: readonly SiteCourseLesson[]
  isSample: boolean
  coverCourse: CourseCoverCourse | null
}

export interface AddCatalogToolSource {
  id: string
  name: string
  author: string
  quietLine: string
  isSample: boolean
}

const SAMPLE_AVAILABLE_TOOLS: readonly AddCatalogToolSource[] = [
  {
    id: 'sample-formula-playbook',
    name: 'Formula Playbook',
    author: 'Syntax',
    quietLine: 'Tool, by Syntax',
    isSample: true,
  },
  {
    id: 'sample-pen-studio',
    name: 'Pen Studio',
    author: 'Syntax',
    quietLine: 'Tool, by Syntax',
    isSample: true,
  },
]

export function getSampleAvailableTools(): readonly AddCatalogToolSource[] {
  return SAMPLE_AVAILABLE_TOOLS
}

export function buildAddCatalogEntries(
  availableCourses: readonly SiteCourse[],
  hiddenInstalledIds: ReadonlySet<string>,
  availableTools: readonly AddCatalogToolSource[] = [],
): AddCatalogEntry[] {
  const entries: AddCatalogEntry[] = []
  const seen = new Set<string>()

  for (const course of availableCourses) {
    if (seen.has(course.id) || hiddenInstalledIds.has(course.id)) continue
    seen.add(course.id)
    const authorLabel = formatExtensionAuthor(course.author)
    const subjectPart = course.subject ? `${course.subject}, ` : ''
    const quietLine = `${subjectPart}${authorLabel}`

    entries.push({
      id: course.id,
      name: course.name,
      kind: 'course',
      subject: course.subject,
      author: course.author,
      authorLabel,
      quietLine,
      searchText: normalizeSearchText(
        [course.name, course.subject ?? '', course.quietLine, authorLabel].join(' '),
      ),
      cover: course.cover,
      lessons: course.lessons,
      isSample: course.isSample,
      coverCourse: buildCoverCourseForExtension({
        id: course.id,
        name: course.name,
        cover: course.cover,
        disabled: false,
      }),
    })
  }

  for (const tool of availableTools) {
    if (seen.has(tool.id) || hiddenInstalledIds.has(tool.id)) continue
    seen.add(tool.id)
    const authorLabel = formatExtensionAuthor(tool.author)
    const quietLine = tool.quietLine || `Tool, ${authorLabel}`

    entries.push({
      id: tool.id,
      name: tool.name,
      kind: 'tool',
      subject: null,
      author: tool.author,
      authorLabel,
      quietLine,
      searchText: normalizeSearchText([tool.name, 'tool', tool.quietLine, authorLabel].join(' ')),
      isSample: tool.isSample,
      coverCourse: null,
    })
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
    // Ignore storage errors.
  }
  return null
}
