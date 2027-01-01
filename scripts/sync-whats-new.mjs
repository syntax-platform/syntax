#!/usr/bin/env node
/**
 * Syncs published Stable and Beta releases from syntax-platform/syntax
 * (plus the in-flight release being built right now) into
 * src/site/whatsNew/generatedReleases.json so the in-app What's New pop-up,
 * What's New page, and website changelog include every release immediately.
 *
 * Offline-safe: if the GitHub API is unreachable, any local --current-notes
 * release is still written and builds never fail.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compareTags, newest, parseTag } from './release.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = path.join(ROOT, 'src/site/whatsNew/generatedReleases.json')
const REPO = process.env.SYNTAX_RELEASES_REPO || 'syntax-platform/syntax'
const MAX_UNSHIPPED_BETAS = 30

function titleCase(text) {
  return text
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim()
}

function parseGeneratedNoteLine(line) {
  const match = /^[-*]\s+(.+?)\s+by\s+@([a-zA-Z0-9-]+(?:\[bot\])?)\s+in\s+https?:\/\/\S+\s*$/.exec(line)
  if (!match) return null
  const rawTitle = match[1].replace(/\u2014/g, ', ').trim()
  const handle = match[2]
  if (!rawTitle) return null

  const conv = /^(feat|fix|perf|security|refactor|docs|chore|test|ci|build)(?:\(([^)]+)\))?!?:\s*(.+)$/i.exec(rawTitle)
  let lead = 'Update.'
  let detail = rawTitle
  if (conv) {
    const type = conv[1].toLowerCase()
    const scope = conv[2] ? titleCase(conv[2]) : ''
    const fallbackLead =
      type === 'perf' ? 'Performance' : type === 'fix' ? 'Fix' : type === 'security' ? 'Security' : 'Update'
    lead = `${scope || fallbackLead}.`
    detail = conv[3].trim()
  }
  const sentence = detail.charAt(0).toUpperCase() + detail.slice(1)
  const text = sentence.endsWith('.') ? sentence : `${sentence}.`
  const authors = handle && !handle.endsWith('[bot]') ? [handle] : []
  return {
    lead,
    text,
    ...(authors.length > 0 ? { authors } : {}),
  }
}

/**
 * Parses release notes into What's New points:
 * 1. Bullets from generate-release-notes.mjs ("- **Lead.** Detail (@author)"),
 *    plus its "### Plus N more ..." or "**N bug fixes.**" count lines.
 * 2. Fallback for GitHub's --generate-notes bullets ("* title by @user in URL").
 */
export function parseReleaseBody(body) {
  if (!body || typeof body !== 'string') return []
  const summarySection = body.split(/<details>/i)[0] ?? body
  const points = []
  let standaloneCount = null

  for (const rawLine of summarySection.split('\n')) {
    const line = rawLine.trim()
    const match = /^[-*]\s+\*\*(.+?)\*\*\s*(.+)$/.exec(line)
    if (match) {
      const rawLead = match[1].replace(/\u2014/g, ', ').trim()
      const lead = rawLead.endsWith('.') ? rawLead : `${rawLead}.`
      let detail = match[2].replace(/\u2014/g, ', ').trim()
      const authors = []
      const authorMatch = /\((@[a-zA-Z0-9-]+(?:,\s*@[a-zA-Z0-9-]+)*)\)\s*$/.exec(detail)
      if (authorMatch) {
        for (const handle of authorMatch[1].split(',')) {
          const clean = handle.trim().replace(/^@/, '')
          if (clean) authors.push(clean)
        }
        detail = detail.slice(0, authorMatch.index).trim()
      }
      if (!detail) continue
      points.push({
        lead,
        text: detail,
        ...(authors.length > 0 ? { authors } : {}),
      })
      continue
    }

    const plusMatch = /^###\s+Plus\s+(\d+\s+more\s+.+?)\.?\s*$/i.exec(line)
    if (plusMatch) {
      points.push({
        lead: 'And more.',
        text: `Plus ${plusMatch[1].trim()}.`,
      })
      continue
    }

    const onlyCountMatch = /^\*\*(\d+\s+(?:bug fix(?:es)?|performance improvement(?:s)?|bug fixes and performance improvements))\.?\*\*$/i.exec(line)
    if (onlyCountMatch) {
      standaloneCount = `${onlyCountMatch[1].trim()}.`
    }
  }

  if (points.length > 0) return points
  if (standaloneCount) {
    return [{ lead: 'Fixes and polish.', text: standaloneCount }]
  }

  // Fallback for releases created with GitHub's --generate-notes format.
  for (const rawLine of summarySection.split('\n')) {
    if (points.length >= 7) break
    const parsed = parseGeneratedNoteLine(rawLine.trim())
    if (parsed) points.push(parsed)
  }
  return points
}

/** The scopes of our commits, by the name a learner knows that part by. What only builders see has none. */
const AREAS = {
  Lessons: ['lesson', 'lessons', 'sound', 'assignments', 'showcase'],
  Courses: ['course', 'courses'],
  Home: ['home', 'start', 'welcome'],
  Library: ['library'],
  // Only releases from before Community was taken out name it; theirs stay as they were told.
  Community: ['community'],
  Create: ['create', 'extensions'],
  Profile: ['profile'],
  Settings: ['settings', 'channels'],
  'AI Apps': ['mcp'],
  Everywhere: ['shell', 'site', 'bar', 'ui', 'app', 'pages', 'motion', 'loading', 'search', 'phone', 'speed', 'travel', 'transitions', 'pictures', 'accounts', 'auth', 'whats new', 'fix', 'update', 'performance', 'security', 'server', 'data', 'sync'],
}
const BUILDERS = ['release', 'dev', 'scripts', 'measure', 'admin', 'ci', 'docs', 'test', 'tests', 'build', 'deps', 'skills', 'film', 'website', 'platform']
const REST = ['and more', 'fixes and polish']

/** A name fits on one line of a banner. */
const MOST_NAME = 40

const ending = lead => lead.replace(/\.$/, '')
const wordOf = point => ending(point.lead).toLowerCase()

/** "Graph handles snap again" of "Graph handles snap again, and hints are hidden until asked for." */
const shortOf = text => ending(text.split(/[,;:]\s/)[0])

/** Release notes as an entry of What's New: a name, and under each part of Syntax what changed in it, in plain sentences. */
export function tellRelease(points) {
  const seen = points.filter(point => !BUILDERS.includes(wordOf(point)))
  const news = seen.filter(point => !REST.includes(wordOf(point)))
  if (!points.length) return { name: '', parts: [] }
  if (!news.length) {
    return seen.length ? { name: 'Fixes and Polish', intro: seen.map(({ text }) => text).join(' '), parts: [] } : { name: 'Behind the Scenes', intro: 'Nothing new to see. This one is about how Syntax is made.', parts: [] }
  }
  // Someone is named only where more than one person made it.
  const shared = new Set(news.flatMap(point => point.authors ?? [])).size > 1
  const parts = new Map()
  for (const { lead, text, authors } of news) {
    // A commit about two parts, "mcp,course", goes under the first one a learner knows.
    const scopes = ending(lead).toLowerCase().split(/,\s*/)
    const area = Object.keys(AREAS).find(name => scopes.some(scope => AREAS[name].includes(scope)))
    const title = area ?? 'Highlights'
    const labs = /\s*\(Labs\)/.test(text)
    parts.set(title, [...(parts.get(title) ?? []), { ...(!area && { lead }), text: text.replace(/\s*\(Labs\)/, ''), ...(shared && authors && { authors }), ...(labs && { labs }) }])
  }
  for (const { text } of seen.filter(point => REST.includes(wordOf(point)))) parts.set('And More', [{ text: text.replace(/^Plus (\d+) more/, '$1 other') }])
  const said = [...parts.values()].flat()
  const names = said.map(point => (point.lead ? ending(point.lead) : shortOf(point.text)))
  const name = names.find(name => name.length <= MOST_NAME) ?? names[0]
  // One change is a name and its sentence, not a list of one.
  if (said.length === 1) {
    // What the name already says is not said again under it.
    const again = `${name}, and `
    const rest = said[0].text.startsWith(again) ? said[0].text.slice(again.length) : said[0].text
    return { name, ...(ending(said[0].text) !== name && { intro: rest[0].toUpperCase() + rest.slice(1) }), parts: [] }
  }
  return { name, parts: [...parts].map(([title, points]) => ({ title, points })) }
}

/** The day it was where Syntax is made: an evening's release is not dated tomorrow. */
function dayOf(at) {
  const time = new Date(at ?? '')
  return Number.isNaN(time.getTime()) ? '' : time.toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
}

export function releaseToChange(release) {
  if (!release || release.draft) return null
  const tag = String(release.tag_name || '').trim()
  const parsed = parseTag(tag)
  if (!parsed) return null
  const points = parseReleaseBody(release.body)
  // A Stable release without notes still says that its version is out, so its written update is not taken for a Beta.
  if (points.length === 0 && parsed.channel !== 'stable') return null
  const published = dayOf(release.published_at || release.created_at)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(published)) return null
  return {
    // An Alpha comes with every merge, so having seen one is having seen them all until the next version.
    id: `release-${parsed.channel === 'alpha' ? tag.replace(/\.\d+\.\d+$/, '') : tag}`,
    ...(parsed.channel === 'stable' ? {} : { channel: parsed.channel }),
    version: tag,
    date: published,
    ...tellRelease(points),
  }
}

/**
 * Combines fetched releases with an optional in-flight release currently being built.
 * Keeps every published Stable release plus the newest Beta releases since the latest Stable, ordered newest-first.
 * An Alpha comes with every merge, so only the one being built is kept: the Beta that takes them says it all once.
 */
export function selectReleasesForWhatsNew(
  releases,
  { currentRelease = null, maxBetas = MAX_UNSHIPPED_BETAS } = {},
) {
  const byTag = new Map()
  for (const rel of releases ?? []) {
    const tag = String(rel?.tag_name || '').trim()
    if (!tag || rel.draft || !parseTag(tag)) continue
    byTag.set(tag, rel)
  }
  if (currentRelease) {
    const tag = String(currentRelease.tag_name || '').trim()
    if (tag && !currentRelease.draft && parseTag(tag)) {
      byTag.set(tag, currentRelease)
    }
  }

  const all = [...byTag.values()]
  const latestStable = newest(all, 'stable')
  const sorted = all.sort((a, b) => compareTags(b.tag_name, a.tag_name))

  const chosen = []
  let keptBetas = 0
  for (const rel of sorted) {
    const parsed = parseTag(rel.tag_name)
    if (!parsed) continue
    if (parsed.channel === 'alpha') {
      const change = rel === currentRelease ? releaseToChange(rel) : null
      if (change) chosen.push(change)
    } else if (parsed.channel === 'beta') {
      // The first Betas had a day instead of a count, and the first counted one said all of theirs again.
      if (parsed.date || (latestStable && compareTags(rel.tag_name, latestStable) <= 0)) continue
      if (keptBetas >= maxBetas) continue
      const change = releaseToChange(rel)
      if (!change) continue
      chosen.push(change)
      keptBetas++
    } else {
      const change = releaseToChange(rel)
      if (change) chosen.push(change)
    }
  }
  return chosen
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) {
      if (!out.out) out.out = arg
      continue
    }
    const key = arg.slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) {
      out[key] = 'true'
    } else {
      out[key] = next
      i++
    }
  }
  return out
}

async function fetchReleases(repo) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || ''
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'syntax-whats-new-sync/1.0',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  // Every page: a Beta comes every few hours, so the last Stable can be far down the list.
  const releases = []
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`GitHub Releases HTTP ${res.status}`)
    const batch = await res.json()
    releases.push(...batch)
    if (batch.length < 100) return releases
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const outPath = args.out ? path.resolve(args.out) : DEFAULT_OUT
  const currentTag = args['current-tag']?.trim() || ''
  const currentNotesPath = args['current-notes']?.trim() || ''
  const currentDate = args['current-date']?.trim() || dayOf(new Date())

  let currentRelease = null
  if (currentTag) {
    currentRelease = {
      tag_name: currentTag,
      draft: false,
      published_at: `${currentDate}T12:00:00Z`,
      body: currentNotesPath && existsSync(currentNotesPath) ? readFileSync(currentNotesPath, 'utf8') : '',
    }
  }

  let fetched = []
  let fetchedOk = false
  try {
    const releases = await fetchReleases(REPO)
    if (Array.isArray(releases)) {
      fetched = releases
      fetchedOk = true
    }
  } catch (err) {
    console.warn(`[sync-whats-new] Skipped live GitHub sync (${err.message}).`)
  }

  if (!fetchedOk && !currentRelease) {
    console.warn('[sync-whats-new] Keeping existing file.')
    return
  }

  const entries = selectReleasesForWhatsNew(fetched, { currentRelease })
  writeFileSync(outPath, `${JSON.stringify(entries, null, 2)}\n`, 'utf8')
  console.log(
    `[sync-whats-new] Wrote ${entries.length} release(s) to ${path.relative(ROOT, outPath)}${currentRelease ? ` (including ${currentTag})` : ''}.`,
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}
