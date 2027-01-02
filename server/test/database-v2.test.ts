// Lossless Database v2 migration tests on embedded PGlite:
// Boots a database at migration 0012, seeds realistic production-like rows in every legacy table,
// runs 0013_database_v2.sql, and proves 100% data preservation, FK enforcement, ON DELETE CASCADE /
// SET NULL on account deletion, and round-trip read_progress / sync_progress / clear_progress compatibility.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { it } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { eq } from 'drizzle-orm'
import type { Db } from '../src/db/index.ts'
import * as schema from '../src/db/schema.ts'
import { changesAfter, listCourses, readPublicProfile, readRelease } from '../src/courses.ts'
import { clearLearnerProgress, readLearnerProgress, syncLearnerProgress } from '../src/progress.ts'
import { deleteAccount, ensureUser } from '../src/users.ts'
import { sampleCourse } from './helpers.ts'

const PRE_V2_MIGRATIONS = [
  '0000_init',
  '0001_equal_the_hunter',
  '0002_shared_runs',
  '0003_course_releases',
  '0004_request_ids',
  '0005_drop_result_document',
  '0006_official_makers',
  '0007_drop_published_document',
  '0008_create_data',
  '0009_course_notes',
  '0010_ai_calls',
  '0011_learner_progress',
  '0012_learner_preferences',
] as const

async function execMigration(client: PGlite, tag: string) {
  const raw = await readFile(new URL(`../drizzle/${tag}.sql`, import.meta.url), 'utf8')
  const statements = raw.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)
  await client.exec('BEGIN;')
  try {
    // As a start runs them: `exec` would take two commands at once, which Postgres refuses there.
    for (const stmt of statements) await client.query(stmt)
    await client.exec('COMMIT;')
  } catch (err) {
    await client.exec('ROLLBACK;')
    throw err
  }
}

it('migrates 0012 production-like data to Database v2 with zero data loss, real FKs, and clean cascading account deletion', async () => {
  const client = new PGlite()
  try {
    for (const tag of PRE_V2_MIGRATIONS) {
      await execMigration(client, tag)
    }

    const ann = 'user_v2_ann'
    const bob = 'user_v2_bob' // Collaborator without a makers row
    const carol = 'user_v2_carol' // Learner only, no makers row and no courses
    const courseDoc = sampleCourse('v2-slopes')
    const courseJson = JSON.stringify(courseDoc).replace(/'/g, "''")
    const tsCreate = 1766000000123
    const tsEdit = 1766000055456
    const tsPub = 1766000100789
    const tsProgress = 1766000200321
    const tsPrefs = 1766000199999
    const tsLastOpened = 1766000150111
    const tsLastPlayed = 1766000160222
    const tsFinished = 1766000170333
    const tsOverviewOnly = 1766000180444

    await client.exec(`
      INSERT INTO makers (user_id, public_id, display_name, official)
      VALUES ('${ann}', 'pub_ann_12345678', 'Ann Maker', true);

      INSERT INTO courses (id, owner_id, request_id, document, version, link_access, removed_at, listed, published_version, created_at, updated_at)
      VALUES ('course-ann-1', '${ann}', 'req-create-1', '${courseJson}'::jsonb, 2, 'none', NULL, true, 2, ${tsCreate}, ${tsEdit});

      INSERT INTO releases (doc_type, doc_id, number, version, document, note, published_at, published_by)
      VALUES ('course', 'course-ann-1', 1, 2, '${courseJson}'::jsonb, 'First release', ${tsPub}, '${ann}');

      INSERT INTO oauth_clients (id, name, redirect_uris, created_at)
      VALUES ('client-claude', 'Claude', '["https://claude.ai/cb"]'::jsonb, ${tsCreate});

      INSERT INTO ai_connections (id, user_id, client_id, created_at, last_used_at, last_ai_call_at, revoked_at)
      VALUES ('conn-ann-1', '${ann}', 'client-claude', ${tsCreate}, ${tsEdit}, ${tsPub}, NULL);

      INSERT INTO oauth_tokens (hash, connection_id, kind, expires_at)
      VALUES ('tok-hash-1', 'conn-ann-1', 'access', ${tsPub + 3600000});

      INSERT INTO runs (id, user_id, connection_id, ai_name, job, status, line, course_id, lesson_id, page_id, started_at, updated_at, ended_at)
      VALUES ('run-ann-1', '${ann}', 'conn-ann-1', 'Claude', 'Edit lesson', 'finished', 'Updated page 1', 'course-ann-1', 'steeper', 'compare', ${tsCreate}, ${tsEdit}, ${tsEdit});

      INSERT INTO course_members (course_id, user_id, role, added_at)
      VALUES ('course-ann-1', '${bob}', 'editor', ${tsCreate});

      INSERT INTO course_changes (course_id, version, kind, undoes, actor_kind, actor_id, connection_id, run_id, request_id, summary, ops, inverse_ops, created_at)
      VALUES
        ('course-ann-1', 1, 'create', NULL, 'person', '${ann}', NULL, NULL, 'req-c1', 'Initial', '[]'::jsonb, '[]'::jsonb, ${tsCreate}),
        ('course-ann-1', 2, 'edit', NULL, 'person', '${bob}', NULL, NULL, 'req-c2', 'Bob polish', '[]'::jsonb, '[]'::jsonb, ${tsEdit});

      INSERT INTO course_notes (id, course_id, kind, actor_kind, actor_id, connection_id, run_id, version, text, created_at)
      VALUES
        ('note-1', 'course-ann-1', 'asked', 'ai', '${ann}', 'conn-ann-1', 'run-ann-1', 1, 'Make a slopes course', ${tsCreate}),
        ('note-2', 'course-ann-1', 'unpublished', 'person', '${bob}', NULL, NULL, 2, 'Bob note', ${tsEdit});

      INSERT INTO problem_reports (id, received, kind, body)
      VALUES ('rep-1', ${tsEdit}, 'manual', '{"note":"ok"}'::jsonb);

      INSERT INTO learner_progress (user_id, progress, activity, library, preferences, first_lesson_day, updated_at)
      VALUES (
        '${carol}',
        '{
          "course-finished": {
            "completedLessonIds": ["l1", "l2"],
            "lastOpenedLessonId": "l2",
            "lastOpenedAt": ${tsLastOpened},
            "lastPlayedAt": ${tsLastPlayed},
            "finishedAt": ${tsFinished}
          },
          "course-in-progress": {
            "completedLessonIds": ["l1"],
            "lastOpenedLessonId": "l2",
            "lastOpenedAt": ${tsLastOpened},
            "lastPlayedAt": ${tsLastPlayed},
            "finishedAt": null
          },
          "course-overview-only": {
            "completedLessonIds": [],
            "lastOpenedLessonId": null,
            "lastOpenedAt": ${tsOverviewOnly},
            "lastPlayedAt": null,
            "finishedAt": null
          }
        }'::jsonb,
        '[
          {"courseId": "course-finished", "lessonId": "l1", "localDay": "2026-12-01"},
          {"courseId": "course-finished", "lessonId": "l2", "localDay": "2026-12-02"},
          {"courseId": "course-finished", "lessonId": "l2", "localDay": "2026-12-02"}
        ]'::jsonb,
        '["sample-orbits-and-gravity", "sample-boolean-circuits"]'::jsonb,
        '{
          "theme": "dark",
          "soundOn": false,
          "homeLayout": {"order": ["welcome", "progress"], "hidden": ["lead"]},
          "prefs": {
            "logoClickTarget": "library",
            "showSema": false,
            "semaShape": "round",
            "semaTail": "short",
            "semaExpression": "smile"
          },
          "updatedAt": ${tsPrefs}
        }'::jsonb,
        '2026-12-01',
        ${tsProgress}
      );
    `)

    // Run Database v2 migration and follow-up migrations to match current schema.
    await execMigration(client, '0013_database_v2')
    await execMigration(client, '0014_progress_cleared_at')
    await execMigration(client, '0015_admin')
    await execMigration(client, '0017_course_level')
    await execMigration(client, '0018_question_left')
    await execMigration(client, '0019_question_side')
    await execMigration(client, '0022_github')

    const db = drizzle(client, { schema }) as unknown as Db

    // 1. Legacy tables dropped; all 3 users exist in parent users table with makers fields preserved.
    const legacyTables = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('makers', 'learner_progress')`,
    )
    assert.deepEqual(legacyTables.rows, [])

    const userRows = await db.select().from(schema.users)
    assert.equal(userRows.length, 3)
    const annRow = userRows.find(u => u.id === ann)!
    assert.equal(annRow.displayName, 'Ann Maker')
    assert.equal(annRow.publicId, 'pub_ann_12345678')
    assert.equal(annRow.official, true)
    assert.equal(annRow.role, 'learner')
    assert.equal(userRows.find(u => u.id === bob)!.displayName, null)
    assert.equal(userRows.find(u => u.id === carol)!.displayName, null)

    // 2. Exact millisecond timestamp conversion verified across tables and API serializers.
    const release = await readRelease(db, 'course-ann-1', 1)
    assert.ok(release)
    assert.equal(release.publishedAt, tsPub)
    assert.deepEqual(release.maker, { id: 'pub_ann_12345678', name: 'Ann Maker', official: true })

    const profile = await readPublicProfile(db, 'pub_ann_12345678')
    assert.ok(profile)
    assert.equal(profile.courses.length, 1)
    assert.equal(profile.courses[0]!.publishedAt, tsPub)

    const listed = await listCourses(db, ann)
    assert.equal(listed.length, 1)
    assert.equal(listed[0]!.updatedAt, tsEdit)

    const changes = await changesAfter(db, 'course-ann-1', 0)
    assert.equal(changes.length, 2)
    assert.equal(changes[0]!.createdAt, tsCreate)
    assert.equal(changes[1]!.createdAt, tsEdit)

    // 3. 100% lossless preservation of learner_progress across all 5 normalized tables and read_progress API.
    const snap = await readLearnerProgress(db, carol)
    assert.equal(snap.updatedAt, tsProgress)
    assert.equal(snap.firstLessonDay, '2026-12-01')
    assert.deepEqual(snap.library, ['sample-orbits-and-gravity', 'sample-boolean-circuits'])
    assert.deepEqual(snap.activity, [
      { courseId: 'course-finished', lessonId: 'l1', localDay: '2026-12-01' },
      { courseId: 'course-finished', lessonId: 'l2', localDay: '2026-12-02' },
    ])
    assert.deepEqual(snap.preferences, {
      theme: 'dark',
      soundOn: false,
      homeLayout: { order: ['welcome', 'progress'], hidden: ['lead'] },
      prefs: {
        logoClickTarget: 'library',
        showSema: false,
        semaShape: 'round',
        semaTail: 'short',
        semaExpression: 'smile',
      },
      updatedAt: tsPrefs,
    })
    assert.deepEqual(snap.progress['course-finished']?.completedLessonIds.sort(), ['l1', 'l2'])
    assert.equal(snap.progress['course-finished']?.lastOpenedLessonId, 'l2')
    assert.equal(snap.progress['course-finished']?.lastOpenedAt, tsLastOpened)
    assert.equal(snap.progress['course-finished']?.lastPlayedAt, tsLastPlayed)
    assert.equal(snap.progress['course-finished']?.finishedAt, tsFinished)
    assert.deepEqual(snap.progress['course-in-progress']?.completedLessonIds, ['l1'])
    assert.equal(snap.progress['course-in-progress']?.lastOpenedLessonId, 'l2')
    assert.deepEqual(snap.progress['course-overview-only'], {
      completedLessonIds: [],
      lastOpenedLessonId: null,
      lastOpenedAt: tsOverviewOnly,
      lastPlayedAt: null,
      finishedAt: null,
    })

    // Confirm the in-progress lesson row was materialized in lesson_progress too.
    const carolLessons = await db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.userId, carol))
    assert.ok(carolLessons.some(r => r.courseId === 'course-in-progress' && r.lessonId === 'l2' && r.status === 'in_progress'))
    assert.ok(carolLessons.some(r => r.courseId === 'course-in-progress' && r.lessonId === 'l1' && r.status === 'completed'))

    // 4. Round-trip sync_progress and clear_progress compatibility.
    const synced = await syncLearnerProgress(db, carol, {
      library: ['sample-boolean-circuits'], // removed sample-orbits-and-gravity -> tombstone set
      firstLessonDay: '2026-11-15',
    })
    assert.equal(synced.ok, true)
    if (synced.ok) {
      assert.deepEqual(synced.library, ['sample-boolean-circuits'])
      assert.equal(synced.firstLessonDay, '2026-11-15')
      // Verify tombstone exists in user_library for future row-level sync.
      const libRows = await db.select().from(schema.userLibrary).where(eq(schema.userLibrary.userId, carol))
      const removedRow = libRows.find(r => r.courseId === 'sample-orbits-and-gravity')
      assert.ok(removedRow && removedRow.removedAt instanceof Date)
    }

    await clearLearnerProgress(db, carol)
    const afterClear = await readLearnerProgress(db, carol)
    assert.deepEqual(afterClear, {
      progress: {},
      activity: [],
      library: [],
      preferences: {},
      firstLessonDay: null,
      updatedAt: null,
    })

    // 5. Foreign key enforcement rejects orphan rows referencing nonexistent users.
    await assert.rejects(
      db.insert(schema.courses).values({
        id: 'orphan-course',
        ownerId: 'user_does_not_exist',
        document: courseDoc as any,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    )

    // ensureUser makes inserting succeed cleanly.
    await ensureUser(db, 'user_brand_new')
    const [brandNew] = await db.select().from(schema.users).where(eq(schema.users.id, 'user_brand_new'))
    assert.ok(brandNew && brandNew.displayName === null)

    // 6. Deleting collaborator Bob (ON DELETE SET NULL on course_changes/course_notes, CASCADE on course_members)
    // preserves Ann's shared course history cleanly without errors.
    const bobDeleted = await deleteAccount(db, bob)
    assert.deepEqual(bobDeleted, { deleted: true })
    assert.equal((await db.select().from(schema.courseMembers).where(eq(schema.courseMembers.userId, bob))).length, 0)
    const changesAfterBob = await changesAfter(db, 'course-ann-1', 0)
    assert.equal(changesAfterBob.length, 2)
    assert.equal(changesAfterBob[1]!.actor.id, 'deleted')

    // 7. Deleting Ann cascades cleanly across courses, course_changes, course_notes, runs, ai_connections, and oauth_tokens,
    // and the releases of the deleted courses.
    const annDeleted = await deleteAccount(db, ann)
    assert.deepEqual(annDeleted, { deleted: true })
    assert.equal((await db.select().from(schema.courses).where(eq(schema.courses.ownerId, ann))).length, 0)
    assert.equal((await db.select().from(schema.courseChanges).where(eq(schema.courseChanges.courseId, 'course-ann-1'))).length, 0)
    assert.equal((await db.select().from(schema.courseNotes).where(eq(schema.courseNotes.courseId, 'course-ann-1'))).length, 0)
    assert.equal((await db.select().from(schema.runs).where(eq(schema.runs.userId, ann))).length, 0)
    assert.equal((await db.select().from(schema.aiConnections).where(eq(schema.aiConnections.userId, ann))).length, 0)
    assert.equal((await db.select().from(schema.oauthTokens).where(eq(schema.oauthTokens.connectionId, 'conn-ann-1'))).length, 0)
    const remainingReleases = await db.select().from(schema.releases).where(eq(schema.releases.docId, 'course-ann-1'))
    assert.equal(remainingReleases.length, 0)
  } finally {
    await client.close()
  }
})

const old = (user: string, row: { progress?: unknown; activity?: unknown; library?: unknown; preferences?: unknown; day?: string | null; at?: number }) =>
  [user, ...[row.progress ?? {}, row.activity ?? [], row.library ?? [], row.preferences ?? {}].map(value => JSON.stringify(value)), row.day ?? null, row.at ?? 1766000000123]

async function atV1() {
  const client = new PGlite()
  for (const tag of PRE_V2_MIGRATIONS) await execMigration(client, tag)
  await client.exec('CREATE SCHEMA drizzle; CREATE TABLE drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint)')
  return client
}
const save = (client: PGlite, row: unknown[]) =>
  client.query('INSERT INTO learner_progress (user_id, progress, activity, library, preferences, first_lesson_day, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7)', row)
const back = async (client: PGlite) => client.exec(await readFile(new URL('../drizzle/down/0013_database_v2.sql', import.meta.url), 'utf8'))
/** Every table with every column, type and index, then every row. */
async function everything(client: PGlite) {
  const columns = await client.query(`SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' ORDER BY 1, 2`)
  const indexes = await client.query(`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1`)
  const rows: Record<string, unknown> = {}
  for (const table of new Set((columns.rows as { table_name: string }[]).map(row => row.table_name)))
    rows[table] = (await client.query(`SELECT to_jsonb(t) AS row FROM "${table}" t ORDER BY to_jsonb(t)::text`)).rows
  return { columns: columns.rows, indexes: indexes.rows, rows }
}

it('odd old values never stop the migration: the good parts move and the row stays as it was', async () => {
  const client = await atV1()
  try {
    const odd = old('odd', {
      progress: {
        fraction: { completedLessonIds: ['a'], lastOpenedAt: 1766000000123.9 },
        huge: { completedLessonIds: ['a', 'a', 7, null, ''], lastPlayedAt: 1e25, finishedAt: 'yesterday' },
        text: 'not a course', list: [1], bare: {},
      },
      activity: [{ courseId: 'c', lessonId: 'l', localDay: '2026-02-31' }, { courseId: 'c', lessonId: 'l', localDay: '2026-02-28' }, null, 'x', { courseId: 'c' }],
      library: ['b', { id: 'x' }, 'a', null, 'b', 5],
      preferences: { theme: 'neon', soundOn: 'yes', prefs: [], homeLayout: 'wide', updatedAt: 'now' },
      day: '2026-13-45',
    })
    await save(client, odd)
    await save(client, old('swapped', { progress: [], activity: {}, library: 'a', preferences: [] }))
    // Ids no table ever checked: an owner who never saved anything else, an author of a change who is gone, and nobody.
    await client.exec(`
      INSERT INTO courses (id, owner_id, document, version, created_at, updated_at) VALUES ('c1', 'only-owner', '{}', 1, 1, 1), ('c2', '', '{}', 1, 0, 0);
      INSERT INTO releases (doc_type, doc_id, number, version, document, published_at, published_by) VALUES ('course', 'gone', 1, 1, '{}', 1, '');
      INSERT INTO course_changes (course_id, version, kind, actor_kind, actor_id, ops, inverse_ops, created_at) VALUES ('c1', 1, 'create', 'person', 'gone-editor', '[]', '[]', 1);
    `)
    await execMigration(client, '0013_database_v2')
    await execMigration(client, '0014_progress_cleared_at')
    await execMigration(client, '0015_admin')
    await execMigration(client, '0017_course_level')
    await execMigration(client, '0018_question_left')
    await execMigration(client, '0019_question_side')
    const db = drizzle(client, { schema }) as unknown as Db
    const read = await readLearnerProgress(db, 'odd')
    assert.deepEqual(read.library, ['b', 'a'])
    assert.deepEqual(read.activity, [{ courseId: 'c', lessonId: 'l', localDay: '2026-02-28' }])
    assert.deepEqual(Object.keys(read.progress).sort(), ['bare', 'fraction', 'huge'])
    assert.equal(read.progress.fraction!.lastOpenedAt, 1766000000123)
    assert.deepEqual(read.progress.huge, { completedLessonIds: ['a'], lastOpenedLessonId: null, lastOpenedAt: null, lastPlayedAt: null, finishedAt: null })
    assert.deepEqual(read.preferences, {})
    assert.equal(read.firstLessonDay, null)
    assert.equal(read.updatedAt, 1766000000123)
    const kept = await client.query<{ progress: unknown }>(`SELECT progress FROM learner_progress_v1 WHERE user_id = 'odd'`)
    assert.deepEqual(kept.rows[0]!.progress, JSON.parse(odd[1] as string))
    assert.deepEqual((await client.query('SELECT id FROM users ORDER BY id')).rows.map((row: any) => row.id), ['', 'gone-editor', 'odd', 'only-owner', 'swapped'])
    await clearLearnerProgress(db, 'odd')
    assert.equal((await client.query(`SELECT 1 FROM learner_progress_v1 WHERE user_id = 'odd'`)).rows.length, 0)
  } finally {
    await client.close()
  }
})

it('goes to v2, back to v1 and to v2 again with every row and column the same', async () => {
  const client = await atV1()
  try {
    // Plain rows as the old server wrote them, from a fixed seed so a failure repeats.
    let seed = 7
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let u = 0; u < 60; u++) {
      const progress = Object.fromEntries(Array.from({ length: pick(12) }, (_, c) => {
        const at = 1700000000000 + pick(90_000_000) * 997
        return [`course-${c}`, {
          completedLessonIds: Array.from({ length: pick(25) }, (_, l) => `l${String(l).padStart(2, '0')}`),
          lastOpenedLessonId: pick(3) ? `l${pick(40)}` : null, lastOpenedAt: pick(4) ? at : null, lastPlayedAt: pick(4) ? at + 7 : null, finishedAt: pick(2) ? at + 9 : null,
        }]
      }))
      await save(client, old(`user-${u}`, {
        progress,
        activity: Array.from({ length: pick(40) }, (_, i) => ({ courseId: `course-${i % 5}`, lessonId: `l${i}`, localDay: `2026-0${1 + (i % 9)}-1${i % 10}` })).sort((a, b) =>
          a.localDay.localeCompare(b.localDay) || a.courseId.localeCompare(b.courseId) || (a.lessonId < b.lessonId ? -1 : 1)),
        library: Array.from({ length: pick(9) }, (_, i) => `course-${8 - i}`),
        preferences: pick(5) ? { theme: ['system', 'light', 'dark'][pick(3)], soundOn: pick(2) === 1, homeLayout: { order: ['a'], none: null }, prefs: { showSema: true, semaShape: 'x'.repeat(pick(30) + 1) }, updatedAt: 1766000000000 + pick(999) } : {},
        day: pick(3) ? '2026-01-31' : null, at: 1766000000000 + u,
      }))
    }
    await client.exec(`
      INSERT INTO makers (user_id, display_name, official, public_id) VALUES ('ann', 'Ann', true, 'pub'), ('bo', 'Bo', false, NULL);
      INSERT INTO courses (id, owner_id, document, version, created_at, updated_at, removed_at) VALUES ('c1', 'ann', '{"name":"C"}', 1, 1766000000001, 1766000000999, NULL), ('c2', 'bo', '{}', 1, 1, 2, 3);
      INSERT INTO releases (doc_type, doc_id, number, version, document, published_at, published_by) VALUES ('course', 'c1', 1, 1, '{}', 1766000000456, 'ann'), ('course', 'gone', 1, 1, '{}', 5, '');
      INSERT INTO course_changes (course_id, version, kind, actor_kind, actor_id, ops, inverse_ops, created_at) VALUES ('c1', 1, 'create', 'person', 'ann', '[]', '[]', 1766000000001);
      INSERT INTO course_members (course_id, user_id, role, added_at) VALUES ('c1', 'cy', 'viewer', 1766000000777);
      INSERT INTO course_notes (id, course_id, kind, actor_kind, actor_id, version, created_at) VALUES ('n', 'c1', 'asked', 'ai', 'ann', 1, 1766000000333);
      INSERT INTO runs (id, user_id, status, started_at, updated_at) VALUES ('r', 'ann', 'finished', 1766000000111, NULL);
      INSERT INTO oauth_clients (id, name, redirect_uris, created_at) VALUES ('app', 'AI', '[]', 1766000000222);
      INSERT INTO ai_connections (id, user_id, client_id, created_at, last_used_at) VALUES ('conn', 'ann', 'app', 1766000000223, 1766000000224);
      INSERT INTO oauth_tokens (hash, connection_id, kind, expires_at) VALUES ('h', 'conn', 'access', 1766000000225);
      INSERT INTO problem_reports (id, received, kind, body) VALUES ('p', 1766000000226, 'manual', '{}');
    `)
    // One very large account.
    await save(client, old('user-large', {
      progress: Object.fromEntries(Array.from({ length: 500 }, (_, c) => [`c${c}`, { completedLessonIds: Array.from({ length: 40 }, (_, l) => `l${10 + l}`), lastOpenedLessonId: 'l10', lastOpenedAt: 1, lastPlayedAt: 2, finishedAt: 3 }])),
      preferences: { homeLayout: { note: 'x'.repeat(1_000_000) } },
    }))
    const before = await everything(client)
    await execMigration(client, '0013_database_v2')
    const v2 = await everything(client)
    await back(client)
    assert.deepEqual(await everything(client), before)
    await execMigration(client, '0013_database_v2')
    const again = await everything(client)
    for (const at of ['created_at', 'updated_at']) for (const side of [v2, again]) for (const { row } of side.rows.users as { row: Record<string, unknown> }[]) delete row[at]
    assert.deepEqual(again, v2)
  } finally {
    await client.close()
  }
})
