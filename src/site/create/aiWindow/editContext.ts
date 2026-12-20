// Person edits from the chat card: saves directly to the course server via `POST /api/courses/:id/ops`
// using a person-only `spe_` edit token (Mismatch 4 / Row C) so edits count as `actor.kind = 'person'`,
// appear live in Create, force `stale_version` if the AI doesn't re-read, and survive `undo_run`.
// Also persists locally as a fallback and syncs `updateModelContext` (adapted from excalidraw-mcp, MIT).
import type { OpCall } from '@syntax-platform/course'
import type { McpAppBridge } from './mcpBridge'

const DEBOUNCE_MS = 900
const STORAGE_PREFIX = 'syntax.aiWindow.edits.v1:'

let debounceTimer: ReturnType<typeof setTimeout> | null = null

export type PageWordEdits = Record<string, string>

export interface SavePersonEditParams {
  opsUrl: string
  editToken: string
  baseVersion?: number | null
  ops: readonly OpCall[]
  summary?: string
}

export interface SavePersonEditResult {
  ok: boolean
  version?: number
  error?: string
}

export function loadWordEdits(courseId: string): PageWordEdits {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${courseId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as PageWordEdits) : {}
  } catch {
    return {}
  }
}

export function clearWordEdits(courseId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${courseId}`)
  } catch {
    // Ignore storage errors inside restricted sandboxes.
  }
}

/**
 * Persists a person's page edit directly to `POST /api/courses/:id/ops` with a person-only `spe_` token.
 * The server attributes it to `actor: { kind: 'person', id: userId }` (never to the AI's `runId`),
 * broadcasts live to Create, and keeps it intact if the AI's run is undone.
 */
export async function savePersonEditToServer({
  opsUrl,
  editToken,
  baseVersion,
  ops,
  summary,
}: SavePersonEditParams): Promise<SavePersonEditResult> {
  try {
    const res = await fetch(opsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editToken}`,
      },
      body: JSON.stringify({
        ops,
        ...(typeof baseVersion === 'number' ? { baseVersion } : {}),
        ...(summary ? { summary } : {}),
      }),
    })
    const body = (await res.json().catch(() => ({}))) as { version?: number; error?: string }
    if (!res.ok) {
      return { ok: false, error: body.error ?? `Save failed (${res.status}).` }
    }
    return { ok: true, version: body.version }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error while saving.' }
  }
}

/**
 * Saves the person's wording change locally and notifies the AI host via `updateModelContext`
 * after a short pause, without stopping or interrupting the AI's own run.
 */
export function recordWordEdit(
  app: McpAppBridge,
  courseId: string,
  pageId: string,
  pageNumber: number,
  nextText: string,
  allEdits: PageWordEdits,
): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${courseId}`, JSON.stringify(allEdits))
  } catch {
    // Ignore storage errors inside restricted sandboxes.
  }

  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    const summary = `The author updated the wording on page ${pageNumber} (${pageId}) to: "${nextText}". Re-read the outline before further edits so this change is kept.`
    void app.updateModelContext({
      content: [{ type: 'text', text: summary }],
    }).catch(() => {})
  }, DEBOUNCE_MS)
}
