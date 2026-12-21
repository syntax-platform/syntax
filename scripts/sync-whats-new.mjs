#!/usr/bin/env node
/**
 * Syncs published Stable releases from syntax-platform/syntax into
 * src/site/whatsNew/generatedReleases.json so the in-app What's New page
 * and website changelog automatically stay up to date on CI builds.
 *
 * Offline-safe: if the GitHub API is unreachable or returns no matching
 * releases, the file stays a valid JSON array and builds never fail.
 */

import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseTag } from './release.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = path.join(ROOT, 'src/site/whatsNew/generatedReleases.json')
const REPO = process.env.SYNTAX_RELEASES_REPO || 'syntax-platform/syntax'

/** Parse bullets of the form "- **Lead.** Detail (@author1, @author2)" from release notes. */
export function parseReleaseBody(body) {
  if (!body || typeof body !== 'string') return []
  const summarySection = body.split(/<details>/i)[0] ?? body
  const points = []
  for (const rawLine of summarySection.split('\n')) {
    const line = rawLine.trim()
    const match = /^[-*]\s+\*\*(.+?)\*\*\s*(.+)$/.exec(line)
    if (!match) continue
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
  }
  return points
}

export function releaseToChange(release) {
  if (!release || release.draft) return null
  const tag = String(release.tag_name || '').trim()
  // Only Stable releases: Betas come every few hours, and old-system releases are kept but never shown.
  if (parseTag(tag)?.channel !== 'stable') return null
  const points = parseReleaseBody(release.body)
  if (points.length === 0) return null
  const published = String(release.published_at || release.created_at || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(published)) return null
  return {
    id: `release-${tag}`,
    version: tag,
    date: published,
    parts: [{ title: 'Highlights', points }],
  }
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
  const outPath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_OUT
  try {
    const releases = await fetchReleases(REPO)
    const entries = Array.isArray(releases)
      ? releases.map(releaseToChange).filter(Boolean)
      : []
    writeFileSync(outPath, `${JSON.stringify(entries, null, 2)}\n`, 'utf8')
    console.log(`[sync-whats-new] Synced ${entries.length} release(s) from ${REPO}.`)
  } catch (err) {
    console.warn(`[sync-whats-new] Skipped live sync (${err.message}); keeping existing file.`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}
