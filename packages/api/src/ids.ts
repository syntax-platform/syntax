// Identifiers. An extension id is "publisher.name" (DECISIONS 3). Everything an extension
// registers gets the id "<extension id>:<path>", or "syntax:<path>" for Syntax itself.

/** "publisher.name": two lowercase kebab segments, each 2 to 40 characters. */
export type ExtensionId = `${string}.${string}`

/** "<owner>:<path>", for example "example.chemistry:lesson/atoms" or "syntax:choice". */
export type Identifier = `${string}:${string}`

/** Who owns a registration: an extension, or Syntax itself. */
export type Owner = ExtensionId | 'syntax'

const SEGMENT = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*'

export const EXTENSION_ID_PATTERN = new RegExp(`^${SEGMENT}\\.${SEGMENT}$`)

/** Local paths authors write: "welcome", "lesson/atoms", "number-dial". */
export const ID_PATH_PATTERN = /^[a-z0-9][a-z0-9_./-]{0,127}$/

/** Publishers that only Syntax itself may use. */
export const RESERVED_PUBLISHERS = ['syntax'] as const

export function isExtensionId(value: unknown): value is ExtensionId {
  if (typeof value !== 'string' || !EXTENSION_ID_PATTERN.test(value)) return false
  return value.split('.').every(segment => segment.length >= 2 && segment.length <= 40)
}

export function isIdPath(value: unknown): value is string {
  return typeof value === 'string' && ID_PATH_PATTERN.test(value) && !value.includes('..') && !value.endsWith('/')
}

/** Joins an owner and a local path. Throws a plain-English error for a bad path. */
export function formatIdentifier(owner: Owner, path: string): Identifier {
  if (!isIdPath(path)) {
    throw new Error(
      `"${path}" is not a valid id. Use lowercase letters, digits, "-", "_", "." or "/", for example "lesson-2".`,
    )
  }
  return `${owner}:${path}`
}

/** Splits "owner:path". A bare path is qualified with the given default owner. */
export function parseIdentifier(value: string, defaultOwner?: Owner): { owner: Owner; path: string; id: Identifier } {
  const colon = value.indexOf(':')
  if (colon === -1) {
    if (!defaultOwner) throw new Error(`"${value}" has no owner. Write it as "<extension id>:${value}".`)
    return { owner: defaultOwner, path: value, id: formatIdentifier(defaultOwner, value) }
  }
  const owner = value.slice(0, colon)
  const path = value.slice(colon + 1)
  if (owner !== 'syntax' && !isExtensionId(owner)) {
    throw new Error(`"${owner}" in "${value}" is not an extension id. Extension ids look like "publisher.name".`)
  }
  return { owner: owner as Owner, path, id: formatIdentifier(owner as Owner, path) }
}
