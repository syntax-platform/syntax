// The Community catalogue: each published course at its latest release, with its maker. Postgres does the searching and
// the paging from columns it keeps beside each release, so no course is opened to list it.
import { wordsBeside } from '@syntax-platform/course'
import { and, count, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { courses, releases, users } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { makerOf } from './makers.ts'
import { ownerNotBanned } from './users.ts'

export interface CommunityQuery {
  subject?: string
  q?: string
  limit?: number
  offset?: number
}

/** What a person typed, looked for as it stands: % and _ mean themselves. */
export const containing = (words: string) => `%${words.replace(/[\\%_]/g, '\\$&')}%`

export async function listCommunityCourses(db: Db, query: CommunityQuery = {}) {
  const latest = db
    .selectDistinctOn([releases.docId], {
      id: releases.docId, name: releases.name, subject: releases.subject, description: releases.description,
      colour: releases.colour, picture: releases.picture, level: releases.level, lessons: releases.lessons, pages: releases.pages,
      number: releases.number, version: releases.version, publishedAt: releases.publishedAt, publishedBy: releases.publishedBy,
    })
    .from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .where(and(eq(courses.listed, true), isNull(courses.removedAt), ownerNotBanned))
    .orderBy(releases.docId, desc(releases.number))
    .as('latest')

  const subject = query.subject?.trim()
  const words = query.q?.trim()
  const asked = and(
    subject ? inArray(sql`lower(${latest.subject})`, wordsBeside(subject)) : undefined,
    words ? sql`concat_ws(' ', ${latest.name}, ${latest.subject}, btrim(${latest.description}), ${users.displayName}) ilike ${containing(words)}` : undefined,
  )
  const [rows, [found], subjects] = await Promise.all([
    db.select({
      id: latest.id, name: latest.name, subject: latest.subject, description: latest.description, colour: latest.colour,
      picture: latest.picture, level: latest.level, lessons: latest.lessons, pages: latest.pages, releaseNumber: latest.number,
      version: latest.version, publishedAt: latest.publishedAt, user: users,
    }).from(latest).leftJoin(users, eq(users.id, latest.publishedBy)).where(asked)
      .orderBy(desc(latest.publishedAt), latest.id)
      .limit(Math.min(100, Math.max(1, Math.floor(query.limit ?? 48))))
      .offset(Math.max(0, Math.floor(query.offset ?? 0))),
    db.select({ total: count() }).from(latest).leftJoin(users, eq(users.id, latest.publishedBy)).where(asked),
    db.selectDistinct({ subject: latest.subject }).from(latest).where(isNotNull(latest.subject)),
  ])
  return {
    courses: rows.map(({ publishedAt, user, ...course }) => ({
      ...course,
      name: course.name?.trim() ? course.name : course.id,
      description: course.description?.trim() || null,
      publishedAt: toMs(publishedAt),
      maker: user ? makerOf(user) : null,
    })),
    subjects: subjects.map(row => row.subject!).sort((a, b) => a.localeCompare(b)),
    total: found!.total,
  }
}
