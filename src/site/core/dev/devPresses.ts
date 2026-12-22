// Presses for States, on a Dev page only: a pop-up has no address, so a state that shows
// one opens its screen and then presses through to it, as a person would. Loaded only when VITE_SYNTAX_DEV_HOME is '1'.
import { logInfo, logWarn } from '../log'
import { notify } from '../../notice/notify'

const DEV_PRESSES_KEY = 'syntax.dev.open-presses.v1'

/**
 * One press. A word on its own is a `data-testid`; anything else is a CSS selector, and the first match is pressed.
 */
export type DevPress = string

/** How long a press waits for its button to appear, and the pause after it so the screen settles as it would. */
const FIND_MS = 8000
const SETTLE_MS = 450

/** Keeps the presses for the page the state is about to load. */
export function keepDevPresses(presses: readonly DevPress[] | undefined): void {
  try {
    if (presses?.length) sessionStorage.setItem(DEV_PRESSES_KEY, JSON.stringify(presses))
    else sessionStorage.removeItem(DEV_PRESSES_KEY)
  } catch {
    // Not kept: the state opens its screen without them.
  }
}

/** Presses what the last state asked for, once. Resolves true when every press found its button. */
export async function runDevPresses(): Promise<boolean> {
  let presses: DevPress[] = []
  try {
    presses = JSON.parse(sessionStorage.getItem(DEV_PRESSES_KEY) ?? '[]') as DevPress[]
    sessionStorage.removeItem(DEV_PRESSES_KEY)
  } catch {
    return false
  }
  if (!Array.isArray(presses) || presses.length === 0) return true
  if (!(await find('[data-testid="site-menu-trigger"], [data-testid="create-app"]'))) return missing('the page')
  for (const press of presses) {
    const selector = selectorOf(press)
    if (!(await find(selector))) return missing(press)
    // A list that has just been read draws again, so the press goes to what is there after a breath.
    await wait(150)
    const target = document.querySelector<HTMLElement>(selector)
    if (!target) return missing(press)
    target.click()
    await wait(SETTLE_MS)
  }
  logInfo('dev', 'dev.presses_done', 'States pressed through to its pop-up.', { presses: presses.length })
  return true
}

function selectorOf(press: DevPress): string {
  return /^[\w-]+$/.test(press) ? `[data-testid="${press}"]` : press
}

async function find(selector: string): Promise<HTMLElement | null> {
  const until = Date.now() + FIND_MS
  while (Date.now() < until) {
    const found = document.querySelector<HTMLElement>(selector)
    if (found) return found
    await wait(100)
  }
  return null
}

function missing(what: string): false {
  logWarn('dev', 'dev.press_missing', `States could not find ${what} to press.`, { what })
  notify('States could not open this pop-up. Open it by hand, or try the state again.', { tone: 'error', source: 'dev' })
  return false
}

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))
