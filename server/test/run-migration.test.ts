import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { it } from 'node:test'
import { PGlite } from '@electric-sql/pglite'

it('moves old jobs and their changes together, even with reused ids and unlisted creates', async () => {
  const db = new PGlite()
  const migration = (name: string) => readFile(new URL('../drizzle/' + name + '.sql', import.meta.url), 'utf8')
  try {
    await db.exec(await migration('0000_init'))
    await db.exec(await migration('0001_equal_the_hunter'))
    await db.exec(`
      INSERT INTO courses (id, owner_id, document, version, created_at, updated_at)
        SELECT id, 'ann', '{}', 1, 1, 1 FROM unnest(ARRAY['a','b','c']) AS id;
      INSERT INTO course_runs VALUES
        ('same','a','ai','ann','ended','First',1,2),
        ('same','b','ai','ann','running','Second',3,NULL),
        ('unused','b','ai','ann','running','Waiting',4,NULL);
      INSERT INTO course_changes (course_id, version, kind, actor_kind, actor_id, run_id, ops, inverse_ops, created_at)
        SELECT id, 1, 'create', 'ai', 'ann', CASE WHEN id = 'c' THEN 'missing' ELSE 'same' END, '[]', '[]', 1 FROM courses;
    `)
    await db.exec('BEGIN; ' + await migration('0002_shared_runs') + ' COMMIT;')
    const { rows } = await db.query('SELECT course_id, line, runs.connection_id FROM course_changes JOIN runs ON runs.id = run_id ORDER BY course_id')
    assert.deepEqual(rows, [
      { course_id: 'a', line: 'First', connection_id: null },
      { course_id: 'b', line: 'Second', connection_id: null },
      { course_id: 'c', line: null, connection_id: null },
    ])
    assert.deepEqual((await db.query("SELECT line FROM runs WHERE id = 'unused'")).rows, [{ line: 'Waiting' }])
  } finally {
    await db.close()
  }
})
