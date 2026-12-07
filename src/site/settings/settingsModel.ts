import { loadPrefs, type LogoClickTarget, type SyntaxPrefs } from '../../mpm2d/storage'
import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../../mpm2d/mascot/bloub'
import type { ColorModePreference } from '../theme/colorMode'

export const PREFS_STORAGE_KEY = 'syntax.mpm2d.prefs.v1'
export const SOUND_STORAGE_KEY = 'mpm2d-brilliant-sound-v1'

export const DEFAULT_LOGO_TARGET: LogoClickTarget = 'home'
export const DEFAULT_COLOR_MODE: ColorModePreference = 'system'
export const DEFAULT_SOUND_ON = true
export const DEFAULT_SEMA_SHAPE: SemaShapeName = 'jenson'
export const DEFAULT_SEMA_TAIL: SemaTailName = 'jenson'
export const DEFAULT_SEMA_EXPRESSION: SemaExpressionName = 'neutral'

export const DEFAULT_SETTINGS_PATCH: Pick<
  SyntaxPrefs,
  'logoClickTarget' | 'semaShape' | 'semaTail' | 'semaExpression'
> = {
  logoClickTarget: DEFAULT_LOGO_TARGET,
  semaShape: DEFAULT_SEMA_SHAPE,
  semaTail: DEFAULT_SEMA_TAIL,
  semaExpression: DEFAULT_SEMA_EXPRESSION,
}

function hasStoredPrefs(): boolean {
  try {
    if (localStorage.getItem(PREFS_STORAGE_KEY)) return true
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined' && document.cookie.includes('syntax_mpm2d_prefs=')) {
    return true
  }
  return false
}

/**
 * Loads SyntaxPrefs while honoring SITE.md section 5 on fresh devices:
 * the Syntax mark opens Home by default unless the learner saved a preference.
 */
export function loadSitePrefs(): SyntaxPrefs {
  const loaded = loadPrefs()
  if (!hasStoredPrefs()) {
    return {
      ...loaded,
      logoClickTarget: DEFAULT_LOGO_TARGET,
    }
  }
  return loaded
}

export function isAtDefaultSettings(input: {
  colorMode: ColorModePreference
  soundOn: boolean
  prefs: SyntaxPrefs
}): boolean {
  return (
    input.colorMode === DEFAULT_COLOR_MODE &&
    input.soundOn === DEFAULT_SOUND_ON &&
    input.prefs.logoClickTarget === DEFAULT_LOGO_TARGET &&
    input.prefs.semaShape === DEFAULT_SEMA_SHAPE &&
    input.prefs.semaTail === DEFAULT_SEMA_TAIL &&
    input.prefs.semaExpression === DEFAULT_SEMA_EXPRESSION
  )
}

export function formatCountWithUnit(
  shown: number,
  total: number,
  isNarrowed: boolean,
  singular: string,
  plural: string,
): string {
  const unit = total === 1 ? singular : plural
  if (isNarrowed) {
    return `${shown} of ${total} ${unit}`
  }
  return `${total} ${unit}`
}
