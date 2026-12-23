// Syntax Create's workspace is the one part of Syntax under the AGPL-3.0 (DECISIONS N169). These hold its
// boundary: every file in it says so, and nothing outside it reaches in except through its index.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..')
const FOLDER = join(ROOT, 'src', 'site', 'create', 'workspace')
const CODE = /\.(ts|tsx|css)$/

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesIn(path) : [path]
  })
}

describe('the workspace boundary', () => {
  it('has its licence, and every file in it starts with the AGPL header', () => {
    expect(readFileSync(join(FOLDER, 'LICENSE'), 'utf8')).toContain('GNU AFFERO GENERAL PUBLIC LICENSE')
    const missing = filesIn(FOLDER)
      .filter(path => CODE.test(path))
      .filter(path => !/^(\/\/|\/\*) SPDX-License-Identifier: AGPL-3\.0-or-later/.test(readFileSync(path, 'utf8')))
      .map(path => relative(ROOT, path))
    expect(missing).toEqual([])
  })

  it('keeps Doop\'s copyright on every file that names a Doop file it came from', () => {
    const unmarked = filesIn(FOLDER)
      .filter(path => CODE.test(path))
      .filter(path => /Adapted from Doop/.test(readFileSync(path, 'utf8')))
      .filter(path => !readFileSync(path, 'utf8').includes('Copyright (C) Kevin Goedecke and the Doop contributors'))
      .map(path => relative(ROOT, path))
    expect(unmarked).toEqual([])
  })

  it('is reached from outside only through its index, and only by the list of pages', () => {
    const into = /from\s+['"]([^'"]*create\/workspace[^'"]*)['"]|import\(\s*['"]([^'"]*create\/workspace[^'"]*)['"]\s*\)/g
    const found: string[] = []
    for (const path of filesIn(join(ROOT, 'src'))) {
      if (!/\.(ts|tsx)$/.test(path) || path.startsWith(FOLDER) || path === __filename) continue
      for (const match of readFileSync(path, 'utf8').matchAll(into)) {
        found.push(`${relative(ROOT, path)} -> ${match[1] ?? match[2]}`)
      }
    }
    const allowed = found.filter(line => /^src\/site\/pages\/sitePages\.tsx -> \.\.\/create\/workspace$/.test(line) || /^src\/site\/__tests__\/[^/]+ -> \.\.\/create\/workspace$/.test(line))
    expect(found.filter(line => !allowed.includes(line))).toEqual([])
    expect(found.some(line => line.startsWith('src/site/pages/sitePages.tsx'))).toBe(true)
  })
})
