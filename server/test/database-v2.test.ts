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
    for (const stmt of statements) {
      await client.exec(stmt)
    }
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

    // Run Database v2 migration.
    await execMigration(client, '0013_database_v2')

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
    // while keeping releases with published_by = NULL.
    const annDeleted = await deleteAccount(db, ann)
    assert.deepEqual(annDeleted, { deleted: true })
    assert.equal((await db.select().from(schema.courses).where(eq(schema.courses.ownerId, ann))).length, 0)
    assert.equal((await db.select().from(schema.courseChanges).where(eq(schema.courseChanges.courseId, 'course-ann-1'))).length, 0)
    assert.equal((await db.select().from(schema.courseNotes).where(eq(schema.courseNotes.courseId, 'course-ann-1'))).length, 0)
    assert.equal((await db.select().from(schema.runs).where(eq(schema.runs.userId, ann))).length, 0)
    assert.equal((await db.select().from(schema.aiConnections).where(eq(schema.aiConnections.userId, ann))).length, 0)
    assert.equal((await db.select().from(schema.oauthTokens).where(eq(schema.oauthTokens.connectionId, 'conn-ann-1'))).length, 0)
    const remainingReleases = await db.select().from(schema.releases).where(eq(schema.releases.docId, 'course-ann-1'))
    assert.equal(remainingReleases.length, 1)
    assert.equal(remainingReleases[0]!.publishedBy, null)
  } finally {
    await client.close()
  }
})
