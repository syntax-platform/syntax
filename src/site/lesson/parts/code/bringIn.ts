import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

/** The lesson's footer opens over what has just appeared, so that is brought into view. */
export const bringIn = (part: Element | null | undefined) => {
  part?.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}
