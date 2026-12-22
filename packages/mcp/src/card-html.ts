import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const DEFAULT_APP_HTML_PATH = fileURLToPath(new URL('../../../dist/mcp-app/course-window-1.html', import.meta.url))
const FALLBACK_HTML = '<!doctype html><html><body><p>Syntax Course Window bundle is not built yet.</p></body></html>'

export interface CardHtmlOptions {
  /** Inline HTML override (primarily for tests). */
  appHtmlText?: string
  /** Local file path to `course-window-1.html`. */
  appHtmlPath?: string
  /** Remote URL serving `course-window-1.html` (e.g. from Cloudflare Pages). */
  appHtmlUrl?: string
  fetchImpl?: typeof fetch
}

/**
 * Loads the MCP App Course Window HTML (`ui://syntax/course-window-1.html`)
 * from an explicit override, local file path, or remote asset URL.
 */
export function createCardHtmlLoader(options: CardHtmlOptions = {}) {
  const fetchImpl = options.fetchImpl ?? fetch
  const configuredPath =
    options.appHtmlPath ??
    process.env.SYNTAX_MCP_APP_PATH ??
    (process.env.SYNTAX_MCP_APP_DIR ? path.join(process.env.SYNTAX_MCP_APP_DIR, 'course-window-1.html') : undefined)
  const configuredUrl = options.appHtmlUrl ?? process.env.SYNTAX_MCP_APP_URL
  let cachedRemote: string | null = null

  return async function loadCardHtml(): Promise<string> {
    if (options.appHtmlText !== undefined) return options.appHtmlText

    const candidatePath = configuredPath ?? DEFAULT_APP_HTML_PATH
    try {
      return await readFile(candidatePath, 'utf8')
    } catch {
      // Fall through to remote URL or placeholder if local bundle is absent.
    }

    if (configuredUrl) {
      if (cachedRemote !== null) return cachedRemote
      try {
        const res = await fetchImpl(configuredUrl)
        if (res.ok) {
          cachedRemote = await res.text()
          return cachedRemote
        }
      } catch {
        // Fall through to placeholder.
      }
    }

    return FALLBACK_HTML
  }
}
