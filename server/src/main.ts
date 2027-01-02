// Starts the server: HTTP on PORT, the live rooms at /api/live on the same port.
import { serve } from '@hono/node-server'
import { WebSocketServer } from 'ws'
import type { Server } from 'node:http'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ADMIN_CHANNEL, adminOf, hearAdmin, openAdminSystem } from './admin.ts'
import { createApp } from './app.ts'
import { recoverRuns } from './courses.ts'
import { openDb } from './db/index.ts'
import { Live } from './live.ts'
import { log } from './log.ts'
import { mountMcp } from './mcp.ts'
import { sweepTokens } from './oauth.ts'
import { sweepReports } from './reports.ts'
import { sweepTrails } from './trail.ts'
import { Voice } from './voice.ts'

const env = process.env
const auth = {
  jwtKey: env.CLERK_JWT_KEY?.replace(/\\n/g, '\n'),
  secretKey: env.CLERK_SECRET_KEY,
  origins: (env.SYNTAX_ORIGINS ?? 'http://localhost:5189').split(',').map(o => o.trim()).filter(Boolean),
}
if (!auth.jwtKey && !auth.secretKey) log('warn', 'boot.no_clerk_key', { hint: 'Set CLERK_JWT_KEY or CLERK_SECRET_KEY; every signed-in call is refused until then.' })

const { db, close, dump, listen } = await openDb(env.DATABASE_URL || './data/pg')
await recoverRuns(db)
const port = Number(env.PORT ?? 8787)
const urls = { server: env.SYNTAX_SERVER_URL ?? `http://localhost:${port}`, site: env.SYNTAX_SITE_URL ?? 'http://localhost:5189' }
const owners = (env.SYNTAX_ADMIN_USER_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean)
const admin = adminOf(db, owners, await openAdminSystem(env.SYNTAX_ADMIN_URL, db, auth, owners, urls.site))
const stopHearing = await listen?.(ADMIN_CHANNEL, hearAdmin)
const rateLimitMax = Number(env.SYNTAX_RATE_LIMIT_MAX ?? 240)
const rateLimitWindowMs = Number(env.SYNTAX_RATE_LIMIT_WINDOW_MS ?? 60_000)
const voice = env.VOICE_URL ? new Voice(db, env.VOICE_URL) : null
const app = createApp(
  db,
  auth,
  urls,
  admin,
  Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? { max: rateLimitMax, windowMs: rateLimitWindowMs } : undefined,
  voice,
)
mountMcp(app, db, auth, urls, admin)
const purgeReports = () => void sweepReports(db).catch(error => log('error', 'reports.sweep_failed', { error: String(error) }))
purgeReports()
setInterval(purgeReports, 60 * 60_000).unref()
setInterval(() => void sweepTokens(db).catch(error => log('error', 'oauth.sweep_failed', { error: String(error) })), 60 * 60_000).unref()
setInterval(() => void sweepTrails(db).catch(error => log('error', 'trail.sweep_failed', { error: String(error) })), 60 * 60_000).unref()
const live = new Live(db, auth)

// SYNTAX_BACKUP_DIR: a copy of a PGlite database once a day (and at start), the newest 14 kept.
const backupDir = env.SYNTAX_BACKUP_DIR
async function backUp() {
  if (!backupDir || !dump) return
  await mkdir(backupDir, { recursive: true })
  const file = path.join(backupDir, `syntax-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz`)
  await writeFile(file, Buffer.from(await (await dump()).arrayBuffer()))
  const old = (await readdir(backupDir)).filter(name => name.startsWith('syntax-')).sort().slice(0, -14)
  for (const name of old) await rm(path.join(backupDir, name))
  log('info', 'db.backed_up', { file })
}
const backUpLogged = () => void backUp().catch(error => log('error', 'db.backup_failed', { error: String(error) }))
if (backupDir) {
  backUpLogged()
  setInterval(backUpLogged, 24 * 60 * 60_000).unref()
}

// HOST keeps the server on one address (127.0.0.1 behind a proxy). Left out, it listens on every address.
const server = serve({ fetch: app.fetch, port, ...(env.HOST ? { hostname: env.HOST } : {}) }, info =>
  log('info', 'boot.listening', { port: info.port, host: env.HOST ?? 'all', origins: auth.origins }),
) as Server
const sockets = new WebSocketServer({ server, path: '/api/live', maxPayload: 16 * 1024 })
// A ping every 25 seconds keeps each live connection open through proxies that drop quiet ones
// (Tailscale Funnel does); a socket that missed the last ping is gone and is closed.
const alive = new WeakSet<object>()
const heartbeat = setInterval(() => {
  for (const socket of sockets.clients) {
    if (!alive.has(socket)) { socket.terminate(); continue }
    alive.delete(socket)
    socket.ping()
  }
}, 25_000)
heartbeat.unref()
sockets.on('connection', socket => {
  alive.add(socket)
  // Without this, one oversized or broken message from anyone stops the whole server.
  socket.on('error', error => log('warn', 'live.socket_failed', { error: error.message }))
  socket.on('pong', () => alive.add(socket))
  const handlers = live.connect({ send: data => socket.send(data), close: (code, reason) => socket.close(code, reason) })
  socket.on('message', data => void handlers.message(String(data)).catch(error => log('error', 'live.message_failed', { error: String(error) })))
  socket.on('close', () => handlers.closed())
})

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    log('info', 'boot.stopping', { signal })
    // Never hang until SIGKILL if a keep-alive HTTP socket stalls shutdown during a rolling deploy.
    setTimeout(() => {
      log('warn', 'boot.force_exit', { signal })
      process.exit(1)
    }, 10_000).unref()
    live.close()
    voice?.stop()
    sockets.close()
    server.closeIdleConnections?.()
    void stopHearing?.()
    server.close(() => void close().then(() => process.exit(0)))
  })
