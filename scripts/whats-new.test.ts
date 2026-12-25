import { expect, it } from 'vitest'
import { readUpdates, screensChanged, updateProblems } from './whats-new.mjs'

const versions = readUpdates().filter((update: { version?: string }) => /^v\d+\.\d+\.\d+$/.test(update.version ?? ''))
const pictured = versions.find((update: { version: string }) => update.version === 'v0.2.4')
const quiet = { ...pictured, id: 'v9.9.9', version: 'v9.9.9' }
const lot = { since: 'v9.9.8', lines: 300, part: 'shell', inPart: 200, alot: true }
/** A change to one file, of so many new lines. */
const added = (file: string, lines: number, line = '  color: red;') => `--- a/${file}\n+++ b/${file}\n@@ -0,0 +1,${lines} @@\n${`+${line}\n`.repeat(lines)}`

it('has every written version ready, with its name, its sentence and what it says of its banner', () => {
  expect(versions.length).toBeGreaterThan(0)
  for (const update of versions) expect(updateProblems(update), update.version).toEqual([])
  expect(updateProblems({ ...pictured, name: undefined })).toHaveLength(1)
  expect(updateProblems({ ...pictured, banner: { place: 'the moon' } })[0]).toContain('sea-moon')
})

it('wants a picture where the screens changed a lot, or the reason there is none', () => {
  expect(updateProblems(pictured, lot)).toEqual([])
  expect(updateProblems(quiet)).toEqual([])
  expect(updateProblems(quiet, { ...lot, alot: false })).toEqual([])
  expect(updateProblems(quiet, lot).join()).toMatch(/since v9\.9\.8 \(300 new lines, most in shell\).*picture v9\.9\.9.*noPicture/)
  // What used to let anyone past it.
  expect(updateProblems({ ...quiet, small: true }, lot)).toHaveLength(1)
  expect(updateProblems({ ...quiet, noPicture: 'nothing' }, lot)[0]).toContain('5 words or more')
  expect(updateProblems({ ...quiet, noPicture: 'Only how fast pages open changed.' }, lot)).toEqual([])
})

it('wants a banner of its own and a picture for a new minor version', () => {
  const minor = { ...quiet, id: 'v9.1.0', version: 'v9.1.0' }
  expect(updateProblems(minor).map((problem: string) => problem.split(':')[0])).toEqual(['banner', 'picture'])
  expect(updateProblems({ ...minor, banner: { place: 'desert-arch', word: '9.1.0' }, noPicture: 'Everything new is on the server.' })).toEqual([])
})

it('counts what someone could see, by the part of Syntax it is in', () => {
  expect(screensChanged(added('src/site/shell/tabs.css', 100))).toEqual({ lines: 100, part: 'shell', inPart: 100, alot: true })
  // As much, but a little everywhere, is a tidying up. A lot everywhere is a new look.
  expect(screensChanged(['a', 'b', 'c'].map(part => added(`src/site/${part}/x.css`, 45)).join('')).alot).toBe(false)
  expect(screensChanged(['a', 'b', 'c'].map(part => added(`src/site/${part}/x.tsx`, 50)).join('')).alot).toBe(true)
  for (const nothing of [
    added('src/site/core/sync/save.ts', 900),
    added('src/site/shell/Tabs.test.tsx', 900),
    added('src/site/core/dev/States.tsx', 900),
    added('server/src/page.tsx', 900),
    added('src/site/shell/tabs.css', 900, '/* why */'),
    added('src/site/shell/Tabs.tsx', 900, '  }'),
    added('src/site/shell/tabs.css', 900).replaceAll('\n+  ', '\n-  '),
    '',
  ]) expect(screensChanged(nothing).lines).toBe(0)
})
