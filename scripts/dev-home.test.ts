import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it } from 'vitest'
import { findDevPort, firstPort, holdsDevHome, lockDevHome, resolveGitWorktreePath } from './dev-home.mjs'

it('puts Dev in a Dev build and in a person\'s own, and never in Beta, the public site or a build service that did not say', () => {
  expect(holdsDevHome({ VITE_SYNTAX_CHANNEL: 'dev', CI: 'true' })).toBe(true)
  expect(holdsDevHome({})).toBe(true)
  for (const env of [{ VITE_SYNTAX_CHANNEL: 'beta' }, { VITE_SYNTAX_CHANNEL: ' Stable ' }, { VITE_SYNTAX_CHANNEL: 'typo' }, { CI: 'true' }]) expect(holdsDevHome(env), JSON.stringify(env)).toBe(false)
})

it('knows a linked worktree from the main checkout, from any folder inside', () => {
  const at = mkdtempSync(path.join(tmpdir(), 'syntax-dev-home-'))
  mkdirSync(path.join(at, 'main/.git'), { recursive: true })
  mkdirSync(path.join(at, 'tree/src'), { recursive: true })
  writeFileSync(path.join(at, 'tree/.git'), 'gitdir: /somewhere/.git/worktrees/tree\n')
  expect(resolveGitWorktreePath(path.join(at, 'main'))).toBeUndefined()
  expect(resolveGitWorktreePath(path.join(at, 'tree/src'))).toBe(path.join(at, 'tree'))
})

it('gives the main checkout its known port, each worktree its own, and the next free one when that is taken', async () => {
  expect(firstPort(undefined)).toBe(5189)
  const own = firstPort('/worktrees/a')
  expect(firstPort('/worktrees/a')).toBe(own)
  expect(firstPort('/worktrees/b')).not.toBe(own)
  expect(own).toBeGreaterThanOrEqual(6189)
  const taken = new Set([5189, 5190])
  expect(await findDevPort(undefined, async (port: number) => !taken.has(port))).toBe(5191)
})

it('lets one Dev at a time keep a folder of saved data', async () => {
  const at = mkdtempSync(path.join(tmpdir(), 'syntax-dev-lock-'))
  expect(await lockDevHome(at, 'process 1')).toBeNull()
  expect(await lockDevHome(at, 'process 2')).toBe('process 1')
})
