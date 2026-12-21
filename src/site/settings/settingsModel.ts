import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../sema/bloub'
import type { ColorModePreference } from '../core/theme/colorMode'
import { DEFAULT_COURSE_LAYOUT, readCourseLayout, type CourseLayout } from '../course/courseLayout'

export type LogoClickTarget = 'home' | 'library'

/** The side of the Library the course player stands on; the list of courses has the other. */
export type PlayerSide = 'left' | 'right'

export interface SitePrefs {
  logoClickTarget: LogoClickTarget
  showSema: boolean
  semaShape: SemaShapeName
  semaTail: SemaTailName
  semaExpression: SemaExpressionName
  /** How a course page lays out its lessons (DECISIONS N71). */
  courseLayout: CourseLayout
  playerSide: PlayerSide
}

export const PREFS_STORAGE_KEY = 'syntax.site.prefs.v1'
export const SOUND_STORAGE_KEY = 'syntax.site.sound.v1'

export const DEFAULT_LOGO_TARGET: LogoClickTarget = 'home'
export const DEFAULT_COLOR_MODE: ColorModePreference = 'system'
export const DEFAULT_SOUND_ON = true
export const DEFAULT_SHOW_SEMA = true
// Syntax's own Sema (SYNTAX_SEMA in sema/semaLook.tsx), written here so settings load no Sema code (semaSwitch.tsx).
export const DEFAULT_SEMA_SHAPE: SemaShapeName = 'jenson'
export const DEFAULT_SEMA_TAIL: SemaTailName = 'jenson'
export const DEFAULT_SEMA_EXPRESSION: SemaExpressionName = 'neutral'

export const DEFAULT_PLAYER_SIDE: PlayerSide = 'right'

export const DEFAULT_SITE_PREFS: SitePrefs = {
  logoClickTarget: DEFAULT_LOGO_TARGET,
  showSema: DEFAULT_SHOW_SEMA,
  semaShape: DEFAULT_SEMA_SHAPE,
  semaTail: DEFAULT_SEMA_TAIL,
  semaExpression: DEFAULT_SEMA_EXPRESSION,
  courseLayout: DEFAULT_COURSE_LAYOUT,
  playerSide: DEFAULT_PLAYER_SIDE,
}

/** A Sema look saved as a name. Which names Sema knows is checked where Sema is drawn (semaDrawn.tsx). */
const lookName = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 40

function normalizePrefs(raw: unknown): SitePrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_SITE_PREFS }
  }
  const rec = raw as Record<string, unknown>
  const logoClickTarget: LogoClickTarget =
    rec.logoClickTarget === 'library' ? 'library' : DEFAULT_LOGO_TARGET
  const showSema: boolean =
    typeof rec.showSema === 'boolean' ? rec.showSema : DEFAULT_SHOW_SEMA
  const semaShape: SemaShapeName =
    lookName(rec.semaShape)
      ? (rec.semaShape as SemaShapeName)
      : DEFAULT_SEMA_SHAPE
  const semaTail: SemaTailName =
    lookName(rec.semaTail)
      ? (rec.semaTail as SemaTailName)
      : DEFAULT_SEMA_TAIL
  const semaExpression: SemaExpressionName =
    lookName(rec.semaExpression)
      ? (rec.semaExpression as SemaExpressionName)
      : DEFAULT_SEMA_EXPRESSION

  const courseLayout = readCourseLayout(rec.courseLayout)

  return {
    logoClickTarget,
    showSema,
    semaShape,
    semaTail,
    semaExpression,
    courseLayout,
    playerSide: rec.playerSide === 'left' ? 'left' : DEFAULT_PLAYER_SIDE,
  }
}

export function loadSitePrefs(): SitePrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SITE_PREFS }
    return normalizePrefs(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SITE_PREFS }
  }
}

export function saveSitePrefs(prefs: SitePrefs): boolean {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs))
    return true
  } catch {
    return false
  }
}

export function readSoundPreference(): boolean {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== 'false'
  } catch {
    return DEFAULT_SOUND_ON
  }
}

export function writeSoundPreference(next: boolean): boolean {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, next ? 'true' : 'false')
    return true
  } catch {
    return false
  }
}

export function isAtDefaultSettings(input: {
  colorMode: ColorModePreference
  soundOn: boolean
  prefs: SitePrefs
}): boolean {
  return (
    input.colorMode === DEFAULT_COLOR_MODE &&
    input.soundOn === DEFAULT_SOUND_ON &&
    input.prefs.logoClickTarget === DEFAULT_LOGO_TARGET &&
    input.prefs.showSema === DEFAULT_SHOW_SEMA &&
    input.prefs.semaShape === DEFAULT_SEMA_SHAPE &&
    input.prefs.semaTail === DEFAULT_SEMA_TAIL &&
    input.prefs.semaExpression === DEFAULT_SEMA_EXPRESSION &&
    input.prefs.courseLayout === DEFAULT_COURSE_LAYOUT &&
    input.prefs.playerSide === DEFAULT_PLAYER_SIDE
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
