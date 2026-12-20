// A build starts from nothing. Without this, a build that stops halfway leaves the version before it in dist/, and
// whoever serves dist/ goes on showing the old app.
import { rmSync } from 'node:fs'

rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true })
