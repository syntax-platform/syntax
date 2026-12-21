// Which release this server is. .github/workflows/release.yml writes server/build.json just before it
// deploys; a server put on Railway any other way has no such file, and /health says `release: null`.
import { readFileSync } from 'node:fs'
import { z } from 'zod'

const Build = z.object({ tag: z.string(), channel: z.enum(['beta', 'stable']), commit: z.string() })
export type Build = z.infer<typeof Build>

export function readBuild(file: URL = new URL('../build.json', import.meta.url)): Build | null {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return null
  }
  return Build.parse(JSON.parse(text))
}
