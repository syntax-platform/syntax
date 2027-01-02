#!/usr/bin/env node
// Decides each Syntax release: its channel, commit, number, tag and title (docs/running/releases.md).
// .github/workflows/release.yml runs its commands: resolve, newest, server and web. back.yml runs back, server and web, and app-site.yml app and web.
// Everything that decides is a plain function, tested in release.test.ts; GitHub is only read at the edges.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/
// A Beta is named by its count. Those before 2026-12-26 were named by their day and run.
const EARLY_TAG = /^v(\d+)\.(\d+)\.(\d+)-beta\.(\d{8})\.(\d+)$/
const BETA_TAG = /^v(\d+)\.(\d+)\.(\d+)-beta\.(\d{1,4})$/
const VERSION = /^(\d+)\.(\d+)\.(\d+)$/

/** A tag of this release system, or null for anything else (old-system tags, previews, typos). */
export function parseTag(tag) {
  const stable = STABLE_TAG.exec(tag)
  if (stable) return { channel: 'stable', core: stable.slice(1, 4).map(Number) }
  const early = EARLY_TAG.exec(tag)
  if (early) return { channel: 'beta', core: early.slice(1, 4).map(Number), date: early[4], run: Number(early[5]) }
  const beta = BETA_TAG.exec(tag)
  if (beta) return { channel: 'beta', core: beta.slice(1, 4).map(Number), date: '', run: Number(beta[4]) }
  return null
}

function parseVersion(version) {
  const match = VERSION.exec(String(version).trim().replace(/^v/, ''))
  if (!match) throw new Error(`"${version}" is not a version like 0.2.0.`)
  return match.slice(1, 4).map(Number)
}

const compareCore = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
const formatCore = core => core.join('.')

const STAGES = ['beta', 'stable']

/** Orders two tags of this system: by number, then the Betas and the Stable they lead to, then by date and run. */
export function compareTags(a, b) {
  const pa = parseTag(a)
  const pb = parseTag(b)
  if (!pa || !pb) throw new Error(`Cannot order ${a} and ${b}: one is not a release tag.`)
  return compareCore(pa.core, pb.core)
    || STAGES.indexOf(pa.channel) - STAGES.indexOf(pb.channel)
    || (pa.channel === 'stable' ? 0 : pa.date.localeCompare(pb.date) || pa.run - pb.run)
}

/** The newest published release of a channel, or null. Drafts and tags of other systems are ignored. */
export function newest(releases, channel) {
  const tags = releases
    .filter(release => !release.draft && parseTag(release.tag_name)?.channel === channel)
    .map(release => release.tag_name)
  return tags.sort(compareTags).at(-1) ?? null
}

/** The number the next Stable will have: one patch past the last Stable, never below package.json's version. */
export function nextVersion({ latestStable, packageVersion }) {
  const floor = parseVersion(packageVersion)
  const last = latestStable ? parseTag(latestStable).core : null
  const bumped = last ? [last[0], last[1], last[2] + 1] : floor
  return formatCore(compareCore(bumped, floor) >= 0 ? bumped : floor)
}

/** The tag and title of one release. */
export function releaseName({ channel, version, sha }) {
  if (channel === 'stable') return { tag: `v${version}`, name: `Syntax v${version}` }
  if (channel === 'beta') return { tag: `v${version}`, name: `Syntax Beta ${version.split('-beta.')[1]} (${version})` }
  return { tag: `v${version}`, name: `Syntax Preview (a test of the release, never deployed) ${version} (${sha.slice(0, 12)})` }
}

/**
 * Plans a release from what GitHub says, or null when a daily Beta would hold nothing new.
 * - beta: the newest commit on main. The workflow tests and rehearses it before anybody has it.
 *   After a Beta was taken back, the next one is cut by hand, by whoever knows it is mended.
 * - stable: the commit the newest Beta shipped. Closed until `stableOpen` (docs/running/releases.md).
 * - preview: the commit that started the run, as a draft that never deploys.
 */
export function planRelease({ channel, ref, sha, date, run, packageVersion, versionInput, releases, betaSha = null, stableOpen = false, daily = false }) {
  if (![...STAGES, 'preview'].includes(channel)) throw new Error(`Unknown channel "${channel}". Use beta, stable or preview.`)
  if (channel !== 'preview' && ref !== 'refs/heads/main') {
    throw new Error(`A release of ${channel} is cut from main, not ${ref}. Run it from main, or choose preview to test a branch.`)
  }
  const last = Object.fromEntries(STAGES.map(stage => [stage, newest(releases, stage)]))
  const next = nextVersion({ latestStable: last.stable, packageVersion })
  const plan = (version, from, previousTag, fromTag = '') => ({ channel, sha: from, version, previousTag: previousTag ?? '', fromTag, ...releaseName({ channel, version, sha: from }) })

  if (channel === 'stable') {
    if (!stableOpen) throw new Error('Stable is closed for now. The owner opens it by setting the repository variable STABLE_OPEN to true.')
    if (!last.beta) throw new Error('There is no Beta yet. Stable ships the commit the newest Beta shipped, so cut a Beta first.')
    const version = versionInput?.trim() ? formatCore(parseVersion(versionInput)) : formatCore(parseTag(last.beta).core)
    if (last.stable && compareCore(parseVersion(version), parseTag(last.stable).core) <= 0) {
      throw new Error(`Stable ${version} is not newer than ${last.stable}. Choose a bigger version.`)
    }
    return plan(version, betaSha, last.stable, last.beta)
  }
  if (channel === 'beta') {
    if (daily && (sha === betaSha || isTakenBack(releases, last.beta))) return null
    const count = releases.map(release => parseTag(release.tag_name)).filter(tag => tag?.channel === 'beta' && !tag.date && formatCore(tag.core) === next).map(tag => tag.run)
    return plan(`${next}-beta.${Math.max(0, ...count) + 1}`, sha, everybodys(releases, false).at(-1))
  }
  return plan(`${next}-${channel}.${date}.${run}`, sha, everybodys(releases, stableOpen).at(-1))
}

/** What back.yml adds to the title of a release it took away again. */
export const TAKEN_BACK = '(Taken Back)'

const isTakenBack = (releases, tag) => Boolean(releases.find(release => release.tag_name === tag)?.name?.includes(TAKEN_BACK))

/**
 * The published releases everybody had, oldest first: every Stable, and while Stable is closed the counted Betas too.
 * The Betas of before 2026-12-26, named by their day, were only for those who asked.
 */
function everybodys(releases, stableOpen) {
  return releases.filter(release => !release.draft).map(release => release.tag_name).filter(tag => {
    const parsed = parseTag(tag)
    return parsed?.channel === 'stable' || (!stableOpen && parsed?.channel === 'beta' && !parsed.date)
  }).sort(compareTags)
}

/** Which release everybody goes back to: `to`, or the one before the newest that was not itself taken back. */
export function planBack({ releases, to = '', stableOpen = false, appIsOff = false }) {
  const tags = everybodys(releases, stableOpen)
  if (to && !tags.includes(to)) throw new Error(`${to} is not a published release everybody had. Those are: ${tags.slice(-5).join(', ')}.`)
  const left = tags.filter(tag => !isTakenBack(releases, tag))
  const tag = to || left.at(-2)
  if (!tag) throw new Error('There is no earlier release to go back to.')
  return { tag, takenBack: tags.filter(other => compareTags(other, tag) > 0 && !isTakenBack(releases, other)), sites: sitesFor(stableOpen ? 'stable' : 'beta', { stableOpen, appIsOff }) }
}

/** The release everybody has now: the newest that was not taken back. app.syntax1.one gets its files when it is turned on again. */
export function currentRelease({ releases, stableOpen = false }) {
  const tag = everybodys(releases, stableOpen).filter(tag => !isTakenBack(releases, tag)).at(-1)
  if (!tag) throw new Error('There is no published release to put on app.syntax1.one.')
  return tag
}

/** Throws when a release newer than `tag` is out on its channel, so a re-run of an old one never deploys over it. */
export function assertNewest(releases, tag) {
  const latest = newest(releases, parseTag(tag).channel)
  if (latest && compareTags(latest, tag) > 0) {
    throw new Error(`${latest} is already out and is newer than ${tag}, so this run will not deploy over it.`)
  }
}

/** Whether tests can be skipped because this release ships a commit that already passed them on the channel before. */
export function shouldSkipTests(plan) {
  return Boolean(plan.fromTag)
}

const PAGES = {
  beta: { project: 'syntax-beta', from: 'app', url: 'https://beta.syntax1.one' },
  app: { project: 'syntax-app', from: 'app', url: 'https://app.syntax1.one' },
  website: { project: 'syntax-web', from: 'website', url: 'https://syntax1.one' },
}

/**
 * The websites a release goes to. The robot plays the first. While Stable is closed, app.syntax1.one shows Beta too, unless
 * it is turned off (app-site.yml): then it only sends people to beta.syntax1.one, and a Beta leaves it alone.
 */
export function sitesFor(channel, { stableOpen = false, appIsOff = false } = {}) {
  if (channel === 'stable') return [PAGES.app, PAGES.website]
  if (channel !== 'beta') return []
  if (stableOpen) return [PAGES.beta]
  return appIsOff ? [PAGES.beta, PAGES.website] : [PAGES.beta, PAGES.app, PAGES.website]
}

/** What the server is built from: the Watch Paths of `syntax-server` on Railway, which must say the same (docs/running/railway.md). */
const SERVER_FILES = ['Dockerfile', '.dockerignore', 'server/**', 'packages/course/**', 'packages/mcp/**', 'courses/**', 'vite.mcp-app.config.ts', 'src/site/lesson/**', 'src/site/course/**', 'src/site/create/aiWindow/**']

/** Whether Railway builds the server for these changed files. It skips a commit that touches none of them. */
export function buildsServer(files) {
  return files.some(file => SERVER_FILES.some(pattern => (pattern.endsWith('/**') ? file.startsWith(pattern.slice(0, -2)) : file === pattern)))
}

/** Whether the commit `live` serves the same server as `sha`, so no deploy is coming. */
function sameServer(live, sha) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  try {
    return !buildsServer(git('diff', '--name-only', live, sha).split('\n').filter(Boolean))
  } catch {
    return false
  }
}

async function github(path, { allow404 = false } = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  })
  if (allow404 && response.status === 404) return null
  if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${path}: ${await response.text()}`)
  return response.json()
}

async function listReleases(repo) {
  const all = []
  for (let page = 1; ; page++) {
    const batch = await github(`/repos/${repo}/releases?per_page=100&page=${page}`)
    all.push(...batch)
    if (batch.length < 100) return all
  }
}

const commitOf = async (repo, tag) => (await github(`/repos/${repo}/commits/${encodeURIComponent(tag)}`)).sha

function writeOutputs(values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`)
  console.log(lines.join('\n'))
}

/** app.syntax1.one itself is the record of whether it is on, so the two can never disagree. */
async function appIsOff() {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${PAGES.app.url}/?check=${Date.now()}`, { signal: AbortSignal.timeout(10_000) })
      if (!response.ok) throw new Error(`it answered ${response.status}`)
      return commitOfPage(await response.text()) === 'off'
    } catch (error) {
      if (attempt === 5) throw new Error(`Could not see whether ${PAGES.app.url} is on or off: ${error.message}.`)
      await new Promise(resolve => setTimeout(resolve, 5_000))
    }
  }
}

async function resolve() {
  const env = process.env
  const repo = env.GITHUB_REPOSITORY
  const daily = env.GITHUB_EVENT_NAME === 'schedule'
  const channel = daily ? 'beta' : env.CHANNEL
  const releases = await listReleases(repo)
  const lastBeta = newest(releases, 'beta')
  const stableOpen = env.STABLE_OPEN === 'true'
  const plan = planRelease({
    channel,
    ref: env.GITHUB_REF,
    sha: env.GITHUB_SHA,
    date: new Date().toISOString().slice(0, 10).replaceAll('-', ''),
    run: env.GITHUB_RUN_NUMBER,
    packageVersion: JSON.parse(readFileSync('package.json', 'utf8')).version,
    versionInput: env.VERSION,
    releases,
    betaSha: lastBeta ? await commitOf(repo, lastBeta) : null,
    stableOpen,
    daily,
  })
  // Without a tag, every later job of the workflow is skipped.
  if (!plan) return console.log('Beta is already the newest commit on main, or the last one was taken back. Nothing to release today.')
  if (await github(`/repos/${repo}/git/ref/tags/${encodeURIComponent(plan.tag)}`, { allow404: true })) {
    throw new Error(`The tag ${plan.tag} already exists. Move an older tag out of the way first (docs/running/releases.md).`)
  }
  if (plan.channel !== 'preview') {
    const { status } = await github(`/repos/${repo}/compare/${plan.sha}...main`)
    if (status !== 'ahead' && status !== 'identical') throw new Error(`${plan.sha} is not on main (${status}).`)
  }
  if (plan.fromTag) console.log(`${plan.name} ships ${plan.sha}, the commit of ${plan.fromTag}.`)
  const skipTests = shouldSkipTests(plan)
  writeOutputs({
    channel: plan.channel,
    sha: plan.sha,
    version: plan.version,
    tag: plan.tag,
    name: plan.name,
    previous_tag: plan.previousTag,
    skip_tests: String(skipTests),
    sites: JSON.stringify(sitesFor(plan.channel, { stableOpen, appIsOff: plan.channel === 'beta' && !stableOpen && await appIsOff() })),
  })
}

async function back() {
  const repo = process.env.GITHUB_REPOSITORY
  const stableOpen = process.env.STABLE_OPEN === 'true'
  const { tag, takenBack, sites } = planBack({ releases: await listReleases(repo), to: process.env.TO?.trim(), stableOpen, appIsOff: !stableOpen && await appIsOff() })
  writeOutputs({ tag, sha: await commitOf(repo, tag), taken_back: takenBack.join(' '), sites: JSON.stringify(sites) })
}

/** For app-site.yml: whether app.syntax1.one may be turned off, or the release it shows once it is on again. */
async function app(to) {
  const repo = process.env.GITHUB_REPOSITORY
  const stableOpen = process.env.STABLE_OPEN === 'true'
  if (to === 'off' && stableOpen) throw new Error('Stable is open and lives on app.syntax1.one, so it stays on.')
  if (to === 'off') {
    // Before this, a Beta did not know how to bring over what a browser saved at app.syntax1.one, and it would seem lost.
    const tag = currentRelease({ releases: await listReleases(repo) })
    if (!await github(`/repos/${repo}/contents/src/site/core/storage/carry.ts?ref=${tag}`, { allow404: true })) throw new Error(`${tag} cannot bring over what people saved on app.syntax1.one. Cut a newer Beta first.`)
    return
  }
  const tag = currentRelease({ releases: await listReleases(repo), stableOpen })
  writeOutputs({ tag, sha: await commitOf(repo, tag) })
}

/** The commit a built page says it is from, or null. The page that stands in for app.syntax1.one says `off` (scripts/app-site). */
export function commitOfPage(html) {
  return /<meta name="syntax-build" content="([^"]+)"/.exec(html)?.[1] ?? null
}

const READ_COMMIT = {
  server: async url => {
    const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(10_000) })
    return response.ok ? (await response.json()).commit ?? null : null
  },
  web: async url => commitOfPage(await (await fetch(`${url}/?check=${Date.now()}`, { signal: AbortSignal.timeout(10_000) })).text()),
}

/** Waits until the server or the website at `url` runs the release's commit, for at most 15 minutes. */
async function waitUntilLive(kind, url, sha) {
  let live = null
  for (let attempt = 0; attempt < 90; attempt++) {
    live = await READ_COMMIT[kind](url).catch(() => null)
    if (live === sha) return console.log(`${url} runs ${live}.`)
    if (kind === 'server' && live && sameServer(live, sha)) return console.log(`${url} runs ${live}, and nothing the server is built from has changed since.`)
    await new Promise(resolve => setTimeout(resolve, 10_000))
  }
  throw new Error(`${url} still reports ${live ?? 'no commit'}, not ${sha}, after 15 minutes. Look at the deploy in ${kind === 'server' ? 'Railway' : 'Cloudflare Pages'}.`)
}

async function main() {
  const [command, ...args] = process.argv.slice(2)
  if (command === 'resolve') return resolve()
  if (command === 'back') return back()
  if (command === 'app' && ['on', 'off'].includes(args[0])) return app(args[0])
  if (command === 'newest' && args[0]) return assertNewest(await listReleases(process.env.GITHUB_REPOSITORY), args[0])
  if (command in READ_COMMIT && args.length === 2) return waitUntilLive(command, ...args)
  throw new Error('Usage: node scripts/release.mjs resolve | back | app on|off | newest <tag> | server|web <url> <commit>')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(`::error::${error.message}`)
    process.exit(1)
  })
}
