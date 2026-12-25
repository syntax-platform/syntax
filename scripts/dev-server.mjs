// `npm run dev`, and `vite preview` of a build made with VITE_SYNTAX_DEV_SERVER=1: starts Syntax's course server beside Vite, with this checkout's own
// saved data, for Dev's own account. The server is the real one, unchanged: it checks the dev account's tokens the way
// it checks Clerk's, with a key made fresh for each run, so there is no way past its sign-in check. The plugin only
// exists while Vite serves (apply: 'serve'), so a build never holds any of it.
import { spawn, spawnSync } from 'node:child_process'
import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'
import { devHomeDir, findDevPort, lockDevHome, resolveGitWorktreePath } from './dev-home.mjs'

/** Where the app asks for the dev account's token. */
export const DEV_TOKEN_PATH = '/__syntax-dev/session-token'
/** Dev's own accounts, and nobody else: each state starts a new one (core/auth/devAccount.tsx). */
const DEV_USER = /^dev-account(-[a-z0-9]{1,16})?$/

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })

const base64url = value => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')

/** A session token shaped like Clerk's, signed with this run's key. It lasts a minute; the app asks again as it needs. */
function mint(privateKey, origin, user) {
  const now = Math.floor(Date.now() / 1000)
  const head = base64url({ alg: 'RS256', typ: 'JWT', kid: 'syntax-dev', cat: 'cl_B7d4PD111AAA' })
  const body = base64url({ sub: user, sid: `sess_${user}`, azp: origin, iss: 'https://syntax-dev.local', iat: now - 5, nbf: now - 5, exp: now + 60, jti: randomUUID() })
  const signature = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKey).toString('base64url')
  return `${head}.${body}.${signature}`
}

export function devCourseServer({ root }) {
  const serverDir = path.join(root, 'server')
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  let port = 0
  let origin = ''
  let child = null

  return {
    name: 'syntax-dev-course-server',
    apply: 'serve',
    async config(config, { isPreview }) {
      port = await freePort()
      // Read by the app through import.meta.env (core/server.ts and core/auth/devAccount.tsx).
      process.env.VITE_SYNTAX_DEV_SERVER = '1'
      const proxy = {
        '/api': { target: `http://127.0.0.1:${port}`, ws: true },
        '/mcp': { target: `http://127.0.0.1:${port}` },
        '/oauth': { target: `http://127.0.0.1:${port}` },
        '/.well-known': { target: `http://127.0.0.1:${port}` },
      }
      if (isPreview) return { preview: { proxy } }
      return {
        server: {
          // --port wins. Otherwise each worktree has a port of its own, so several can run at once.
          port: config.server?.port ?? (await findDevPort(resolveGitWorktreePath(root))),
          proxy: { ...config.server?.proxy, ...proxy },
        },
      }
    },
    configureServer: beside,
    configurePreviewServer: beside,
  }

  function beside(vite) {
    vite.middlewares.use(DEV_TOKEN_PATH, (req, res) => {
      const user = new URL(req.url ?? '/', 'http://dev').searchParams.get('account') ?? ''
      if (!DEV_USER.test(user)) {
        res.statusCode = 400
        return res.end("Only Dev's own account gets a token here.")
      }
      res.setHeader('content-type', 'text/plain')
      res.setHeader('cache-control', 'no-store')
      res.end(mint(privateKey, origin, user))
    })
    vite.httpServer?.once('listening', async () => {
      const address = vite.httpServer.address()
      const listenPort = typeof address === 'object' && address ? address.port : vite.config.server.port
      const host = typeof address === 'object' && address && address.address && address.address !== '::' && address.address !== '0.0.0.0'
        ? address.address
        : 'localhost'
      origin = `http://${host}:${listenPort}`
      const origins = host === 'localhost' ? origin : `${origin},http://localhost:${listenPort}`
      for (const [folder, what] of [['packages/mcp', "Syntax's MCP"], ['server', 'the course server']]) {
        if (existsSync(path.join(root, folder, 'node_modules'))) continue
        vite.config.logger.info(`Installing ${what} for the first time (npm ci --prefix ${folder})...`)
        const installed = spawnSync('npm', ['ci', '--prefix', path.join(root, folder), '--no-audit', '--no-fund'], { stdio: 'inherit' })
        if (installed.status !== 0) {
          vite.config.logger.error(`The install failed, so making and saving courses will not work. Run: npm ci --prefix ${folder}`)
          return
        }
      }
      const stateDir = devHomeDir(root)
      const busy = await lockDevHome(stateDir, `process ${process.pid}, ${origin}`)
      if (busy) vite.config.logger.warn(`  Another Dev of this checkout has its saved data (${busy}). This one starts empty and keeps nothing.`)
      child = spawn(process.execPath, [path.join(serverDir, 'src/main.ts')], {
        cwd: serverDir,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: {
          ...process.env,
          PORT: String(port),
          HOST: '127.0.0.1',
          DATABASE_URL: busy ? 'memory://' : path.join(stateDir, 'server'),
          CLERK_JWT_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
          CLERK_SECRET_KEY: '',
          // Dev's own account runs Dev's own Syntax. The portal opens where Dev was started with the admin system (docs/running/admin.md).
          SYNTAX_ADMIN_USER_IDS: 'dev-account',
          SYNTAX_ORIGINS: origins,
          SYNTAX_SITE_URL: origin,
          SYNTAX_SERVER_URL: origin,
        },
      })
      child.once('exit', code => {
        if (code) vite.config.logger.error(`The course server stopped (exit ${code}). Making and saving courses will not work until Dev starts again. If it stops every time, its saved data may be from another version: delete ${stateDir}.`)
      })
      vite.config.logger.info(`  Dev has its own account and saved data here: ${busy ? 'in memory' : stateDir}`)
    })
    vite.httpServer?.once('close', () => child?.kill())
    process.once('exit', () => child?.kill())
  }
}
