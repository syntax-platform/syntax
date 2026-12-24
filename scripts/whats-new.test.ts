import { expect, it } from 'vitest'
import { readUpdates, updateProblems } from './whats-new.mjs'

it('has every written version ready for Stable, with its name, its sentence and both pictures', () => {
  const versions = readUpdates().filter((update: { version?: string }) => /^v\d+\.\d+\.\d+$/.test(update.version ?? ''))
  expect(versions.length).toBeGreaterThan(0)
  for (const update of versions) expect(updateProblems(update), update.version).toEqual([])
  expect(updateProblems({ ...versions[0], id: 'v9.9.9' })).toHaveLength(2)
  expect(updateProblems({ ...versions[0], id: 'v9.9.9', small: true })).toEqual([])
  expect(updateProblems({ ...versions[0], name: undefined })).toHaveLength(1)
})
