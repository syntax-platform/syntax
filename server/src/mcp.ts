// The one place the course server mounts Syntax's MCP (packages/mcp). The package speaks to AI apps; this
// tells it who is calling and runs its actions through the same door as everything else (door.ts).
// Without this file and its line in main.ts, the server runs as before, with no /mcp.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Hono } from 'hono'
import { createMcp } from '@syntax-platform/mcp'
import type { Db } from './db/index.ts'
import { authenticate, type AuthConfig } from './auth.ts'
import { setRun, type Actor } from './courses.ts'
import { runAction } from './door.ts'
import { log } from './log.ts'
import type { OAuthUrls } from './oauth.ts'
import { connectionCalled, connectionLeft, connectionSeen } from './presence.ts'
import { arrive, bannedWords, isBanned } from './users.ts'

export const CARD_HTML = path.join(
  process.env.SYNTAX_MCP_APP_DIR ?? fileURLToPath(new URL('../../dist/mcp-app/', import.meta.url)), 'course-window-1.html')

const WRITES = new Set(['create_course', 'edit_course', 'undo', 'redo'])

export function mountMcp(app: Pick<Hono<any>, 'all'>, db: Db, auth: AuthConfig, urls: OAuthUrls): void {
  // Made on the first request: a test server learns its own address only once it listens.
  let mcp: ReturnType<typeof createMcp> | undefined
  app.all('/mcp', c => (mcp ??= createMcp({
    site: urls.site,
    signInAt: `${urls.server}/.well-known/oauth-protected-resource/mcp`,
    origins: [...auth.origins, new URL(urls.server).origin],
    log,
    cardHtml: () => readFile(CARD_HTML, 'utf8').catch(error => {
      log('error', 'mcp.card_missing', { path: CARD_HTML, error: String(error) })
      return '<!doctype html><html><body><p>The course card did not load. Open the course in Syntax instead.</p></body></html>'
    }),
    async signIn(bearer) {
      const checked = await authenticate(db, auth, bearer)
      if (!checked.ok) return checked
      const { caller } = checked
      if (caller.via !== 'connection') return { ok: false, reason: 'an AI app connects with its own access token' }
      const { userId, connectionId, app: aiName } = caller
      const account = await arrive(db, userId)
      if (isBanned(account)) return { ok: false, reason: bannedWords(account) }
      return {
        ok: true,
        connection: {
          id: connectionId,
          aiName,
          seen(what) {
            if (what === 'left') connectionLeft(connectionId)
            else if (what === 'called') connectionCalled(connectionId, userId, db)
            else connectionSeen(connectionId, userId)
          },
          async act(action, input, by, runId) {
            const ai: Actor = { kind: 'ai', id: userId, connectionId, aiName, runId }
            // What the person does in the card is theirs and outside the AI's run, so undo_run never takes it
            // back. Allowing publishing names the connection the permission is for.
            const person: Actor = { kind: 'person', id: userId, ...(action === 'allow_publish' ? { connectionId } : {}) }
            const done = await runAction(db, caller, by === 'ai' ? ai : person, action, input, urls.site)
            // A run is Working only while a write is made: a host never says when its AI stopped.
            if (done.ok && WRITES.has(action)) {
              await setRun(db, ai, runId, { status: 'finished' }).catch(error => log('error', 'mcp.run_not_settled', { runId, error: String(error) }))
            }
            return done
          },
        },
      }
    },
  }))(c.req.raw))
}
