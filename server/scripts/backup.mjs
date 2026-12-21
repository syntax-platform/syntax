// Copies the server's whole Postgres database to one file, or fills an empty one from it.
//   DATABASE_URL=... node scripts/backup.mjs save <file.json.gz>
//   DATABASE_URL=... node scripts/backup.mjs load <file.json.gz>
// Rows travel as Postgres's own JSON, so every type comes back as it was. See docs/running/railway.md.
import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import pg from 'pg'

const [action, file] = process.argv.slice(2)
const url = process.env.DATABASE_URL
if (!url || !file || !['save', 'load'].includes(action)) {
  console.error('Set DATABASE_URL, then: node scripts/backup.mjs save|load <file.json.gz>')
  process.exit(2)
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const db = new pg.Client({ connectionString: url, ...(local ? {} : { ssl: { rejectUnauthorized: false } }) })
const name = table => `"${table.replaceAll('"', '""')}"`
const tables = async () =>
  (await db.query(`select tablename from pg_tables where schemaname = 'public' order by 1`)).rows.map(row => row.tablename)
const count = async table => (await db.query(`select count(*)::int as n from ${name(table)}`)).rows[0].n

async function save() {
  await db.query('begin isolation level repeatable read read only')
  const copy = { takenAt: new Date().toISOString(), migrations: [], tables: {} }
  copy.migrations = (await db.query('select created_at::text as at from drizzle.__drizzle_migrations order by created_at')).rows.map(row => row.at)
  for (const table of await tables())
    copy.tables[table] = (await db.query(`select to_jsonb(t)::text as row from ${name(table)} t`)).rows.map(row => row.row)
  await db.query('commit')
  await writeFile(file, gzipSync(JSON.stringify(copy)), { mode: 0o600 })
  report(copy)
}

async function load() {
  const copy = JSON.parse(gunzipSync(await readFile(file)).toString())
  if ((await tables()).length) throw new Error('This database is not empty. Load into a new one.')
  const known = readMigrationFiles({ migrationsFolder: new URL('../drizzle', import.meta.url).pathname })
  const wanted = copy.migrations.map(at => known.find(migration => String(migration.folderMillis) === at))
  if (wanted.includes(undefined)) throw new Error('This copy is from a newer server. Use the code it was made with.')
  await db.query('begin')
  await db.query('create schema if not exists drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)')
  for (const migration of wanted) {
    for (const statement of migration.sql) await db.query(statement)
    await db.query('drop table if exists old_jobs') // 0002 drops it only at the end of a transaction
    await db.query('insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)', [migration.hash, migration.folderMillis])
  }
  // Rows go in before the tables they point to, so the links are checked at the end, by Postgres itself.
  const links = (await db.query(`select conrelid::regclass::text as t, conname as n, pg_get_constraintdef(oid) as d from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace`)).rows
  for (const link of links) await db.query(`alter table ${link.t} drop constraint ${name(link.n)}`)
  for (const [table, rows] of Object.entries(copy.tables)) {
    for (let i = 0; i < rows.length; i += 500)
      await db.query(`insert into ${name(table)} select (jsonb_populate_record(null::${name(table)}, r::jsonb)).* from unnest($1::text[]) r`, [rows.slice(i, i + 500)])
    if (await count(table) !== rows.length) throw new Error(`${table} did not load whole.`)
  }
  for (const link of links) await db.query(`alter table ${link.t} add constraint ${name(link.n)} ${link.d}`)
  await db.query('commit')
  report(copy)
}

const report = copy => console.log(JSON.stringify({ takenAt: copy.takenAt, migrations: copy.migrations.length, rows: Object.fromEntries(Object.entries(copy.tables).map(([table, rows]) => [table, rows.length])) }, null, 2))

await db.connect()
await db.query("set time zone 'UTC'") // so two copies of the same rows read the same
try {
  await (action === 'save' ? save() : load())
} finally {
  await db.end()
}
