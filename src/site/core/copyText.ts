import { logWarn } from './log'

export type CopyResult = 'copied' | 'failed'

/**
 * Puts text on the clipboard and says whether it really got there.
 *
 * Browsers offer the Clipboard API only on https and localhost, so on a plain
 * http address (every preview) it is missing. There the text goes through a
 * hidden text box and the browser's copy command, which still works during a
 * click. Call it straight from the click handler, before any other await, or
 * the browser may no longer treat it as part of the click.
 */
export async function copyText(text: string, area: string): Promise<CopyResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 'failed'

  let clipboardError: string | null = null
  if (window.isSecureContext && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return 'copied'
    } catch (err) {
      clipboardError = err instanceof Error ? err.message : String(err)
    }
  }

  if (copyThroughTextBox(text)) return 'copied'

  logWarn(area, 'copy.failed', 'The browser did not let the text be copied.', {
    secureContext: window.isSecureContext,
    clipboardApi: typeof navigator.clipboard?.writeText === 'function',
    ...(clipboardError ? { clipboardError } : {}),
    length: text.length,
  })
  return 'failed'
}

function copyThroughTextBox(text: string): boolean {
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const box = document.createElement('textarea')
  box.value = text
  box.setAttribute('readonly', '')
  box.setAttribute('aria-hidden', 'true')
  box.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;'
  document.body.appendChild(box)
  box.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  box.remove()
  previousFocus?.focus({ preventScroll: true })
  return copied
}
