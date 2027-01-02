import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../sema/bloub'
import type { ColorModePreference } from '../core/theme/colorMode'

export type LogoClickTarget = 'home' | 'library'
/** Where a lesson's question stands to its picture. */
export type QuestionSide = 'left' | 'top' | 'right'
/** What a question worked out in full opens on: paper to draw on, or the sheet that is typed line by line. */
export type Working = 'paper' | 'typed'


export interface SitePrefs {
  logoClickTarget: LogoClickTarget
  showSema: boolean
  semaShape: SemaShapeName
  semaTail: SemaTailName
  semaExpression: SemaExpressionName
  /** Followed where the page and the screen have room for it. */
  questionSide: QuestionSide
  /** A Draw button in the lessons that can be worked on paper. Kept on this device. */
  drawMode: boolean
  working: Working
  /** The plan beside the questions worked out alone. Kept on this device. */
  showPlan: boolean
  /** The Hint button of a lesson. Kept on this device. */
  showHints: boolean
  /** The robot of a lesson: it reads aloud, only moves, or is not there. Kept on this device. */
  robot: 'talks' | 'quiet' | 'away'
  /** How fast it talks. Kept on this device. */
  pace: Pace
}

/** What a lesson has beside its question only for those who turn it on. */
export type FullPrefs = Pick<SitePrefs, 'drawMode' | 'working' | 'showPlan' | 'showHints' | 'robot' | 'pace'>

export const PACES = ['0.8', '1', '1.25', '1.5'] as const
export type Pace = (typeof PACES)[number]
export const nextPace = (pace: Pace): Pace => PACES[(PACES.indexOf(pace) + 1) % PACES.length]!
const isPace = (value: unknown): value is Pace => PACES.some(pace => pace === value)

export const PREFS_STORAGE_KEY = 'syntax.site.prefs.v1'
export const SOUND_STORAGE_KEY = 'syntax.site.sound.v1'

const DEFAULT_LOGO_TARGET: LogoClickTarget = 'home'
export const DEFAULT_COLOR_MODE: ColorModePreference = 'system'
export const DEFAULT_SOUND_ON = true
const DEFAULT_SHOW_SEMA = true
const DEFAULT_QUESTION_SIDE: QuestionSide = 'left'
// Syntax's own Sema (SYNTAX_SEMA in sema/semaLook.tsx), written here so settings load no Sema code (semaSwitch.tsx).
const DEFAULT_SEMA_SHAPE: SemaShapeName = 'jenson'
const DEFAULT_SEMA_TAIL: SemaTailName = 'jenson'
const DEFAULT_SEMA_EXPRESSION: SemaExpressionName = 'neutral'


export const DEFAULT_SITE_PREFS: SitePrefs = {
  logoClickTarget: DEFAULT_LOGO_TARGET,
  showSema: DEFAULT_SHOW_SEMA,
  semaShape: DEFAULT_SEMA_SHAPE,
  semaTail: DEFAULT_SEMA_TAIL,
  semaExpression: DEFAULT_SEMA_EXPRESSION,
  questionSide: DEFAULT_QUESTION_SIDE,
  drawMode: false,
  working: 'paper',
  showPlan: false,
  showHints: false,
  robot: 'talks',
  pace: '1',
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
  // Saved for a day in December 2026 as Question on the Left, on or off.
  const questionSide: QuestionSide =
    rec.questionSide === 'left' || rec.questionSide === 'top' || rec.questionSide === 'right'
      ? rec.questionSide
      : rec.questionLeft === false ? 'top' : DEFAULT_QUESTION_SIDE

  return {
    logoClickTarget,
    showSema,
    semaShape,
    semaTail,
    semaExpression,
    questionSide,
    drawMode: rec.drawMode === true,
    working: rec.working === 'typed' ? 'typed' : 'paper',
    showPlan: rec.showPlan === true,
    showHints: rec.showHints === true,
    robot: rec.robot === 'quiet' || rec.robot === 'away' ? rec.robot : 'talks',
    pace: isPace(rec.pace) ? rec.pace : '1',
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
    input.prefs.questionSide === DEFAULT_QUESTION_SIDE &&
    !input.prefs.drawMode &&
    input.prefs.working === 'paper' &&
    !input.prefs.showPlan &&
    !input.prefs.showHints &&
    input.prefs.robot === 'talks' &&
    input.prefs.pace === '1'
  )
}

