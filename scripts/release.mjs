#!/usr/bin/env node
// Decides each Syntax release: its channel, commit, number, tag and title (docs/running/releases.md).
// .github/workflows/release.yml runs its commands: resolve, newest and server.
// Everything that decides is a plain function, tested in release.test.ts; GitHub is only read at the edges.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/
const BETA_TAG = /^v(\d+)\.(\d+)\.(\d+)-beta\.(\d{8})\.(\d+)$/
const VERSION = /^(\d+)\.(\d+)\.(\d+)$/

/** A tag of this release system, or null for anything else (old-system tags, previews, typos). */
export function parseTag(tag) {
  const stable = STABLE_TAG.exec(tag)
  if (stable) return { channel: 'stable', core: stable.slice(1, 4).map(Number) }
  const beta = BETA_TAG.exec(tag)
  if (beta) return { channel: 'beta', core: beta.slice(1, 4).map(Number), date: beta[4], run: Number(beta[5]) }
  return null
}

function parseVersion(version) {
  const match = VERSION.exec(String(version).trim().replace(/^v/, ''))
  if (!match) throw new Error(`"${version}" is not a version like 0.2.0.`)
  return match.slice(1, 4).map(Number)
}

const compareCore = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
const formatCore = core => core.join('.')

/** Orders two tags of this system: by number, then a Beta before the Stable it leads to, then by date and run. */
export function compareTags(a, b) {
  const pa = parseTag(a)
  const pb = parseTag(b)
  if (!pa || !pb) throw new Error(`Cannot order ${a} and ${b}: one is not a release tag.`)
  return compareCore(pa.core, pb.core)
    || (pa.channel === pb.channel ? 0 : pa.channel === 'beta' ? -1 : 1)
    || (pa.channel === 'beta' ? pa.date.localeCompare(pb.date) || pa.run - pb.run : 0)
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

/** The tag and title of one release. A prerelease names the commit, as T3 Code's nightlies do. */
export function releaseName({ channel, version, sha }) {
  if (channel === 'stable') return { tag: `v${version}`, name: `Syntax v${version}` }
  const label = channel === 'beta' ? 'Beta' : 'Preview (a test of the release, never deployed)'
  return { tag: `v${version}`, name: `Syntax ${label} ${version} (${sha.slice(0, 12)})` }
}

/**
 * Plans a release from what GitHub says.
 * - beta: the commit that started the run, every merge to main.
 * - stable: the commit the newest Beta shipped, so Stable only ever ships what Beta already ran.
 * - preview: the commit that started the run, as a draft that never deploys.
 */
export function planRelease({ channel, ref, sha, date, run, packageVersion, versionInput, releases, newestBetaSha }) {
  if (!['beta', 'stable', 'preview'].includes(channel)) throw new Error(`Unknown channel "${channel}". Use beta, stable or preview.`)
  if (channel !== 'preview' && ref !== 'refs/heads/main') {
    throw new Error(`A ${channel} release is cut from main, not ${ref}. Run it from main, or choose preview to test a branch.`)
  }
  const latestStable = newest(releases, 'stable')
  const latestBeta = newest(releases, 'beta')
  const next = nextVersion({ latestStable, packageVersion })

  if (channel === 'stable') {
    if (!latestBeta) throw new Error('There is no Beta yet. Stable ships the commit the newest Beta shipped, so cut a Beta first.')
    const version = versionInput?.trim() ? formatCore(parseVersion(versionInput)) : formatCore(parseTag(latestBeta).core)
    if (latestStable && compareCore(parseVersion(version), parseTag(latestStable).core) <= 0) {
      throw new Error(`Stable ${version} is not newer than ${latestStable}. Choose a bigger version.`)
    }
    return { channel, sha: newestBetaSha, version, previousTag: latestStable ?? '', fromBeta: latestBeta, ...releaseName({ channel, version, sha: newestBetaSha }) }
  }

  const version = `${next}-${channel}.${date}.${run}`
  const previousTag = channel === 'beta' ? [latestBeta, latestStable].filter(Boolean).sort(compareTags).at(-1) ?? '' : ''
  return { channel, sha, version, previousTag, ...releaseName({ channel, version, sha }) }
}

/** Throws when a Beta newer than `tag` is out, so a re-run of an old Beta never deploys over a newer one. */
export function assertNewestBeta(releases, tag) {
  const latest = newest(releases, 'beta')
  if (latest && compareTags(latest, tag) > 0) {
    throw new Error(`${latest} is already out and is newer than ${tag}, so this run will not deploy over it.`)
  }
}

/** Whether tests can be skipped because this Stable promotes a published Beta commit that already passed them. */
export function shouldSkipTests(plan) {
  return plan.channel === 'stable' && Boolean(plan.fromBeta)
}

/**
 * Whether a server or a website is running a release: its own commit, or for Beta a newer commit on main
 * (Railway `beta` follows main, so a later merge may already have replaced this one).
 * `liveIsNewer` is GitHub's answer to whether the live commit is ahead of the release's.
 */
export function runsRelease({ live, sha, channel, liveIsNewer }) {
  if (live === sha) return true
  return channel === 'beta' && Boolean(live) && liveIsNewer
}

/** What the server is built from: the Watch Paths of `syntax-server` on Railway, which must say the same (docs/running/railway.md). */
const SERVER_FILES = ['Dockerfile', '.dockerignore', 'server/**', 'packages/course/**', 'packages/mcp/**', 'courses/**', 'vite.mcp-app.config.ts', 'src/site/lesson/**', 'src/site/course/**', 'src/site/create/aiWindow/**']

/** Whether Railway builds the server for these changed files. It skips a commit that touches none of them. */
export function buildsServer(files) {
  return files.some(file => SERVER_FILES.some(pattern => (pattern.endsWith('/**') ? file.startsWith(pattern.slice(0, -2)) : file === pattern)))
}

/** Whether the older commit `live` serves the same server as `sha`, so no deploy is coming. */
function sameServer(live, sha) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  try {
    git('merge-base', '--is-ancestor', live, sha)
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

async function resolve() {
  const env = process.env
  const repo = env.GITHUB_REPOSITORY
  const channel = env.GITHUB_EVENT_NAME === 'push' ? 'beta' : env.CHANNEL
  const releases = await listReleases(repo)
  const latestBeta = newest(releases, 'beta')
  const plan = planRelease({
    channel,
    ref: env.GITHUB_REF,
    sha: env.GITHUB_SHA,
    date: new Date().toISOString().slice(0, 10).replaceAll('-', ''),
    run: env.GITHUB_RUN_NUMBER,
    packageVersion: JSON.parse(readFileSync('package.json', 'utf8')).version,
    versionInput: env.VERSION,
    releases,
    newestBetaSha: channel === 'stable' && latestBeta ? await commitOf(repo, latestBeta) : null,
  })
  if (await github(`/repos/${repo}/git/ref/tags/${encodeURIComponent(plan.tag)}`, { allow404: true })) {
    throw new Error(`The tag ${plan.tag} already exists. Move an older tag out of the way first (docs/running/releases.md).`)
  }
  if (plan.channel !== 'preview') {
    const { status } = await github(`/repos/${repo}/compare/${plan.sha}...main`)
    if (status !== 'ahead' && status !== 'identical') throw new Error(`${plan.sha} is not on main (${status}).`)
  }
  if (plan.fromBeta) console.log(`Stable ${plan.version} ships ${plan.sha}, the commit of ${plan.fromBeta}.`)
  const skipTests = shouldSkipTests(plan)
  writeOutputs({
    channel: plan.channel,
    sha: plan.sha,
    version: plan.version,
    tag: plan.tag,
    name: plan.name,
    previous_tag: plan.previousTag,
    skip_tests: String(skipTests),
  })
}

/** The commit a built page says it is from, or null. */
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
async function waitUntilLive(kind, url, sha, channel) {
  const repo = process.env.GITHUB_REPOSITORY
  let live = null
  for (let attempt = 0; attempt < 90; attempt++) {
    live = await READ_COMMIT[kind](url).catch(() => null)
    const liveIsNewer = channel === 'beta' && live && live !== sha
      ? (await github(`/repos/${repo}/compare/${sha}...${live}`, { allow404: true }))?.status === 'ahead'
      : false
    if (runsRelease({ live, sha, channel, liveIsNewer })) return console.log(`${url} runs ${live}.`)
    if (kind === 'server' && live && sameServer(live, sha)) return console.log(`${url} runs ${live}, and nothing the server is built from has changed since.`)
    await new Promise(resolve => setTimeout(resolve, 10_000))
  }
  throw new Error(`${url} still reports ${live ?? 'no commit'}, not ${sha}, after 15 minutes. Look at the deploy in ${kind === 'server' ? 'Railway' : 'Cloudflare Pages'}.`)
}

async function main() {
  const [command, ...args] = process.argv.slice(2)
  if (command === 'resolve') return resolve()
  if (command === 'newest' && args[0]) return assertNewestBeta(await listReleases(process.env.GITHUB_REPOSITORY), args[0])
  if (command in READ_COMMIT && args.length === 3) return waitUntilLive(command, ...args)
  throw new Error('Usage: node scripts/release.mjs resolve | newest <beta tag> | server|web <url> <commit> <beta|stable>')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(`::error::${error.message}`)
    process.exit(1)
  })
}
