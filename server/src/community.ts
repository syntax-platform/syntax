// Public Community catalogue backed by Postgres: returns listed, non-removed courses joined with
// their latest numbered release and maker profile, with optional subject/search filtering.
import { and, desc, eq, isNull } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { courses, releases, users } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { makerOf } from './makers.ts'

export interface CommunityQuery {
  subject?: string
  q?: string
  limit?: number
  offset?: number
}

export interface CommunityCourseSummary {
  id: string
  name: string
  subject: string | null
  description: string | null
  colour: string | null
  picture: string | null
  lessons: number
  pages: number
  releaseNumber: number
  version: number
  publishedAt: number
  maker: { id: string; name: string; official: boolean } | null
}

export interface CommunityCatalogResponse {
  courses: CommunityCourseSummary[]
  subjects: string[]
  total: number
}

export async function listCommunityCourses(
  db: Db,
  query: CommunityQuery = {},
): Promise<CommunityCatalogResponse> {
  const rows = await db
    .selectDistinctOn([releases.docId], {
      id: courses.id,
      releaseNumber: releases.number,
      version: releases.version,
      publishedAt: releases.publishedAt,
      document: releases.document,
      user: users,
    })
    .from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .leftJoin(users, eq(users.id, releases.publishedBy))
    .where(and(eq(releases.docType, 'course'), eq(courses.listed, true), isNull(courses.removedAt)))
    .orderBy(releases.docId, desc(releases.number))

  const mapped: CommunityCourseSummary[] = rows
    .map(row => {
      const doc = row.document as unknown as {
        name?: string
        subject?: string
        description?: string
        colour?: string
        picture?: string
        lessons?: Array<{ pages?: unknown[] }>
      }
      const lessons = Array.isArray(doc?.lessons) ? doc.lessons : []
      const pages = lessons.reduce(
        (sum, lesson) => sum + (Array.isArray(lesson?.pages) ? lesson.pages.length : 0),
        0,
      )
      return {
        id: row.id,
        name: typeof doc?.name === 'string' && doc.name.trim() ? doc.name : row.id,
        subject: typeof doc?.subject === 'string' && doc.subject.trim() ? doc.subject.trim() : null,
        description:
          typeof doc?.description === 'string' && doc.description.trim()
            ? doc.description.trim()
            : null,
        colour: typeof doc?.colour === 'string' ? doc.colour : null,
        picture: typeof doc?.picture === 'string' ? doc.picture : null,
        lessons: lessons.length,
        pages,
        releaseNumber: row.releaseNumber,
        version: row.version,
        publishedAt: toMs(row.publishedAt),
        maker: row.user ? makerOf(row.user) : null,
      }
    })
    .sort((a, b) => b.publishedAt - a.publishedAt)

  const subjects = Array.from(
    new Set(mapped.map(item => item.subject).filter((s): s is string => Boolean(s))),
  ).sort((a, b) => a.localeCompare(b))

  const subjectFilter = query.subject?.trim().toLowerCase() ?? ''
  const textFilter = query.q?.trim().toLowerCase() ?? ''

  const filtered = mapped.filter(item => {
    if (subjectFilter && (item.subject?.toLowerCase() ?? '') !== subjectFilter) return false
    if (textFilter) {
      const hay = [item.name, item.subject ?? '', item.description ?? '', item.maker?.name ?? '']
        .join(' ')
        .toLowerCase()
      if (!hay.includes(textFilter)) return false
    }
    return true
  })

  const limit = Math.min(100, Math.max(1, Math.floor(query.limit ?? 48)))
  const offset = Math.max(0, Math.floor(query.offset ?? 0))

  return {
    courses: filtered.slice(offset, offset + limit),
    subjects,
    total: filtered.length,
  }
}
