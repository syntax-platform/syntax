import { mountMcp } from '../../src/mcp.ts'
import type { AdminSystem } from '../../src/admin.ts'
import type { Db } from '../../src/db/index.ts'
import { auth, setupHttp as serverOnly } from '../helpers.ts'

export * from '../helpers.ts'
/** The course server with the MCP mounted, as main.ts starts it. */
export async function setupHttp(dbUrl?: string, system?: (db: Db) => Promise<AdminSystem>) {
  return serverOnly(dbUrl, (app, db, urls, admin) => mountMcp(app, db, auth, urls, admin), system)
}
