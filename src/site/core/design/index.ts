import { logInfo } from '../log'
import { writeText } from '../storage/device'
import { CLASSIC_BASE, DESIGN_KEY } from './head'

/** Whether this build carries Classic. Dev and pull request previews do not. */
export const HAS_CLASSIC = import.meta.env.VITE_SYNTAX_CLASSIC === '1'

/** Keeps the choice and opens Classic at the page you are on. False when the choice could not be saved. */
export function openClassic(): boolean {
  if (!writeText(DESIGN_KEY, 'classic')) return false
  logInfo('settings', 'design.classic', 'Opened the classic design.')
  window.location.assign(CLASSIC_BASE + window.location.pathname.slice(1) + window.location.search)
  return true
}
