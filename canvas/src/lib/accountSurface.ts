/** Which surface this browser is using. One person, two doors. */

export type AccountSurface = 'syntax' | 'canvas'

const KEY = 'syntax-surface'

/** The study app. This canvas is the other door. A build can point elsewhere with VITE_SYNTAX_URL. */
export const SYNTAX_STUDY_URL = 'https://syntax-platform.github.io/syntax/'

/** Syntax dev, the study door beside this canvas while we are on the dev site. */
export const SYNTAX_DEV_URL = 'http://localhost:5189/'

export function syntaxStudyUrl(configured: string | undefined): string {
  const raw = configured?.trim() ?? ''
  if (!raw) return SYNTAX_STUDY_URL
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return SYNTAX_STUDY_URL
    return url.href
  } catch {
    return SYNTAX_STUDY_URL
  }
}

/** Where the arrow back to Syntax goes. On the dev site that is Syntax dev, unless a build names an address. */
export function syntaxDoorUrl(configured: string | undefined, dev: boolean): string {
  if (configured?.trim()) return syntaxStudyUrl(configured)
  return dev ? SYNTAX_DEV_URL : SYNTAX_STUDY_URL
}

export function readSurface(storage: Pick<Storage, 'getItem'>): AccountSurface {
  try {
    return storage.getItem(KEY) === 'syntax' ? 'syntax' : 'canvas'
  } catch {
    return 'canvas'
  }
}

export function writeSurface(surface: AccountSurface, storage: Pick<Storage, 'setItem'>): void {
  storage.setItem(KEY, surface)
}
