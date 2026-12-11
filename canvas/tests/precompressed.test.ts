import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { precompressed } from '../server/precompressed.ts'

let base = ''
let close = () => {}

beforeAll(async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'precompressed-'))
  mkdirSync(path.join(root, 'assets'))
  writeFileSync(path.join(root, 'assets', 'app-abc.js'), 'plain')
  writeFileSync(path.join(root, 'assets', 'app-abc.js.br'), 'brotli copy')
  writeFileSync(path.join(root, 'assets', 'app-abc.js.gz'), 'gzip copy')
  writeFileSync(path.join(root, 'course-render.js'), 'plain renderer')
  writeFileSync(path.join(root, 'course-render.js.gz'), 'gzip renderer')
  writeFileSync(path.join(root, 'only-plain.js'), 'only plain')
  const app = express()
  app.use(precompressed(root))
  app.use(express.static(root))
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  close = () => server.close()
})
afterAll(() => close())

/* fetch would decode the body itself; read the raw bytes the server sent */
const raw = async (urlPath: string, encoding: string) => {
  const http = await import('node:http')
  return new Promise<{ status: number; headers: Record<string, unknown>; body: string }>((resolve, reject) => {
    http
      .get(base + urlPath, { headers: { 'accept-encoding': encoding } }, (res) => {
        let body = ''
        res.on('data', (chunk) => (body += chunk))
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }))
      })
      .on('error', reject)
  })
}

test('hands out the brotli copy when the browser accepts it, cached for good under /assets/', async () => {
  const res = await raw('/assets/app-abc.js', 'gzip, deflate, br')
  expect(res.body).toBe('brotli copy')
  expect(res.headers['content-encoding']).toBe('br')
  expect(res.headers['content-type']).toMatch(/javascript/)
  expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable')
  expect(res.headers['vary']).toMatch(/Accept-Encoding/)
})

test('falls back to gzip, and an unhashed file is revalidated', async () => {
  const res = await raw('/course-render.js', 'gzip, br')
  expect(res.body).toBe('gzip renderer')
  expect(res.headers['content-encoding']).toBe('gzip')
  expect(res.headers['cache-control']).toBe('public, max-age=0')
})

test('serves the plain file when nothing compressed fits', async () => {
  expect((await raw('/assets/app-abc.js', 'identity')).body).toBe('plain')
  const plain = await raw('/only-plain.js', 'br')
  expect(plain.body).toBe('only plain')
  expect(plain.headers['content-encoding']).toBeUndefined()
})

test('never reaches outside the folder', async () => {
  const res = await raw('/..%2F..%2Fetc%2Fpasswd.js', 'br')
  expect(res.status).toBe(404)
})
