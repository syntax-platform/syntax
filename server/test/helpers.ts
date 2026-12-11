// Test helpers: an in-memory PGlite database, the app, and Clerk-shaped tokens signed by a key
// made for the test run, so the real token check runs with no network.
import { exportSPKI, generateKeyPair, SignJWT } from 'jose'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db/index.ts'
import { setQuiet } from '../src/log.ts'

setQuiet(true)
export const ORIGIN = 'http://localhost:5189'
const keys = await generateKeyPair('RS256')
export const auth = { jwtKey: await exportSPKI(keys.publicKey), origins: [ORIGIN] }

export async function token(sub: string, options: { azp?: string; expiresIn?: number } = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({ sid: `sess_${sub}`, azp: options.azp ?? ORIGIN })
    /* Clerk marks its session tokens with this header category */
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid: 'test', cat: 'cl_B7d4PD111AAA' })
    .setSubject(sub)
    .setIssuer('https://clerk.test')
    .setIssuedAt(now - 10)
    .setNotBefore(now - 10)
    .setExpirationTime(now + (options.expiresIn ?? 60))
    .sign(keys.privateKey)
}

export async function setup() {
  const { db, close } = await openDb()
  const app = createApp(db, auth)
  /** Calls the app in-process. `as` is a user id (a Clerk token is made) or a raw bearer value. */
  const call = async (method: string, path: string, as?: string, body?: unknown, headers: Record<string, string> = {}) => {
    const bearer = as === undefined ? undefined : as.startsWith('sk_') || as.split('.').length === 3 ? as : await token(as)
    const res = await app.request(path, {
      method,
      headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    return { status: res.status, body: (await res.json()) as any }
  }
  return { db, app, call, close }
}

export function sampleCourse(id = 'slopes') {
  return {
    schemaVersion: 1,
    kind: 'course',
    id,
    name: 'Slopes',
    lessons: [
      { id: 'rise-over-run', name: 'Rise over run', pages: [{ id: 'intro', kind: 'text', input: { body: 'A slope is rise over run.' } }] },
      { id: 'steeper', name: 'Steeper', pages: [{ id: 'compare', kind: 'text', input: { body: 'Bigger slope, steeper line.' } }] },
    ],
  }
}

export const setText = (lessonId: string, pageId: string, body: string) => ({
  op: 'page.set',
  args: { lessonId, pageId, input: { body } },
})
