// Local persistence and debounced model-context sync when a person edits a word in a page while
// the AI is working. Adapted from excalidraw-mcp/src/edit-context.ts (MIT).
import type { McpAppBridge } from './mcpBridge'

const DEBOUNCE_MS = 900
const STORAGE_PREFIX = 'syntax.aiWindow.edits.v1:'

let debounceTimer: ReturnType<typeof setTimeout> | null = null

export type PageWordEdits = Record<string, string>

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
    const summary = `The author updated the wording on page ${pageNumber} (${pageId}) to: "${nextText}". Keep this edit when making further changes.`
    void app.updateModelContext({
      content: [{ type: 'text', text: summary }],
    }).catch(() => {})
  }, DEBOUNCE_MS)
}
