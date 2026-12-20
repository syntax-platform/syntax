// Postgres in production (DATABASE_URL), PGlite for tests and local work. Both are migrated from
// ./drizzle at open, so a fresh database is ready to use.
import { fileURLToPath } from 'node:url'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from './schema.ts'
import { log } from '../log.ts'

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>
export interface OpenDb {
  db: Db
  close(): Promise<void>
  /** A whole, consistent copy of a PGlite database as a gzipped tar file. Postgres is copied by its own tools. */
  dump?(): Promise<Blob>
}

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

/** `postgres://...` opens Postgres; anything else is a PGlite directory, and no value is in memory. */
export async function openDb(url?: string): Promise<OpenDb> {
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { Pool } = await import('pg')
    const { drizzle } = await import('drizzle-orm/node-postgres')
    const { migrate } = await import('drizzle-orm/node-postgres/migrator')
    const pool = new Pool({ connectionString: url })
    const db = drizzle(pool, { schema })
    await migrate(db, { migrationsFolder })
    log('info', 'db.open', { engine: 'postgres' })
    return { db: db as unknown as Db, close: () => pool.end() }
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
