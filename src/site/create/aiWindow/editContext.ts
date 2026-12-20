// Person edits from the chat card: saved through the host with the app-only `person_edit` tool, so they
// count as the person's (never the AI's run), appear live in Create, make the AI's next stale edit refuse,
// and survive `undo_run`. Also kept locally and told to the AI with `updateModelContext`
// (adapted from excalidraw-mcp, MIT).
import type { OpCall } from '@syntax-platform/course'
import type { McpAppBridge } from './mcpBridge'

const DEBOUNCE_MS = 900
const STORAGE_PREFIX = 'syntax.aiWindow.edits.v1:'

let debounceTimer: ReturnType<typeof setTimeout> | null = null

export type PageWordEdits = Record<string, string>

export interface SavePersonEditParams {
  courseId: string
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

/** Saves a person's edit through the host: the card has no network of its own. */
export async function savePersonEdit(app: McpAppBridge, { courseId, baseVersion, ops, summary }: SavePersonEditParams): Promise<SavePersonEditResult> {
  try {
    const result = await app.callServerTool({
      name: 'person_edit',
      arguments: { courseId, ops, ...(typeof baseVersion === 'number' ? { baseVersion } : {}), ...(summary ? { summary } : {}) },
    })
    const text = result.content?.find(part => part.type === 'text')?.text
    if (result.isError) return { ok: false, error: text ?? 'Could not save. Try again.' }
    const version = (result._meta?.syntax as { version?: unknown } | undefined)?.version
    return { ok: true, ...(typeof version === 'number' ? { version } : {}) }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not reach Syntax. Try again.' }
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
