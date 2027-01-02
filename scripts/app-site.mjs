#!/usr/bin/env node
// Makes the site that stands in for app.syntax1.one while it is turned off: node scripts/app-site.mjs <folder>.
// .github/workflows/app-site.yml puts it there. Each time it is turned off has a mark of its own, so what somebody did on
// app.syntax1.one between two times is carried over as well.
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export function writeOffSite(folder, since = new Date().toISOString()) {
  cpSync(fileURLToPath(new URL('./app-site', import.meta.url)), folder, { recursive: true })
  const page = join(folder, 'index.html')
  writeFileSync(page, readFileSync(page, 'utf8').replace('__SINCE__', since))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Say which folder to write: node scripts/app-site.mjs <folder>')
  writeOffSite(process.argv[2])
}
