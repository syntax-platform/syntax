// syntax.json, the one manifest (spec 05 section 3.2, DECISIONS 3, 4 revised, 5 revised, 50).
// The same file sits in the project root and the package root. The host and the CLI both parse
// it with parseManifest, so an install and `syntax check` always agree.
import semver from 'semver'
import { z } from 'zod'
import { didYouMean, diagnostic, type Diagnostic } from './diagnostics.ts'
import { isExtensionId, type ExtensionId } from './ids.ts'

const extensionId = z.string().refine(isExtensionId, 'must look like "publisher.name"') as unknown as z.ZodType<ExtensionId>
const range = z.string().refine(value => semver.validRange(value) !== null, 'must be an npm semver range such as "^1.0.0"')
const relations = z.record(extensionId, range)

/** The schema. Its JSON Schema (z.toJSONSchema) is what editors autocomplete. */
export const manifestSchema = z.object({
  $schema: z.string().optional(),
  manifestVersion: z.literal(1),
  id: extensionId,
  name: z.string().trim().min(1),
  version: z.string().refine(value => semver.valid(value) !== null, 'must be a semver version such as "0.1.0"'),
  kind: z.enum(['course', 'tool']),
  syntax: range,
  description: z.string().trim().min(1),
  author: z.union([z.string().min(1), z.object({ name: z.string().min(1), url: z.string().optional() }).strict()]),
  icon: z.string().optional(),
  cover: z.string().optional(),
  language: z.string().optional(),
  license: z.string().optional(),
  homepage: z.string().optional(),
  repository: z.string().optional(),
  bugs: z.string().optional(),
  requires: relations.optional(),
  recommends: relations.optional(),
  breaks: relations.optional(),
  embeds: z.array(z.string()).optional(),
  custom: z.record(z.string(), z.unknown()).optional(),
}).strict()

export type SyntaxManifest = z.output<typeof manifestSchema>

const KNOWN_KEYS = Object.keys(manifestSchema.shape)

function describeInvalidValue(value: unknown): string {
  if (Array.isArray(value)) return 'array'
  if (value !== null && typeof value === 'object') return 'object'
  return String(value ?? '')
}

export type ManifestResult =
  | { ok: true; manifest: SyntaxManifest; diagnostics: Diagnostic[] }
  | { ok: false; diagnostics: Diagnostic[] }

/**
 * Parses syntax.json text or an already parsed value. Returns every problem at once, each with
 * a catalogued code, so an author or agent can fix them in one pass.
 */
export function parseManifest(input: string | unknown): ManifestResult {
  let raw: unknown = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input.replace(/^﻿/, ''))
    } catch (error) {
      return { ok: false, diagnostics: [diagnostic('MANIFEST_NOT_JSON', { problem: (error as Error).message })] }
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, diagnostics: [diagnostic('MANIFEST_FIELD_INVALID', { field: '(root)', problem: 'syntax.json must hold one JSON object.' })] }
  }
  const value = raw as Record<string, unknown>
  const found: Diagnostic[] = []

  for (const key of Object.keys(value)) {
    if (!KNOWN_KEYS.includes(key)) {
      found.push(diagnostic('MANIFEST_KEY_UNKNOWN', { key, suggestion: didYouMean(key, KNOWN_KEYS) }))
    }
  }
  if (value.manifestVersion !== 1) found.push(diagnostic('MANIFEST_VERSION_INVALID'))
  if (!isExtensionId(value.id)) found.push(diagnostic('MANIFEST_ID_INVALID', { id: describeInvalidValue(value.id) }))
  if (typeof value.name !== 'string' || !value.name.trim()) found.push(diagnostic('MANIFEST_NAME_EMPTY'))
  if (typeof value.version !== 'string' || !semver.valid(value.version)) found.push(diagnostic('MANIFEST_VERSION_NOT_SEMVER'))
  if (value.kind !== 'course' && value.kind !== 'tool') found.push(diagnostic('MANIFEST_KIND_INVALID'))
  if (typeof value.syntax !== 'string' || semver.validRange(value.syntax) === null) found.push(diagnostic('MANIFEST_SYNTAX_RANGE_INVALID'))
  if (typeof value.description !== 'string' || !value.description.trim()) found.push(diagnostic('MANIFEST_DESCRIPTION_EMPTY'))

  for (const field of ['requires', 'recommends', 'breaks'] as const) {
    const map = value[field]
    if (map === undefined) continue
    if (!map || typeof map !== 'object' || Array.isArray(map)) {
      found.push(diagnostic('MANIFEST_FIELD_INVALID', { field, problem: 'must be an object mapping extension ids to version ranges.' }))
      continue
    }
    for (const [key, rangeValue] of Object.entries(map)) {
      if (!isExtensionId(key) || typeof rangeValue !== 'string' || semver.validRange(rangeValue) === null) {
        found.push(diagnostic('MANIFEST_RELATION_INVALID', { field, key, value: describeInvalidValue(rangeValue) }))
      }
    }
  }
  const requires = value.requires && typeof value.requires === 'object' ? Object.keys(value.requires) : []
  const breaks = value.breaks && typeof value.breaks === 'object' ? Object.keys(value.breaks) : []
  for (const key of requires.filter(id => breaks.includes(id))) found.push(diagnostic('MANIFEST_RELATION_CONFLICT', { key }))

  // Zod supplies errors for the fields that do not have their own diagnostic.
  const parsed = manifestSchema.safeParse(value)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      if (issue.path.length === 0 && issue.code === 'unrecognized_keys') continue
      const field = issue.path[0]
      if (
        field === 'manifestVersion' || field === 'id' || field === 'name' || field === 'version' ||
        field === 'kind' || field === 'syntax' || field === 'description' ||
        field === 'requires' || field === 'recommends' || field === 'breaks'
      ) continue
      found.push(diagnostic('MANIFEST_FIELD_INVALID', { field: issue.path.join('.') || '(root)', problem: issue.message }))
    }
  }
  if (!parsed.success || found.some(d => d.severity === 'error')) return { ok: false, diagnostics: found }
  return { ok: true, manifest: parsed.data, diagnostics: found }
}

/** True when this Syntax API version satisfies the manifest's "syntax" range (prereleases included). */
export function supportsSyntaxVersion(manifest: Pick<SyntaxManifest, 'syntax'>, apiVersion: string): boolean {
  return semver.satisfies(apiVersion, manifest.syntax, { includePrerelease: true })
}

/** The package file name: "<id>-<version>.syntax". */
export function packageFileName(manifest: Pick<SyntaxManifest, 'id' | 'version'>): string {
  return `${manifest.id}-${manifest.version}.syntax`
}
