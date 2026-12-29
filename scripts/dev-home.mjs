// Dev's home: which builds hold one, and, on this computer, the folder and port each checkout gets.
//
// The worktree rule, the port offset and the lock are adapted from T3 Code (packages/shared/src/devHome.ts,
// scripts/dev-runner.ts and scripts/lib/dev-runner-lock.ts at f15c6d26), MIT License, Copyright (c) 2026 T3 Tools Inc.
// (THIRD-PARTY-NOTICES.md). Theirs is written with Effect; this is the same logic in plain Node.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'

/**
 * Whether a build holds Dev's own account and data. The channel decides: Beta and the public site never do, Dev does.
 * A build given no channel is a person's own, made to look at on their network, so it does too; on a build service
 * (CI) it does not, so a site can never get one by forgetting to say which it is. Even then the page asks its address
 * before using it (devHomeScript.ts), so such a build on a public address behaves as the public site.
 */
export function holdsDevHome(env) {
  const channel = (env.VITE_SYNTAX_CHANNEL ?? '').trim().toLowerCase()
  if (channel === 'dev' || channel === 'local') return true
  if (channel !== '') return false
  return !env.CI
}

// Match worktrees/<name>; bare repos and GIT_COMMON_DIR need not use a directory named .git.
const pointsAtLinkedWorktree = gitFileContents => {
  const gitdir = gitFileContents
    .split(/\r?\n/)
    .map(line => line.trim())
    .find(line => line.startsWith('gitdir:'))
    ?.slice('gitdir:'.length)
    .trim()
  if (!gitdir) return false
  const segments = path.normalize(gitdir.replaceAll('\\', '/')).split(/[/\\]/).filter(segment => segment.length > 0)
  return segments.length >= 3 && segments.at(-2) === 'worktrees'
}

/** The linked worktree `cwd` is in, or undefined in the main checkout. */
export function resolveGitWorktreePath(cwd) {
  let directory = path.resolve(cwd)
  for (;;) {
    const gitPath = path.join(directory, '.git')
    if (existsSync(gitPath)) {
      if (!statSync(gitPath).isFile()) return undefined
      return pointsAtLinkedWorktree(readFileSync(gitPath, 'utf8')) ? directory : undefined
    }
    const parent = path.dirname(directory)
    if (parent === directory) return undefined
    directory = parent
  }
}

/** The checkout's own folder for what Dev keeps on disk. Git ignores it. */
export function devOrigin({ address, port }) {
  const host = !address || address === '::' || address === '0.0.0.0' ? 'localhost' : address
  return `http://${host.includes(':') ? `[${host}]` : host}:${port}`
}

export const devHomeDir = root => path.join(root, '.syntax-dev')

const BASE_WEB_PORT = 5189
// Worktrees start well above the ports people give their own links (5189 to 5214).
const WORKTREE_BASE_PORT = 6189
const MAX_HASH_OFFSET = 3000
// Browsers block these ports before networking even when curl accepts them.
// https://fetch.spec.whatwg.org/#port-blocking
const FETCH_BAD_PORTS = new Set([6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080])
const PROBE_HOSTS = ['0.0.0.0', '127.0.0.1', '::1']

/** The port a checkout starts from: the known one for the main checkout, its own for each worktree, always the same. */
export function firstPort(worktreePath) {
  if (worktreePath === undefined) return BASE_WEB_PORT
  return WORKTREE_BASE_PORT + (createHash('sha256').update(worktreePath).digest().readUInt32BE(0) % MAX_HASH_OFFSET)
}

const canListen = (port, host) =>
  new Promise(resolve => {
    const probe = createServer()
    probe.once('error', error => resolve(error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT'))
    probe.listen({ port, host, exclusive: true }, () => probe.close(() => resolve(true)))
  })

/** That port, or the next one nobody is using. */
export async function findDevPort(worktreePath, available = canListen) {
  for (let port = firstPort(worktreePath); port < 65535; port += 1) {
    if (FETCH_BAD_PORTS.has(port)) continue
    let free = true
    for (const host of PROBE_HOSTS) free &&= await available(port, host)
    if (free) return port
  }
  throw new Error('No port is free for Dev.')
}

/**
 * One Dev per folder of saved server data: two would spoil it. The computer lets the lock go when Dev ends, however it
 * ends. Returns who has it, or null once it is ours.
 */
export async function lockDevHome(stateDir, owner) {
  const { DatabaseSync } = await import('node:sqlite')
  mkdirSync(stateDir, { recursive: true })
  const ownerPath = path.join(stateDir, 'dev-owner.txt')
  const db = new DatabaseSync(path.join(stateDir, 'dev-lock.sqlite'))
  try {
    db.exec('BEGIN EXCLUSIVE;')
  } catch (cause) {
    db.close()
    if (cause?.errcode === 5 || cause?.code === 'SQLITE_BUSY') return existsSync(ownerPath) ? readFileSync(ownerPath, 'utf8').trim() : 'another Dev'
    throw cause
  }
  writeFileSync(ownerPath, owner)
  held.push(db)
  return null
}
/** Kept open on purpose: closing one lets its lock go. */
const held = []
