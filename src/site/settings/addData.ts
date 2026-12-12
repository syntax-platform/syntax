import type { CourseDoc } from '@syntax-platform/course'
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
  /** A course's document, carried so adding it stores the course itself. */
  doc?: CourseDoc
  description?: string
  appearsIn?: string
  isSample: boolean
  coverCourse: CourseCoverCourse | null
}

export interface AddCatalogToolSource {
  id: string
  name: string
  author: string
  quietLine: string
  /** One plain sentence on what the tool does, shown before it is added. */
  description?: string
  /** One plain sentence on where the tool shows up once added (map: "Look before adding"). */
  appearsIn?: string
  cover?: SiteCourseCover
  isSample: boolean
}

const SAMPLE_AVAILABLE_TOOLS: readonly AddCatalogToolSource[] = [
  {
    id: 'sample-formula-playbook',
    name: 'Formula Playbook',
    author: 'Syntax',
    quietLine: 'Tool, by Syntax',
    description: 'Keeps the formulas from your lessons in one place to look back at.',
    appearsIn: 'It shows up inside the courses that use formulas.',
    cover: { hue: 'indigo', art: 'formula', description: 'Two formula cards joined by an arrow' },
    isSample: true,
  },
  {
    id: 'sample-pen-studio',
    name: 'Pen Studio',
    author: 'Syntax',
    quietLine: 'Tool, by Syntax',
    description: 'A drawing space for working a problem out by hand.',
    appearsIn: 'It shows up inside lessons where you draw or write.',
    cover: { hue: 'coral', art: 'pen', description: 'A pen drawing a wavy line' },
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
      doc: course.doc,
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
      cover: tool.cover,
      description: tool.description,
      appearsIn: tool.appearsIn,
      isSample: tool.isSample,
      // Every tool gets a real cover (rules 1 and 14): its own picture, or a plain
      // cover in its colour with its first letter when it brings none.
      coverCourse: buildCoverCourseForExtension({
        id: tool.id,
        name: tool.name,
        cover: tool.cover,
        disabled: false,
      }),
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

/**
 * The count on Add carries its thing (map 7): "5 courses and tools", "1 course",
 * "2 of 5 courses and tools" when the strip or typed letters narrow the list.
 */
export function formatAddCount(
  shown: number,
  total: number,
  isNarrowed: boolean,
  hasCourses: boolean,
  hasTools: boolean,
): string {
  const unit = (n: number) => {
    if (hasCourses && hasTools) return 'courses and tools'
    if (hasTools) return n === 1 ? 'tool' : 'tools'
    return n === 1 ? 'course' : 'courses'
  }
  if (isNarrowed && shown !== total) return `${shown} of ${total} ${unit(total)}`
  return `${total} ${unit(total)}`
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
