import { mountMcp } from '../../src/mcp.ts'
import { auth, setupHttp as serverOnly } from '../helpers.ts'

export * from '../helpers.ts'
/** The course server with the MCP mounted, as main.ts starts it. */
export const setupHttp = (dbUrl?: string) => serverOnly(dbUrl, (app, db, urls, admin) => mountMcp(app, db, auth, urls, admin))
