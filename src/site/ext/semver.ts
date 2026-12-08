export interface Semver {
  major: number
  minor: number
  patch: number
  prerelease: readonly string[]
}

export interface RequirementSpec {
  id: string
  thing?: string
  range?: string
}

const SEMVER_RE = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/
const FULL_SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

export function parseSemver(input: string): Semver | null {
  const m = FULL_SEMVER_RE.exec(input.trim())
  if (!m) return null
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : [],
  }
}

function comparePrerelease(a: readonly string[], b: readonly string[]): -1 | 0 | 1 {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i += 1) {
    const partA = a[i]
    const partB = b[i]
    if (partA === undefined) return -1
    if (partB === undefined) return 1
    if (partA === partB) continue
    const numA = /^\d+$/.test(partA)
    const numB = /^\d+$/.test(partB)
    if (numA && numB) return Number(partA) < Number(partB) ? -1 : 1
    if (numA !== numB) return numA ? -1 : 1
    return partA < partB ? -1 : 1
  }
  return 0
}

export function compareSemver(a: Semver, b: Semver): -1 | 0 | 1 {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1
  return comparePrerelease(a.prerelease, b.prerelease)
}

function makeSemver(major: number, minor: number, patch: number, prerelease: readonly string[] = []): Semver {
  return { major, minor, patch, prerelease }
}

function parsePartial(raw: string): { major: number; minor?: number; patch?: number; prerelease: readonly string[] } | null {
  const m = SEMVER_RE.exec(raw.trim())
  if (!m) return null
  return {
    major: Number(m[1]),
    minor: m[2] !== undefined ? Number(m[2]) : undefined,
    patch: m[3] !== undefined ? Number(m[3]) : undefined,
    prerelease: m[4] ? m[4].split('.') : [],
  }
}

function matchesToken(v: Semver, token: string): boolean {
  const t = token.trim()
  if (!t || t === '*' || t === 'x' || t === 'X') return v.prerelease.length === 0

  if (/^(\d+)\.[xX*](\.[xX*])?$/.test(t)) {
    const major = Number(t.split('.')[0])
    return v.major === major && v.prerelease.length === 0
  }
  if (/^(\d+)\.(\d+)\.[xX*]$/.test(t)) {
    const [maj, min] = t.split('.')
    return v.major === Number(maj) && v.minor === Number(min) && v.prerelease.length === 0
  }

  if (t.startsWith('^')) {
    const p = parsePartial(t.slice(1))
    if (!p) return false
    const min = makeSemver(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
    if (compareSemver(v, min) < 0) return false
    let upper: Semver
    if (p.major > 0) {
      upper = makeSemver(p.major + 1, 0, 0)
    } else if (p.minor === undefined) {
      upper = makeSemver(1, 0, 0)
    } else if (p.minor > 0) {
      upper = makeSemver(0, p.minor + 1, 0)
    } else if (p.patch === undefined) {
      upper = makeSemver(0, 1, 0)
    } else {
      upper = makeSemver(0, 0, p.patch + 1)
    }
    if (v.prerelease.length > 0 && !(v.major === min.major && v.minor === min.minor && v.patch === min.patch && min.prerelease.length > 0)) {
      return false
    }
    return compareSemver(v, upper) < 0
  }

  if (t.startsWith('~')) {
    const p = parsePartial(t.slice(1))
    if (!p) return false
    const min = makeSemver(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
    if (compareSemver(v, min) < 0) return false
    const upper = p.minor === undefined ? makeSemver(p.major + 1, 0, 0) : makeSemver(p.major, p.minor + 1, 0)
    if (v.prerelease.length > 0 && !(v.major === min.major && v.minor === min.minor && v.patch === min.patch && min.prerelease.length > 0)) {
      return false
    }
    return compareSemver(v, upper) < 0
  }

  const cmpMatch = /^(>=|<=|>|<|=)(.+)$/.exec(t)
  if (cmpMatch) {
    const op = cmpMatch[1]!
    const p = parsePartial(cmpMatch[2]!)
    if (!p) return false
    const target = makeSemver(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
    const cmp = compareSemver(v, target)
    if (op === '>=') return cmp >= 0
    if (op === '<=') return cmp <= 0
    if (op === '>') return cmp > 0
    if (op === '<') return cmp < 0
    return cmp === 0
  }

  const exact = parsePartial(t)
  if (!exact) return false
  if (exact.minor === undefined) {
    return v.major === exact.major && v.prerelease.length === 0
  }
  if (exact.patch === undefined) {
    return v.major === exact.major && v.minor === exact.minor && v.prerelease.length === 0
  }
  return compareSemver(v, makeSemver(exact.major, exact.minor, exact.patch, exact.prerelease)) === 0
}

export function satisfiesRange(version: string, range: string): boolean {
  const parsed = parseSemver(version)
  if (!parsed) return false
  const trimmed = range.trim()
  if (!trimmed) return false

  const orClauses = trimmed.split('||')
  return orClauses.some(clause => {
    const tokens = clause.trim().split(/\s+/).filter(Boolean)
    if (tokens.length === 0) return false
    return tokens.every(tok => matchesToken(parsed, tok))
  })
}

const EXT_ID_RE = /^[a-z0-9][a-z0-9._-]*$/i
const THING_RE = /^[a-z0-9][a-z0-9._-]*$/i

export function parseRequirementSpec(spec: string): RequirementSpec | null {
  const trimmed = spec.trim()
  if (!trimmed) return null

  const atIndex = trimmed.indexOf('@')
  const head = atIndex >= 0 ? trimmed.slice(0, atIndex) : trimmed
  const range = atIndex >= 0 ? trimmed.slice(atIndex + 1).trim() : undefined
  if (atIndex >= 0 && !range) return null

  const slashIndex = head.indexOf('/')
  if (slashIndex >= 0) {
    const id = head.slice(0, slashIndex)
    const thing = head.slice(slashIndex + 1)
    if (!EXT_ID_RE.test(id) || !THING_RE.test(thing)) return null
    return { id, thing, ...(range ? { range } : {}) }
  }

  if (!EXT_ID_RE.test(head)) return null
  return { id: head, ...(range ? { range } : {}) }
}
