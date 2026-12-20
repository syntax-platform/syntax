// `npm run dev` only (plan/blueprints/simpler-core.md, section 4): starts Syntax's course server beside Vite, in
// memory, and signs the app in as the dev account. The server is the real one, unchanged: it checks the dev account's
// tokens the way it checks Clerk's, with a key made fresh for each run, so there is no way past its sign-in check.
// The plugin only exists while Vite serves (apply: 'serve'), so a build never holds any of it.
import { spawn, spawnSync } from 'node:child_process'
import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'

/** Where the app asks for the dev account's token. */
export const DEV_TOKEN_PATH = '/__syntax-dev/session-token'
const DEV_USER = 'dev-account'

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
function mint(privateKey, origin) {
  const now = Math.floor(Date.now() / 1000)
  const head = base64url({ alg: 'RS256', typ: 'JWT', kid: 'syntax-dev', cat: 'cl_B7d4PD111AAA' })
  const body = base64url({ sub: DEV_USER, sid: `sess_${DEV_USER}`, azp: origin, iss: 'https://syntax-dev.local', iat: now - 5, nbf: now - 5, exp: now + 60, jti: randomUUID() })
  const signature = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKey).toString('base64url')
  return `${head}.${body}.${signature}`
}

export function devCourseServer({ root }) {
  // `VITE_SYNTAX_DEV_ACCOUNT=0 npm run dev` keeps the real sign-in and whatever server the environment names.
  if (process.env.VITE_SYNTAX_DEV_ACCOUNT === '0') return { name: 'syntax-dev-course-server', apply: 'serve' }
  const serverDir = path.join(root, 'server')
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  let port = 0
  let origin = ''
  let child = null

  return {
    name: 'syntax-dev-course-server',
    apply: 'serve',
    async config(config) {
      port = await freePort()
      // Read by the app through import.meta.env (core/server.ts and core/auth/clerkAuth.tsx).
      process.env.VITE_SYNTAX_SERVER_URL = '/'
      process.env.VITE_SYNTAX_DEV_ACCOUNT = '1'
      return {
        server: {
          proxy: { ...config.server?.proxy, '/api': { target: `http://127.0.0.1:${port}`, ws: true } },
        },
      }
    },
    // The start-up script in index.html draws the sign-in shape when no account is kept. The dev account is signed in
    // unless it signed out, so it is kept here first and the first page never flashes Sign In. The fields are the dev
    // account's own (src/site/core/auth/devAccount.tsx), which writes the same key once the app runs.
    transformIndexHtml(html) {
      const account = JSON.stringify({ uid: DEV_USER, handle: 'dev', displayName: 'Dev Account', firstName: 'Dev', email: 'dev@localhost', provider: 'clerk' })
      const keep = `try{if(localStorage.getItem('syntax.dev.signed-out.v1')!=='1'&&!localStorage.getItem('syntax.account.v3'))localStorage.setItem('syntax.account.v3',${JSON.stringify(account)})}catch(e){}`
      return { html, tags: [{ tag: 'script', children: keep, injectTo: 'head-prepend' }] }
    },
    configureServer(vite) {
      vite.middlewares.use(DEV_TOKEN_PATH, (_req, res) => {
        res.setHeader('content-type', 'text/plain')
        res.setHeader('cache-control', 'no-store')
        res.end(mint(privateKey, origin))
      })
      vite.httpServer?.once('listening', () => {
        const address = vite.httpServer.address()
        origin = `http://localhost:${typeof address === 'object' && address ? address.port : vite.config.server.port}`
        if (!existsSync(path.join(serverDir, 'node_modules'))) {
          vite.config.logger.info('Installing the course server for the first time (npm ci --prefix server)...')
          const installed = spawnSync('npm', ['ci', '--prefix', serverDir, '--no-audit', '--no-fund'], { stdio: 'inherit' })
          if (installed.status !== 0) {
            vite.config.logger.error('The course server could not be installed, so making and saving courses will not work. Run: npm ci --prefix server')
            return
          }
        }
        child = spawn(process.execPath, [path.join(serverDir, 'src/main.ts')], {
          cwd: serverDir,
          stdio: ['ignore', 'ignore', 'inherit'],
          env: {
            ...process.env,
            PORT: String(port),
            HOST: '127.0.0.1',
            DATABASE_URL: 'memory://',
            CLERK_JWT_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
            CLERK_SECRET_KEY: '',
            SYNTAX_ORIGINS: origin,
            SYNTAX_SITE_URL: origin,
            SYNTAX_SERVER_URL: origin,
          },
        })
        child.once('exit', code => {
          if (code) vite.config.logger.error(`The course server stopped (exit ${code}). Making and saving courses will not work until Dev starts again.`)
        })
        vite.config.logger.info(`  Course server: in memory, signed in as the dev account (${DEV_USER})`)
      })
      vite.httpServer?.once('close', () => child?.kill())
      process.once('exit', () => child?.kill())
    },
  }
}
