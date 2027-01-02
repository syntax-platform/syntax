import { subjectNamed, SUBJECTS } from '@syntax-platform/course'
import type { CourseCoverHue } from '../../library/libraryModel'

/** Colour roles for a Planet, backed by Syntax cover hue tokens or custom mod colours. */
export interface PlanetColorRoles {
  /** Lit highlight tone (CSS colour or var(--sx-cov-*-*) token). */
  light: string
  /** Main body midtone (CSS colour or var(--sx-cov-*-*) token). */
  mid: string
  /** Shadow and outline tone (CSS colour or var(--sx-cov-*-*) token). */
  dark: string
  /** Rim light accent tone (CSS colour or var(--sx-cov-*-*) token). */
  rim: string
}

export type PlanetCategorySource = 'builtin' | 'mod' | 'generated'

export interface PlanetCategory {
  /** Canonical lowercase slug id (e.g. 'maths', 'coding'). */
  id: string
  /** Display name (e.g. 'Maths', 'Coding'). */
  name: string
  /** Two-letter uppercase initials drawn on the sphere (e.g. 'MA', 'CS'). */
  initials: string
  /** Course cover hue token family used for this category. */
  hue: CourseCoverHue
  /** Colour roles taken from --sx-cov-<hue>-* or overridden by a mod. */
  colors: PlanetColorRoles
  /** Origin of this category entry. */
  source: PlanetCategorySource
}

export interface PlanetCategoryInput {
  /** Optional explicit slug id; defaults to a normalized slug of `name`. */
  id?: string
  /** Display name of the category. */
  name: string
  /** Optional 1-2 character initials; defaults to initials derived from `name`. */
  initials?: string
  /** Optional cover hue token family; defaults to a deterministic hash of the id. */
  hue?: CourseCoverHue
  /** Optional colour role overrides (CSS colour strings or var(--sx-*) tokens). */
  colors?: Partial<PlanetColorRoles>
}

/** Chromatic cover hues available for built-in and generated categories. */
export const PLANET_HUES: readonly CourseCoverHue[] = [
  'blue',
  'violet',
  'amber',
  'rose',
  'green',
  'teal',
  'indigo',
  'emerald',
  'sky',
  'orange',
  'coral',
  'plum',
] as const

/** Build the four Planet colour roles from a Syntax cover hue token family. */
export function hueColorRoles(hue: CourseCoverHue): PlanetColorRoles {
  return {
    light: `var(--sx-cov-${hue}-bg)`,
    mid: `var(--sx-cov-${hue}-md)`,
    dark: `var(--sx-cov-${hue}-ln)`,
    rim: `var(--sx-cov-${hue}-ln)`,
  }
}

/** Normalize a category id or subject name into a canonical lookup key. */
export function normalizeCategoryKey(idOrName: string): string {
  const stripped = idOrName.trim().replace(/^subject:/i, '').trim()
  return subjectNamed(stripped) ?? stripped
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Deterministic 32-bit FNV-1a hash for mapping unknown categories to stable hues and seeds. */
export function hashCategoryKey(key: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Derive two-letter uppercase initials from a category name:
 * - Multi-word names use the first letters of the first two words ("Computer Science" -> "CS").
 * - Single-word names use the first two letters ("Astronomy" -> "AS").
 */
export function deriveCategoryInitials(name: string): string {
  const words = name
    .trim()
    .replace(/^subject:/i, '')
    .split(/[\s/_-]+/)
    .map(part => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean)

  if (words.length >= 2) {
    return `${words[0]![0]!}${words[1]![0]!}`.toUpperCase()
  }
  if (words.length === 1) {
    const word = words[0]!
    return word.slice(0, 2).toUpperCase()
  }
  return 'GE'
}

function makeBuiltin(
  id: string,
  name: string,
  initials: string,
  hue: CourseCoverHue,
): PlanetCategory {
  return Object.freeze({
    id,
    name,
    initials,
    hue,
    colors: Object.freeze(hueColorRoles(hue)),
    source: 'builtin' as const,
  })
}

/** Built-in categories matching the subjects across Syntax courses and stats. */
export const BUILTIN_CATEGORIES: readonly PlanetCategory[] = Object.freeze([
  makeBuiltin('maths', SUBJECTS.maths.name, 'MA', 'blue'),
  makeBuiltin('coding', SUBJECTS.coding.name, 'CS', 'violet'),
  makeBuiltin('logic', 'Logic', 'LO', 'rose'),
  makeBuiltin('data', 'Data', 'DA', 'amber'),
  makeBuiltin('physics', 'Physics', 'PH', 'sky'),
  makeBuiltin('science', 'Science', 'SC', 'teal'),
  makeBuiltin('design', 'Design', 'DE', 'coral'),
  makeBuiltin('systems', 'Systems', 'SY', 'plum'),
  makeBuiltin('general', 'General', 'GE', 'neutral'),
])

const builtinById = new Map<string, PlanetCategory>(
  BUILTIN_CATEGORIES.map(cat => [cat.id, cat]),
)

const modCategories = new Map<string, PlanetCategory>()
const listeners = new Set<() => void>()
let registryVersion = 0

function notify(): void {
  registryVersion += 1
  for (const listener of listeners) {
    listener()
  }
}

/** Subscribe to category registry updates (compatible with useSyncExternalStore). */
export function subscribeCategories(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Monotonic version counter for React subscriptions. */
export function getCategoriesVersion(): number {
  return registryVersion
}

/**
 * Register a new category or restyle an existing built-in category.
 * Intended for mods and course packs. Returns an unregister callback.
 */
export function registerCategory(input: PlanetCategoryInput): () => void {
  const displayName = input.name.trim() || 'General'
  const id = normalizeCategoryKey(input.id ?? displayName) || 'general'
  const existingBuiltin = builtinById.get(id)
  const hue: CourseCoverHue =
    input.hue ??
    existingBuiltin?.hue ??
    PLANET_HUES[hashCategoryKey(id) % PLANET_HUES.length]!

  const baseColors = hueColorRoles(hue)
  const colors: PlanetColorRoles = Object.freeze({
    light: input.colors?.light ?? baseColors.light,
    mid: input.colors?.mid ?? baseColors.mid,
    dark: input.colors?.dark ?? baseColors.dark,
    rim: input.colors?.rim ?? baseColors.rim,
  })

  const rawInitials = input.initials?.trim()
  const initials = rawInitials
    ? rawInitials.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || deriveCategoryInitials(displayName)
    : existingBuiltin?.initials ?? deriveCategoryInitials(displayName)

  const entry: PlanetCategory = Object.freeze({
    id,
    name: displayName,
    initials,
    hue,
    colors,
    source: 'mod',
  })

  modCategories.set(id, entry)
  notify()

  return () => {
    if (modCategories.get(id) === entry) {
      modCategories.delete(id)
      notify()
    }
  }
}

/** Remove a mod-registered category (restoring any built-in with the same id). */
export function unregisterCategory(idOrName: string): void {
  const id = normalizeCategoryKey(idOrName)
  if (modCategories.delete(id)) {
    notify()
  }
}

/** Clear all mod-registered categories (primarily for tests and mod resets). */
export function resetModCategories(): void {
  if (modCategories.size > 0) {
    modCategories.clear()
    notify()
  }
}

/**
 * Resolve any category id or subject name to a PlanetCategory.
 * Checks mod registrations first, then built-in categories, and otherwise
 * generates a stable category with a hashed hue and two-letter initials.
 */
export function resolveCategory(idOrName: string): PlanetCategory {
  const raw = idOrName.trim().replace(/^subject:/i, '').trim()
  const id = normalizeCategoryKey(raw)

  if (!id) {
    return modCategories.get('general') ?? builtinById.get('general')!
  }

  const fromMod = modCategories.get(id)
  if (fromMod) return fromMod

  const fromBuiltin = builtinById.get(id)
  if (fromBuiltin) return fromBuiltin

  const hash = hashCategoryKey(id)
  const hue = PLANET_HUES[hash % PLANET_HUES.length]!
  const name = raw
    .split(/\s+/)
    .map(w => (w.length > 0 ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(' ')

  return Object.freeze({
    id,
    name,
    initials: deriveCategoryInitials(raw),
    hue,
    colors: Object.freeze(hueColorRoles(hue)),
    source: 'generated' as const,
  })
}

/** List all active registered categories (built-ins with mod overrides, plus mod additions). */
export function listCategories(): readonly PlanetCategory[] {
  const result: PlanetCategory[] = []
  const seen = new Set<string>()
  for (const builtin of BUILTIN_CATEGORIES) {
    result.push(modCategories.get(builtin.id) ?? builtin)
    seen.add(builtin.id)
  }
  for (const [id, entry] of modCategories) {
    if (!seen.has(id)) {
      result.push(entry)
    }
  }
  return result
}
