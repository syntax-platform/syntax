// The answers to an admin's questions. Nothing here changes anything.
import { and, desc, eq, sql, type SQL } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { adminActions, adminRequests, aiConnections, oauthClients, releases, users } from '../db/schema.ts'
import { toMs, toMsOrNull } from '../db/time.ts'
import { containing } from '../community.ts'
import { fail, type Fail } from '../events.ts'
import { officialCourseById } from '../officialCourses.ts'
import { FOREVER, isBanned } from '../users.ts'
import type { ActionRow, ChangeName, CourseRow, InspectAnswer, OverviewAnswer, Paged, PersonAnswer, PersonRow, ReadAnswers, ReadName, ReportRow } from './contract.ts'
import type { Directory } from './directory.ts'
import { powerOf, type Owners } from './power.ts'

export interface Asking extends Owners {
  /** Who is asking, or whose AI is. */
  adminId: string
  directory: Directory | null
  /** An AI is asking: it is not given anybody's address, or a course its maker has not published. */
  byAi: boolean
}

const PORTAL_DAYS = 90

/** Rows of a query written out by hand. Postgres and PGlite both answer with `rows`; a time may come as a Date or as words. */
export async function rowsOf<T>(db: Pick<Db, 'execute'>, query: SQL): Promise<T[]> {
  return ((await db.execute(query)) as unknown as { rows: T[] }).rows
}
const ms = (time: Date | string | null) => (time === null ? null : new Date(time).getTime())
const either = (...parts: SQL[]) => sql`(${sql.join(parts, sql` or `)})`

interface RawPerson {
  id: string; public_id: string; display_name: string | null; official: boolean; role: 'learner' | 'admin'
  created_at: Date | string; last_seen_at: Date | string | null; banned_until: Date | string | null; ban_reason: string | null
  courses: number; lessons: number; total: number
}

async function people(db: Db, asking: Asking, where: SQL, limit: number, offset: number): Promise<Paged<PersonRow>> {
  const found = await rowsOf<RawPerson>(db, sql`
    select u.id, u.public_id, u.display_name, u.official, u.role, u.created_at, u.last_seen_at, u.banned_until, u.ban_reason,
      (select count(*) from courses c where c.owner_id = u.id and c.removed_at is null)::int as courses,
      (select count(*) from lesson_progress p where p.user_id = u.id and p.status = 'completed')::int as lessons,
      count(*) over ()::int as total
    from users u where ${where}
    order by u.last_seen_at desc nulls last, u.created_at desc, u.id
    limit ${limit} offset ${offset}`)
  const details = asking.directory && !asking.byAi ? await asking.directory.of(found.map(row => row.id)) : null
  return {
    total: found[0]?.total ?? 0,
    items: found.map(row => {
      const bannedUntil = row.banned_until === null ? null : new Date(row.banned_until)
      const banned = isBanned({ bannedUntil })
      return {
        personId: row.public_id, name: row.display_name,
        ...(details ? { account: details.get(row.id) ?? { name: null, email: null, picture: null } } : {}),
        official: row.official, power: powerOf({ id: row.id, role: row.role, bannedUntil }, asking),
        joinedAt: ms(row.created_at)!, lastSeenAt: ms(row.last_seen_at),
        bannedUntil: banned ? toMs(bannedUntil!) : null, bannedForever: banned && toMs(bannedUntil!) === toMs(FOREVER),
        banReason: banned ? row.ban_reason : null,
        courses: row.courses, lessonsFinished: row.lessons,
      }
    }),
  }
}

interface RawCourse {
  id: string; name: string | null; updated_at: Date | string; listed: boolean; taken_down_at: Date | string | null; taken_down_reason: string | null
  maker_id: string; maker_name: string | null; maker_official: boolean
  subject: string | null; lessons: number | null; number: number | null; published_at: Date | string | null; waiting: boolean | null
  learners: number; total: number
}

/** A published course whose latest release nobody has looked at. What an official maker publishes never waits. */
const WAITING = sql`(c.listed and r.number is not null and r.reviewed_at is null and not u.official)`
const COURSES = sql`
  courses c join users u on u.id = c.owner_id
  left join lateral (select number, name, subject, lessons, published_at, reviewed_at from releases where doc_id = c.id order by number desc limit 1) r on true`

async function coursesWhere(db: Db, where: SQL, limit: number, offset: number): Promise<Paged<CourseRow>> {
  const found = await rowsOf<RawCourse>(db, sql`
    select c.id, coalesce(r.name, c.name) as name, c.updated_at, c.listed, c.taken_down_at, c.taken_down_reason,
      u.public_id as maker_id, u.display_name as maker_name, u.official as maker_official,
      r.subject, r.lessons, r.number, r.published_at, ${WAITING} as waiting,
      (select count(*) from user_library l where l.course_id = c.id and l.removed_at is null)::int as learners,
      count(*) over ()::int as total
    from ${COURSES} where c.removed_at is null and ${where}
    order by greatest(c.updated_at, r.published_at) desc, c.id limit ${limit} offset ${offset}`)
  return {
    total: found[0]?.total ?? 0,
    items: found.map(row => ({
      courseId: row.id, name: row.name ?? row.id, subject: row.subject,
      maker: { personId: row.maker_id, name: row.maker_name, official: row.maker_official },
      status: row.taken_down_at ? 'taken_down' : row.listed ? 'published' : 'draft',
      waiting: Boolean(row.waiting), takenDownReason: row.taken_down_reason,
      lessons: row.lessons, release: row.number, publishedAt: ms(row.published_at), updatedAt: ms(row.updated_at)!, learners: row.learners,
    })),
  }
}

async function actionsWhere(db: Db, asking: Asking, where: SQL | undefined, limit: number, offset: number): Promise<Paged<ActionRow>> {
  const [found, total] = await Promise.all([
    db.select({
      row: adminActions, admin: users.displayName, person: sql<string | null>`(select about.display_name from users about where about.public_id = "admin_actions"."target_id" and "admin_actions"."target_kind" = 'person')`,
      undone: sql<boolean>`exists (select 1 from ${adminActions} as later where later.undoes = ${adminActions.id})`,
    }).from(adminActions).leftJoin(users, eq(users.id, adminActions.adminId))
      .where(where).orderBy(desc(adminActions.at), desc(adminActions.id)).limit(limit).offset(offset),
    db.$count(adminActions, where),
  ])
  // An admin who never chose a maker name is shown to the others as they signed in.
  const nameless = found.flatMap(({ row, admin }) => (admin === null && row.adminId ? [row.adminId] : []))
  const details = nameless.length && asking.directory && !asking.byAi ? await asking.directory.of([...new Set(nameless)]) : null
  return {
    total,
    items: found.map(({ row, admin, person, undone }) => ({
      actionId: row.id, at: toMs(row.at), admin: admin ?? details?.get(row.adminId ?? '')?.name ?? 'An admin', mine: row.adminId === asking.adminId, aiName: row.aiName, byHand: row.connectionId === null, action: row.action, on: wentOn(row.back),
      target: { kind: row.targetKind as ActionRow['target']['kind'], id: row.targetId, name: row.targetName ?? person },
      reason: row.reason, canUndo: row.back !== null && !undone, undone,
    })),
  }
}

async function readPerson(db: Db, asking: Asking, personId: string): Promise<PersonAnswer | Fail> {
  const [found] = (await people(db, asking, sql`u.public_id = ${personId}`, 1, 0)).items
  if (!found) return { ...fail(404, 'There is no such account. It may have been deleted.'), next: 'Look for it with find_people.' }
  const mine = asking.byAi ? sql`c.listed` : sql`true`
  const [courses, connections, actions, days] = await Promise.all([
    coursesWhere(db, sql`u.public_id = ${personId} and ${mine}`, 50, 0),
    db.select({ name: oauthClients.name, connection: aiConnections }).from(aiConnections)
      .innerJoin(oauthClients, eq(oauthClients.id, aiConnections.clientId)).innerJoin(users, eq(users.id, aiConnections.userId))
      .where(and(eq(users.publicId, personId), sql`${aiConnections.revokedAt} is null`)).orderBy(desc(aiConnections.createdAt)).limit(50),
    actionsWhere(db, asking, and(eq(adminActions.targetKind, 'person'), eq(adminActions.targetId, personId)), 20, 0),
    rowsOf<{ day: string }>(db, sql`
      select to_char(d.day, 'YYYY-MM-DD') as day from user_days d join users u on u.id = d.user_id
      where u.public_id = ${personId} and d.day > (now() at time zone 'utc')::date - ${PORTAL_DAYS}::int order by d.day`),
  ])
  return {
    person: found, courses: courses.items, actions: actions.items, days: days.map(row => row.day),
    connections: connections.map(({ name, connection }) => ({
      name, scope: connection.scope, channel: connection.channel, since: toMs(connection.createdAt), lastUsedAt: toMsOrNull(connection.lastUsedAt),
    })),
  }
}

async function inspect(db: Db, asking: Asking, courseId: string): Promise<InspectAnswer | Fail> {
  const [course] = (await coursesWhere(db, sql`c.id = ${courseId}`, 1, 0)).items
  if (!course || (asking.byAi && course.status === 'draft')) return { ...fail(404, 'There is no such course. Its maker may have deleted it.'), next: 'Look for it with find_courses.' }
  const [release] = await db.select({ number: releases.number, note: releases.note, document: releases.document })
    .from(releases).where(eq(releases.docId, courseId)).orderBy(desc(releases.number)).limit(1)
  return { course, release: (release as InspectAnswer['release'] | undefined) ?? null }
}

interface RawReport { id: string; received: Date | string; done_at: Date | string | null; body: { note?: string; route?: string; build?: string; lines?: { time: string; level: string; event: string; route: string }[] }; words: string | null; total: number }

async function reports(db: Db, show: 'open' | 'done', limit: number, offset: number): Promise<Paged<ReportRow>> {
  // Words written after a report was sent come as a second one that names the first (packages/course/src/reports.ts).
  const found = await rowsOf<RawReport>(db, sql`
    select p.id, p.received, p.done_at, p.body,
      (select string_agg(w.body ->> 'note', ' ') from problem_reports w where w.body ->> 'about' = p.id) as words,
      count(*) over ()::int as total
    from problem_reports p
    where ${show === 'open' ? sql`p.done_at is null` : sql`p.done_at is not null`}
      and not exists (select 1 from problem_reports first where first.id = p.body ->> 'about')
    order by p.received desc, p.id limit ${limit} offset ${offset}`)
  return {
    total: found[0]?.total ?? 0,
    items: found.map(({ id, received, done_at, body, words }) => ({
      reportId: id, receivedAt: ms(received)!, done: done_at !== null, words: words || body.note || null,
      page: body.route ?? null, version: body.build ?? null,
      lines: (body.lines ?? []).map(line => `${line.time.slice(11, 19)} ${line.level} ${line.event} ${line.route}`),
    })),
  }
}

/** What puts a change back says which way it went. */
function wentOn(back: { input: Record<string, unknown> } | null): boolean | null {
  const was = back?.input.official ?? back?.input.admin ?? back?.input.done
  return typeof was === 'boolean' ? !was : null
}

const waitingRequests = and(sql`${adminRequests.decidedAt} is null`, sql`${adminRequests.expiresAt} > now()`)

async function overview(db: Db, span: number): Promise<OverviewAnswer> {
  const today = sql`(now() at time zone 'utc')::date`
  const pair = (from: SQL, time: SQL, what: SQL, also: SQL = sql`true`) => sql`
    select ${what} filter (where ${time} > now() - make_interval(days => ${span}::int))::int as now,
      ${what} filter (where ${time} <= now() - make_interval(days => ${span}::int))::int as before
    from ${from} where ${time} > now() - make_interval(days => ${span * 2}::int) and ${also}`
  const one = async <T>(query: SQL) => (await rowsOf<T>(db, query))[0]!
  type Pair = { now: number; before: number }
  const [totals, joined, active, lessons, made, aiActive, apps, days, top, waiting] = await Promise.all([
    one<{ total: number; makers: number; banned: number; today: number; published: number; drafts: number; connected: number; bytes: string }>(sql`
      select (select count(*) from users)::int as total,
        (select count(*) from users where display_name is not null)::int as makers,
        (select count(*) from users where banned_until > now())::int as banned,
        (select count(*) from user_days where day = ${today})::int as today,
        (select count(*) from courses where listed and removed_at is null)::int as published,
        (select count(*) from courses where not listed and taken_down_at is null and removed_at is null)::int as drafts,
        (select count(*) from ai_connections where revoked_at is null)::int as connected,
        pg_database_size(current_database()) as bytes`),
    one<Pair>(pair(sql`users`, sql`created_at`, sql`count(*)`)),
    one<Pair>(sql`
      select count(distinct user_id) filter (where day > ${today} - ${span}::int)::int as now,
        count(distinct user_id) filter (where day <= ${today} - ${span}::int)::int as before
      from user_days where day > ${today} - ${span * 2}::int`),
    one<Pair>(pair(sql`lesson_activity`, sql`finished_at`, sql`count(*)`)),
    one<Pair>(pair(sql`courses`, sql`created_at`, sql`count(*)`, sql`removed_at is null`)),
    one<Pair>(pair(sql`runs`, sql`started_at`, sql`count(distinct user_id)`)),
    rowsOf<{ name: string; people: number }>(db, sql`
      select k.name, count(distinct a.user_id)::int as people from ai_connections a join oauth_clients k on k.id = a.client_id
      where a.revoked_at is null group by k.name order by people desc, k.name limit 5`),
    rowsOf<OverviewAnswer['days'][number]>(db, sql`
      select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(a.n, 0)::int as active, coalesce(j.n, 0)::int as joined, coalesce(l.n, 0)::int as lessons
      from (select ${today} - g as day from generate_series(0, ${span - 1}::int) g) d
      left join (select day, count(*) n from user_days where day > ${today} - ${span}::int group by day) a on a.day = d.day
      left join (select (created_at at time zone 'utc')::date as day, count(*) n from users where created_at > now() - make_interval(days => ${span + 1}::int) group by 1) j on j.day = d.day
      left join (select (finished_at at time zone 'utc')::date as day, count(*) n from lesson_activity where finished_at > now() - make_interval(days => ${span + 1}::int) group by 1) l on l.day = d.day
      order by d.day`),
    rowsOf<{ id: string; name: string | null; people: number; lessons: number }>(db, sql`
      select l.course_id as id, max(c.name) as name, count(distinct l.user_id)::int as people, count(*)::int as lessons
      from lesson_activity l left join courses c on c.id = l.course_id
      where l.finished_at > now() - make_interval(days => ${span}::int)
      group by l.course_id order by people desc, lessons desc, l.course_id limit 6`),
    one<{ courses: number; reports: number; requests: number }>(sql`
      select (select count(*) from ${COURSES} where c.removed_at is null and ${WAITING})::int as courses,
        (select count(*) from problem_reports p where p.done_at is null and not exists (select 1 from problem_reports first where first.id = p.body ->> 'about'))::int as reports,
        (select count(*) from admin_requests where decided_at is null and expires_at > now())::int as requests`),
  ])
  return {
    people: { total: totals.total, joined, active, today: totals.today, makers: totals.makers, banned: totals.banned },
    lessons,
    courses: { published: totals.published, drafts: totals.drafts, made },
    ai: { connected: totals.connected, active: aiActive, apps },
    waiting, days,
    top: top.map(({ id, name, ...rest }) => ({ courseId: id, name: officialCourseById(id)?.name ?? name ?? id, ...rest })),
    server: {
      databaseBytes: Number(totals.bytes), memoryBytes: process.memoryUsage.rss(), upSeconds: Math.round(process.uptime()),
      commit: process.env.RAILWAY_GIT_COMMIT_SHA ?? null,
    },
  }
}

type Input = Record<string, any>
const READ: { [N in ReadName]: (db: Db, asking: Asking, input: Input) => Promise<ReadAnswers[N] | Fail> } = {
  overview: (db, _asking, { days }) => overview(db, days),
  async find_people(db, asking, { q, show, limit, offset }) {
    const shown = {
      everyone: sql`true`, makers: sql`u.display_name is not null`, banned: sql`u.banned_until > now()`,
      admins: either(sql`u.role = 'admin'`, ...asking.owners.map(id => sql`u.id = ${id}`)),
    }[show as 'everyone']
    if (!q) return people(db, asking, shown, limit, offset)
    const known = asking.directory && !asking.byAi ? await asking.directory.find(q) : []
    const named = either(sql`u.display_name ilike ${containing(q)}`, sql`u.public_id = ${q}`, ...known.map(id => sql`u.id = ${id}`))
    return people(db, asking, sql`${shown} and ${named}`, limit, offset)
  },
  read_person: (db, asking, { personId }) => readPerson(db, asking, personId),
  async find_courses(db, asking, { q, show, limit, offset }) {
    const shown = {
      published: sql`c.listed`, waiting: WAITING, taken_down: sql`c.taken_down_at is not null`,
      drafts: sql`not c.listed and c.taken_down_at is null`, all: sql`true`,
    }[show as 'published']
    if (asking.byAi && (show === 'drafts' || show === 'all')) return fail(403, 'A draft is its maker\'s own. Ask for published, waiting or taken_down.')
    const named = q ? either(sql`coalesce(r.name, c.name) ilike ${containing(q)}`, sql`u.display_name ilike ${containing(q)}`, sql`c.id = ${q}`) : sql`true`
    return coursesWhere(db, sql`${shown} and ${named}`, limit, offset)
  },
  inspect_course: (db, asking, { courseId }) => inspect(db, asking, courseId),
  list_reports: (db, _asking, { show, limit, offset }) => reports(db, show, limit, offset),
  list_actions: (db, asking, { limit, offset }) => actionsWhere(db, asking, undefined, limit, offset),
  async list_requests(db) {
    const found = await db.select({ row: adminRequests, person: sql<string | null>`(select about.display_name from users about where about.public_id = "admin_requests"."input" ->> 'personId')` }).from(adminRequests).where(waitingRequests).orderBy(desc(adminRequests.askedAt)).limit(100)
    return {
      total: found.length,
      items: found.map(({ row, person }) => ({
        requestId: row.id, askedAt: toMs(row.askedAt), expiresAt: toMs(row.expiresAt), aiName: row.aiName,
        action: row.action as ChangeName, targetName: person, input: row.input,
      })),
    }
  },
}

export const read = <N extends ReadName>(db: Db, asking: Asking, name: N, input: Input) => READ[name](db, asking, input)
