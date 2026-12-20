// Presses for States, on a Dev page only (plan/blueprints/dev-home.md): a pop-up has no address, so a state that shows
// one opens its screen and then presses through to it, as a person would. Loaded only when VITE_SYNTAX_DEV_HOME is '1'.
import { openCreate } from '../../create/createSheetState'
import { logInfo, logWarn } from '../log'
import { notify } from '../../notice/notify'

export const DEV_PRESSES_KEY = 'syntax.dev.open-presses.v1'

/**
 * One press. `@create` opens Create the way its button does (a phone has no button, and the menu's row does the same).
 * A word on its own is a `data-testid`; anything else is a CSS selector, and the first match is pressed.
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
  // The frame is up before Create can open over it, or moving to the page would close it again.
  if (!(await find('[data-testid="site-menu"], [data-testid="create-app"]'))) return missing('the page')
  for (const press of presses) {
    if (press === '@create') {
      if (!(await openCreateAndWait())) return missing('Create')
    } else {
      const selector = selectorOf(press)
      if (!(await find(selector))) return missing(press)
      // A list that has just been read draws again, so the press goes to what is there after a breath.
      await wait(150)
      const target = document.querySelector<HTMLElement>(selector)
      if (!target) return missing(press)
      target.click()
    }
    await wait(SETTLE_MS)
  }
  logInfo('dev', 'dev.presses_done', 'States pressed through to its pop-up.', { presses: presses.length })
  return true
}

/** Opens Create and waits for it. The page can still be settling, and settling closes Create, so it tries again. */
async function openCreateAndWait(): Promise<boolean> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    openCreate('states')
    const until = Date.now() + 1500
    while (Date.now() < until) {
      if (document.querySelector('[data-testid="create-sheet"], [data-testid="create-space"]')) {
        await wait(300)
        if (document.querySelector('[data-testid="create-sheet"], [data-testid="create-space"]')) return true
      }
      await wait(100)
    }
  }
  return false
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
