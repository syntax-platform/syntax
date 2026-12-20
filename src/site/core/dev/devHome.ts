import { REAL_ACCOUNT_KEY } from './devHomeKeys'

/**
 * Asks the page about its Dev home (devHomeScript.ts, which made it before the app loaded). A build for Beta or the
 * public site has no Dev home: the build replaces VITE_SYNTAX_DEV_HOME with nothing, so each of these folds to "no"
 * and the dev account goes with them (scripts/dev-home.mjs, scripts/check-build.mjs).
 */
declare global {
  interface Window {
    /** `session` is the tab's real session storage: what must outlast a change of home is kept there. */
    syntaxDevHome?: { real: boolean; session: Storage }
  }
}

/** A state asked for while a real account was in use: opened once Dev's own home is back. */
const OPEN_STATE_KEY = 'syntax.dev.open-state.v1'

const home = () => (import.meta.env.VITE_SYNTAX_DEV_HOME === '1' ? window.syntaxDevHome : undefined)

/** This page is Dev and can use Dev's own account and data, whichever it uses now. */
export const hasDevHome = (): boolean => home() !== undefined
/** Dev's own account and data are in use now. */
export const inDevHome = (): boolean => home()?.real === false
/** A real account was chosen in this tab, to test signing in. */
export const usingRealAccount = (): boolean => home()?.real === true

/** The tab's real session storage, outside Dev's home: for the few things a change of state or of home must not clear. */
export const tabSession = (): Storage | undefined => home()?.session

/** For the page load that follows: a real account, with what it saved at this address. Only ever a person's own press. */
export function chooseRealAccount(): void {
  home()?.session.setItem(REAL_ACCOUNT_KEY, '1')
}

/** For the page load that follows: Dev's own account and data, opening a state if one is named. */
export function chooseDevHome(openState?: string): void {
  const at = home()
  if (!at) return
  at.session.removeItem(REAL_ACCOUNT_KEY)
  if (openState) at.session.setItem(OPEN_STATE_KEY, openState)
}

/** The state asked for before the page loaded, once. */
export function takeOpenState(): string | null {
  if (!inDevHome()) return null
  const id = home()!.session.getItem(OPEN_STATE_KEY)
  if (id !== null) home()!.session.removeItem(OPEN_STATE_KEY)
  return id
}
