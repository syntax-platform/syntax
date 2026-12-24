import { mountMcp } from '../../src/mcp.ts'
import type { AdminSystem } from '../../src/admin.ts'
import type { Db } from '../../src/db/index.ts'
import { auth, setupHttp as serverOnly } from '../helpers.ts'

export * from '../helpers.ts'
/** The course server with the MCP mounted, as main.ts starts it. An AI app connects from Beta unless a test says
 *  otherwise: Beta's MCP is the newest, the one made with the rules in this repository. */
export async function setupHttp(dbUrl?: string, system?: (db: Db) => Promise<AdminSystem>) {
  const t = await serverOnly(dbUrl, (app, db, urls, admin) => mountMcp(app, db, auth, urls, admin), system)
  const connect: typeof t.connect = (userId, name, more) => t.connect(userId, name, { channel: 'beta', ...more })
  return { ...t, connect }
}
