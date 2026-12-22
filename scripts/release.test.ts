import { expect, it } from 'vitest'
import { assertNewestBeta, compareTags, newest, nextVersion, parseTag, planRelease, serverRunsRelease, shouldSkipTests } from './release.mjs'

const published = (...tags: string[]) => tags.map(tag_name => ({ tag_name, draft: false }))
const SHA = 'a'.repeat(40)
const BETA_SHA = 'b'.repeat(40)
const base = { ref: 'refs/heads/main', sha: SHA, date: '20261221', run: '42', packageVersion: '0.1.0', newestBetaSha: null }

it('reads only tags of this release system, so old-system tags and previews never count', () => {
  expect(parseTag('v0.1.0')).toEqual({ channel: 'stable', core: [0, 1, 0] })
  expect(parseTag('v0.1.1-beta.20261221.42')).toEqual({ channel: 'beta', core: [0, 1, 1], date: '20261221', run: 42 })
  for (const tag of ['old/v0.2.0', 'v0.3.0-nightly.20261130.25', 'v0.3.0-alpha.1', 'v0.1.0-preview.20261221.3', '0.1.0', 'v1.2']) {
    expect(parseTag(tag), tag).toBeNull()
  }
})

it('orders a Beta before the Stable it leads to, and Betas by date and run', () => {
  const tags = ['v0.1.1', 'v0.1.1-beta.20261222.2', 'v0.1.0', 'v0.1.1-beta.20261221.9', 'v0.1.1-beta.20261222.10']
  expect(tags.sort(compareTags)).toEqual(['v0.1.0', 'v0.1.1-beta.20261221.9', 'v0.1.1-beta.20261222.2', 'v0.1.1-beta.20261222.10', 'v0.1.1'])
})

it('finds the newest published release of a channel and ignores drafts', () => {
  const releases = [...published('v0.1.0', 'v0.1.1-beta.20261222.3', 'old/v0.2.0'), { tag_name: 'v0.1.1-beta.20261223.4', draft: true }]
  expect(newest(releases, 'beta')).toBe('v0.1.1-beta.20261222.3')
  expect(newest(releases, 'stable')).toBe('v0.1.0')
  expect(newest([], 'stable')).toBeNull()
})

it('numbers from package.json until the first Stable, then one patch past the last Stable', () => {
  expect(nextVersion({ latestStable: null, packageVersion: '0.1.0' })).toBe('0.1.0')
  expect(nextVersion({ latestStable: 'v0.1.0', packageVersion: '0.1.0' })).toBe('0.1.1')
  expect(nextVersion({ latestStable: 'v0.1.4', packageVersion: '0.2.0' })).toBe('0.2.0')
})

it('cuts a numbered Beta from the commit on main, titled with the commit, its notes running from the newest release', () => {
  const plan = planRelease({ ...base, channel: 'beta', releases: published('v0.1.0-beta.20261220.7', 'v0.1.0') })
  expect(plan).toEqual({
    channel: 'beta', sha: SHA, version: '0.1.1-beta.20261221.42', tag: 'v0.1.1-beta.20261221.42',
    name: `Syntax Beta 0.1.1-beta.20261221.42 (${'a'.repeat(12)})`, previousTag: 'v0.1.0',
  })
})

it('makes Stable from the commit the newest Beta shipped, numbered as that Beta previewed', () => {
  const releases = published('v0.1.0-beta.20261220.7', 'v0.1.0-beta.20261221.9')
  expect(planRelease({ ...base, channel: 'stable', releases, newestBetaSha: BETA_SHA })).toEqual({
    channel: 'stable', sha: BETA_SHA, version: '0.1.0', tag: 'v0.1.0', name: 'Syntax v0.1.0', previousTag: '', fromBeta: 'v0.1.0-beta.20261221.9',
  })
  expect(planRelease({ ...base, channel: 'stable', versionInput: 'v0.2.0', releases, newestBetaSha: BETA_SHA })).toMatchObject({ tag: 'v0.2.0' })
})

it('refuses a Stable with no Beta before it, or one that is not newer than the last', () => {
  expect(() => planRelease({ ...base, channel: 'stable', releases: [] })).toThrow('There is no Beta yet')
  const releases = published('v0.1.0-beta.20261220.7', 'v0.1.0')
  expect(() => planRelease({ ...base, channel: 'stable', releases, newestBetaSha: BETA_SHA })).toThrow('Stable 0.1.0 is not newer than v0.1.0')
  expect(() => planRelease({ ...base, channel: 'stable', versionInput: 'next', releases, newestBetaSha: BETA_SHA })).toThrow('"next" is not a version')
})

it('cuts Beta and Stable only from main, while a preview may test any branch', () => {
  const branch = { ...base, ref: 'refs/heads/feat/x', releases: [] }
  expect(() => planRelease({ ...branch, channel: 'beta' })).toThrow('A beta release is cut from main')
  expect(() => planRelease({ ...branch, channel: 'stable' })).toThrow('A stable release is cut from main')
  expect(planRelease({ ...branch, channel: 'preview' })).toMatchObject({ tag: 'v0.1.0-preview.20261221.42', previousTag: '' })
  expect(() => planRelease({ ...base, channel: 'nightly', releases: [] })).toThrow('Unknown channel "nightly"')
})

it('never lets an old Beta run deploy over a newer one', () => {
  const releases = published('v0.1.1-beta.20261222.3')
  expect(() => assertNewestBeta(releases, 'v0.1.1-beta.20261221.9')).toThrow('v0.1.1-beta.20261222.3 is already out')
  expect(() => assertNewestBeta(releases, 'v0.1.1-beta.20261222.3')).not.toThrow()
  expect(() => assertNewestBeta(releases, 'v0.1.1-beta.20261222.4')).not.toThrow()
})

it('counts a server as released when it runs the commit, or for Beta a newer commit on main', () => {
  expect(serverRunsRelease({ live: SHA, sha: SHA, channel: 'stable', liveIsNewer: false })).toBe(true)
  expect(serverRunsRelease({ live: BETA_SHA, sha: SHA, channel: 'beta', liveIsNewer: true })).toBe(true)
  expect(serverRunsRelease({ live: BETA_SHA, sha: SHA, channel: 'beta', liveIsNewer: false })).toBe(false)
  expect(serverRunsRelease({ live: BETA_SHA, sha: SHA, channel: 'stable', liveIsNewer: true })).toBe(false)
  expect(serverRunsRelease({ live: null, sha: SHA, channel: 'beta', liveIsNewer: false })).toBe(false)
})

it('skips redundant tests only when Stable promotes a published Beta release', () => {
  expect(shouldSkipTests({ channel: 'stable', fromBeta: 'v0.1.0-beta.20261221.9' })).toBe(true)
  expect(shouldSkipTests({ channel: 'stable', fromBeta: '' })).toBe(false)
  expect(shouldSkipTests({ channel: 'beta', fromBeta: 'v0.1.0-beta.20261221.9' })).toBe(false)
  expect(shouldSkipTests({ channel: 'preview' })).toBe(false)
})
