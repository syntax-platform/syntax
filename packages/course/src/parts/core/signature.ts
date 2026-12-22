/** A server may hand an object back with its fields in another order. That is not an edit. */
function ordered(_: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
}

export const inOrder = (value: unknown): string => JSON.stringify(value ?? null, ordered)

/** A short name for a piece of text that changes when the text does. */
export function shortHash(text: string): string {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(36)
}
