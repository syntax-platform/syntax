import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { readMigrationFiles } from 'drizzle-orm/migrator'

// Going back to the release before (.github/workflows/back.yml) puts back the server's code and never its database, and
// during every release the old server runs beside the new one. So a migration only adds.
const folder = new URL('../drizzle/', import.meta.url)
const FIRST = 18
const BREAKS: [RegExp, string][] = [
  [/\bDROP\s+(TABLE|COLUMN|TYPE|SCHEMA|VIEW)\b/i, 'removes something'],
  [/\bRENAME\b/i, 'renames something'],
  [/\bALTER\s+(COLUMN\s+)?"?\w+"?\s+(SET\s+DATA\s+)?TYPE\b/i, 'changes what a column holds'],
  [/\bSET\s+NOT\s+NULL\b/i, 'needs a value where none was needed'],
  [/\bADD\s+COLUMN\b(?![^,;]*\b(DEFAULT|GENERATED)\b)[^,;]*\bNOT\s+NULL\b/i, 'adds a column the server before does not fill'],
  [/\bTRUNCATE\b|\bDELETE\s+FROM\b/i, 'deletes rows'],
]

/** Why the server before would break on this migration, or null. `-- unused since <release>:` allows a removal. */
function breaks(sql: string) {
  if (/^-- unused since v\d+\.\d+\.\d+\S*:/m.test(sql)) return null
  const said = sql.replace(/--.*$/gm, '')
  return BREAKS.find(([pattern]) => pattern.test(said))?.[1] ?? null
}

test('a migration only adds, so the server before it still runs on the database', async () => {
  const files = (await readdir(folder)).filter(name => name.endsWith('.sql') && Number(name.slice(0, 4)) >= FIRST)
  for (const name of files)
    assert.equal(breaks(await readFile(new URL(name, folder), 'utf8')), null, `${name}: stop using it in one release, and remove it in a later one that starts with "-- unused since <that release>: why".`)
})

test('what breaks the server before is seen', () => {
  assert.equal(breaks('ALTER TABLE "a" ADD COLUMN "b" text;\n-- DROP TABLE is only spoken of\nCREATE TABLE "c" ("id" text PRIMARY KEY NOT NULL);'), null)
  assert.equal(breaks('ALTER TABLE "a" ADD COLUMN "b" integer DEFAULT 0 NOT NULL;'), null)
  assert.match(breaks('ALTER TABLE "a" ADD COLUMN "b" integer NOT NULL;') ?? '', /does not fill/)
  assert.match(breaks('ALTER TABLE "a" DROP COLUMN "b";') ?? '', /removes/)
  assert.match(breaks('ALTER TABLE "a" ALTER COLUMN "b" SET DATA TYPE integer;') ?? '', /holds/)
  assert.equal(breaks('-- unused since v1.0.0-beta.9: nothing reads it\nDROP TABLE "learner_progress_v1";'), null)
})

test('every migration runs as a start runs it: all in one transaction, one command at a time', async () => {
  const { entries } = JSON.parse(await readFile(new URL('meta/_journal.json', folder), 'utf8')) as { entries: { tag: string }[] }
  const client = new PGlite()
  try {
    await client.exec('BEGIN')
    for (const [i, { sql }] of readMigrationFiles({ migrationsFolder: fileURLToPath(folder) }).entries())
      for (const command of sql)
        await client.query(command).catch(error => assert.fail(`${entries[i]!.tag}: ${error.message}. Two commands need "--> statement-breakpoint" between them.`))
    await client.exec('COMMIT')
  } finally {
    await client.close()
  }
})
