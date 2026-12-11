import type { HeadEdge } from './pixel/renderer'
import type { PixelSemaVariant } from './pixel/PixelSema'

/** One place Sema is drawn on the site, at the size and variant it is drawn there. */
export interface SemaSite {
  name: string
  size: number
  variant: PixelSemaVariant
  edge?: HeadEdge
}

/**
 * Every size Sema is drawn at. Keep this list in step with the code (grep `size=` near `<Sema` and the *_SEMA_SIZE
 * constants): the face audit (sema-face-margin-check.ts) and the #/dev/sema gallery both read it.
 */
export const SEMA_SITES: readonly SemaSite[] = [
  { name: 'Dev minimum', size: 24, variant: 'full' },
  { name: 'Sign-in window', size: 40, variant: 'full' },
  { name: 'Top bar button', size: 42, variant: 'face', edge: 'smooth' },
  { name: 'Home, phone', size: 64, variant: 'full' },
  { name: 'Profile menu', size: 72, variant: 'full' },
  { name: 'Home', size: 88, variant: 'full' },
  { name: 'Course loading', size: 96, variant: 'full' },
  { name: 'Dev portrait', size: 96, variant: 'face' },
  { name: 'Onboarding, phone', size: 104, variant: 'full' },
  { name: 'Dev portrait', size: 114, variant: 'face' },
  { name: 'Onboarding', size: 128, variant: 'full' },
  { name: 'Profile, phone', size: 128, variant: 'face' },
  { name: 'Dev portrait', size: 136, variant: 'face' },
  { name: 'Settings', size: 168, variant: 'full' },
  { name: 'Profile', size: 176, variant: 'face' },
]
