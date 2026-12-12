// Live facts from GitHub's public API: the star count, the merged pull requests the changelog is
// made of, and the organisation's public repositories. No sign-in, so GitHub allows about sixty
// reads an hour from one address, and a whole classroom can share one address. Every answer is kept
// on this device for a while, and an older copy is shown when GitHub says no.
import { useEffect, useState } from 'react'
import { logWarn } from '../../site/core/log'
import { readPulls, type MergedPull } from './changelogModel'
import { GITHUB_ORG, GITHUB_REPO } from './links'

const API = 'https://api.github.com'
const CACHE_PREFIX = 'syntax.landing.github.v1.'
const FRESH_FOR_MS = 10 * 60 * 1000

interface Cached<T> {
  at: number
  value: T
}

export type Live<T> = { state: 'loading' } | { state: 'ready'; value: T; at: number; stale: boolean } | { state: 'failed' }

function readCache<T>(key: string): Cached<T> | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Cached<T>
    return typeof parsed?.at === 'number' ? parsed : null
  } catch {
    return null
  }
}

function writeCache<T>(key: string, value: T): number {
  const at = Date.now()
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at, value }))
  } catch {
    // A full or blocked storage only means the next visit asks GitHub again.
  }
  return at
}

/** Ask GitHub once, unless this device asked in the last ten minutes. */
export async function readLive<T>(
  key: string,
  path: string,
  pick: (raw: unknown) => T,
  fetcher: typeof fetch = fetch,
): Promise<Live<T>> {
  const cached = readCache<T>(key)
  if (cached && Date.now() - cached.at < FRESH_FOR_MS) {
    return { state: 'ready', value: cached.value, at: cached.at, stale: false }
  }
  try {
    const res = await fetcher(`${API}${path}`, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
    const value = pick(await res.json())
    return { state: 'ready', value, at: writeCache(key, value), stale: false }
  } catch (err) {
    logWarn('landing', 'landing.github_read_failed', 'Could not read from GitHub.', {
      key,
      error: err instanceof Error ? err.message : String(err),
    })
    if (cached) return { state: 'ready', value: cached.value, at: cached.at, stale: true }
    return { state: 'failed' }
  }
}

export function useLive<T>(key: string, path: string, pick: (raw: unknown) => T): Live<T> {
  const [live, setLive] = useState<Live<T>>({ state: 'loading' })
  useEffect(() => {
    let alive = true
    void readLive(key, path, pick).then(next => {
      if (alive) setLive(next)
    })
    return () => {
      alive = false
    }
    // The path and its reader are fixed for each caller, so only the key and path matter.
  }, [key, path])
  return live
}

export function readStars(raw: unknown): number | null {
  const count = (raw as { stargazers_count?: unknown } | null)?.stargazers_count
  return typeof count === 'number' && Number.isFinite(count) ? count : null
}

export interface PublicRepo {
  name: string
  line: string
  url: string
  stars: number
}

export function readRepos(raw: unknown): PublicRepo[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .filter(r => r.private !== true && r.archived !== true && r.fork !== true)
    .filter(
      r => typeof r.name === 'string' && typeof r.html_url === 'string' && String(r.html_url).startsWith('https://github.com/'),
    )
    .map(r => ({
      name: String(r.name),
      line: typeof r.description === 'string' ? r.description : '',
      url: String(r.html_url),
      stars: typeof r.stargazers_count === 'number' ? r.stargazers_count : 0,
    }))
    .sort((a, b) => (a.name === 'syntax' ? -1 : b.name === 'syntax' ? 1 : b.stars - a.stars))
}

export const useStars = () => useLive('stars', `/repos/${GITHUB_REPO}`, readStars)

export const usePulls = (page = 1) =>
  useLive<MergedPull[]>(
    `pulls.${page}`,
    `/repos/${GITHUB_REPO}/pulls?state=closed&base=next&sort=updated&direction=desc&per_page=100&page=${page}`,
    readPulls,
  )

export const useRepos = () => useLive('repos', `/orgs/${GITHUB_ORG}/repos?type=public&per_page=30`, readRepos)

export function formatStars(count: number): string {
  if (count < 1000) return String(count)
  return `${(count / 1000).toFixed(count < 10000 ? 1 : 0).replace(/\.0$/, '')}k`
}
