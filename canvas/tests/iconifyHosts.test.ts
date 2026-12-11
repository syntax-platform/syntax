import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'

/* the bucket, in memory: nothing here may reach the real one */
const bucket = new Map<string, Buffer>()
vi.mock('../server/storage.ts', () => ({
  getObject: async (key: string) => bucket.get(key) ?? null,
  putObject: async (key: string, body: Buffer) => void bucket.set(key, body),
}))

vi.stubEnv('ICONIFY_API_URL', 'https://icons.test/')
vi.stubEnv('ICONIFY_API_KEY', 'sesame')
const { hostedIconSvg } = await import('../server/iconProxy')
const { env } = await import('../server/env')

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>'

/** A fetch that answers with `status`, recording each URL and the authorization header it was sent. */
function iconify(status: number, body: () => globalThis.Response) {
  const asked: { url: string; authorization: string | null }[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    asked.push({ url, authorization: new Headers(init?.headers).get('authorization') })
    return status === 200 ? body() : new Response(null, { status })
  })
  return asked
}

const svg = () => new Response(SVG, { headers: { 'content-type': 'image/svg+xml' } })

afterEach(() => {
  vi.unstubAllGlobals()
  bucket.clear()
})

describe('our own Iconify API', () => {
  it('answers a missing icon with nothing', async () => {
    iconify(404, svg)
    expect(await hostedIconSvg(new URL(`${env.BETTER_AUTH_URL}/icons/iconify/mdi/nothing.svg`))).toBeNull()
  })

  it('serves icon copies, keyed by the public URL so existing copies stay valid', async () => {
    const asked = iconify(200, svg)
    const copy = await hostedIconSvg(new URL(`${env.BETTER_AUTH_URL}/icons/iconify/mdi/home.svg?color=%23f00`))
    expect(copy?.toString()).toBe(SVG)
    expect(asked).toEqual([{ url: 'https://icons.test/mdi/home.svg?color=%23f00', authorization: 'Bearer sesame' }])
    const key = createHash('sha256').update('https://api.iconify.design/mdi/home.svg?color=%23f00').digest('hex')
    expect([...bucket.keys()]).toEqual([`iconify/${key}.svg`])
  })
})
