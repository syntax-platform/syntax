import { eq } from 'drizzle-orm'
import { db } from './db/index.ts'
import * as t from './db/schema.ts'
import { env } from './env.ts'
import { type CustomFont, type FontFormat, type FontScope, type FontStyle } from '../shared/fonts.ts'

/**
 * Font libraries (shared/fonts.ts). Small and read on every frame write, so
 * the whole table is mirrored in memory at boot and kept current by the
 * writes below; the database is written through before the mirror changes.
 */

type FontRow = typeof t.fonts.$inferSelect

const rows = new Map<string, FontRow>()

export async function hydrateFonts(): Promise<void> {
  const all = await db.select().from(t.fonts)
  rows.clear()
  for (const row of all) rows.set(row.id, row)
}

function toFont(row: FontRow): CustomFont {
  return {
    id: row.id,
    family: row.family,
    weight: row.weight,
    style: row.style as FontStyle,
    format: row.format as FontFormat,
    url: `${env.BETTER_AUTH_URL}/a/${row.assetId}.${row.ext}`,
    fileName: row.fileName,
    size: row.size,
    createdAt: row.createdAt,
  }
}

function inScope(row: FontRow, scope: FontScope, userId: string): boolean {
  return 'workspaceId' in scope ? row.workspaceId === scope.workspaceId : !row.workspaceId && row.ownerId === userId
}

function listFonts(scope: FontScope, userId: string): CustomFont[] {
  return [...rows.values()]
    .filter((row) => inScope(row, scope, userId))
    .sort((a, b) => a.family.localeCompare(b.family) || a.weight.localeCompare(b.weight) || a.createdAt - b.createdAt)
    .map(toFont)
}

/** The library a canvas designs with: its workspace's, or its owner's own. */
export function fontsForCanvas(canvas: { workspaceId?: string | null; ownerId?: string | null }): CustomFont[] {
  if (canvas.workspaceId) return listFonts({ workspaceId: canvas.workspaceId }, '')
  return canvas.ownerId ? listFonts({ personal: true }, canvas.ownerId) : []
}

/** Drop a deleted workspace's library rows (its assets stay, like any asset). */
export async function dropWorkspaceFonts(workspaceId: string): Promise<void> {
  await db.delete(t.fonts).where(eq(t.fonts.workspaceId, workspaceId))
  for (const [id, row] of rows) if (row.workspaceId === workspaceId) rows.delete(id)
}
