import { existsSync } from 'node:fs'
import path from 'node:path'
import type { RequestHandler } from 'express'
import { COMPRESSIBLE } from '../shared/compressible.ts'

/* The build writes a .br and a .gz copy beside each large script, style sheet
   and font (src/precompressPlugin.ts). This hands out the smallest
   copy the browser accepts, so a 3 MB script crosses the network as about
   700 KB without compressing on every request. Anything without a copy falls
   through to express.static unchanged. */

const ENCODINGS = [
  { name: 'br', suffix: '.br' },
  { name: 'gzip', suffix: '.gz' },
] as const

/* hashed file names under /assets/ never change once built */
export function cacheControlFor(urlPath: string): string {
  return urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0'
}

export function precompressed(root: string): RequestHandler {
  const base = path.resolve(root)
  const seen = new Map<string, boolean>()
  const has = (file: string) => {
    let found = seen.get(file)
    if (found === undefined) {
      found = existsSync(file)
      seen.set(file, found)
    }
    return found
  }

  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    if (!COMPRESSIBLE.test(req.path)) return next()
    let rel: string
    try {
      rel = decodeURIComponent(req.path)
    } catch {
      return next()
    }
    const file = path.resolve(base, '.' + rel)
    if (!file.startsWith(base + path.sep)) return next()

    const accepted = String(req.headers['accept-encoding'] ?? '')
    const pick = ENCODINGS.find((e) => new RegExp(`\\b${e.name}\\b`).test(accepted) && has(file + e.suffix))
    res.vary('Accept-Encoding')
    if (!pick) return next()

    res.type(path.extname(file))
    res.setHeader('Content-Encoding', pick.name)
    res.setHeader('Cache-Control', cacheControlFor(req.path))
    res.sendFile(path.relative(base, file) + pick.suffix, { root: base, cacheControl: false }, (err) => {
      if (!err || res.headersSent) return
      res.removeHeader('Content-Encoding')
      res.removeHeader('Content-Type')
      next()
    })
  }
}
