// The drawing told to an AI. The JSON Schema says every part again wherever it may stand, 95 KB in all; this says each once,
// and is read from the same schema, so the two cannot come apart.
import { z } from 'zod'
import { drawingShape } from './schema.js'

type Json = { type?: string; const?: unknown; enum?: unknown[]; anyOf?: Json[]; oneOf?: Json[]; prefixItems?: Json[]; items?: Json; properties?: Record<string, Json>; required?: string[]; additionalProperties?: Json; description?: string; default?: unknown }

const PLACES = 'Place'
const ALL = new Set(['hold', 'name', 'color', 'when'])
const same = (a: Json, b: Json) => JSON.stringify({ ...a, description: '' }) === JSON.stringify({ ...b, description: '' })

/** "from: Place, to: Place, dashed?: true or false", each field explained where it is met first. */
export function drawingInWords(input: z.ZodType): string {
  const { properties: outside = {}, required: needed = [] } = z.toJSONSchema(input, { io: 'input', unrepresentable: 'any' }) as Json
  const picture = z.toJSONSchema(z.object(drawingShape), { io: 'input', unrepresentable: 'any' }) as Json
  const things = picture.properties!.draw!.items!
  const variants = (things.oneOf ?? things.anyOf)!
  const point = variants.find(one => one.properties?.type?.const === 'point')!
  const place = point.properties!.at!
  const amount = variants.find(one => one.properties?.type?.const === 'circle')!.properties!.r!
  const told = new Map<string, string>()
  const nameOf = (one: Json) => { const type = String(one.properties?.type?.const); return type[0]!.toUpperCase() + type.slice(1) }

  const kindOf = (field: Json): string => {
    if (field.const !== undefined) return JSON.stringify(field.const)
    if (field.enum) return field.enum.map(one => JSON.stringify(one)).join(' | ')
    if (same(field, place)) return PLACES
    if (same(field, amount)) return 'Amount'
    const known = variants.find(one => same(one, field))
    if (known) return nameOf(known)
    const either = field.anyOf ?? field.oneOf
    if (either) return either.length > 6 ? 'Thing' : either.map(kindOf).join(' | ')
    if (field.prefixItems) return `[${field.prefixItems.map(kindOf).join(', ')}]`
    if (field.type === 'array') return `[${kindOf(field.items ?? {})}, ...]`
    if (field.type === 'object') return field.properties ? `{ ${fieldsOf(field)} }` : `{ name: ${kindOf(field.additionalProperties ?? {})} }`
    return field.type === 'boolean' ? 'true | false' : field.type === 'integer' ? 'whole number' : field.type ?? 'any'
  }
  const fieldsOf = ({ properties = {}, required = [] }: Json) => Object.entries(properties).map(([name, field]) => {
    const says = field.description && field.description !== amount.description && field.description !== place.description && told.get(name) !== field.description ? field.description : ''
    if (says) told.set(name, says)
    // What nearly every part can take is spelled out once.
    else if (ALL.has(name) && told.has(name)) return `${name}${required.includes(name) ? '' : '?'}`
    return `${name}${required.includes(name) ? '' : '?'}: ${kindOf(field)}${says ? ` (${says})` : ''}`
  }).join(', ')

  const outer = (name: string, field: Json, must: boolean) => `${name}${must ? '' : '?'}: ${kindOf(field)}${field.description ? ` (${field.description})` : ''}`
  return [
    ...Object.entries(outside).map(([name, field]) => (name === 'picture' ? 'picture: { says, values?, draw }' : outer(name, field, needed.includes(name)))),
    '', 'In picture:',
    `says: string (${picture.properties!.says!.description})`,
    `values?: { name: number | formula | Range } (${picture.properties!.values!.description})`,
    `Range: { ${fieldsOf((picture.properties!.values!.additionalProperties!.anyOf)![0]!)} }`,
    `draw: [Thing, ...] (${picture.properties!.draw!.description})`,
    `Amount: ${amount.description}`, `Place: ${place.description}`,
    '', 'A Thing is one of these. A field is explained where it stands first and means the same everywhere:',
    ...variants.map(one => `${nameOf(one)}: { ${fieldsOf(one)} }${one.description ? ` ${one.description}` : ''}`),
  ].join('\n')
}
