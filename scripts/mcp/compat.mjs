// Beta's callers and Stable's servers are of different ages, and the other way round. This checks that everything
// a caller built from the older code may send is still accepted, and that it still understands every answer.
// prove.mjs then proves today's MCP against the older server by using it.
//   node scripts/mcp/compat.mjs <older checkout> <newer checkout>     (packages/course installed in both)
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** Why a value that fits `narrow` might not fit `wide`, both JSON Schemas. `strict` also counts a field `wide` does not know. */
export function misfits(narrow, wide, strict, at = '') {
  const seen = new Set()
  const look = (n, w, at, roots) => {
    const follow = (schema, root) => {
      while (schema?.$ref) schema = schema.$ref === '#' ? root : root.$defs[schema.$ref.split('/').pop()]
      return schema ?? {}
    }
    n = follow(n, roots.n)
    w = follow(w, roots.w)
    const { description: _, ...asks } = w
    if (!Object.keys(asks).length) return []
    const pair = `${JSON.stringify(n)}|${JSON.stringify(w)}`
    if (seen.has(pair)) return []
    seen.add(pair)
    const choices = schema => schema.anyOf ?? schema.oneOf ?? (Array.isArray(schema.type) ? schema.type.map(type => ({ ...schema, type })) : null)
    if (choices(n)) return choices(n).flatMap(one => look(one, w, at, roots))
    if (choices(w)) {
      const tries = choices(w).map(one => look(n, one, at, roots))
      return tries.some(found => !found.length) ? [] : [`${at}: none of the forms it may take is accepted`]
    }
    const values = schema => schema.enum ?? ('const' in schema ? [schema.const] : null)
    if (values(w)) {
      const lost = values(n)?.filter(value => !values(w).includes(value))
      return !lost ? [`${at}: only ${values(w).join(', ')} now`] : lost.length ? [`${at}: ${lost.join(', ')} is not known`] : []
    }
    const found = []
    if (w.type && n.type !== w.type && !(n.type === 'integer' && w.type === 'number')) return [`${at}: was ${n.type ?? 'anything'}, now ${w.type}`]
    for (const limit of ['maxLength', 'maximum', 'maxItems']) if (w[limit] !== undefined && !(n[limit] <= w[limit])) found.push(`${at}: ${limit} ${w[limit]} is tighter`)
    for (const limit of ['minLength', 'minimum', 'minItems']) if (w[limit] !== undefined && !(n[limit] >= w[limit])) found.push(`${at}: ${limit} ${w[limit]} is tighter`)
    if (w.pattern && w.pattern !== n.pattern) found.push(`${at}: must match ${w.pattern} now`)
    for (const name of w.required ?? []) if (!n.required?.includes(name)) found.push(`${at}.${name}: needed, and may be missing`)
    for (const [name, schema] of Object.entries(n.properties ?? {})) {
      if (w.properties?.[name]) found.push(...look(schema, w.properties[name], `${at}.${name}`, roots))
      else if (strict || w.additionalProperties === false) found.push(`${at}.${name}: not known`)
    }
    if (n.items && w.items) found.push(...look(n.items, w.items, `${at}[]`, roots))
    return found
  }
  return look(narrow, wide, at, { n: narrow, w: wide })
}

const load = async folder => {
  const course = path.join(path.resolve(folder), 'packages/course')
  if (!existsSync(path.join(course, 'dist'))) throw new Error(`${course} is not built. Run npm ci there.`)
  const at = file => pathToFileURL(path.join(course, file)).href
  return { ...await import(at('dist/actions.js')), ...await import(at('dist/ops.js')), z: (await import(pathToFileURL(createRequire(path.join(course, 'package.json')).resolve('zod')).href)).z }
}

/** Answers that only an AI reads, as words, so what a field is called may change. */
const ONLY_READ = new Set(['list_lesson_types', 'read_lesson_types'])
/** Where each word of a path is, whatever it is called. */
const shapeOf = path => path.replace(/:\w+/g, ':')
/** One field of an answer that no older caller trips over: sent only to one whose input says that it knows it, or read
 *  by the AI in the words of the answer (`asSaved`, for a page its card cannot play), or a setting that only the website
 *  asks for, and an older website drops when it reads its settings (`normalizePrefs`). */
const FIELD_APART = {
  read_course: 'level', read_lesson: 'asSaved',
  read_progress: 'preferences.prefs.questionSide', sync_progress: 'preferences.prefs.questionSide',
}

const without = (schema, path) => {
  const names = path.split('.'), last = names.pop()
  delete names.reduce((at, name) => at?.properties?.[name], schema)?.properties?.[last]
}

export function problemsBetween(older, newer) {
  const shape = (from, name, io) => from.z.toJSONSchema(from.ACTIONS[name][io === 'input' ? 'input' : 'answer'], { io, unrepresentable: 'any' })
  const problems = []
  for (const name of Object.keys(older.ACTIONS)) {
    const today = newer.asCalledToday?.(name).name ?? name
    const [was, is] = [older.ACTIONS[name], newer.ACTIONS[today]]
    if (!is) { problems.push(`${name}: gone`); continue }
    if (was.method !== is.method || shapeOf(was.path) !== shapeOf(is.path)) problems.push(`${name}: was ${was.method} ${was.path}, is ${is.method} ${is.path}`)
    if (ONLY_READ.has(today)) continue
    problems.push(...misfits(shape(older, name, 'input'), shape(newer, name, 'input'), true, `${name} takes`))
    const answer = shape(newer, name, 'output')
    if (FIELD_APART[name]) without(answer, FIELD_APART[name])
    problems.push(...misfits(answer, shape(older, name, 'output'), false, `${name} answers`))
  }
  const edits = new Set(newer.listOps().map(edit => edit.op))
  for (const { op } of older.listOps()) if (!edits.has(op)) problems.push(`edit ${op}: gone`)
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [older, newer] = await Promise.all(process.argv.slice(2, 4).map(load))
  const contracts = [older.CONTRACT ?? 1, newer.CONTRACT ?? 1]
  const problems = problemsBetween(older, newer)
  if (contracts[0] !== contracts[1]) {
    console.log(`The contract goes from ${contracts.join(' to ')}, so the MCP has to speak both. What changed:\n${problems.join('\n')}`)
  } else if (problems.length) {
    console.error(`These break callers of the older code. Keep accepting what was accepted, or raise CONTRACT in packages/course/src/actions.ts:\n${problems.join('\n')}`)
    process.exit(1)
  } else {
    console.log(`Contract ${contracts[1]}: all ${Object.keys(older.ACTIONS).length} older actions still work.`)
  }
}
