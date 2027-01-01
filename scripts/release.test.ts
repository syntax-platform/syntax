import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { assertNewest, buildsServer, commitOfPage, compareTags, newest, nextVersion, parseTag, planBack, planRelease, runsRelease, shouldSkipTests, sitesFor } from './release.mjs'
import { makersOf, quietMentions, summarizeDeterministically, tellWritten } from './generate-release-notes.mjs'
import { parseReleaseBody, releaseToChange, selectReleasesForWhatsNew, tellRelease } from './sync-whats-new.mjs'

const published = (...tags: string[]) => tags.map(tag_name => ({ tag_name, draft: false }))
const SHA = 'a'.repeat(40)
const BETA_SHA = 'b'.repeat(40)
const ALPHA_SHA = 'c'.repeat(40)
const base = { ref: 'refs/heads/main', sha: SHA, date: '20261221', run: '42', packageVersion: '0.1.0', shipped: { alpha: ALPHA_SHA, beta: BETA_SHA } }

it('reads only tags of this release system, so old-system tags and previews never count', () => {
  expect(parseTag('v0.1.0')).toEqual({ channel: 'stable', core: [0, 1, 0] })
  expect(parseTag('v0.1.1-beta.20261221.42')).toEqual({ channel: 'beta', core: [0, 1, 1], date: '20261221', run: 42 })
  expect(parseTag('v1.0.0-alpha.20261226.812')).toEqual({ channel: 'alpha', core: [1, 0, 0], date: '20261226', run: 812 })
  expect(parseTag('v1.0.0-beta.12')).toEqual({ channel: 'beta', core: [1, 0, 0], date: '', run: 12 })
  for (const tag of ['old/v0.2.0', 'v0.3.0-nightly.20261130.25', 'v0.3.0-alpha.1', 'v0.1.0-preview.20261221.3', '0.1.0', 'v1.2']) {
    expect(parseTag(tag), tag).toBeNull()
  }
})

it('orders Alpha, Beta and the Stable they lead to, and counts Betas as numbers', () => {
  const now = ['v1.0.0', 'v1.0.0-beta.10', 'v0.2.42', 'v1.0.0-beta.9', 'v1.0.0-alpha.20261226.812', 'v0.2.42-beta.20261226.700']
  expect(now.sort(compareTags)).toEqual(['v0.2.42-beta.20261226.700', 'v0.2.42', 'v1.0.0-alpha.20261226.812', 'v1.0.0-beta.9', 'v1.0.0-beta.10', 'v1.0.0'])
})

it('orders the Betas of before by date and run', () => {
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

it('cuts an Alpha from the commit on main, its notes running from the Alpha before', () => {
  const plan = planRelease({ ...base, channel: 'alpha', packageVersion: '1.0.0', releases: published('v0.2.42', 'v1.0.0-alpha.20261220.7', 'v1.0.0-beta.1') })
  expect(plan).toEqual({
    channel: 'alpha', sha: SHA, version: '1.0.0-alpha.20261221.42', tag: 'v1.0.0-alpha.20261221.42',
    name: `Syntax Alpha 1.0.0-alpha.20261221.42 (${'a'.repeat(12)})`, previousTag: 'v1.0.0-alpha.20261220.7', fromTag: '',
  })
})

it('makes Beta from the commit the newest Alpha shipped, and counts it', () => {
  const alpha = 'v1.0.0-alpha.20261220.7'
  const beta = (...tags: string[]) => planRelease({ ...base, channel: 'beta', packageVersion: '1.0.0', releases: published('v0.2.42', alpha, ...tags) })
  expect(beta()).toEqual({ channel: 'beta', sha: ALPHA_SHA, version: '1.0.0-beta.1', tag: 'v1.0.0-beta.1', name: 'Syntax Beta 1 (1.0.0-beta.1)', previousTag: 'v0.2.42', fromTag: alpha })
  expect(beta('v1.0.0-beta.9', 'v1.0.0-beta.10')).toMatchObject({ tag: 'v1.0.0-beta.11', previousTag: 'v1.0.0-beta.10' })
  expect(() => planRelease({ ...base, channel: 'beta', releases: published('v0.1.0') })).toThrow('There is no Alpha yet')
})

it('makes no daily Beta when nothing new was played, and still makes one that is asked for', () => {
  const same = { ...base, channel: 'beta', packageVersion: '1.0.0', releases: published('v1.0.0-alpha.20261220.7', 'v1.0.0-beta.1'), shipped: { alpha: ALPHA_SHA, beta: ALPHA_SHA } }
  expect(planRelease({ ...same, daily: true })).toBeNull()
  expect(planRelease({ ...same, daily: true, shipped: base.shipped })).toMatchObject({ tag: 'v1.0.0-beta.2' })
  expect(planRelease(same)).toMatchObject({ tag: 'v1.0.0-beta.2' })
})

it('sends the newest commit everywhere at once, tested beside it, but never a change to the database', () => {
  const now = { ...base, channel: 'beta', packageVersion: '1.0.0', releases: published('v1.0.0-alpha.20261220.7', 'v1.0.0-beta.1'), everywhere: true }
  const plan = planRelease(now)
  expect(plan).toMatchObject({ sha: SHA, tag: 'v1.0.0-beta.2', previousTag: 'v1.0.0-beta.1', fromTag: '' })
  expect(shouldSkipTests(plan)).toBe(false)
  expect(() => planRelease({ ...now, changesDatabase: true })).toThrow('runs on Alpha first')
  expect(() => planRelease({ ...now, channel: 'alpha' })).toThrow('Only a Beta')
})

it('never takes everybody back to an Alpha older than the Beta they have', () => {
  const older = { ...base, channel: 'beta', packageVersion: '1.0.0', releases: published('v1.0.0-alpha.20261220.7', 'v1.0.0-beta.1'), alphaIsOlder: true }
  expect(planRelease({ ...older, daily: true })).toBeNull()
  expect(() => planRelease(older)).toThrow('take everybody back')
  expect(planRelease({ ...older, everywhere: true })).toMatchObject({ sha: SHA })
})

it('keeps Stable closed until the owner opens it, and then ships the commit the newest Beta shipped', () => {
  const stable = { ...base, channel: 'stable', releases: published('v0.2.42', 'v1.0.0-beta.9') }
  expect(() => planRelease(stable)).toThrow('Stable is closed for now')
  expect(planRelease({ ...stable, stableOpen: true })).toEqual({ channel: 'stable', sha: BETA_SHA, version: '1.0.0', tag: 'v1.0.0', name: 'Syntax v1.0.0', previousTag: 'v0.2.42', fromTag: 'v1.0.0-beta.9' })
  expect(planRelease({ ...stable, stableOpen: true, versionInput: 'v1.1.0' })).toMatchObject({ tag: 'v1.1.0' })
})

it('refuses a Stable with no Beta before it, or one that is not newer than the last', () => {
  const open = { ...base, channel: 'stable', stableOpen: true }
  expect(() => planRelease({ ...open, releases: [] })).toThrow('There is no Beta yet')
  const releases = published('v0.1.0-beta.20261220.7', 'v0.1.0')
  expect(() => planRelease({ ...open, releases })).toThrow('Stable 0.1.0 is not newer than v0.1.0')
  expect(() => planRelease({ ...open, versionInput: 'next', releases })).toThrow('"next" is not a version')
})

it('sends Beta to the main addresses while Stable is closed, and Alpha to nobody who did not ask', () => {
  const urls = (channel: string, open: boolean) => sitesFor(channel, open).map(site => site.url)
  expect(urls('alpha', false)).toEqual(['https://syntax-alpha.pages.dev'])
  expect(urls('beta', false)).toEqual(['https://app.syntax1.one', 'https://syntax1.one', 'https://beta.syntax1.one'])
  expect(urls('beta', true)).toEqual(['https://beta.syntax1.one'])
  expect(urls('stable', true)).toEqual(['https://app.syntax1.one', 'https://syntax1.one'])
  expect(urls('preview', false)).toEqual([])
})

it('cuts releases only from main, while a preview may test any branch', () => {
  const branch = { ...base, ref: 'refs/heads/feat/x', releases: [] }
  for (const channel of ['alpha', 'beta', 'stable']) expect(() => planRelease({ ...branch, channel })).toThrow(`A release of ${channel} is cut from main`)
  expect(planRelease({ ...branch, channel: 'preview' })).toMatchObject({ tag: 'v0.1.0-preview.20261221.42', previousTag: '' })
  expect(() => planRelease({ ...base, channel: 'nightly', releases: [] })).toThrow('Unknown channel "nightly"')
})

it('never lets an old run deploy over a newer release of its channel', () => {
  const releases = published('v1.0.0-alpha.20261222.3', 'v1.0.0-beta.4')
  expect(() => assertNewest(releases, 'v1.0.0-alpha.20261221.9')).toThrow('v1.0.0-alpha.20261222.3 is already out')
  expect(() => assertNewest(releases, 'v1.0.0-alpha.20261222.4')).not.toThrow()
  expect(() => assertNewest(releases, 'v1.0.0-beta.3')).toThrow('v1.0.0-beta.4 is already out')
  expect(() => assertNewest(releases, 'v1.0.0-beta.4')).not.toThrow()
})

it('counts a server as released when it runs the commit, or for Alpha a newer commit on main', () => {
  expect(runsRelease({ live: SHA, sha: SHA, channel: 'stable', liveIsNewer: false })).toBe(true)
  expect(runsRelease({ live: BETA_SHA, sha: SHA, channel: 'alpha', liveIsNewer: true })).toBe(true)
  expect(runsRelease({ live: BETA_SHA, sha: SHA, channel: 'alpha', liveIsNewer: false })).toBe(false)
  expect(runsRelease({ live: BETA_SHA, sha: SHA, channel: 'stable', liveIsNewer: true })).toBe(false)
  expect(runsRelease({ live: null, sha: SHA, channel: 'alpha', liveIsNewer: false })).toBe(false)
})

it('knows when Railway skips a commit, because nothing the server is built from changed', () => {
  expect(buildsServer(['.github/workflows/mcp.yml', 'docs/server/index.md'])).toBe(false)
  expect(buildsServer(['docs/index.md', 'server/src/app.ts'])).toBe(true)
  expect(buildsServer(['Dockerfile'])).toBe(true)
})

it('copies only what the repository has into the server, because one missing path stops every deploy', () => {
  const copied = readFileSync('Dockerfile', 'utf8').split('\n').filter(line => line.startsWith('COPY ') && !line.includes('--from='))
    .flatMap(line => line.split(' ').slice(1, -1).filter(word => !word.startsWith('--')))
  expect(copied.length).toBeGreaterThan(5)
  expect(copied.filter(path => !existsSync(path))).toEqual([])
})

it('parses release highlights, remaining fix counts, fix-only summaries, and GitHub generated notes', () => {
  expect(
    parseReleaseBody(`**v0.2.0** · 10 changes from 2 contributors

- **Library Scroll.** Smooth elastic return on desktop and phone. (@ada, @lin)

### Plus 4 more bug fixes.

<details>
<summary>Full changelog</summary>
* chore: ignored inside details
</details>`),
  ).toEqual([
    { lead: 'Library Scroll.', text: 'Smooth elastic return on desktop and phone.', authors: ['ada', 'lin'] },
    { lead: 'And more.', text: 'Plus 4 more bug fixes.' },
  ])

  expect(parseReleaseBody('**v0.2.1** · 2 changes\n\n**2 bug fixes.**')).toEqual([
    { lead: 'Fixes and polish.', text: '2 bug fixes.' },
  ])

  expect(
    parseReleaseBody(`## What's Changed
* perf(site): zero-alloc pixel engine by @jacubDev in https://github.com/syntax-platform/syntax/pull/497
* fix(library): keep scroll smooth by @ada in https://github.com/syntax-platform/syntax/pull/496`),
  ).toEqual([
    { lead: 'Site.', text: 'Zero-alloc pixel engine.', authors: ['jacubDev'] },
    { lead: 'Library.', text: 'Keep scroll smooth.', authors: ['ada'] },
  ])
})

it('selects the in-flight release, all Stable releases, and only Betas newer than the latest Stable', () => {
  const rel = (tag_name: string, body: string, published_at = '2026-12-21T12:00:00Z') => ({
    tag_name,
    draft: false,
    published_at,
    body,
  })
  const fetched = [
    rel('old/v0.3.0-nightly.20261130.25', '- **Old.** Should be ignored.'),
    rel('v0.1.0-beta.20261221.68', '- **Old Beta.** Already shipped in v0.1.0.'),
    rel('v0.1.0', '- **Stable 0.1.** First stable release.'),
    rel('v0.2.0-beta.1', '- **Scroll.** Better library scroll.'),
  ]
  const currentRelease = rel('v0.2.0-beta.2', '- **What\'s New.** Pop-up shows right away.')

  const selected = selectReleasesForWhatsNew(fetched, { currentRelease })
  expect(selected.map(item => ({ id: item.id, channel: item.channel, version: item.version }))).toEqual([
    { id: 'release-v0.2.0-beta.2', channel: 'beta', version: 'v0.2.0-beta.2' },
    { id: 'release-v0.2.0-beta.1', channel: 'beta', version: 'v0.2.0-beta.1' },
    { id: 'release-v0.1.0', channel: undefined, version: 'v0.1.0' },
  ])

  // Promoting Stable v0.2.0 supersedes all v0.2.0-beta.* entries.
  const promoted = selectReleasesForWhatsNew(fetched, {
    currentRelease: rel('v0.2.0', '- **Stable 0.2.** New Home and Library.'),
  })
  expect(promoted.map(item => item.id)).toEqual(['release-v0.2.0', 'release-v0.1.0'])
  expect(releaseToChange(rel('v0.2.0-beta.2', ''))).toBeNull()
  // Without notes a Stable release still counts as out.
  expect(releaseToChange(rel('v0.2.0', ''))).toMatchObject({ version: 'v0.2.0', changes: [] })
})

it('tells release notes nobody wrote in plain sentences, with who made it and without what only builders see', () => {
  const point = (lead: string, text: string, author = 'ada') => ({ lead, text, authors: [author] })
  expect(tellRelease([
    point('Release.', 'Browsers come ready in one image.'),
    point('Lesson.', 'A refresh after an update no longer keeps the styles of the old version.'),
    point('Settings.', 'Full lessons, with paper beside them.', 'lin'),
    point('Library Scroll.', 'It stays smooth.'),
    { lead: 'And more.', text: 'Plus 4 more bug fixes.' },
  ])).toEqual({
    name: 'Full lessons',
    by: ['ada', 'lin'],
    changes: [
      { title: 'A refresh after an update no longer keeps the styles of the old version' },
      { title: 'Full lessons, with paper beside them' },
      { title: 'Library Scroll', text: 'It stays smooth.' },
    ],
  })
  // One change is told in a sentence, and its name is not said again under it.
  expect(tellRelease([point('Lesson.', 'Graphs snap again, as before.')])).toEqual({ name: 'Graphs snap again', by: ['ada'], intro: 'Graphs snap again, as before.', changes: [] })
  expect(tellRelease([point('Lesson.', 'Graphs snap again, and hints are hidden.')])).toMatchObject({ name: 'Graphs snap again', intro: 'Hints are hidden.' })
  expect(tellRelease([point('Dev.', 'A new command.')])).toMatchObject({ name: 'Behind the Scenes', changes: [] })
})

it('tells GitHub the written words, and keeps an @ only for who made the release', () => {
  const body = tellWritten({ name: 'Clearer Graphs', changes: [{ title: 'Drag a Point', text: 'It snaps.' }, { title: 'Zoom', by: ['lin'] }], fixes: ['Hints stay hidden.'], by: ['ada', 'lin'] })
  expect(body).toBe('## Clearer Graphs\n\n- **Drag a Point.** It snaps. (@ada, @lin)\n- **Zoom** (@lin)\n\n### Small Fixes\n\n- Hints stay hidden. (@ada, @lin)')

  const log = '* bump @types/node by @dependabot[bot] in https://github.com/a/b/pull/1\n* mend it for @someone by @lin in https://github.com/a/b/pull/2'
  const makers = makersOf(new Map([[3, { author: { __typename: 'User', login: 'ada' } }], [4, { author: { __typename: 'Bot', login: 'renovate' } }]]), log)
  expect(makers).toEqual(['ada', 'lin'])
  expect(quietMentions(`${log}\nmail a@b.co, \`@kept/as-is\`, @Ada, @ada/tools`, makers)).toBe(
    '* bump `@types/node` by `@dependabot[bot]` in https://github.com/a/b/pull/1\n* mend it for `@someone` by @lin in https://github.com/a/b/pull/2\nmail a@b.co, `@kept/as-is`, @Ada, `@ada/tools`')
})

it('leaves Alphas out of What is New, except the one being built', () => {
  const rel = (tag: string) => ({ tag_name: tag, draft: false, published_at: '2026-12-26T10:00:00Z', body: `- **${tag}.** Something new.` })
  const fetched = [rel('v1.0.0-alpha.20261226.812'), rel('v1.0.0-beta.2'), rel('v1.0.0-beta.1'), rel('v0.2.42')]
  const versions = (currentRelease: ReturnType<typeof rel>) => selectReleasesForWhatsNew(fetched, { currentRelease }).map((item: { version: string }) => item.version)
  expect(versions(rel('v1.0.0-beta.3'))).toEqual(['v1.0.0-beta.3', 'v1.0.0-beta.2', 'v1.0.0-beta.1', 'v0.2.42'])
  expect(versions(rel('v1.0.0-alpha.20261226.813'))).toEqual(['v1.0.0-beta.2', 'v1.0.0-beta.1', 'v1.0.0-alpha.20261226.813', 'v0.2.42'])
})

it('includes fix and perf commits in deterministic Beta summaries so Beta pop-ups explain what changed', () => {
  const commits = [
    { subject: 'fix(whats-new): show pop-up right after Beta and Stable updates (#498)', authorName: 'ada' },
    { subject: 'perf(site): zero-alloc pixel engine (#497)', authorName: 'ada' },
  ]
  expect(summarizeDeterministically(commits, 'beta')).toEqual([
    { label: 'Whats New', detail: 'Show pop-up right after Beta and Stable updates.', commits: [1] },
    { label: 'Site', detail: 'Zero-alloc pixel engine.', commits: [2] },
  ])
})

it('skips tests only for a commit that passed them on the channel before', () => {
  expect(shouldSkipTests({ fromTag: 'v1.0.0-beta.9' })).toBe(true)
  expect(shouldSkipTests({ fromTag: '' })).toBe(false)
})

it('plays a release with the browsers of the installed playwright-core', () => {
  const { version } = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages['node_modules/playwright-core']
  expect(readFileSync('.github/workflows/release.yml', 'utf8')).toContain(`mcr.microsoft.com/playwright:v${version}-`)
})

it('reads the commit a built page is from', () => {
  expect(commitOfPage(`<head><meta name="syntax-build" content="${SHA}" /></head>`)).toBe(SHA)
  expect(commitOfPage('<head><meta name="description" content="Syntax"></head>')).toBeNull()
})

it('goes back to the release before the newest, past any that was taken back, and never to an old Beta', () => {
  const releases = published('v0.2.42', 'v0.2.43-beta.20261225.900', 'v1.0.0-alpha.20261227.3', 'v1.0.0-beta.1', 'v1.0.0-beta.2', 'v1.0.0-beta.3')
  expect(planBack({ releases })).toMatchObject({ tag: 'v1.0.0-beta.2', takenBack: ['v1.0.0-beta.3'] })
  const once = releases.map(release => (release.tag_name === 'v1.0.0-beta.3' ? { ...release, name: 'Syntax Beta 3 (1.0.0-beta.3) (Taken Back)' } : release))
  expect(planBack({ releases: once })).toMatchObject({ tag: 'v1.0.0-beta.1', takenBack: ['v1.0.0-beta.2'] })
  expect(planBack({ releases: published('v0.2.42', 'v0.2.43-beta.20261225.900', 'v1.0.0-beta.1') }).tag).toBe('v0.2.42')
  expect(planBack({ releases, to: 'v0.2.42' }).takenBack).toEqual(['v1.0.0-beta.1', 'v1.0.0-beta.2', 'v1.0.0-beta.3'])
  expect(() => planBack({ releases, to: 'v1.0.0-alpha.20261227.3' })).toThrow('not a published release')
  expect(() => planBack({ releases: published('v0.2.42') })).toThrow('no earlier release')
})

it('cuts no daily Beta after one was taken back, until one is cut by hand', () => {
  const releases = [...published('v0.2.42', 'v1.0.0-alpha.20261227.3'), { tag_name: 'v1.0.0-beta.3', name: 'Syntax Beta 3 (1.0.0-beta.3) (Taken Back)', draft: false }]
  expect(planRelease({ ...base, channel: 'beta', releases, daily: true })).toBeNull()
  expect(planRelease({ ...base, packageVersion: '1.0.0', channel: 'beta', releases })?.tag).toBe('v1.0.0-beta.4')
})

it('dates a release by the day it was where Syntax is made', () => {
  const release = { tag_name: 'v1.0.0-beta.10', draft: false, published_at: '2026-12-27T01:17:23Z', body: '- **Lesson.** Graphs snap again.' }
  expect(releaseToChange(release)).toMatchObject({ date: '2026-12-26' })
})
