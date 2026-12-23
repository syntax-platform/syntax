// Postgres in production (DATABASE_URL), PGlite for tests and local work. Both are migrated from
// ./drizzle at open, so a fresh database is ready to use.
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import type { ClientConfig } from 'pg'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from './schema.ts'
import { log } from '../log.ts'
import { timed } from './timed.ts'

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>
export interface OpenDb {
  db: Db
  close(): Promise<void>
  /** Hears what another process says on a channel, until the function it gives is called. Only on Postgres. */
  listen?(channel: string, heard: (message: string) => void): Promise<() => Promise<void>>
  /** A whole, consistent copy of a PGlite database as a gzipped tar file. Postgres is copied by its own tools. */
  dump?(): Promise<Blob>
}

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

/** Postgres restarted or dropped an idle connection. The pool opens another; unheard, this stops the server. */
const lostConnection = (error: Error) => log('warn', 'db.connection_lost', { error: error.message })

/** Drizzle runs only what is newer than its last migration, so one that arrives late is skipped in silence. */
function refuseSkipped(applied: number[]) {
  const missing = readMigrationFiles({ migrationsFolder }).filter(file => !applied.includes(file.folderMillis))
  if (missing.length) throw new Error(`${missing.length} database migration(s) never ran. Give each a "when" above every older one in drizzle/meta/_journal.json.`)
}

/** A connection of its own that only listens. Lost, it is opened again; what was said meanwhile is not needed twice, since
 *  everything said here is also saved. */
async function listenOn(connection: ClientConfig, channel: string, heard: (message: string) => void) {
  const { Client } = await import('pg')
  let stopped = false
  let client: InstanceType<typeof Client> | undefined
  let again: NodeJS.Timeout | undefined
  const open = async () => {
    const mine = client = new Client(connection)
    const lost = (error?: Error) => {
      if (stopped || client !== mine) return
      client = undefined
      log('warn', 'db.listening_lost', { error: error?.message })
      void mine.end().catch(() => {})
      again = setTimeout(() => void open(), 5_000).unref()
    }
    mine.on('error', lost)
    mine.on('end', () => lost())
    mine.on('notification', ({ payload }) => payload && heard(payload))
    await mine.connect().then(() => mine.query(`listen ${channel}`)).catch(lost)
  }
  await open()
  return async () => {
    stopped = true
    clearTimeout(again)
    await client?.end().catch(() => {})
  }
}

/** `postgres://...` opens Postgres; anything else is a PGlite directory, and no value is in memory. */
export async function openDb(url?: string): Promise<OpenDb> {
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { Pool } = await import('pg')
    const { drizzle } = await import('drizzle-orm/node-postgres')
    const { migrate } = await import('drizzle-orm/node-postgres/migrator')
    const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])(?::|\/)/.test(url)
    const sslOff = /[?&]sslmode=disable\b/i.test(url) || process.env.DATABASE_SSL === '0'
    const connection = {
      connectionString: url,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
      ...(!isLocal && !sslOff && !url.includes('.railway.internal')
        ? { ssl: { rejectUnauthorized: false } }
        : {}),
    }
    // A migration may take as long as it needs, so it has a connection of its own without the limits below.
    const once = new Pool({ ...connection, max: 1 })
    once.on('error', lostConnection)
    try {
      const setup = drizzle(once)
      const applied = async () => (await setup.execute<{ created_at: string }>(sql`select created_at from drizzle.__drizzle_migrations`)).rows
      const had = await applied().then(rows => rows.length, () => 0)
      const started = performance.now()
      await migrate(setup, { migrationsFolder }).catch(error => {
        log('error', 'db.migration_failed', { had, error: String(error), code: error?.cause?.code })
        throw error
      })
      const rows = await applied()
      refuseSkipped(rows.map(row => Number(row.created_at)))
      if (rows.length > had) log('info', 'db.migrated', { from: had, to: rows.length, ms: Math.round(performance.now() - started) })
    } finally {
      await once.end()
    }
    // One stuck query or forgotten transaction must not hold a connection, or a learner's lock, for good.
    const pool = new Pool({
      ...connection,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      statement_timeout: 20_000,
      lock_timeout: 10_000,
      idle_in_transaction_session_timeout: 20_000,
      query_timeout: 30_000,
    })
    pool.on('error', lostConnection)
    const db = drizzle(timed(pool), { schema })
    log('info', 'db.open', { engine: 'postgres' })
    return { db: db as unknown as Db, close: () => pool.end(), listen: (channel, heard) => listenOn(connection, channel, heard) }
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const { drizzle } = await import('drizzle-orm/pglite')
  const { migrate } = await import('drizzle-orm/pglite/migrator')
  const client = new PGlite(url)
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder })
  log('info', 'db.open', { engine: 'pglite', place: url ?? 'memory' })
  return { db: db as unknown as Db, close: () => client.close(), dump: () => client.dumpDataDir('gzip') }
}
